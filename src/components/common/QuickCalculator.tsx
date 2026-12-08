import React, { useState } from 'react';
import { Delete, Check } from 'lucide-react';

interface QuickCalculatorProps {
  onApplyAmount: (amount: number) => void;
  initialValue?: number;
}

export const QuickCalculator: React.FC<QuickCalculatorProps> = ({ onApplyAmount, initialValue = 0 }) => {
  const [display, setDisplay] = useState(initialValue > 0 ? String(initialValue) : '0');
  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [shouldResetDisplay, setShouldResetDisplay] = useState(false);

  const handleDigit = (digit: string) => {
    if (display === '0' || shouldResetDisplay) {
      setDisplay(digit);
      setShouldResetDisplay(false);
    } else {
      setDisplay(prev => prev + digit);
    }
  };

  const handleDot = () => {
    if (shouldResetDisplay) {
      setDisplay('0.');
      setShouldResetDisplay(false);
      return;
    }
    if (!display.includes('.')) setDisplay(prev => prev + '.');
  };

  const handleClear = () => {
    setDisplay('0');
    setPendingOp(null);
    setPrevValue(null);
    setShouldResetDisplay(false);
  };

  const handleBackspace = () => {
    setDisplay(prev => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const compute = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b !== 0 ? a / b : 0;
      default: return b;
    }
  };

  const handleOperator = (op: string) => {
    const current = parseFloat(display) || 0;
    if (prevValue !== null && pendingOp && !shouldResetDisplay) {
      const computed = compute(prevValue, current, pendingOp);
      setDisplay(String(Math.round(computed * 100) / 100));
      setPrevValue(computed);
    } else {
      setPrevValue(current);
    }
    setPendingOp(op);
    setShouldResetDisplay(true);
  };

  const handleEquals = () => {
    if (prevValue !== null && pendingOp) {
      const current = parseFloat(display) || 0;
      const computed = compute(prevValue, current, pendingOp);
      setDisplay(String(Math.round(computed * 100) / 100));
      setPrevValue(null);
      setPendingOp(null);
      setShouldResetDisplay(true);
    }
  };

  const handleUseAmount = () => {
    const amt = parseFloat(display);
    if (!isNaN(amt) && amt >= 0) onApplyAmount(amt);
  };

  return (
    <div className="bg-surface-subtle border border-line rounded-2xl p-3 max-w-xs mx-auto">
      <div className="bg-surface border border-line rounded-xl px-3 py-2 text-right mb-2.5">
        <div className="text-[10px] text-ink-muted font-mono h-3">
          {prevValue !== null ? `${prevValue} ${pendingOp || ''}` : ''}
        </div>
        <div className="text-xl font-bold font-mono text-ink tracking-wider truncate">
          ₹{display}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 text-xs font-semibold">
        <button type="button" onClick={handleClear} className="p-2.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300">C</button>
        <button type="button" onClick={handleBackspace} className="p-2.5 rounded-lg bg-surface border border-line text-ink-secondary flex items-center justify-center">
          <Delete className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => handleOperator('÷')} className="p-2.5 rounded-lg bg-surface border border-line text-calm-600 font-bold text-sm">÷</button>
        <button type="button" onClick={() => handleOperator('×')} className="p-2.5 rounded-lg bg-surface border border-line text-calm-600 font-bold text-sm">×</button>

        {['7', '8', '9'].map(d => (
          <button key={d} type="button" onClick={() => handleDigit(d)} className="p-2.5 rounded-lg bg-surface border border-line text-ink hover:bg-surface-muted">{d}</button>
        ))}
        <button type="button" onClick={() => handleOperator('-')} className="p-2.5 rounded-lg bg-surface border border-line text-calm-600 font-bold text-sm">−</button>

        {['4', '5', '6'].map(d => (
          <button key={d} type="button" onClick={() => handleDigit(d)} className="p-2.5 rounded-lg bg-surface border border-line text-ink hover:bg-surface-muted">{d}</button>
        ))}
        <button type="button" onClick={() => handleOperator('+')} className="p-2.5 rounded-lg bg-surface border border-line text-calm-600 font-bold text-sm">+</button>

        {['1', '2', '3'].map(d => (
          <button key={d} type="button" onClick={() => handleDigit(d)} className="p-2.5 rounded-lg bg-surface border border-line text-ink hover:bg-surface-muted">{d}</button>
        ))}
        <button type="button" onClick={handleEquals} className="p-2.5 rounded-lg bg-calm-600 text-white font-bold row-span-2 flex items-center justify-center text-sm">=</button>

        <button type="button" onClick={() => handleDigit('0')} className="p-2.5 rounded-lg bg-surface border border-line text-ink col-span-2">0</button>
        <button type="button" onClick={handleDot} className="p-2.5 rounded-lg bg-surface border border-line text-ink font-bold">.</button>
      </div>

      <button
        type="button"
        onClick={handleUseAmount}
        className="w-full mt-2.5 py-2 bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5"
      >
        <Check className="w-3.5 h-3.5" />
        Use This Amount (₹{display})
      </button>
    </div>
  );
};
