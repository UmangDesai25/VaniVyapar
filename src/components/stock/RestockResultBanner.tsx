import React from 'react';
import { RestockResult } from '../../types';
import { CheckCircle2, TrendingUp, X } from 'lucide-react';
import { formatINR } from '../../utils/currency';

interface RestockResultBannerProps {
  result: RestockResult;
  onDismiss: () => void;
}

export const RestockResultBanner: React.FC<RestockResultBannerProps> = ({ result, onDismiss }) => {
  return (
    <div
      data-testid="restock-result-banner"
      className="my-3 p-4 rounded-xl bg-gradient-to-r from-obsidian-800 via-obsidian-850 to-obsidian-800 border border-emerald-500/50 shadow-lg relative animate-fade-in"
    >
      <button
        onClick={onDismiss}
        className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-white transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex items-start gap-2.5 pr-6">
        <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0 mt-0.5 border border-emerald-500/30">
          <CheckCircle2 className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-emerald-400">
              Inventory Updated (Weighted Average Cost)
            </span>
            {result.isNewItem && (
              <span className="text-[10px] bg-ember/20 text-ember px-1.5 py-0.2 rounded font-bold">
                New Product Added
              </span>
            )}
          </div>

          {/* Exact Required Output Banner */}
          <p className="text-xs font-semibold text-white leading-relaxed font-mono">
            {result.bannerMessage}
          </p>

          {/* Breakdown Pills */}
          <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-obsidian-700 text-[11px] font-mono">
            <span className="text-slate-400">
              Stock: <strong className="text-white">{result.oldStock}</strong> → <strong className="text-emerald-400">{result.newStock}</strong>
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">
              Avg Buy: <strong className="text-white">{formatINR(result.oldBuyingPrice)}</strong> → <strong className="text-emerald-400">{formatINR(result.newAvgBuyingPrice)}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
