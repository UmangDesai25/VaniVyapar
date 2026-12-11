import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { parseRestockCommand } from '../../utils/nlpParser';
import { getCategoryExamples } from '../../utils/categoryCatalogs';
import { Layers, CheckCircle2, AlertCircle, X, Play, RefreshCw } from 'lucide-react';

interface BulkStockModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface BulkLineResult {
  line: string;
  status: 'success' | 'error' | 'skipped';
  message: string;
}

export const BulkStockModal: React.FC<BulkStockModalProps> = ({ isOpen, onClose }) => {
  const { applyRestock, deductStock, addToast, settings } = useStore();
  const sampleText = getCategoryExamples(settings.shopCategory).bulkStockSample;

  const [text, setText] = useState<string>(sampleText);
  const [results, setResults] = useState<BulkLineResult[] | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    setText(getCategoryExamples(settings.shopCategory).bulkStockSample);
    setResults(null);
  }, [settings.shopCategory, isOpen]);

  if (!isOpen) return null;

  const handleProcess = () => {
    const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (rawLines.length === 0) {
      addToast('Please enter at least one purchase or stock line', 'warning');
      return;
    }

    setIsProcessing(true);
    const lineResults: BulkLineResult[] = [];

    for (const line of rawLines) {
      try {
        const parsed = parseRestockCommand(line);
        if (parsed.type === 'restock') {
          const res = applyRestock(parsed.productName, parsed.qty, parsed.totalCost);
          lineResults.push({ line, status: 'success', message: res.bannerMessage });
        } else if (parsed.type === 'deduct') {
          const res = deductStock(parsed.productName, parsed.qty, false);
          lineResults.push({ line, status: res.success ? 'success' : 'error', message: res.message });
        } else if (parsed.type === 'damage') {
          const res = deductStock(parsed.productName, parsed.qty, true);
          lineResults.push({ line, status: res.success ? 'success' : 'error', message: res.message });
        } else {
          lineResults.push({ line, status: 'error', message: 'Unrecognized purchase syntax' });
        }
      } catch (err: any) {
        lineResults.push({ line, status: 'error', message: err.message || 'Processing failed' });
      }
    }

    setResults(lineResults);
    setIsProcessing(false);

    const successCount = lineResults.filter(r => r.status === 'success').length;
    const failedCount = lineResults.filter(r => r.status === 'error').length;
    addToast(`${successCount} processed · ${failedCount} failed`, successCount > 0 ? 'success' : 'error');
  };

  const processedCount = results ? results.filter(r => r.status === 'success').length : 0;
  const failedCount = results ? results.filter(r => r.status === 'error').length : 0;

  return (
    <div
      data-testid="bulk-stock-modal"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      <div className="bg-surface border border-line rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-calm-lg overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-ink">Bulk Stock &amp; Purchase Entry</h3>
              <p className="text-[11px] text-ink-muted">Paste supplier invoices or handwritten purchase lists</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
              Purchase List (1 command per line)
            </label>
            <textarea
              data-testid="bulk-stock-textarea"
              rows={6}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder={sampleText}
              className="w-full p-3 rounded-2xl bg-surface-subtle border border-line focus:border-calm-600 text-sm text-ink font-mono placeholder-ink-muted outline-none leading-relaxed resize-none"
            />
          </div>

          {results && (
            <div className="space-y-2 pt-2 border-t border-line">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-ink-secondary">Execution Log</span>
                <span className="text-xs font-mono font-semibold text-calm-600">
                  {processedCount} processed · {failedCount} failed
                </span>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {results.map((r, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl text-xs font-mono border ${
                      r.status === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5 font-bold">
                      {r.status === 'success' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">"{r.line}"</span>
                    </div>
                    <p className="text-[11px] opacity-85 pl-5 leading-normal">{r.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-line bg-surface-subtle flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl bg-surface border border-line text-ink-secondary hover:text-ink text-xs font-semibold">
            Close
          </button>
          <button
            data-testid="execute-bulk-stock-button"
            disabled={isProcessing || !text.trim()}
            onClick={handleProcess}
            className="px-5 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Process List</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
