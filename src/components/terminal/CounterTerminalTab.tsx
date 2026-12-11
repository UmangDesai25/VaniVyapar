import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Wifi,
  ShieldCheck,
  QrCode,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  ArrowDown,
  BookOpen,
  Boxes,
  TrendingUp,
  Calculator,
  Cpu,
  Send,
  Users,
  Check
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getSpeechAdapter, isSpeechSupported } from '../../services/speechAdapter';
import { speakHybridTts } from '../../services/ttsService';
import { formatINR } from '../../utils/currency';
import { getCategoryExamples } from '../../utils/categoryCatalogs';

type SimulatorMode = 'cash_bill' | 'udhaar' | 'paid';

interface SimItem {
  name: string;
  qty: number;
  unitPrice: number;
  gstRate: number;
}

interface WishlistEntry {
  id: string;
  shopName: string;
  phone: string;
  city: string;
  unitsNeeded: number;
  category: string;
  createdAt: string;
}

const WISHLIST_STORAGE_KEY = 'vanivyapar_hardware_wishlist_v1';

export const CounterTerminalTab: React.FC = () => {
  const { settings, addToast, locale } = useStore();
  const categoryExamples = getCategoryExamples(settings.shopCategory);
  const presetCashTotal = categoryExamples.terminalCashItems.reduce(
    (sum, i) => sum + i.qty * i.unitPrice,
    0
  );
  const presetUdhaarTotal = categoryExamples.terminalUdhaarItems.reduce(
    (sum, i) => sum + i.qty * i.unitPrice,
    0
  );
  const simulatorRef = useRef<HTMLDivElement | null>(null);
  const wishlistRef = useRef<HTMLDivElement | null>(null);

  // Simulator state
  const [simMode, setSimMode] = useState<SimulatorMode>('cash_bill');
  const [simItems, setSimItems] = useState<SimItem[]>(categoryExamples.terminalCashItems);
  const [simCustomer, setSimCustomer] = useState<string>('');
  const [spokenCommand, setSpokenCommand] = useState<string>(categoryExamples.terminalCashCommand);
  const [isMicListening, setIsMicListening] = useState(false);

  useEffect(() => {
    const ex = getCategoryExamples(settings.shopCategory);
    setSimMode('cash_bill');
    setSimItems(ex.terminalCashItems);
    setSimCustomer('');
    setSpokenCommand(ex.terminalCashCommand);
  }, [settings.shopCategory]);
  const [waveActive, setWaveActive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastSyncMs, setLastSyncMs] = useState<number>(165);
  const [syncPulseKey, setSyncPulseKey] = useState<number>(0);

  // Wishlist state
  const [wishlistCount, setWishlistCount] = useState<number>(0);
  const [wishlistUnits, setWishlistUnits] = useState<number>(0);
  const [recentWishlists, setRecentWishlists] = useState<WishlistEntry[]>([]);
  const [shopNameInput, setShopNameInput] = useState(settings.storeName || '');
  const [phoneInput, setPhoneInput] = useState(settings.phone || '');
  const [cityInput, setCityInput] = useState(settings.city || '');
  const [unitsInput, setUnitsInput] = useState<number>(1);
  const [noteInput, setNoteInput] = useState('');
  const [submittingWish, setSubmittingWish] = useState(false);
  const [wishlistJoined, setWishlistJoined] = useState(false);

  const speechAvailable = isSpeechSupported();

  // Keep defaults synced with store settings if blank
  useEffect(() => {
    if (!shopNameInput && settings.storeName) setShopNameInput(settings.storeName);
    if (!phoneInput && settings.phone) setPhoneInput(settings.phone);
    if (!cityInput && settings.city) setCityInput(settings.city);
  }, [settings.storeName, settings.phone, settings.city]);

  // Load wishlist count from localStorage + backend API
  useEffect(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WishlistEntry[];
        if (Array.isArray(parsed)) {
          setWishlistCount(parsed.length);
          setWishlistUnits(parsed.reduce((s, e) => s + (Number(e.unitsNeeded) || 1), 0));
          setRecentWishlists(parsed.slice(-5).reverse());
        }
      }
    } catch {
      // ignore parse errors
    }

    fetch('/api/hardware-wishlist')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.ok) {
          setWishlistCount(prev => Math.max(prev, Number(data.count) || 0));
          setWishlistUnits(prev => Math.max(prev, Number(data.totalUnits) || 0));
          if (Array.isArray(data.entries) && data.entries.length > 0) {
            setRecentWishlists(data.entries.slice(0, 5));
          }
        }
      })
      .catch(() => {
        // offline local-first fallback already hydrated
      });
  }, []);

  const simTotal = simItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const simTaxEstimate = simItems.reduce((sum, item) => {
    const line = item.qty * item.unitPrice;
    return sum + (item.gstRate > 0 ? line - line / (1 + item.gstRate / 100) : 0);
  }, 0);

  const upiId = settings.storeUpiId || 'vanivyapar@okicici';
  const payeeName = settings.storeName || 'VaniVyapar Smart Counter';
  const simQrValue = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${simTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent('VaniBox Counter Bill')}`;

  const playSoundboxChime = (spokenSummary?: string) => {
    if (!soundEnabled) return;

    // Clean dual-tone Web Audio soundbox chime
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const notes = [659.25, 880, 1046.5]; // E5 -> A5 -> C6 pleasant retail confirmation
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          gain.gain.setValueAtTime(0.001, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.09 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.3);
        });
      }
    } catch {
      // ignore Web Audio blocks
    }

    // Instant ₹0 offline browser voice confirmation (gu-IN / hi-IN / en-IN)
    if (spokenSummary) {
      speakHybridTts(spokenSummary, locale || 'en-IN', { useSarvamNeural: false }).catch(() => {});
    }
  };

  const triggerSyncPulse = () => {
    setLastSyncMs(120 + Math.floor(Math.random() * 90));
    setSyncPulseKey(k => k + 1);
    setWaveActive(true);
    setTimeout(() => setWaveActive(false), 1400);
  };

  const handlePresetCash = () => {
    setSimMode('cash_bill');
    setSimItems(categoryExamples.terminalCashItems);
    setSimCustomer('');
    setSpokenCommand(categoryExamples.terminalCashCommand);
    triggerSyncPulse();
  };

  const handlePresetUdhaar = () => {
    const udhaarLabel = categoryExamples.terminalUdhaarItems[0]?.name || 'Order';
    setSimMode('udhaar');
    setSimItems(categoryExamples.terminalUdhaarItems);
    setSimCustomer('Ramesh Bhai');
    setSpokenCommand(categoryExamples.terminalUdhaarCommand);
    triggerSyncPulse();
    playSoundboxChime(`1 ${udhaarLabel} added to Ramesh Bhai Udhaar Khata`);
  };

  const handlePresetUpiScan = () => {
    if (simMode === 'udhaar') {
      setSimItems(categoryExamples.terminalCashItems);
      setSimCustomer('');
    }
    const receivedAmount = simMode === 'udhaar' ? presetCashTotal : simTotal;
    setSimMode('paid');
    setSpokenCommand('Customer Scanned Counter QR');
    triggerSyncPulse();
    playSoundboxChime(`${receivedAmount} rupees received on VaniVyapar. Bill saved.`);
  };

  const handleLiveMicTest = () => {
    if (!speechAvailable) {
      addToast('Browser speech mic requires Chrome or Edge. Use presets to simulate.', 'info');
      return;
    }

    const adapter = getSpeechAdapter();
    if (isMicListening) {
      adapter.stop();
      setIsMicListening(false);
      return;
    }

    setIsMicListening(true);
    setWaveActive(true);
    adapter.setLanguage(locale || 'hi-IN');

    adapter.start({
      onStart: () => setIsMicListening(true),
      onInterimResult: text => {
        const cleaned = text.trim();
        if (cleaned) setSpokenCommand(`"${cleaned}..."`);
      },
      onFinalResult: text => {
        const transcript = text.trim();
        if (!transcript) return;
        setSpokenCommand(`"${transcript}"`);

        const lower = transcript.toLowerCase();
        if (lower.includes('udhaar') || lower.includes('udhar') || lower.includes('khata')) {
          const nameMatch = transcript.match(/^([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+ko\b/i);
          setSimCustomer(nameMatch ? nameMatch[1] : 'Walk-in Customer');
          setSimItems(categoryExamples.terminalUdhaarItems);
          setSimMode('udhaar');
        } else {
          setSimCustomer('');
          setSimItems(categoryExamples.terminalCashItems);
          setSimMode('cash_bill');
        }
        triggerSyncPulse();
        playSoundboxChime('Bill ready on counter display');
      },
      onError: () => {
        setIsMicListening(false);
        setWaveActive(false);
      },
      onEnd: () => {
        setIsMicListening(false);
        setWaveActive(false);
      }
    });
  };

  const handleJoinWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanShop = shopNameInput.trim();
    const cleanPhone = phoneInput.replace(/\s+/g, '').trim();
    if (!cleanShop || !cleanPhone) {
      addToast('Please enter your Shop Name and Mobile / WhatsApp number.', 'warning');
      return;
    }

    setSubmittingWish(true);
    const entry: WishlistEntry = {
      id: `wish_${Date.now()}`,
      shopName: cleanShop,
      phone: cleanPhone,
      city: cityInput.trim() || 'India',
      unitsNeeded: unitsInput,
      category: settings.shopCategory || 'Retail Store',
      createdAt: new Date().toISOString()
    };

    // Save locally first so offline works 100%
    try {
      const existingRaw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      const existing: WishlistEntry[] = existingRaw ? JSON.parse(existingRaw) : [];
      const filtered = existing.filter(
        w => !(w.phone === entry.phone && w.shopName.toLowerCase() === entry.shopName.toLowerCase())
      );
      const updated = [...filtered, entry];
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(updated));
      setWishlistCount(prev => Math.max(prev, updated.length));
      setWishlistUnits(prev =>
        Math.max(
          prev,
          updated.reduce((s, item) => s + (Number(item.unitsNeeded) || 1), 0)
        )
      );
      setRecentWishlists(updated.slice(-5).reverse());
    } catch {
      // ignore storage quota
    }

    // Attempt backend sync
    try {
      const res = await fetch('/api/hardware-wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopName: cleanShop,
          phone: cleanPhone,
          city: cityInput.trim() || 'India',
          unitsNeeded: unitsInput,
          category: settings.shopCategory || 'Retail Store',
          note: noteInput.trim()
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.count === 'number') setWishlistCount(data.count);
        if (typeof data.totalUnits === 'number') setWishlistUnits(data.totalUnits);
      }
    } catch {
      // local backup already saved
    }

    setSubmittingWish(false);
    setWishlistJoined(true);
    setNoteInput('');
    addToast('Added to VaniBox Hardware Wishlist!', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 pt-5 pb-28 md:pb-12 space-y-10">
      {/* SECTION 1: HERO */}
      <section className="relative overflow-hidden rounded-3xl bg-surface border border-line p-6 sm:p-10 shadow-calm">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-calm-50 dark:bg-calm-800/30 border border-calm-200 dark:border-calm-700/50 text-calm-700 dark:text-calm-200 text-xs font-bold">
            <Cpu className="w-3.5 h-3.5" />
            VaniBox · VaniVyapar Counter Max
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Phase 2 Hardware Concept · Live Simulator
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.1] max-w-3xl">
          One Device. The Entire Smart Counter.
        </h1>

        <p className="mt-4 text-sm sm:text-base text-ink-secondary leading-relaxed max-w-3xl">
          Replace your static UPI QR sticker, single-purpose payment soundbox, and rush-hour phone typing with a
          dedicated voice-first counter terminal featuring a live customer display and 3W voice confirmation speaker.
        </p>

        <div className="mt-4 p-4 rounded-2xl bg-surface-subtle border border-line max-w-3xl">
          <p className="text-xs sm:text-sm text-ink font-medium leading-relaxed">
            <span className="font-bold text-calm-600 dark:text-calm-300">Our Mission:</span> India digitized payments
            for <span className="font-bold">63M+ merchants</span> with UPI. VaniVyapar digitizes the live billing,
            inventory, Udhaar Khata, and GST workflow right at the counter.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="cta-test-simulator"
            onClick={() => simulatorRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-calm-600 hover:bg-calm-700 text-white font-bold text-sm shadow-calm transition-all active:scale-95"
          >
            <span>Test Live Terminal Simulator</span>
            <ArrowDown className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => wishlistRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink font-bold text-sm transition-all"
          >
            <Users className="w-4 h-4 text-calm-600" />
            <span>Join Hardware Wishlist</span>
            {wishlistCount > 0 && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-calm-600 text-white text-[11px]">
                {wishlistCount}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE LIVE HARDWARE SIMULATOR */}
      <section ref={simulatorRef} id="counter-simulator" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-calm-600">
              Interactive Hardware Prototype
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink">Try the Counter Stand</h2>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              Speak or click a preset below to watch the customer screen, dynamic UPI QR, speaker chime, and ledger
              sync respond in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-line text-xs font-semibold text-ink-secondary hover:text-ink"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-calm-600" /> : <VolumeX className="w-4 h-4" />}
            <span>Speaker {soundEnabled ? 'On' : 'Muted'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3D Counter Stand Hardware Mockup */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="relative w-full max-w-[340px]">
              {/* Top Directional 6-Mic Array */}
              <div className="mx-auto w-56 rounded-t-2xl bg-gradient-to-b from-slate-700 to-slate-800 border border-slate-600/80 px-4 py-2 flex items-center justify-between shadow-md">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isMicListening || waveActive ? 'bg-emerald-400 animate-ping' : 'bg-emerald-400/80'
                    }`}
                  />
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-200">
                    6-Mic Far-Field
                  </span>
                </div>
                {/* Animated wave indicator */}
                <div className="flex items-center gap-0.5 h-4">
                  {[10, 16, 12, 18, 9, 14].map((barH, idx) => (
                    <span
                      key={idx}
                      style={{ height: waveActive || isMicListening ? `${barH}px` : '4px' }}
                      className={`w-1 rounded-full transition-all duration-300 ${
                        waveActive || isMicListening ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* 3D Angled Device Body */}
              <div
                className="relative rounded-[28px] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 p-3.5 border-2 border-slate-700 shadow-[0_22px_50px_-12px_rgba(15,23,42,0.55)]"
                style={{ transform: 'perspective(900px) rotateX(2deg)' }}
              >
                {/* 4-Inch High-Contrast Customer-Facing Display */}
                <div
                  data-testid="terminal-screen"
                  className={`rounded-2xl overflow-hidden border transition-colors duration-300 min-h-[310px] flex flex-col justify-between ${
                    simMode === 'paid'
                      ? 'bg-emerald-950 border-emerald-500/60 text-white'
                      : 'bg-white text-slate-900 border-slate-200'
                  }`}
                >
                  {/* Screen Status Bar */}
                  <div
                    className={`px-3.5 py-2 flex items-center justify-between text-[10px] font-bold border-b ${
                      simMode === 'paid'
                        ? 'bg-emerald-900/70 border-emerald-700/60 text-emerald-100'
                        : 'bg-slate-900 text-white border-slate-800'
                    }`}
                  >
                    <span className="truncate max-w-[170px]">{payeeName}</span>
                    <span className="flex items-center gap-1.5 font-mono">
                      <Wifi className="w-3 h-3 text-emerald-400" />
                      <span>VaniBox</span>
                    </span>
                  </div>

                  {/* Screen Main Body */}
                  {simMode === 'cash_bill' && (
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-slate-500 mb-1.5">
                          <span>Live Itemized Bill</span>
                          <span className="text-emerald-700">Cash / UPI</span>
                        </div>
                        <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2">
                          {simItems.map((item, i) => (
                            <div key={i} className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-800 truncate pr-2">
                                {item.qty} × {item.name}
                              </span>
                              <span className="font-mono text-slate-900 shrink-0">
                                {formatINR(item.qty * item.unitPrice, false)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between pt-2">
                          <span className="text-xs font-bold text-slate-600">Total Payable</span>
                          <span className="text-xl font-black font-mono text-slate-950">
                            {formatINR(simTotal, false)}
                          </span>
                        </div>
                      </div>

                      {/* Scannable Dynamic UPI QR */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex items-center gap-3">
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200 shrink-0">
                          <QRCodeSVG value={simQrValue} size={78} level="M" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold text-slate-900">Scan to Pay {formatINR(simTotal, false)}</p>
                          <p className="text-[10px] text-slate-500 truncate font-mono mt-0.5">{upiId}</p>
                          <p className="text-[10px] text-emerald-700 font-semibold mt-1">
                            Any UPI App · Auto-Announce
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {simMode === 'udhaar' && (
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-amber-50/60">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold uppercase">
                          <BookOpen className="w-3 h-3" />
                          Udhaar Khata Logged
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-500">SMS Queued</span>
                      </div>

                      <div className="rounded-xl bg-white border border-amber-200 p-3 space-y-2 shadow-sm">
                        <div>
                          <p className="text-[10px] font-bold uppercase text-slate-400">Customer Account</p>
                          <p className="text-base font-extrabold text-slate-900">{simCustomer || 'Ramesh Bhai'}</p>
                        </div>
                        <div className="border-t border-slate-100 pt-2 space-y-1">
                          {simItems.map((item, i) => (
                            <div key={i} className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-700">
                                {item.qty} × {item.name}
                              </span>
                              <span className="font-mono text-slate-900">
                                {formatINR(item.qty * item.unitPrice, false)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-slate-900 text-white px-3 py-2.5">
                        <span className="text-xs font-bold">Added to Khata</span>
                        <span className="text-base font-black font-mono text-amber-300">
                          +{formatINR(simTotal, false)}
                        </span>
                      </div>
                    </div>
                  )}

                  {simMode === 'paid' && (
                    <div className="p-5 flex-1 flex flex-col items-center justify-center text-center gap-2.5">
                      <div className="w-14 h-14 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg">
                        <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
                      </div>
                      <p className="text-xl font-black tracking-tight text-white">
                        {formatINR(simTotal, false)} Received — Bill Saved
                      </p>
                      <p className="text-xs text-emerald-200 font-medium">
                        UPI Payment Confirmed via 3W Voice Speaker
                      </p>
                      <div className="mt-1 px-3 py-1.5 rounded-full bg-emerald-900/80 border border-emerald-500/40 text-[11px] font-mono text-emerald-200">
                        Stock Updated · Cash/Bank + GST Posted
                      </div>
                    </div>
                  )}

                  {/* Screen Footer */}
                  <div
                    className={`px-3.5 py-1.5 text-[10px] font-mono flex items-center justify-between border-t ${
                      simMode === 'paid'
                        ? 'bg-emerald-900/60 border-emerald-700/60 text-emerald-200'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>4&quot; IPS Counter Display</span>
                    <span>GST Incl. {formatINR(simTaxEstimate)}</span>
                  </div>
                </div>

                {/* Bottom 3W Voice Confirmation Speaker Grille */}
                <div className="mt-3 px-3 py-2.5 rounded-2xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-between">
                  <div className="grid grid-cols-8 gap-1">
                    {Array.from({ length: 16 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-1.5 rounded-full ${
                          waveActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300">
                    <Volume2 className={`w-3.5 h-3.5 ${waveActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>3W Soundbox</span>
                  </div>
                </div>
              </div>

              {/* 3D Pedestal Stand Base */}
              <div className="mx-auto w-20 h-6 bg-gradient-to-b from-slate-800 to-slate-700 border-x border-slate-600" />
              <div className="mx-auto w-48 h-3.5 rounded-full bg-gradient-to-b from-slate-700 to-slate-900 shadow-lg border border-slate-600/80" />
            </div>
          </div>

          {/* Simulator Interactive Controls & Live Sync Panel */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-surface border border-line rounded-3xl p-5 space-y-4 shadow-calm">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Last Counter Input
                </p>
                <p className="mt-1 text-sm font-mono font-bold text-ink bg-surface-subtle border border-line rounded-xl px-3.5 py-2.5">
                  {spokenCommand}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Click a Voice Action Preset
                </p>

                <button
                  type="button"
                  data-testid="sim-preset-cash"
                  onClick={handlePresetCash}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    simMode === 'cash_bill'
                      ? 'bg-calm-50 dark:bg-calm-800/30 border-calm-600 text-ink'
                      : 'bg-surface-subtle hover:bg-surface-muted border-line text-ink'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">1. {categoryExamples.terminalCashCommand}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Cash Sale → Generates itemized {formatINR(presetCashTotal)} bill + dynamic scannable UPI QR
                    </p>
                  </div>
                  <QrCode className="w-5 h-5 text-calm-600 shrink-0" />
                </button>

                <button
                  type="button"
                  data-testid="sim-preset-udhaar"
                  onClick={handlePresetUdhaar}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    simMode === 'udhaar'
                      ? 'bg-amber-500/10 border-amber-500 text-ink'
                      : 'bg-surface-subtle hover:bg-surface-muted border-line text-ink'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">2. {categoryExamples.terminalUdhaarCommand}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Udhaar Sale → Logs {formatINR(presetUdhaarTotal)} directly to customer Khata with confirmation
                    </p>
                  </div>
                  <BookOpen className="w-5 h-5 text-amber-600 shrink-0" />
                </button>

                <button
                  type="button"
                  data-testid="sim-preset-upi-scan"
                  onClick={handlePresetUpiScan}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    simMode === 'paid'
                      ? 'bg-emerald-500/10 border-emerald-500 text-ink'
                      : 'bg-surface-subtle hover:bg-surface-muted border-line text-ink'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">3. &quot;Simulate Customer UPI Scan&quot;</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Triggers &quot;{formatINR(presetCashTotal)} Received — Bill Saved&quot; + plays 3W speaker chime
                    </p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                </button>

                {/* Live Browser Mic Option */}
                <button
                  type="button"
                  data-testid="sim-live-mic"
                  onClick={handleLiveMicTest}
                  className={`w-full p-3.5 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                    isMicListening
                      ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                      : speechAvailable
                      ? 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white border-slate-700'
                      : 'bg-surface-muted text-ink-muted border-line'
                  }`}
                >
                  {isMicListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>
                    {isMicListening
                      ? 'Listening... Speak Item or Udhaar (Tap to Stop)'
                      : speechAvailable
                      ? 'Try Live Voice Mic on Terminal'
                      : 'Live Mic Best in Chrome / Edge (Use Presets Above)'}
                  </span>
                </button>
              </div>
            </div>

            {/* Real-Time Sync Status Pill & Breakdown */}
            <div
              key={syncPulseKey}
              data-testid="synced-app-status-card"
              className="bg-surface border border-line rounded-3xl p-5 shadow-calm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Synced to Owner&apos;s VaniVyapar App
                </span>
                <span className="text-[11px] font-mono text-ink-muted">Latency {lastSyncMs}ms</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="p-2.5 rounded-2xl bg-surface-subtle border border-line">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-ink-muted">
                    <Boxes className="w-3.5 h-3.5 text-calm-600" />
                    <span>Stock</span>
                  </div>
                  <p className="text-xs font-extrabold text-ink mt-1 truncate">
                    -{simItems.reduce((s, i) => s + i.qty, 0)} Units
                  </p>
                </div>

                <div className="p-2.5 rounded-2xl bg-surface-subtle border border-line">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-ink-muted">
                    <Calculator className="w-3.5 h-3.5 text-calm-600" />
                    <span>GST Split</span>
                  </div>
                  <p className="text-xs font-extrabold text-ink mt-1 font-mono">
                    {formatINR(simTaxEstimate)}
                  </p>
                </div>

                <div className="p-2.5 rounded-2xl bg-surface-subtle border border-line">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-ink-muted">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{simMode === 'udhaar' ? 'Khata' : 'P&L'}</span>
                  </div>
                  <p className="text-xs font-extrabold text-ink mt-1 font-mono">
                    +{formatINR(simTotal, false)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: SECURITY & SUBSCRIPTION LOCK ARCHITECTURE */}
      <section className="space-y-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-calm-600">
            Hardware-Anchored SaaS Moat
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-ink">
            Security &amp; Subscription Lock Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-calm space-y-2.5">
            <div className="w-10 h-10 rounded-2xl bg-calm-600/10 text-calm-600 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-ink">Zero-Config QR Pairing in 3s</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Unbox the stand and scan its screen QR inside VaniVyapar. Catalog, UPI ID, GSTIN, and regional language
              profile provision over TLS without typing Wi-Fi credentials on the counter.
            </p>
          </div>

          <div className="bg-surface border border-line rounded-3xl p-5 shadow-calm space-y-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-ink">HMAC-SHA256 Cryptographic Lock</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Dedicated single-purpose kiosk mode signs every billing session and firmware command with a hardware
              HMAC-SHA256 key, preventing APK sideloading or unauthorized third-party repurposing.
            </p>
          </div>

          <div className="bg-surface border border-line rounded-3xl p-5 shadow-calm space-y-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-ink">7-Day Rolling Lease Token</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Built for Tier-2/3 reliability: signed 7-day rolling lease tokens keep offline voice billing and Khata
              running during network drops, while enforcing clean SaaS renewal compliance.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 4: PHASED PRICING & ROLLOUT ROADMAP + WISHLIST */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-calm-600">
              Phased Pricing &amp; Rollout Roadmap
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink">
              Start Free on Mobile · Scale to Smart Counter Hardware
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle border border-line text-[11px] font-semibold text-ink-secondary">
            <RefreshCw className="w-3 h-3 text-calm-600" />
            Hardware Pilot Based on Merchant Wishlist Demand
          </span>
        </div>

        {/* 3-Tier Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-calm flex flex-col justify-between space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Phase 1 · Live Now</span>
              <h3 className="text-lg font-extrabold text-ink mt-1">Starter</h3>
              <p className="text-2xl font-black font-mono text-ink mt-2">
                ₹0 <span className="text-xs font-medium text-ink-muted">/ month</span>
              </p>
              <ul className="mt-4 space-y-2 text-xs text-ink-secondary">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Voice Billing in 23 Indian Languages
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Udhaar Khata + Credit Limits &amp; Trust Score
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Offline-Ready Mobile &amp; Desktop PWA
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-surface border border-line rounded-3xl p-5 shadow-calm flex flex-col justify-between space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-calm-600">Phase 1 · Pro Cloud</span>
              <h3 className="text-lg font-extrabold text-ink mt-1">VaniVyapar Pro</h3>
              <p className="text-2xl font-black font-mono text-ink mt-2">
                ₹149 <span className="text-xs font-medium text-ink-muted">/ month</span>
              </p>
              <ul className="mt-4 space-y-2 text-xs text-ink-secondary">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Full GST Ledger (CGST/SGST/IGST) + Exports
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Digital Shop Card + Bill OCR Stock Upload
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  3-Year Vault Archival + Priority Sync
                </li>
              </ul>
            </div>
          </div>

          <div className="relative bg-surface border-2 border-calm-600 rounded-3xl p-5 shadow-calm-lg flex flex-col justify-between space-y-4">
            <span className="absolute -top-3 right-4 px-3 py-0.5 rounded-full bg-calm-600 text-white text-[10px] font-extrabold uppercase tracking-wide">
              Phase 2 Concept
            </span>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-calm-600">
                Dedicated Counter Stand
              </span>
              <h3 className="text-lg font-extrabold text-ink mt-1">VaniVyapar Counter Max</h3>
              <p className="text-2xl font-black font-mono text-ink mt-2">
                ₹449 <span className="text-xs font-medium text-ink-muted">/ month</span>
              </p>
              <p className="text-[11px] font-semibold text-calm-700 dark:text-calm-300 mt-1">
                + ₹499 setup charge (100% refunded back to you)
              </p>
              <ul className="mt-4 space-y-2 text-xs text-ink-secondary">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  6-Mic Far-Field Stand + 4&quot; Customer QR Screen
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  3W Voice Soundbox + Dynamic UPI Auto-Confirm
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  HMAC-SHA256 Kiosk Lock + 7-Day Lease Token
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* HARDWARE WISHLIST CARD */}
        <div
          ref={wishlistRef}
          id="hardware-wishlist"
          className="bg-surface border border-line rounded-3xl p-6 sm:p-8 shadow-calm"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-calm-600/10 text-calm-600 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Early Pilot Waitlist
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-ink">
                Reserve Your Counter Stand in the Wishlist
              </h3>
              <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                This counter hardware is currently a <span className="font-bold text-ink">Phase 2 concept</span>. When
                your stand is allotted, we charge a <span className="font-bold text-ink">₹499 setup charge</span> and
                then <span className="font-bold text-emerald-600 dark:text-emerald-400">refund it back to you</span>{' '}
                — effectively making hardware onboarding free for early VaniVyapar merchants.
              </p>

              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                ₹499 setup charge at activation → 100% refunded back to your account after onboarding.
              </div>

              {/* Live Wishlist Metrics */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line">
                  <p className="text-[11px] font-bold text-ink-muted">Shops Joined</p>
                  <p data-testid="wishlist-shops-count" className="text-2xl font-black font-mono text-ink mt-0.5">
                    {wishlistCount}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line">
                  <p className="text-[11px] font-bold text-ink-muted">Units Requested</p>
                  <p data-testid="wishlist-units-count" className="text-2xl font-black font-mono text-calm-600 mt-0.5">
                    {wishlistUnits}
                  </p>
                </div>
              </div>

              {recentWishlists.length > 0 && (
                <div className="pt-2">
                  <p className="text-[11px] font-bold text-ink-muted mb-1.5">Recent Wishlist Requests</p>
                  <div className="space-y-1">
                    {recentWishlists.slice(0, 3).map(entry => (
                      <div
                        key={entry.id}
                        className="text-[11px] text-ink-secondary flex items-center justify-between bg-surface-subtle px-3 py-1.5 rounded-xl border border-line"
                      >
                        <span className="font-semibold text-ink truncate">
                          {entry.shopName} · {entry.city}
                        </span>
                        <span className="font-mono text-calm-600 font-bold shrink-0">
                          {entry.unitsNeeded} unit{entry.unitsNeeded > 1 ? 's' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleJoinWishlist} className="lg:col-span-7 bg-surface-subtle border border-line rounded-2xl p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={shopNameInput}
                    onChange={e => setShopNameInput(e.target.value)}
                    placeholder={categoryExamples.shopPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-calm-600/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">WhatsApp / Mobile *</label>
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={e => setPhoneInput(e.target.value)}
                    placeholder="e.g., 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-calm-600/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">City / Town</label>
                  <input
                    type="text"
                    value={cityInput}
                    onChange={e => setCityInput(e.target.value)}
                    placeholder="e.g., Surat, Jaipur, Indore"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-calm-600/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">Counters / Units Needed</label>
                  <select
                    value={unitsInput}
                    onChange={e => setUnitsInput(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-calm-600/40"
                  >
                    <option value={1}>1 Counter Stand</option>
                    <option value={2}>2 Counter Stands</option>
                    <option value={3}>3 Counter Stands</option>
                    <option value={5}>5+ Chain / Wholesale Counters</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  placeholder="Preferred language or thermal printer requirement"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-calm-600/40"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {wishlistJoined ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                    <CheckCircle2 className="w-4 h-4" />
                    Registered in Wishlist (₹499 setup charge is 100% refunded after activation)
                  </span>
                ) : (
                  <span className="text-[11px] text-ink-muted">
                    ₹499 setup charge applies on delivery &amp; is 100% refunded back to you.
                  </span>
                )}
                <button
                  type="submit"
                  data-testid="submit-wishlist-btn"
                  disabled={submittingWish}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 disabled:opacity-60 text-white font-bold text-sm shadow-calm transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingWish ? 'Saving...' : wishlistJoined ? 'Update Wishlist' : 'Join Wishlist Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
