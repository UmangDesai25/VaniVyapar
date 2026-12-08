import React from 'react';
import { RestockResult } from '../../types';
import { CheckCircle2, X } from 'lucide-react';
import { formatINR } from '../../utils/currency';

interface RestockResultBannerProps {
  result: RestockResult;
  onDismiss: () => void;
}

export const RestockResultBanner: React.FC<RestockResultBannerProps> = ({ result, onDismiss }) => {
  return (
    <div
      data-testid="restock-result-banner"
      className="my-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 relative animate-fade-in"
    >
      <button
        onClick={onDismiss}
        className="absolute top-2.5 right-2.5 p-1 rounded-lg text-ink-muted hover:text-ink"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex items-start gap-2.5 pr-6">
        <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
          <CheckCircle2 className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Inventory Updated (Weighted Avg Cost)
            </span>
            {result.isNewItem && (
              <span className="text-[10px] bg-calm-600/15 text-calm-700 dark:text-calm-200 px-2 py-0.5 rounded-full font-bold">
                New Product
              </span>
            )}
          </div>

          <p className="text-xs font-semibold text-ink leading-relaxed font-mono">
            {result.bannerMessage}
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-emerald-500/20 text-[11px] font-mono text-ink-secondary">
            <span>
              Stock: <strong className="text-ink">{result.oldStock}</strong> → <strong className="text-emerald-600 dark:text-emerald-400">{result.newStock}</strong>
            </span>
            <span className="opacity-40">|</span>
            <span>
              Avg Buy: <strong className="text-ink">{formatINR(result.oldBuyingPrice)}</strong> → <strong className="text-emerald-600 dark:text-emerald-400">{formatINR(result.newAvgBuyingPrice)}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
