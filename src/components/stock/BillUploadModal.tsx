import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import {
  ExtractedBillLine,
  parseVendorBillText,
  recalculateLine
} from '../../utils/billFileParser';
import { getCategoryExamples } from '../../utils/categoryCatalogs';
import {
  Upload, FileText, X, CheckCircle2, Trash2, Plus, Sparkles, Image as ImageIcon
} from 'lucide-react';

interface BillUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BillUploadModal: React.FC<BillUploadModalProps> = ({ isOpen, onClose }) => {
  const { catalog, settings, applyRestock, recordVendorPurchase, addToast } = useStore();
  const categoryExamples = getCategoryExamples(settings.shopCategory);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [lines, setLines] = useState<ExtractedBillLine[]>([]);
  const [recordInKhata, setRecordInKhata] = useState<boolean>(true);
  const [vendorName, setVendorName] = useState<string>('');
  const [vendorPayMode, setVendorPayMode] = useState<'Udhaar' | 'Cash' | 'UPI' | 'Card'>('Udhaar');
  const [billAmountsIncludeGst, setBillAmountsIncludeGst] = useState<boolean>(true);

  if (!isOpen) return null;

  const extractAndSet = (content: string) => {
    setRawText(content);
    const extracted = parseVendorBillText(content, catalog);
    setLines(extracted);
    if (extracted.length > 0) {
      addToast(`Extracted ${extracted.length} items from vendor bill`, 'success');
    } else {
      addToast('No structured rows detected yet — edit or paste rows below.', 'info');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImagePreviewUrl('');

    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setImagePreviewUrl(url);
      // Try browser TextDetector OCR if available (Chrome experimental), else provide quick editable table
      const TD = (window as any).TextDetector;
      if (TD) {
        try {
          const img = new Image();
          img.src = url;
          await new Promise(res => { img.onload = res; });
          const detector = new TD();
          const blocks = await detector.detect(img);
          const ocrText = blocks.map((b: any) => b.rawValue).join('\n');
          if (ocrText.trim()) {
            extractAndSet(ocrText);
            return;
          }
        } catch {}
      }
      addToast('Bill image attached! Review/paste bill lines below or tap Load Sample.', 'info');
      return;
    }

    const text = await file.text();
    extractAndSet(text);
  };

  const handleLoadSample = () => {
    setFileName(categoryExamples.sampleInvoiceFile);
    setVendorName(prev => prev || categoryExamples.sampleVendorName);
    extractAndSet(categoryExamples.billUploadCsvSample);
  };

  const handleUpdateLine = (id: string, field: 'name' | 'qty' | 'totalCost', val: string) => {
    setLines(prev =>
      prev.map(line => {
        if (line.id !== id) return line;
        const updated: ExtractedBillLine = {
          ...line,
          [field]: field === 'name' ? val : Math.max(0, parseFloat(val) || 0)
        };
        return recalculateLine(updated, catalog);
      })
    );
  };

  const handleAddEmptyLine = () => {
    const newRow = recalculateLine(
      {
        id: `ext_${Date.now()}`,
        name: 'New Item',
        qty: 1,
        unitPrice: 10,
        totalCost: 10,
        oldStock: 0,
        newStock: 1,
        oldAvgBuyPrice: 0,
        newAvgBuyPrice: 10
      },
      catalog
    );
    setLines(prev => [...prev, newRow]);
  };

  const handleDeleteLine = (id: string) => {
    setLines(prev => prev.filter(l => l.id !== id));
  };

  const grandBillTotal = lines.reduce((acc, l) => acc + l.totalCost, 0);

  const handleApplyAllToStock = () => {
    if (lines.length === 0) return;

    let updatedCount = 0;
    lines.forEach(line => {
      if (line.name.trim() && line.qty > 0) {
        applyRestock(line.name.trim(), line.qty, line.totalCost, {
          gstInclusiveCost: billAmountsIncludeGst,
          source: 'bill_upload'
        });
        updatedCount += 1;
      }
    });

    if (recordInKhata && vendorName.trim() && grandBillTotal > 0) {
      recordVendorPurchase({
        vendorName: vendorName.trim(),
        description: `Uploaded bill (${fileName || `${updatedCount} items`})`,
        amount: grandBillTotal,
        paymentMode: vendorPayMode,
        skipGstCredit: true
      });
    }

    addToast(`Updated ${updatedCount} items & weighted average prices!`, 'success', 'Vendor Bill Applied');
    onClose();
  };

  return createPortal(
    <div
      data-testid="bill-upload-modal"
      className="fixed inset-0 z-[105] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-calm-lg overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">Upload Vendor Bill &amp; Auto-Update Stock</h3>
              <p className="text-[11px] text-ink-muted">
                Extracts item names, quantities, prices &amp; recalculates weighted average buying price
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-ink-muted hover:text-ink">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Upload Dropzone */}
          <div className="p-4 rounded-2xl bg-surface-subtle border-2 border-dashed border-line-strong text-center space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              data-testid="vendor-bill-file-input"
              accept=".csv,.txt,.json,image/*,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
              >
                <FileText className="w-4 h-4" />
                <span>Choose Vendor Bill File (.csv, .txt, .json, image)</span>
              </button>
              <button
                type="button"
                data-testid="load-sample-vendor-bill-btn"
                onClick={handleLoadSample}
                className="px-3.5 py-2.5 rounded-xl bg-surface border border-line hover:border-calm-600 text-ink text-xs font-bold flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-calm-600" />
                <span>Load Sample Bill</span>
              </button>
            </div>
            {fileName && (
              <p className="text-xs font-mono text-calm-700 dark:text-calm-200 font-semibold">
                Loaded: {fileName}
              </p>
            )}
          </div>

          {imagePreviewUrl && (
            <div className="p-3 rounded-2xl bg-surface-subtle border border-line flex items-center gap-3">
              <img src={imagePreviewUrl} alt="Vendor bill" className="w-20 h-20 object-cover rounded-xl border border-line shrink-0" />
              <div className="text-xs text-ink-secondary">
                <p className="font-bold text-ink flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-calm-600" /> Bill Photo Attached
                </p>
                <p className="mt-0.5">Paste bill text lines below or add rows directly to update stock &amp; weighted average prices.</p>
              </div>
            </div>
          )}

          {/* Optional Paste / Raw Bill Text */}
          <details className="rounded-2xl bg-surface-subtle border border-line p-3">
            <summary className="text-xs font-bold text-ink-secondary cursor-pointer">
              Paste or Edit Raw Bill Text (CSV / Invoice Lines)
            </summary>
            <textarea
              rows={4}
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              placeholder={categoryExamples.billUploadCsvPlaceholder}
              className="w-full mt-2 p-2.5 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none"
            />
            <button
              type="button"
              onClick={() => extractAndSet(rawText)}
              className="mt-2 px-3 py-1.5 rounded-xl bg-calm-600 text-white text-xs font-bold"
            >
              Re-Extract Items
            </button>
          </details>

          {/* Extracted Items Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Extracted Items ({lines.length})
              </h4>
              <button
                type="button"
                onClick={handleAddEmptyLine}
                className="text-xs font-bold text-calm-600 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="p-6 rounded-2xl bg-surface-subtle border border-dashed border-line text-center text-xs text-ink-muted">
                Upload a bill file or click "Load Sample Bill" to see automatic extraction and weighted-average cost calculation.
              </div>
            ) : (
              <div className="space-y-2">
                {lines.map(line => (
                  <div
                    key={line.id}
                    className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={line.name}
                        onChange={e => handleUpdateLine(line.id, 'name', e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-surface border border-line text-xs font-bold text-ink outline-none"
                      />
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        line.matchedProduct
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-calm-50 dark:bg-calm-800/40 text-calm-700 dark:text-calm-200'
                      }`}>
                        {line.matchedProduct ? 'Matched' : 'New SKU'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteLine(line.id)}
                        className="p-1.5 text-ink-muted hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-ink-muted block mb-0.5">Qty Added</label>
                        <input
                          type="number"
                          step="any"
                          value={line.qty}
                          onChange={e => handleUpdateLine(line.id, 'qty', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-line font-mono text-ink outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-ink-muted block mb-0.5">Total Cost (₹)</label>
                        <input
                          type="number"
                          step="any"
                          value={line.totalCost}
                          onChange={e => handleUpdateLine(line.id, 'totalCost', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-line font-mono text-ink outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-ink-muted block mb-0.5">New Avg Buy</label>
                        <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-line font-mono font-bold text-emerald-600 dark:text-emerald-400 truncate">
                          {formatINR(line.newAvgBuyPrice)}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] font-mono text-ink-muted">
                      Stock: {line.oldStock} → <strong className="text-ink">{line.newStock}</strong> · Batch Rate: {formatINR(line.unitPrice)}/unit
                      {line.matchedProduct && ` · Old Avg: ${formatINR(line.oldAvgBuyPrice)}`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* GST & Optional Vendor Khata Recording */}
          {lines.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer pb-2 border-b border-line">
                <div>
                  <span className="text-xs font-bold text-ink block">Bill costs above include GST</span>
                  <span className="text-[10px] text-ink-muted">
                    Extracts each item&apos;s GST % into GST Paid (ITC) &amp; keeps Avg Buy Price ex-GST
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={billAmountsIncludeGst}
                  onChange={e => setBillAmountsIncludeGst(e.target.checked)}
                  className="w-4 h-4 accent-calm-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold text-ink">Also log bill in Vendor Khata / Cashbook</span>
                <input
                  type="checkbox"
                  checked={recordInKhata}
                  onChange={e => setRecordInKhata(e.target.checked)}
                  className="w-4 h-4 accent-calm-600"
                />
              </label>

              {recordInKhata && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={vendorName}
                    onChange={e => setVendorName(e.target.value)}
                    placeholder="Vendor name (e.g. Patel Wholesale)"
                    className="px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none"
                  />
                  <select
                    value={vendorPayMode}
                    onChange={e => setVendorPayMode(e.target.value as any)}
                    className="px-3 py-2 rounded-xl bg-surface border border-line text-xs font-semibold text-ink outline-none"
                  >
                    <option value="Udhaar">On Udhaar (You Owe)</option>
                    <option value="Cash">Paid in Cash</option>
                    <option value="UPI">Paid via UPI</option>
                    <option value="Card">Paid via Card</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-line bg-surface-subtle flex items-center justify-between gap-3">
          <div className="text-xs">
            <span className="text-ink-muted block">Bill Total</span>
            <span className="text-base font-extrabold font-mono text-ink">{formatINR(grandBillTotal)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl bg-surface border border-line text-xs font-bold text-ink-secondary">
              Cancel
            </button>
            <button
              type="button"
              data-testid="confirm-bill-upload-stock-btn"
              disabled={lines.length === 0}
              onClick={handleApplyAllToStock}
              className="px-5 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-45"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Update Stock &amp; Avg Prices</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
