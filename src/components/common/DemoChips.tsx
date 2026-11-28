import React from 'react';
import { Play } from 'lucide-react';

interface DemoChipsProps {
  chips: string[];
  onSelectChip: (text: string) => void;
  title?: string;
}

export const DemoChips: React.FC<DemoChipsProps> = ({ chips, onSelectChip, title = 'Sample Voice Demo Chips' }) => {
  return (
    <div className="w-full my-2.5">
      <div className="flex items-center justify-between px-1 mb-1.5">
        <span className="text-[11px] font-condensed tracking-wider uppercase text-slate-400 font-bold flex items-center gap-1">
          <Play className="w-3 h-3 text-ember fill-ember" />
          {title}
        </span>
        <span className="text-[10px] text-slate-500 font-medium">1-tap demo test</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none no-scrollbar touch-pan-x">
        {chips.map((chip, idx) => (
          <button
            key={idx}
            data-testid={`demo-chip-${idx}`}
            onClick={() => onSelectChip(chip)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 hover:border-ember text-xs text-slate-200 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 shadow-sm group whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-ember/70 group-hover:bg-ember transition-colors" />
            <span className="font-medium text-[12px]">{chip}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
