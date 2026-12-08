import React from 'react';
import { Play } from 'lucide-react';

interface DemoChipsProps {
  chips: string[];
  onSelectChip: (text: string) => void;
  title?: string;
}

export const DemoChips: React.FC<DemoChipsProps> = ({ chips, onSelectChip, title = 'Quick Voice Examples' }) => {
  return (
    <div className="w-full my-2.5">
      <div className="flex items-center justify-between px-1 mb-1.5">
        <span className="text-[11px] font-semibold text-ink-muted flex items-center gap-1.5">
          <Play className="w-3 h-3 text-calm-600 fill-calm-600" />
          {title}
        </span>
        <span className="text-[10px] text-ink-muted">1-tap test</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar touch-pan-x">
        {chips.map((chip, idx) => (
          <button
            key={idx}
            data-testid={`demo-chip-${idx}`}
            onClick={() => onSelectChip(chip)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-surface hover:bg-surface-subtle border border-line hover:border-calm-500 text-xs text-ink-secondary hover:text-ink transition-all active:scale-95 flex items-center gap-1.5 shadow-calm whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-calm-500" />
            <span className="font-medium text-[11px]">{chip}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
