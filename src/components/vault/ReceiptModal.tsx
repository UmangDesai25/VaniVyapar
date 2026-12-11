import React, { useState } from 'react';
import { Bill } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { fromPaisa, toPaisa } from '../../utils/moneyMath';
import {
  generateWhatsAppText,
  getWhatsAppShareUrl,
  generatePlainTextReceipt,
  triggerFileDownload
} from '../../utils/receiptGen';
import {
  X, Share2, Download, Printer, FileText, Send, FileJson, QrCode
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ReceiptModalProps {
  bill: Bill | null;
  onClose: () => void;
}

function buildUpiUri(upiId: string, storeName: string, amount: number, billId: string): string {
  if (!upiId) return '';
  const params = new URLSearchParams({
    pa: upiId,
    pn: storeName || 'VaniVyapar',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Bill ${billId}`
  });
  return `upi://pay?${params.toString()}`;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ bill, onClose }) => {
  const { settings } = useStore();
  const [customerPhone, setCustomerPhone] = useState(bill?.customerPhone || '');
  const [showQR, setShowQR] = useState(false);

  if (!bill) return null;

  const dateFormatted = new Date(bill.createdAt).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });

  const upiUri = settings.storeUpiId
    ? buildUpiUri(settings.storeUpiId, settings.storeName, bill.totalAmount, bill.id)
    : '';

  const handleShareWhatsApp = () => {
    const url = getWhatsAppShareUrl(bill, customerPhone || bill.customerPhone, settings.storeName, settings.storeUpiId);
    window.open(url, '_blank');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Receipt ${bill.id}`,
          text: generateWhatsAppText(bill, settings.storeName, settings.storeUpiId)
        });
      } catch {
        handleShareWhatsApp();
      }
    } else {
      handleShareWhatsApp();
    }
  };

  const handleDownloadTxt = () => {
    triggerFileDownload(`${bill.id}_Receipt.txt`, generatePlainTextReceipt(bill, settings.storeName), 'text/plain');
  };

  const handleDownloadJson = () => {
    triggerFileDownload(`${bill.id}_Bill.json`, JSON.stringify(bill, null, 2), 'application/json');
  };

  return (
    <div
      data-testid="receipt-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
    >
      <div className="bg-surface border border-line rounded-3xl max-w-md w-full shadow-calm-lg overflow-hidden relative my-auto">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between bg-surface-subtle no-print">
          <span className="text-xs font-bold uppercase text-ink-secondary flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-calm-600" />
            Digital Thermal Receipt
          </span>
          <button data-testid="close-receipt-modal" onClick={onClose} className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto max-h-[65vh]">
          <div id="printable-receipt" className="bg-white text-black p-5 rounded-2xl font-mono text-xs border border-slate-200 shadow-sm">
            <div className="text-center pb-3 border-b-2 border-dashed border-slate-300">
              <h2 className="text-base font-black tracking-wide uppercase font-sans">
                {settings.storeName || 'VANIVYAPAR STORE'}
              </h2>
              <p className="text-[10px] text-slate-600 font-sans">{settings.shopCategory}</p>
              {(settings.address || settings.city || settings.pincode) && (
                <p className="text-[10px] text-slate-500 font-sans">
                  {[settings.address, settings.city, settings.pincode].filter(Boolean).join(', ')}
                </p>
              )}
              {settings.phone && (
                <p className="text-[10px] text-slate-500">Ph: {settings.phone}</p>
              )}
              {settings.gstEnabled && settings.gstNumber && (
                <p className="text-[10px] font-bold text-slate-700 mt-0.5">GSTIN: {settings.gstNumber}</p>
              )}
              {settings.storeUpiId && (
                <p className="text-[10px] text-slate-500 mt-0.5">UPI: {settings.storeUpiId}</p>
              )}
            </div>

            <div className="py-2.5 border-b border-slate-200 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Bill ID:</span>
                <span className="font-bold">{bill.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Date &amp; Time:</span>
                <span>{dateFormatted}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Payment:</span>
                <span className="font-bold">
                  {bill.paymentMode || 'Cash'}
                  {bill.upiPaymentStatus === 'MERCHANT_CONFIRMED' ? ' (Verified)' : ''}
                </span>
              </div>
              {bill.transactionType === 'RETURN' && (
                <div className="flex justify-between">
                  <span className="text-rose-700 font-bold">Type:</span>
                  <span className="font-bold text-rose-700">RETURN / WAPAS LIYA</span>
                </div>
              )}
              {bill.customerName && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Customer:</span>
                  <span className="font-bold">{bill.customerName}</span>
                </div>
              )}
            </div>

            <div className="py-2.5">
              <div className="flex justify-between font-bold text-[10px] text-slate-600 uppercase pb-1 border-b border-slate-200">
                <span className="w-1/2">Item</span>
                <span className="w-12 text-center">Qty</span>
                <span className="w-16 text-right">Price</span>
                <span className="w-16 text-right">Total</span>
              </div>
              <div className="divide-y divide-slate-100 py-1 space-y-1">
                {bill.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between pt-1 text-[11px]">
                    <span className="w-1/2 font-sans font-medium truncate pr-1">
                      {item.name}
                      {item.brand && <span className="text-[9px] text-slate-500 ml-1">({item.brand})</span>}
                      {item.tagId && <span className="text-[9px] font-mono text-slate-500 ml-1">[{item.tagId}]</span>}
                      {typeof item.gstRate === 'number' && item.gstRate > 0 && (
                        <span className="text-[9px] text-slate-500 ml-1">({item.gstRate}% GST)</span>
                      )}
                    </span>
                    <span className="w-12 text-center font-bold">{item.qty}</span>
                    <span className="w-16 text-right text-slate-600">{item.sellingPrice.toFixed(2)}</span>
                    <span className="w-16 text-right font-bold">{item.subtotal.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t-2 border-dashed border-slate-300 space-y-1">
              {bill.gstAmount && Math.abs(bill.gstAmount) > 0 ? (
                <>
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>Taxable Subtotal</span>
                    <span>{formatINR(bill.subtotalAmount ?? fromPaisa(toPaisa(bill.totalAmount) - toPaisa(bill.gstAmount)))}</span>
                  </div>
                  {bill.supplyType === 'inter' ? (
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>IGST</span>
                      <span>{formatINR(bill.igstAmount ?? bill.gstAmount)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>CGST</span>
                        <span>{formatINR(bill.cgstAmount ?? fromPaisa(Math.floor(toPaisa(bill.gstAmount) / 2)))}</span>
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>SGST</span>
                        <span>{formatINR(bill.sgstAmount ?? fromPaisa(toPaisa(bill.gstAmount) - Math.floor(toPaisa(bill.gstAmount) / 2)))}</span>
                      </div>
                    </>
                  )}
                </>
              ) : null}
              <div className="flex justify-between items-center text-base font-black pt-0.5">
                <span>GRAND TOTAL</span>
                <span className="font-mono">{formatINR(bill.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Total Items:</span>
                <span>{bill.items.reduce((acc, i) => acc + i.qty, 0)} units</span>
              </div>
            </div>

            {upiUri && (
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col items-center gap-1.5">
                <p className="text-[10px] font-bold text-slate-600 uppercase">Scan to Pay via UPI</p>
                <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                  <QRCodeSVG value={upiUri} size={84} level="M" />
                </div>
                <p className="text-[9px] text-slate-500">{settings.storeUpiId}</p>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-200 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Thank You! Visit Again.
              </p>
              <p className="text-[9px] text-slate-400 mt-0.5">Powered by VaniVyapar</p>
            </div>
          </div>

          {upiUri && (
            <div className="mt-3 no-print">
              <button
                onClick={() => setShowQR(!showQR)}
                className="w-full py-2.5 bg-surface-subtle hover:bg-surface-muted border border-line text-xs font-bold text-ink rounded-xl flex items-center justify-center gap-2"
              >
                <QrCode className="w-4 h-4 text-calm-600" />
                {showQR ? 'Hide Large UPI QR' : 'Show Large UPI QR for Scan'}
              </button>

              {showQR && (
                <div className="mt-3 p-5 bg-white rounded-2xl flex flex-col items-center gap-3 border border-slate-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-800 uppercase">
                    Scan to Pay {formatINR(bill.totalAmount)}
                  </p>
                  <QRCodeSVG value={upiUri} size={180} level="H" includeMargin />
                  <p className="text-xs text-slate-600 font-mono">{settings.storeUpiId}</p>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 p-3 bg-surface-subtle rounded-2xl border border-line no-print">
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Customer WhatsApp Number (Optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="tel"
                value={customerPhone}
                onChange={e => setCustomerPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="flex-1 px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink font-mono outline-none focus:border-calm-600"
              />
              <button
                data-testid="whatsapp-direct-send-button"
                onClick={handleShareWhatsApp}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                WhatsApp
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-line bg-surface-subtle grid grid-cols-2 sm:grid-cols-4 gap-2 no-print">
          <button
            data-testid="receipt-share-whatsapp"
            onClick={handleNativeShare}
            className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            data-testid="receipt-print-web"
            onClick={() => window.print()}
            className="py-2 px-3 rounded-xl bg-surface border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5 text-calm-600" />
            Print
          </button>
          <button
            data-testid="receipt-download-txt"
            onClick={handleDownloadTxt}
            className="py-2 px-3 rounded-xl bg-surface border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-calm-600" />
            .txt
          </button>
          <button
            data-testid="receipt-download-json"
            onClick={handleDownloadJson}
            className="py-2 px-3 rounded-xl bg-surface border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-calm-600" />
            .json
          </button>
        </div>
      </div>
    </div>
  );
};
