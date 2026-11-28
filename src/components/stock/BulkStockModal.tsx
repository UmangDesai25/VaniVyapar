import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { parseRestockCommand } from '../../utils/nlpParser';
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
  const { applyRestock, deductStock, addToast } = useStore();

  const [text, setText] = useState<string>(
    "Bought 15 Ballpens for 75 rupees\nBought 5 ballpens\nDamaged 2 Maggi"
  );
  const [results, setResults] = useState<BulkLineResult[] | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleProcess = () => {
    const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (rawLines.length === 0) {
      addToast('Please enter at least one purchase or stock line', 'warning');
      return;
    }

    setIsProcessing(true);
    const lineResults: BulkLineResult[] = [];

    // Sequential processing: each step executes in order
    for (const line of rawLines) {
      try {
        const parsed = parseRestockCommand(line);
        if (parsed.type === 'restock') {
          const res = applyRestock(parsed.productName, parsed.qty, parsed.totalCost);
          lineResults.push({
            line,
            status: 'success',
            message: res.bannerMessage
          });
        } else if (parsed.type === 'deduct') {
          const res = deductStock(parsed.productName, parsed.qty, false);
          lineResults.push({
            line,
            status: res.success ? 'success' : 'error',
            message: res.message
          });
        } else if (parsed.type === 'damage') {
          const res = deductStock(parsed.productName, parsed.qty, true);
          lineResults.push({
            line,
            status: res.success ? 'success' : 'error',
            message: res.message
          });
        } else {
          lineResults.push({
            line,
            status: 'error',
            message: 'Unrecognized purchase syntax'
          });
        }
      } catch (err: any) {
        lineResults.push({
          line,
          status: 'error',
          message: err.message || 'Processing failed'
        });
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
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      <div className="bg-obsidian-900 border border-obsidian-600 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-obsidian-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-ember/20 text-ember border border-ember/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-condensed font-bold text-lg text-white uppercase tracking-wide">
                Bulk Stock & Purchase Entry
              </h3>
              <p className="text-[11px] text-slate-400">
                Paste supplier invoices or handwritten purchase lists
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono uppercase">
              Purchase List (1 command per line)
            </label>
            <textarea
              data-testid="bulk-stock-textarea"
              rows={6}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Bought 15 Ballpens for 75 rupees&#10;Bought 5 ballpens&#10;Damaged 2 Maggi"
              className="w-full p-3 rounded-xl bg-obsidian-950 border border-obsidian-700 focus:border-ember text-sm text-white font-mono placeholder-slate-600 outline-none leading-relaxed resize-none shadow-inner"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Tip: Sequential dependencies work! If line 1 creates an item, line 2 immediately recognizes it.
            </p>
          </div>

          {/* Results Summary and Log */}
          {results && (
            <div className="space-y-2 pt-2 border-t border-obsidian-800">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-mono font-bold uppercase text-slate-300">
                  Batch Execution Log
                </span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-obsidian-800 border border-obsidian-700 text-ember">
                  {processedCount} processed · {failedCount} failed
                </span>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {results.map((r, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg text-xs font-mono border ${
                      r.status === 'success'
                        ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-950/20 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5 font-bold">
                      {r.status === 'success' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="truncate">"{r.line}"</span>
                    </div>
                    <p className="text-[11px] text-slate-400 pl-5 leading-normal">
                      {r.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-obsidian-700 bg-obsidian-950/60 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
          >
            Close
          </button>
          <button
            data-testid="execute-bulk-stock-button"
            disabled={isProcessing || !text.trim()}
            onClick={handleProcess}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-ember to-ember-dark hover:from-ember-light hover:to-ember text-white text-xs font-bold font-condensed uppercase tracking-wider flex items-center gap-1.5 shadow-ember-glow active:scale-95 transition-all disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Process Purchase List</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
