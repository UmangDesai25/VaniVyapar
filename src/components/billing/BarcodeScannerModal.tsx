import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScanBarcode, Camera, X, CheckCircle2, Keyboard, Sparkles } from 'lucide-react';
import { Product } from '../../types';
import { formatINR } from '../../utils/currency';
import { normalizeTagLookup } from '../../utils/tagUtils';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  catalog: Product[];
  mode?: 'billing' | 'register' | 'lookup';
  onClose: () => void;
  onBarcodeDetected: (barcode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  catalog,
  mode = 'billing',
  onClose,
  onBarcodeDetected
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setLastScanned(null);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let detector: any = null;
    let cooldown = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser. Use a USB scanner or type/tap a barcode below.');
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
          await videoRef.current.play();
        }
        setCameraActive(true);
        setCameraError(null);

        const BD = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
        if (BD) {
          detector = new BD({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code']
          });
          const tick = async () => {
            if (cancelled || !videoRef.current || !detector) return;
            try {
              if (videoRef.current.readyState >= 2 && !cooldown) {
                const codes = await detector.detect(videoRef.current);
                if (Array.isArray(codes) && codes.length > 0 && codes[0].rawValue) {
                  cooldown = true;
                  const val = String(codes[0].rawValue).trim();
                  playScanBeep();
                  setLastScanned(val);
                  onBarcodeDetected(val);
                  setTimeout(() => { cooldown = false; }, 1200);
                }
              }
            } catch {
              // ignore per-frame detector glitches
            }
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        } else {
          setCameraError('Live camera feed active. Automatic BarcodeDetector API is unavailable in this browser — scan via USB/Bluetooth scanner or test barcodes below.');
        }
      } catch {
        setCameraError('Camera permission denied or no webcam found. You can scan with a USB scanner, type a barcode, or tap a product below.');
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [isOpen]);

  const playScanBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // ignore audio context block
    }
  };

  if (!isOpen) return null;

  const sampleBarcodedItems = catalog.filter(p => Boolean(p.barcode || p.tagId)).slice(0, 6);
  const cleanedManual = manualCode.trim();
  const normalizedManualTag = cleanedManual ? normalizeTagLookup(cleanedManual) : '';
  const liveMatch = cleanedManual
    ? catalog.find(
        p =>
          (p.barcode && p.barcode.toLowerCase() === cleanedManual.toLowerCase()) ||
          (p.tagId && normalizeTagLookup(p.tagId) === normalizedManualTag)
      )
    : undefined;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanedManual) return;
    playScanBeep();
    setLastScanned(cleanedManual);
    onBarcodeDetected(cleanedManual);
    setManualCode('');
  };

  return createPortal(
    <div
      data-testid="barcode-scanner-modal"
      className="fixed inset-0 z-[110] bg-slate-900/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 shadow-calm-lg space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-calm-600/10 text-calm-600">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">
                {mode === 'register'
                  ? 'Scan Barcode to Register Item'
                  : mode === 'lookup'
                  ? 'Scan Barcode / Tag Lookup'
                  : 'Barcode & Tag Scanner'}
              </h3>
              <p className="text-[11px] text-ink-muted">
                {mode === 'register'
                  ? 'Scan product barcode with camera or USB HID scanner'
                  : 'Scan EAN/UPC barcode or type unique Tag ID (e.g. RAY1)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 h-48 flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-20'}`}
          />
          {cameraActive && (
            <div className="absolute inset-6 border-2 border-emerald-400/70 rounded-xl pointer-events-none flex items-center justify-center">
              <div className="w-full h-0.5 bg-emerald-400 animate-pulse" />
            </div>
          )}
          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 text-slate-300">
              <Camera className="w-7 h-7 text-slate-400 mb-2" />
              <p className="text-xs font-semibold">Camera Preview Unavailable</p>
            </div>
          )}
        </div>

        {cameraError && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
            {cameraError}
          </p>
        )}

        {lastScanned && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Last Scanned: <span className="font-mono">{lastScanned}</span></span>
          </div>
        )}

        {/* Manual / Hardware HID Barcode or Tag Entry */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Keyboard className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="text"
                data-testid="manual-barcode-input"
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                placeholder={
                  mode === 'register'
                    ? 'Scan or type EAN barcode (e.g. 8906010501129)'
                    : 'Scan barcode or enter Tag ID (e.g. RAY1)'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold disabled:opacity-45"
            >
              {mode === 'register' ? 'Capture' : mode === 'lookup' ? 'Find' : 'Add'}
            </button>
          </div>
          {liveMatch && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span className="truncate">
                Detected: <strong>{liveMatch.name}</strong>
                {liveMatch.brand ? ` (${liveMatch.brand})` : ''}
              </span>
              {liveMatch.tagId && (
                <span className="font-mono font-bold shrink-0">[{liveMatch.tagId}]</span>
              )}
            </div>
          )}
        </form>

        {/* Quick Sample Barcodes / Tags */}
        {mode !== 'register' && sampleBarcodedItems.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-calm-600" />
              Quick Tap to Test Scan / Tag Lookup
            </p>
            <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
              {sampleBarcodedItems.map(item => {
                const scanValue = item.barcode || item.tagId;
                if (!scanValue) return null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playScanBeep();
                      setLastScanned(scanValue);
                      onBarcodeDetected(scanValue);
                    }}
                    className="p-2 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-left transition-colors"
                  >
                    <p className="text-[11px] font-bold text-ink truncate">
                      {item.name}
                      {item.brand ? ` (${item.brand})` : ''}
                    </p>
                    <p className="text-[10px] font-mono text-ink-muted truncate">
                      {item.tagId ? `${item.tagId} · ` : ''}{item.barcode || 'No EAN'} · {formatINR(item.sellingPrice, false)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
