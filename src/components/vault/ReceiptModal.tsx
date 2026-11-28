import React, { useState } from 'react';
import { Bill } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import {
  generateWhatsAppText,
  getWhatsAppShareUrl,
  generatePlainTextReceipt,
  triggerFileDownload
} from '../../utils/receiptGen';
import {
  X, Share2, Download, Printer, FileText, Send, FileJson, QrCode, Smartphone
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ReceiptModalProps {
  bill: Bill | null;
  onClose: () => void;
}

function buildUpiUri(upiId: string, amount: number, billId: string): string {
  if (!upiId) return '';
  const params = new URLSearchParams({
    pa: upiId,
    pn: 'VaniVyapar',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Bill ${billId}`
  });
  return `upi://pay?${params.toString()}`;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ bill, onClose }) => {
  const { settings } = useStore();
  const [customerPhone, setCustomerPhone] = useState('');
  const [showQR, setShowQR] = useState(false);

  if (!bill) return null;

  const dateFormatted = new Date(bill.createdAt).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });

  const upiUri = settings.storeUpiId
    ? buildUpiUri(settings.storeUpiId, bill.totalAmount, bill.id)
    : '';

  const handleShareWhatsApp = () => {
    const url = getWhatsAppShareUrl(bill, customerPhone);
    window.open(url, '_blank');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Receipt ${bill.id}`, text: generateWhatsAppText(bill) });
      } catch (e) {
        handleShareWhatsApp();
      }
    } else {
      handleShareWhatsApp();
    }
  };

  const handleDownloadTxt = () => {
    triggerFileDownload(`${bill.id}_Receipt.txt`, generatePlainTextReceipt(bill), 'text/plain');
  };

  const handleDownloadJson = () => {
    triggerFileDownload(`${bill.id}_Bill.json`, JSON.stringify(bill, null, 2), 'application/json');
  };

  return (
    <div
      data-testid="receipt-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
    >
      <div className="bg-obsidian-900 border border-obsidian-600 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden relative my-auto">
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-obsidian-700 flex items-center justify-between bg-obsidian-950/60 no-print">
          <span className="text-xs font-mono font-bold uppercase text-slate-300 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-ember" />
            Digital Thermal Receipt
          </span>
          <button data-testid="close-receipt-modal" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Receipt Body */}
        <div className="p-5 overflow-y-auto max-h-[65vh]">
          <div id="printable-receipt" className="bg-white text-black p-5 rounded-2xl font-mono text-xs shadow-inner border border-slate-300">
            {/* Store Header */}
            <div className="text-center pb-3 border-b-2 border-dashed border-slate-300">
              <h2 className="text-lg font-black tracking-wider uppercase font-sans">
                {settings.storeName || 'VANIVYAPAR STORE'}
              </h2>
              <p className="text-[10px] text-slate-600 uppercase font-sans">Voice-First Smart Retail System</p>
              {settings.storeUpiId && (
                <p className="text-[10px] text-slate-500 mt-0.5">UPI: {settings.storeUpiId}</p>
              )}
            </div>

            {/* Bill Meta */}
            <div className="py-2.5 border-b border-slate-200 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Bill ID:</span>
                <span className="font-bold">{bill.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Date & Time:</span>
                <span>{dateFormatted}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Payment:</span>
                <span className="font-bold">{bill.paymentMode || 'Cash'}</span>
              </div>
              {bill.customerName && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Customer:</span>
                  <span className="font-bold">{bill.customerName}</span>
                </div>
              )}
            </div>

            {/* Items */}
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
                    <span className="w-1/2 font-sans font-medium truncate pr-1">{item.name}</span>
                    <span className="w-12 text-center font-bold">{item.qty}</span>
                    <span className="w-16 text-right text-slate-600">{item.sellingPrice.toFixed(2)}</span>
                    <span className="w-16 text-right font-bold">{item.subtotal.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Grand Total */}
            <div className="pt-3 border-t-2 border-dashed border-slate-300">
              <div className="flex justify-between items-center text-base font-black">
                <span>GRAND TOTAL</span>
                <span className="font-mono">{formatINR(bill.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>Total Items:</span>
                <span>{bill.items.reduce((acc, i) => acc + i.qty, 0)} units</span>
              </div>
            </div>

            {/* UPI QR Code on receipt (inline, if UPI ID configured) */}
            {upiUri && (
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col items-center gap-2">
                <p className="text-[10px] font-bold text-slate-600 uppercase">Pay via UPI</p>
                <div className="p-1.5 bg-white rounded-lg border border-slate-200 shadow-sm">
                  <QRCodeSVG value={upiUri} size={80} level="M" />
                </div>
                <p className="text-[9px] text-slate-500">{settings.storeUpiId}</p>
              </div>
            )}

            {/* Footer */}
            <div className="mt-4 pt-3 border-t border-slate-200 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                🙏 Thank You! Visit Again.
              </p>
              <p className="text-[9px] text-slate-400 mt-0.5">Powered by VaniVyapar Voice POS</p>
            </div>
          </div>

          {/* Large UPI QR (pop-up toggle for customer scan) */}
          {upiUri && (
            <div className="mt-3 no-print">
              <button
                onClick={() => setShowQR(!showQR)}
                className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 text-xs font-bold text-slate-200 rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <QrCode className="w-4 h-4 text-ember" />
                {showQR ? 'Hide UPI QR Code' : 'Show Full UPI QR Code for Payment'}
              </button>

              {showQR && (
                <div className="mt-3 p-5 bg-white rounded-2xl flex flex-col items-center gap-3 shadow-xl animate-fade-in">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Scan to Pay {formatINR(bill.totalAmount)}
                  </p>
                  <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-md">
                    <QRCodeSVG value={upiUri} size={180} level="H" includeMargin />
                  </div>
                  <p className="text-xs text-slate-600 font-mono">{settings.storeUpiId}</p>
                  <p className="text-[11px] text-slate-400 text-center">
                    Works with PhonePe, GPay, Paytm, BHIM & all UPI apps
                  </p>
                </div>
              )}
            </div>
          )}

          {/* WhatsApp Customer Input */}
          <div className="mt-4 p-3 bg-obsidian-800 rounded-xl border border-obsidian-700 no-print">
            <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">
              Customer WhatsApp Number (Optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="tel"
                value={customerPhone}
                onChange={e => setCustomerPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="flex-1 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-white font-mono outline-none focus:border-ember"
              />
              <button
                data-testid="whatsapp-direct-send-button"
                onClick={handleShareWhatsApp}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                WhatsApp
              </button>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 border-t border-obsidian-700 bg-obsidian-950/80 grid grid-cols-2 sm:grid-cols-4 gap-2 no-print">
          <button
            data-testid="receipt-share-whatsapp"
            onClick={handleNativeShare}
            className="py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>

          <button
            data-testid="receipt-print-web"
            onClick={() => window.print()}
            className="py-2 px-3 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-200 border border-obsidian-600 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
          >
            <Printer className="w-3.5 h-3.5 text-ember" />
            Print
          </button>

          <button
            data-testid="receipt-download-txt"
            onClick={handleDownloadTxt}
            className="py-2 px-3 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-200 border border-obsidian-600 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5 text-ember" />
            .txt
          </button>

          <button
            data-testid="receipt-download-json"
            onClick={handleDownloadJson}
            className="py-2 px-3 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-200 border border-obsidian-600 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
          >
            <FileJson className="w-3.5 h-3.5 text-ember" />
            .json
          </button>
        </div>
      </div>
    </div>
  );
};
