import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { computeTrustScore } from '../../utils/trustScore';
import { UdhaarEntry, SettlementPaymentMode } from '../../types';
import { QRCodeSVG } from 'qrcode.react';
import {
  BookOpen, CheckCircle2, ChevronDown, ChevronUp, Calendar,
  Plus, X, QrCode, Smartphone, Share2, ArrowDownLeft, ArrowUpRight,
  Wallet, CreditCard, ExternalLink, Clock, Camera, Download, ShieldCheck, Pencil
} from 'lucide-react';

type KhataSection = 'customers' | 'vendors';

interface SettleModalState {
  kind: 'customer' | 'vendor';
  id: string;
  name: string;
  maxAmount: number;
  existingUpiId?: string;
  initialMode: SettlementPaymentMode;
}

export const UdhaarTab: React.FC = () => {
  const {
    settings,
    updateSettings,
    udhaarKhata,
    addCustomerUdhaar,
    updateCustomerCreditLimit,
    settleUdhaar,
    vendorKhata,
    recordVendorPurchase,
    settleVendorPayable,
    updateVendorUpi,
    addToast,
    t
  } = useStore();

  const [section, setSection] = useState<KhataSection>('customers');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingLimitId, setEditingLimitId] = useState<string | null>(null);
  const [editingLimitVal, setEditingLimitVal] = useState<string>('');

  // Add Customer Credit Modal
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAmount, setCustAmount] = useState('');
  const [custNote, setCustNote] = useState('');
  const [custLimit, setCustLimit] = useState('');

  // Add Vendor Purchase Modal
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [vName, setVName] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vUpi, setVUpi] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vAmount, setVAmount] = useState('');
  const [vDueDate, setVDueDate] = useState('');
  const [vPayMode, setVPayMode] = useState<'Udhaar' | 'Cash' | 'UPI' | 'Card'>('Udhaar');
  const [vGstRate, setVGstRate] = useState<number>(settings.gstRate || 0);
  const [vSupplyType, setVSupplyType] = useState<'intra' | 'inter'>('intra');

  // Customer Reminder + Scanner Modal
  const [reminderCustomer, setReminderCustomer] = useState<UdhaarEntry | null>(null);
  const reminderQrRef = useRef<HTMLDivElement>(null);

  // Settle / Collect / Pay Modal
  const [settleModal, setSettleModal] = useState<SettleModalState | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settlePaymentMode, setSettlePaymentMode] = useState<SettlementPaymentMode>('Cash');
  const [settleNote, setSettleNote] = useState('');
  const [recipientUpi, setRecipientUpi] = useState('');

  // Vendor UPI Camera Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<number | null>(null);

  // Vendor Card Payment Module state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardError, setCardError] = useState('');

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Start camera automatically when Vendor selects UPI mode inside SettleModal
  useEffect(() => {
    const shouldRunCamera = settleModal?.kind === 'vendor' && settlePaymentMode === 'UPI' && cameraActive;
    if (!shouldRunCamera) {
      return;
    }

    let cancelled = false;
    setCameraError('');

    (async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera API unavailable in this browser. Enter vendor UPI ID below.');
        setCameraActive(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // Use BarcodeDetector when supported (Chrome/Edge) to auto-read UPI QR
        const BD = (window as any).BarcodeDetector;
        if (BD && videoRef.current) {
          const detector = new BD({ formats: ['qr_code'] });
          scanIntervalRef.current = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0) {
                const raw = codes[0].rawValue || '';
                if (raw.startsWith('upi://')) {
                  const parsedUrl = new URL(raw);
                  const pa = parsedUrl.searchParams.get('pa');
                  if (pa) {
                    setRecipientUpi(pa);
                    if (settleModal) updateVendorUpi(settleModal.id, pa);
                    addToast(`Scanned Vendor UPI: ${pa}`, 'success', 'QR Detected');
                    stopCamera();
                  }
                } else if (raw.includes('@')) {
                  setRecipientUpi(raw);
                  addToast(`Scanned UPI ID: ${raw}`, 'success', 'QR Detected');
                  stopCamera();
                }
              }
            } catch {}
          }, 500);
        }
      } catch (err: any) {
        setCameraError(err?.message || 'Camera permission denied. Enter vendor UPI ID below.');
        setCameraActive(false);
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [settleModal, settlePaymentMode, cameraActive]);

  // Clean up camera when modal closes or switches away from UPI
  useEffect(() => {
    if (!settleModal || settlePaymentMode !== 'UPI' || settleModal.kind !== 'vendor') {
      stopCamera();
    }
  }, [settleModal, settlePaymentMode]);

  const totalCustomerGet = udhaarKhata.reduce((acc, e) => acc + e.totalOutstanding, 0);
  const totalVendorGive = vendorKhata.reduce((acc, v) => acc + v.totalPayable, 0);

  const openSettleModal = (
    kind: 'customer' | 'vendor',
    id: string,
    name: string,
    maxAmount: number,
    initialMode: SettlementPaymentMode = 'Cash',
    existingUpiId?: string
  ) => {
    setSettleModal({ kind, id, name, maxAmount, initialMode, existingUpiId });
    setSettleAmount(String(maxAmount));
    setSettlePaymentMode(initialMode);
    setRecipientUpi(existingUpiId || '');
    setSettleNote('');
    setCardNumber('');
    setCardHolder('');
    setCardExpiry('');
    setCardCvv('');
    setCardError('');
    setCameraError('');
    if (kind === 'vendor' && initialMode === 'UPI') {
      setCameraActive(true);
    } else {
      setCameraActive(false);
    }
  };

  const formatCardNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const detectCardBrand = (num: string) => {
    const d = num.replace(/\s/g, '');
    if (d.startsWith('4')) return 'VISA';
    if (d.startsWith('5')) return 'Mastercard';
    if (d.startsWith('6') || d.startsWith('81') || d.startsWith('82')) return 'RuPay';
    return 'Card';
  };

  const handleConfirmSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleModal) return;
    setCardError('');

    const amt = parseFloat(settleAmount) || 0;
    if (amt <= 0) {
      addToast('Please enter a valid amount', 'warning');
      return;
    }

    if (settleModal.kind === 'customer') {
      if (settlePaymentMode === 'UPI' && !settings.storeUpiId) {
        addToast('Enter your Store UPI ID to generate QR for collection', 'warning');
        return;
      }
      settleUdhaar(settleModal.id, amt, settlePaymentMode, settleNote.trim() || undefined);
      setSettleModal(null);
      return;
    }

    // Vendor payout validation
    if (settlePaymentMode === 'UPI') {
      if (!recipientUpi.trim() || !recipientUpi.includes('@')) {
        addToast('Scan QR or enter valid vendor UPI ID (e.g. name@ybl)', 'warning');
        return;
      }
      settleVendorPayable(
        settleModal.id,
        amt,
        'UPI',
        recipientUpi.trim(),
        settleNote.trim() || undefined
      );
      stopCamera();
      setSettleModal(null);
      return;
    }

    if (settlePaymentMode === 'Card') {
      const cleanCard = cardNumber.replace(/\s/g, '');
      if (cleanCard.length < 12) {
        setCardError('Please enter a valid card number (12–16 digits).');
        return;
      }
      if (!cardExpiry || cardExpiry.length < 4) {
        setCardError('Please enter card expiry (MM/YY).');
        return;
      }
      if (cardCvv.length < 3) {
        setCardError('Please enter 3-digit CVV.');
        return;
      }
      const last4 = cleanCard.slice(-4);
      const brand = detectCardBrand(cleanCard);
      settleVendorPayable(
        settleModal.id,
        amt,
        'Card',
        undefined,
        settleNote.trim() || `${brand} •••• ${last4}`
      );
      setSettleModal(null);
      return;
    }

    // Cash
    settleVendorPayable(settleModal.id, amt, 'Cash', undefined, settleNote.trim() || undefined);
    setSettleModal(null);
  };

  const handleAddCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(custAmount) || 0;
    if (!custName.trim() || amt <= 0) return;
    const limitVal = parseFloat(custLimit);
    addCustomerUdhaar(
      custName.trim(),
      amt,
      custNote.trim() || 'Credit sale',
      custPhone.trim() || undefined,
      undefined,
      !isNaN(limitVal) && limitVal > 0 ? limitVal : undefined
    );
    setCustName('');
    setCustPhone('');
    setCustAmount('');
    setCustNote('');
    setCustLimit('');
    setShowAddCustomerModal(false);
  };

  const handleAddVendorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(vAmount) || 0;
    if (!vName.trim() || amt <= 0) return;
    recordVendorPurchase({
      vendorName: vName.trim(),
      phone: vPhone.trim() || undefined,
      upiId: vUpi.trim() || undefined,
      description: vDesc.trim() || 'Stock purchase',
      amount: amt,
      gstRate: settings.gstNumber ? vGstRate : 0,
      supplyType: vSupplyType,
      paymentMode: vPayMode,
      dueDate: vDueDate || undefined
    });
    setVName('');
    setVPhone('');
    setVUpi('');
    setVDesc('');
    setVAmount('');
    setVDueDate('');
    setVPayMode('Udhaar');
    setShowAddVendorModal(false);
  };

  const buildUpiUri = (upiId: string, name: string, amount: number, note: string) => {
    if (!upiId.trim()) return '';
    const params = new URLSearchParams({
      pa: upiId.trim(),
      pn: name,
      am: (amount > 0 ? amount : 0).toFixed(2),
      cu: 'INR',
      tn: note
    });
    return `upi://pay?${params.toString()}`;
  };

  const handleSendWhatsAppWithScanner = (entry: UdhaarEntry) => {
    const upiUri = settings.storeUpiId
      ? buildUpiUri(settings.storeUpiId, settings.storeName || 'Shop', entry.totalOutstanding, `Udhaar Payment - ${entry.customerName}`)
      : '';
    const msg = [
      `Namaste ${entry.customerName},`,
      `Payment reminder from *${settings.storeName || 'our shop'}*:`,
      `Pending Balance: *${formatINR(entry.totalOutstanding)}*`,
      settings.storeUpiId ? `Pay via UPI ID: ${settings.storeUpiId}` : '',
      upiUri ? `Instant Pay Link: ${upiUri}` : '',
      'Thank you!'
    ].filter(Boolean).join('\n');
    const cleanPhone = (entry.phone || '').replace(/\D/g, '');
    const base = cleanPhone.length >= 10 ? `https://wa.me/91${cleanPhone.slice(-10)}` : 'https://wa.me/';
    window.open(`${base}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleDownloadReminderQrPng = (entry: UdhaarEntry) => {
    const svgEl = reminderQrRef.current?.querySelector('svg');
    if (!svgEl) return;
    const svgStr = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 440;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 440, 540);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(settings.storeName || 'VaniVyapar', 220, 48);
      ctx.fillStyle = '#475569';
      ctx.font = '16px sans-serif';
      ctx.fillText(`Pay ${formatINR(entry.totalOutstanding)} (${entry.customerName})`, 220, 80);
      ctx.drawImage(img, 60, 105, 320, 320);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(settings.storeUpiId || '', 220, 470);
      ctx.fillStyle = '#64748B';
      ctx.font = '13px sans-serif';
      ctx.fillText('Scan with GPay, PhonePe, Paytm or BHIM', 220, 505);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = `Pay_QR_${entry.customerName.replace(/\s+/g, '_')}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      addToast('Payment QR image saved! Attach it in WhatsApp.', 'success');
    };
    img.src = url;
  };

  return (
    <div className="pb-28 pt-3 px-4 max-w-3xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-calm-600" />
            <span>{t('udhaar.title')}</span>
          </h2>
          <p className="text-xs text-ink-muted">{t('udhaar.subtitle')}</p>
        </div>

        <button
          data-testid={section === 'customers' ? 'add-customer-udhaar-btn' : 'add-vendor-purchase-btn'}
          onClick={() => section === 'customers' ? setShowAddCustomerModal(true) : setShowAddVendorModal(true)}
          className="px-3.5 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
        >
          <Plus className="w-4 h-4" />
          <span>{section === 'customers' ? t('udhaar.addCredit') : t('udhaar.addVendor')}</span>
        </button>
      </div>

      {/* Lena Hai / Dena Hai Split Summary */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSection('customers')}
          className={`p-4 rounded-2xl border text-left transition-all shadow-calm ${
            section === 'customers'
              ? 'bg-emerald-500/10 border-emerald-500/40'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              {t('udhaar.youGet')}
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-300 mt-1">
            {formatINR(totalCustomerGet)}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            {udhaarKhata.filter(e => e.totalOutstanding > 0).length} customers (Lena Hai)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSection('vendors')}
          className={`p-4 rounded-2xl border text-left transition-all shadow-calm ${
            section === 'vendors'
              ? 'bg-rose-500/10 border-rose-500/40'
              : 'bg-surface border-line hover:border-line-strong'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              {t('udhaar.youGive')}
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-rose-700 dark:text-rose-300 mt-1">
            {formatINR(totalVendorGive)}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            {vendorKhata.filter(v => v.totalPayable > 0).length} vendors (Dena Hai)
          </p>
        </button>
      </div>

      {/* Section Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface border border-line rounded-2xl">
        <button
          type="button"
          data-testid="khata-tab-customers"
          onClick={() => setSection('customers')}
          className={`py-2 rounded-xl text-xs font-bold transition-all ${
            section === 'customers' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {t('udhaar.customersTab')}
        </button>
        <button
          type="button"
          data-testid="khata-tab-vendors"
          onClick={() => setSection('vendors')}
          className={`py-2 rounded-xl text-xs font-bold transition-all ${
            section === 'vendors' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {t('udhaar.vendorsTab')}
        </button>
      </div>

      {/* CUSTOMERS SECTION */}
      {section === 'customers' && (
        <div className="space-y-3">
          {udhaarKhata.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-3xl bg-surface border border-dashed border-line">
              <BookOpen className="w-9 h-9 text-ink-muted mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-ink">No Customer Udhaar entries yet</p>
              <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                Bill a customer on Udhaar from Billing, or tap "Add Credit" above.
              </p>
            </div>
          ) : (
            udhaarKhata.map(entry => {
              const isSettled = entry.totalOutstanding <= 0;
              const isExpanded = expandedId === entry.id;
              const trust = computeTrustScore(entry);
              const trustBadgeClass =
                trust.tone === 'green'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : trust.tone === 'red'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
              const limitPct = entry.creditLimit && entry.creditLimit > 0
                ? Math.min(100, Math.round((entry.totalOutstanding / entry.creditLimit) * 100))
                : 0;
              const isOverLimit = Boolean(entry.creditLimit && entry.totalOutstanding > entry.creditLimit);
              const isEditingLimit = editingLimitId === entry.id;

              return (
                <div
                  key={entry.id}
                  data-testid={`customer-udhaar-card-${entry.id}`}
                  className={`rounded-2xl bg-surface border shadow-calm overflow-hidden ${
                    isSettled ? 'border-line opacity-85' : 'border-emerald-500/30'
                  }`}
                >
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle transition-colors gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm uppercase shrink-0 ${
                        isSettled ? 'bg-surface-muted text-ink-muted' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {entry.customerName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-bold text-sm text-ink truncate">{entry.customerName}</h4>
                          <span
                            data-testid={`trust-badge-${entry.id}`}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${trustBadgeClass}`}
                          >
                            {trust.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {entry.bills.length + (entry.manualCharges?.length || 0)} entries ·{' '}
                          {new Date(entry.lastUpdated).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p className={`font-extrabold font-mono text-base ${
                          isSettled ? 'text-ink-muted' : 'text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {isSettled ? 'Settled' : formatINR(entry.totalOutstanding)}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {isSettled ? '₹0 due' : 'To collect'}
                        </p>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-ink-muted" /> : <ChevronDown className="w-4 h-4 text-ink-muted" />}
                    </div>
                  </div>

                  {/* Subtle Inline Credit Limit Bar & Editor inside Customer Card */}
                  <div className="px-4 pb-3 -mt-1 space-y-1.5">
                    {isEditingLimit ? (
                      <form
                        onSubmit={e => {
                          e.preventDefault();
                          const parsed = parseFloat(editingLimitVal);
                          updateCustomerCreditLimit(entry.id, !isNaN(parsed) && parsed > 0 ? parsed : undefined);
                          setEditingLimitId(null);
                        }}
                        className="flex items-center gap-1.5 pt-1"
                        onClick={e => e.stopPropagation()}
                      >
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editingLimitVal}
                          onChange={e => setEditingLimitVal(e.target.value)}
                          placeholder="Limit in ₹ (e.g. 2000)"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                          autoFocus
                        />
                        <button type="submit" className="px-2.5 py-1.5 rounded-lg bg-calm-600 text-white text-[11px] font-bold">
                          Save
                        </button>
                        {entry.creditLimit && (
                          <button
                            type="button"
                            onClick={() => { updateCustomerCreditLimit(entry.id, undefined); setEditingLimitId(null); }}
                            className="px-2 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 text-[11px] font-bold"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingLimitId(null)}
                          className="p-1 text-ink-muted hover:text-ink"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-ink-muted font-mono">
                            {entry.creditLimit
                              ? `${formatINR(entry.totalOutstanding, false)} / ${formatINR(entry.creditLimit, false)}`
                              : 'No credit limit set'}
                          </span>
                          <button
                            type="button"
                            data-testid={`set-limit-btn-${entry.id}`}
                            onClick={e => {
                              e.stopPropagation();
                              setEditingLimitId(entry.id);
                              setEditingLimitVal(entry.creditLimit ? String(entry.creditLimit) : '2000');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-calm-600 hover:underline"
                          >
                            <Pencil className="w-3 h-3" />
                            {entry.creditLimit ? 'Edit Limit' : 'Set Limit'}
                          </button>
                        </div>
                        {entry.creditLimit && entry.creditLimit > 0 && (
                          <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isOverLimit
                                  ? 'bg-rose-500'
                                  : limitPct >= 80
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${limitPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="border-t border-line px-4 pb-4 pt-3 space-y-3 bg-surface-subtle/50">
                      <div className="space-y-1.5 max-h-52 overflow-y-auto">
                        {entry.bills.map(bill => (
                          <div key={bill.id} className="flex items-center justify-between py-1.5 border-b border-line/60 text-xs">
                            <div>
                              <p className="font-mono font-semibold text-ink">{bill.id}</p>
                              <p className="text-[11px] text-ink-muted flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {new Date(bill.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} · {bill.items.length} items
                              </p>
                            </div>
                            <span className="font-mono font-bold text-ink">{formatINR(bill.totalAmount)}</span>
                          </div>
                        ))}
                        {(entry.manualCharges || []).map(chg => (
                          <div key={chg.id} className="flex items-center justify-between py-1.5 border-b border-line/60 text-xs">
                            <div>
                              <p className="font-semibold text-ink">{chg.note}</p>
                              <p className="text-[11px] text-ink-muted">
                                {new Date(chg.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-ink">+{formatINR(chg.amount)}</span>
                          </div>
                        ))}
                        {(entry.settlements || []).map(s => (
                          <div key={s.id} className="flex items-center justify-between py-1.5 border-b border-line/60 text-xs text-emerald-700 dark:text-emerald-300">
                            <div>
                              <p className="font-semibold">Collected via {s.paymentMode}</p>
                              <p className="text-[11px] opacity-75">
                                {new Date(s.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} {s.note ? `· ${s.note}` : ''}
                              </p>
                            </div>
                            <span className="font-mono font-bold">-{formatINR(s.amount)}</span>
                          </div>
                        ))}
                      </div>

                      {!isSettled && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            data-testid={`remind-customer-${entry.id}`}
                            onClick={() => setReminderCustomer(entry)}
                            className="py-2.5 rounded-xl bg-surface border border-line hover:border-emerald-500 text-ink text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                            Remind + Scanner
                          </button>
                          <button
                            type="button"
                            data-testid={`settle-customer-${entry.id}`}
                            onClick={() => openSettleModal('customer', entry.id, entry.customerName, entry.totalOutstanding, 'Cash')}
                            className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('udhaar.collect')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VENDORS SECTION */}
      {section === 'vendors' && (
        <div className="space-y-3">
          {vendorKhata.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-3xl bg-surface border border-dashed border-line">
              <BookOpen className="w-9 h-9 text-ink-muted mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-ink">No Vendor / Supplier entries yet</p>
              <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                Record stock bought from wholesalers on Udhaar or Cash/UPI so you always remember whom to pay.
              </p>
            </div>
          ) : (
            vendorKhata.map(vendor => {
              const isSettled = vendor.totalPayable <= 0;
              const isExpanded = expandedId === vendor.id;
              return (
                <div
                  key={vendor.id}
                  className={`rounded-2xl bg-surface border shadow-calm overflow-hidden ${
                    isSettled ? 'border-line' : 'border-rose-500/30'
                  }`}
                >
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : vendor.id)}
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm uppercase ${
                        isSettled ? 'bg-surface-muted text-ink-muted' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}>
                        {vendor.vendorName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-ink">{vendor.vendorName}</h4>
                          {vendor.upiId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-muted text-ink-muted font-mono">
                              UPI saved
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {vendor.purchases.length} bill{vendor.purchases.length !== 1 ? 's' : ''} · Paid {formatINR(vendor.totalPaid)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <p className={`font-extrabold font-mono text-base ${
                          isSettled ? 'text-emerald-600' : 'text-rose-600 dark:text-rose-300'
                        }`}>
                          {isSettled ? 'Clear' : formatINR(vendor.totalPayable)}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {isSettled ? 'All paid' : 'You owe'}
                        </p>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-ink-muted" /> : <ChevronDown className="w-4 h-4 text-ink-muted" />}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-line px-4 pb-4 pt-3 space-y-3 bg-surface-subtle/50">
                      <div className="space-y-1.5 max-h-52 overflow-y-auto">
                        {vendor.purchases.map(p => (
                          <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-line/60 text-xs">
                            <div>
                              <p className="font-semibold text-ink">{p.description}</p>
                              <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
                                <span>{new Date(p.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                                <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                  p.paymentMode === 'Udhaar' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                }`}>
                                  {p.paymentMode}
                                </span>
                                {p.dueDate && (
                                  <span className="flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                                    <Clock className="w-3 h-3" /> Due {p.dueDate}
                                  </span>
                                )}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-ink">{formatINR(p.amount)}</span>
                          </div>
                        ))}
                        {vendor.settlements.map(s => (
                          <div key={s.id} className="flex items-center justify-between py-1.5 border-b border-line/60 text-xs text-emerald-700 dark:text-emerald-300">
                            <div>
                              <p className="font-semibold">Paid via {s.paymentMode}</p>
                              <p className="text-[11px] opacity-75">
                                {new Date(s.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                                {s.upiIdUsed ? ` · ${s.upiIdUsed}` : s.note ? ` · ${s.note}` : ''}
                              </p>
                            </div>
                            <span className="font-mono font-bold">-{formatINR(s.amount)}</span>
                          </div>
                        ))}
                      </div>

                      {!isSettled && (
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => openSettleModal('vendor', vendor.id, vendor.vendorName, vendor.totalPayable, 'Cash', vendor.upiId)}
                            className="py-2.5 rounded-xl bg-surface border border-line hover:border-calm-600 text-ink text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                            Cash
                          </button>
                          <button
                            type="button"
                            data-testid={`vendor-upi-pay-${vendor.id}`}
                            onClick={() => openSettleModal('vendor', vendor.id, vendor.vendorName, vendor.totalPayable, 'UPI', vendor.upiId)}
                            className="py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            UPI Scan
                          </button>
                          <button
                            type="button"
                            data-testid={`vendor-card-pay-${vendor.id}`}
                            onClick={() => openSettleModal('vendor', vendor.id, vendor.vendorName, vendor.totalPayable, 'Card', vendor.upiId)}
                            className="py-2.5 rounded-xl bg-surface border border-line hover:border-calm-600 text-ink text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-calm-600" />
                            Card
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* CUSTOMER REMINDER + EMBEDDED PAYMENT SCANNER MODAL */}
      {reminderCustomer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReminderCustomer(null)}
        >
          <div className="bg-surface border border-line rounded-3xl max-w-sm w-full p-5 shadow-calm-lg space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-ink">Send Payment Reminder</h3>
                <p className="text-xs text-ink-muted">{reminderCustomer.customerName} · {formatINR(reminderCustomer.totalOutstanding)}</p>
              </div>
              <button onClick={() => setReminderCustomer(null)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>

            {!settings.storeUpiId && (
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                  Enter Your Shop UPI ID to include Scanner QR
                </label>
                <input
                  type="text"
                  value={settings.storeUpiId}
                  onChange={e => updateSettings({ storeUpiId: e.target.value })}
                  placeholder="yourshop@ybl"
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                />
              </div>
            )}

            {settings.storeUpiId ? (
              <div ref={reminderQrRef} className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col items-center text-center space-y-2">
                <QRCodeSVG
                  value={buildUpiUri(settings.storeUpiId, settings.storeName || 'Shop', reminderCustomer.totalOutstanding, `Udhaar - ${reminderCustomer.customerName}`)}
                  size={165}
                  level="M"
                />
                <p className="text-xs font-bold text-slate-900">
                  Pay {formatINR(reminderCustomer.totalOutstanding)} to {settings.storeName}
                </p>
                <p className="text-[11px] font-mono text-slate-500">{settings.storeUpiId}</p>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-surface-subtle border border-dashed border-line text-center text-xs text-ink-muted">
                Enter your Shop UPI ID above to generate a scannable payment QR code.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!settings.storeUpiId}
                onClick={() => handleDownloadReminderQrPng(reminderCustomer)}
                className="py-2.5 rounded-xl bg-surface-subtle border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <Download className="w-3.5 h-3.5 text-calm-600" />
                Save QR PNG
              </button>
              <button
                type="button"
                onClick={() => handleSendWhatsAppWithScanner(reminderCustomer)}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp Pay Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOMER CREDIT MODAL */}
      {showAddCustomerModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAddCustomerModal(false)}
        >
          <div className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-5 shadow-calm-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-ink">Add Customer Credit (Lena Hai)</h3>
              <button onClick={() => setShowAddCustomerModal(false)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddCustomerSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={e => setCustName(e.target.value)}
                  placeholder="e.g. Suresh Patel"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={custAmount}
                    onChange={e => setCustAmount(e.target.value)}
                    placeholder="500"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Phone (WhatsApp)</label>
                  <input
                    type="tel"
                    value={custPhone}
                    onChange={e => setCustPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Note / Items</label>
                  <input
                    type="text"
                    value={custNote}
                    onChange={e => setCustNote(e.target.value)}
                    placeholder="Monthly grocery khata"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Max Credit Limit (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={custLimit}
                    onChange={e => setCustLimit(e.target.value)}
                    placeholder="e.g. 2000 (Optional)"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">
                Save Customer Credit
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADD VENDOR PURCHASE MODAL */}
      {showAddVendorModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAddVendorModal(false)}
        >
          <div className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto p-5 shadow-calm-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-ink">Record Vendor Purchase (Buying)</h3>
                <p className="text-[11px] text-ink-muted">Track goods bought on Udhaar or paid immediately</p>
              </div>
              <button onClick={() => setShowAddVendorModal(false)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAddVendorSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Vendor / Wholesaler Name *</label>
                <input
                  type="text"
                  required
                  data-testid="vendor-name-input"
                  value={vName}
                  onChange={e => setVName(e.target.value)}
                  placeholder="e.g. Patel Wholesale Agency"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    data-testid="vendor-amount-input"
                    value={vAmount}
                    onChange={e => setVAmount(e.target.value)}
                    placeholder="2500"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Vendor UPI ID</label>
                  <input
                    type="text"
                    value={vUpi}
                    onChange={e => setVUpi(e.target.value)}
                    placeholder="agency@okaxis"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Phone</label>
                  <input
                    type="tel"
                    value={vPhone}
                    onChange={e => setVPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Reminder Due Date</label>
                  <input
                    type="date"
                    value={vDueDate}
                    onChange={e => setVDueDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Items / Bill Description</label>
                <input
                  type="text"
                  value={vDesc}
                  onChange={e => setVDesc(e.target.value)}
                  placeholder="10 cartons wafers & biscuits"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                />
              </div>

              {settings.gstNumber && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-surface-subtle border border-line">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Purchase GST % (ITC)</label>
                    <select
                      value={vGstRate}
                      onChange={e => setVGstRate(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none"
                    >
                      <option value={0}>0% (No GST)</option>
                      <option value={5}>5% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={18}>18% GST</option>
                      <option value={28}>28% GST</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Vendor Location</label>
                    <select
                      value={vSupplyType}
                      onChange={e => setVSupplyType(e.target.value as 'intra' | 'inter')}
                      className="w-full px-2.5 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none"
                    >
                      <option value="intra">Same State (CGST+SGST)</option>
                      <option value="inter">Other State (IGST)</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">How did you buy?</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Udhaar', 'Cash', 'UPI', 'Card'] as const).map(mode => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setVPayMode(mode)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        vPayMode === mode
                          ? mode === 'Udhaar'
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'bg-calm-600 border-calm-600 text-white'
                          : 'bg-surface-subtle border-line text-ink-secondary'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                data-testid="save-vendor-purchase-btn"
                className="w-full py-3 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold"
              >
                Save Vendor Entry
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMER COLLECT & VENDOR PAYMENT MODAL (Cash / UPI QR & Camera / Card Details) */}
      {settleModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSettleModal(null)}
        >
          <div className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md max-h-[92vh] overflow-y-auto p-5 shadow-calm-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-ink">
                  {settleModal.kind === 'customer'
                    ? `Collect from ${settleModal.name}`
                    : `Pay Vendor: ${settleModal.name}`}
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Pending balance: {formatINR(settleModal.maxAmount)}
                </p>
              </div>
              <button onClick={() => setSettleModal(null)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleConfirmSettlement} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={settleModal.maxAmount}
                  step="any"
                  value={settleAmount}
                  onChange={e => setSettleAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-base font-mono font-bold text-ink outline-none focus:border-calm-600"
                />
              </div>

              {/* Payment Mode Tabs */}
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  Payment Mode * <span className="text-ink-muted font-normal">(Updates Cash in Hand or Bank)</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'Cash', icon: Wallet, label: 'Cash' },
                    { id: 'UPI', icon: settleModal.kind === 'vendor' ? Camera : QrCode, label: settleModal.kind === 'vendor' ? 'UPI Scan' : 'UPI QR' },
                    { id: 'Card', icon: CreditCard, label: 'Card' }
                  ] as const).map(opt => {
                    const Icon = opt.icon;
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        onClick={() => {
                          setSettlePaymentMode(opt.id);
                          if (settleModal.kind === 'vendor' && opt.id === 'UPI') {
                            setCameraActive(true);
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                          settlePaymentMode === opt.id
                            ? 'bg-calm-600 border-calm-600 text-white'
                            : 'bg-surface-subtle border-line text-ink-secondary'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CUSTOMER + UPI => Instant Store UPI QR Code Generated to Collect */}
              {settleModal.kind === 'customer' && settlePaymentMode === 'UPI' && (
                <div data-testid="customer-collect-upi-qr" className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-2.5 text-center">
                  {!settings.storeUpiId && (
                    <input
                      type="text"
                      value={settings.storeUpiId}
                      onChange={e => updateSettings({ storeUpiId: e.target.value })}
                      placeholder="Enter your Shop UPI ID (e.g. shop@ybl)"
                      className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none"
                    />
                  )}
                  {settings.storeUpiId ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="p-2.5 bg-white rounded-2xl border border-slate-200 shadow-sm">
                        <QRCodeSVG
                          value={buildUpiUri(
                            settings.storeUpiId,
                            settings.storeName || 'Shop',
                            parseFloat(settleAmount) || 0,
                            `Udhaar Collect - ${settleModal.name}`
                          )}
                          size={156}
                          level="M"
                        />
                      </div>
                      <p className="text-xs font-bold text-ink">
                        Customer scans to pay {formatINR(parseFloat(settleAmount) || 0)}
                      </p>
                      <p className="text-[11px] font-mono text-ink-muted">{settings.storeUpiId}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted">Enter your Shop UPI ID above to generate QR instantly.</p>
                  )}
                </div>
              )}

              {/* VENDOR + UPI => Camera QR Scanner + Instant Pay */}
              {settleModal.kind === 'vendor' && settlePaymentMode === 'UPI' && (
                <div data-testid="vendor-upi-camera-panel" className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-calm-600" />
                      Scan Vendor UPI QR
                    </span>
                    <button
                      type="button"
                      onClick={() => (cameraActive ? stopCamera() : setCameraActive(true))}
                      className="text-[11px] font-bold text-calm-600"
                    >
                      {cameraActive ? 'Pause Camera' : 'Open Camera'}
                    </button>
                  </div>

                  {cameraActive && (
                    <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
                      <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                      <div className="absolute inset-0 border-2 border-calm-500/60 m-6 rounded-2xl pointer-events-none" />
                      <span className="absolute bottom-2 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[10px]">
                        Point camera at vendor QR code
                      </span>
                    </div>
                  )}

                  {cameraError && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
                      {cameraError}
                    </p>
                  )}

                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                      Scanned / Vendor UPI ID *
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-calm-600 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        value={recipientUpi}
                        onChange={e => {
                          setRecipientUpi(e.target.value);
                          updateVendorUpi(settleModal.id, e.target.value);
                        }}
                        placeholder="vendor@okicici or 9876543210@ybl"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                  </div>

                  {recipientUpi.includes('@') && (parseFloat(settleAmount) || 0) > 0 && (
                    <a
                      href={buildUpiUri(recipientUpi, settleModal.name, parseFloat(settleAmount) || 0, `Vendor Payment - ${settings.storeName}`)}
                      className="w-full py-2 rounded-xl bg-calm-600/15 text-calm-700 dark:text-calm-200 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open UPI App to Pay {formatINR(parseFloat(settleAmount) || 0)}
                    </a>
                  )}
                </div>
              )}

              {/* VENDOR + CARD => Card Number, Expiry & CVV Payment Module */}
              {settleModal.kind === 'vendor' && settlePaymentMode === 'Card' && (
                <div data-testid="vendor-card-payment-module" className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-calm-600" />
                      Card Payment Details
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-calm-50 dark:bg-calm-800/40 text-calm-700 dark:text-calm-200">
                      {detectCardBrand(cardNumber)}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Card Number *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      data-testid="vendor-card-number"
                      value={cardNumber}
                      onChange={e => setCardNumber(formatCardNumber(e.target.value))}
                      placeholder="4532 •••• •••• 8910"
                      className="w-full px-3 py-2.5 rounded-xl bg-surface border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Cardholder Name</label>
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={e => setCardHolder(e.target.value)}
                      placeholder="RAMESH SHARMA"
                      className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs uppercase text-ink outline-none focus:border-calm-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Expiry (MM/YY) *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        data-testid="vendor-card-expiry"
                        value={cardExpiry}
                        onChange={e => setCardExpiry(formatExpiry(e.target.value))}
                        placeholder="08/29"
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">CVV *</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        data-testid="vendor-card-cvv"
                        value={cardCvv}
                        onChange={e => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="•••"
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                  </div>

                  {cardError && (
                    <p className="text-xs text-rose-600 font-medium">{cardError}</p>
                  )}

                  <p className="text-[10px] text-ink-muted flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Card details are used for this checkout only &amp; never stored in plain text.
                  </p>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Note (Optional)</label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={e => setSettleNote(e.target.value)}
                  placeholder="Settled at counter"
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                />
              </div>

              <button
                type="submit"
                data-testid="confirm-settlement-btn"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                {settleModal.kind === 'customer'
                  ? `Confirm ${settlePaymentMode} Received (${formatINR(parseFloat(settleAmount) || 0)})`
                  : `Pay ${formatINR(parseFloat(settleAmount) || 0)} via ${settlePaymentMode}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
