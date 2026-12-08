import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { CATEGORY_PALETTES } from '../../utils/categoryThemes';
import { QRCodeSVG } from 'qrcode.react';
import {
  X, Share2, Download, Copy, Store, Phone, MapPin, QrCode, Crown, User
} from 'lucide-react';

export const ShopCardModal: React.FC = () => {
  const {
    isShopCardOpen,
    setShopCardOpen,
    setPackagesOpen,
    settings,
    addToast
  } = useStore();

  const qrSvgContainerRef = useRef<HTMLDivElement>(null);

  if (!isShopCardOpen) return null;

  const palette = CATEGORY_PALETTES[settings.shopCategory] || CATEGORY_PALETTES['General & Other'];
  const isMaxPlan = settings.selectedPlan === 'max';

  const upiUri = settings.storeUpiId
    ? `upi://pay?${new URLSearchParams({
        pa: settings.storeUpiId,
        pn: settings.storeName || 'VaniVyapar Store',
        cu: 'INR',
        tn: `Payment to ${settings.storeName || 'Shop'}`
      }).toString()}`
    : '';

  const shareText = [
    `*${settings.storeName}*`,
    `${settings.shopCategory}`,
    settings.ownerName ? `Owner: ${settings.ownerName}` : '',
    settings.phone ? `Call / WhatsApp: ${settings.phone}` : '',
    settings.address || settings.city || settings.pincode ? `Address: ${[settings.address, settings.city, settings.pincode].filter(Boolean).join(', ')}` : '',
    settings.offersDelivery ? `Home Delivery Available${settings.deliveryRadiusKm ? ` (${settings.deliveryRadiusKm})` : ''}` : '',
    settings.gstEnabled && settings.gstNumber ? `GSTIN: ${settings.gstNumber}` : '',
    settings.storeUpiId ? `Pay via UPI: ${settings.storeUpiId}` : '',
    'Digital Shop Card via VaniVyapar'
  ].filter(Boolean).join('\n');

  const handleWhatsAppShare = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      addToast('Shop card details copied!', 'success');
    } catch {
      addToast('Could not copy automatically', 'warning');
    }
  };

  const handleDownloadPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top category-colored header band
    ctx.fillStyle = palette.c600;
    ctx.fillRect(0, 0, canvas.width, 150);

    // Subtle accent stripe
    ctx.fillStyle = palette.c500;
    ctx.fillRect(0, 144, canvas.width, 6);

    // Header text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText((settings.storeName || 'My VaniVyapar Store').slice(0, 28), 44, 72);

    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(settings.shopCategory.toUpperCase(), 44, 112);

    // Body details
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px sans-serif';
    let y = 215;
    if (settings.ownerName) {
      ctx.fillText(`Owner: ${settings.ownerName}`, 44, y);
      y += 42;
    }
    ctx.fillStyle = '#334155';
    ctx.font = '20px sans-serif';
    if (settings.phone) {
      ctx.fillText(`Phone / WhatsApp: ${settings.phone}`, 44, y);
      y += 38;
    }
    if (settings.address || settings.city) {
      ctx.fillText(`Address: ${[settings.address, settings.city].filter(Boolean).join(', ')}`.slice(0, 42), 44, y);
      y += 38;
    }
    if (settings.gstEnabled && settings.gstNumber) {
      ctx.fillText(`GSTIN: ${settings.gstNumber}`, 44, y);
      y += 38;
    }
    if (settings.storeUpiId) {
      ctx.fillStyle = palette.c700;
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`UPI: ${settings.storeUpiId}`, 44, 445);
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '16px sans-serif';
    ctx.fillText('Powered by VaniVyapar Digital Shop Card', 44, 485);

    // Draw QR SVG onto canvas if available
    const svgEl = qrSvgContainerRef.current?.querySelector('svg');
    if (svgEl) {
      const svgStr = new XMLSerializer().serializeToString(svgEl);
      const img = new Image();
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      img.onload = () => {
        ctx.fillStyle = palette.c50;
        ctx.fillRect(620, 185, 236, 280);
        ctx.drawImage(img, 648, 205, 180, 180);
        ctx.fillStyle = palette.c700;
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('SCAN TO PAY VIA UPI', 652, 420);
        URL.revokeObjectURL(url);
        const link = document.createElement('a');
        link.download = `${(settings.storeName || 'shop').replace(/\s+/g, '_')}_Shop_Card.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        addToast('Shop Card PNG downloaded!', 'success');
      };
      img.src = url;
      return;
    }

    const link = document.createElement('a');
    link.download = `${(settings.storeName || 'shop').replace(/\s+/g, '_')}_Shop_Card.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    addToast('Shop Card PNG downloaded!', 'success');
  };

  return createPortal(
    <div
      data-testid="shop-card-modal"
      className="fixed inset-0 z-[105] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => setShopCardOpen(false)}
    >
      <div
        className="bg-surface border border-line rounded-3xl max-w-md w-full p-5 shadow-calm-lg space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-calm-600" />
            <div>
              <h3 className="text-base font-extrabold text-ink">Digital Shop Card</h3>
              <p className="text-[11px] text-ink-muted">Included in Dukaan Max (₹99/mo)</p>
            </div>
          </div>
          <button onClick={() => setShopCardOpen(false)} className="p-1.5 rounded-xl text-ink-muted hover:text-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Shop Card (Always crisp White card + Category Color Header) */}
        <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-calm-md">
          <div className="p-5 text-white" style={{ backgroundColor: palette.c600 }}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20">
                  {settings.shopCategory}
                </span>
                <h2 className="text-xl font-extrabold mt-2 leading-tight">
                  {settings.storeName || 'My VaniVyapar Store'}
                </h2>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-2 text-xs min-w-0 flex-1">
              {settings.ownerName && (
                <p className="flex items-center gap-2 font-bold text-slate-800">
                  <User className="w-3.5 h-3.5 shrink-0" style={{ color: palette.c600 }} />
                  <span className="truncate">{settings.ownerName}</span>
                </p>
              )}
              {settings.phone && (
                <p className="flex items-center gap-2 text-slate-600 font-mono">
                  <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: palette.c600 }} />
                  <span>{settings.phone}</span>
                </p>
              )}
              {(settings.address || settings.city || settings.pincode) && (
                <p className="flex items-start gap-2 text-slate-600">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: palette.c600 }} />
                  <span>{[settings.address, settings.city, settings.pincode].filter(Boolean).join(', ')}</span>
                </p>
              )}
              {settings.gstEnabled && settings.gstNumber && (
                <p className="text-[11px] font-mono font-bold text-slate-700 pt-1">
                  GSTIN: {settings.gstNumber}
                </p>
              )}
              {settings.storeUpiId && (
                <p className="text-[11px] font-mono font-bold truncate pt-1" style={{ color: palette.c700 }}>
                  UPI: {settings.storeUpiId}
                </p>
              )}
            </div>

            {upiUri ? (
              <div
                ref={qrSvgContainerRef}
                className="p-2.5 rounded-2xl border border-slate-200 flex flex-col items-center shrink-0"
                style={{ backgroundColor: palette.c50 }}
              >
                <QRCodeSVG value={upiUri} size={88} level="M" />
                <span className="text-[9px] font-bold mt-1" style={{ color: palette.c700 }}>
                  SCAN TO PAY
                </span>
              </div>
            ) : (
              <div className="p-3 rounded-2xl border border-dashed border-slate-300 text-center w-24 shrink-0">
                <QrCode className="w-6 h-6 mx-auto text-slate-400 mb-1" />
                <span className="text-[9px] text-slate-500 block">Add UPI ID in Settings</span>
              </div>
            )}
          </div>
        </div>

        {/* Plan Gate Notice if not on ₹99 Max */}
        {!isMaxPlan && (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-xs text-ink-secondary">
                Download &amp; Share Shop Card is included in <strong>Dukaan Max (₹99/mo)</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShopCardOpen(false);
                setPackagesOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-calm-600 text-white text-[11px] font-bold shrink-0"
            >
              Upgrade ₹99
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={!isMaxPlan}
            onClick={handleDownloadPng}
            className="py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>
          <button
            type="button"
            disabled={!isMaxPlan}
            onClick={handleWhatsAppShare}
            className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            disabled={!isMaxPlan}
            onClick={handleCopyText}
            className="py-2.5 rounded-xl bg-surface-subtle border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
