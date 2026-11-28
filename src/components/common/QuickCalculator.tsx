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
    if (!display.includes('.')) {
      setDisplay(prev => prev + '.');
    }
  };

  const handleClear = () => {
    setDisplay('0');
    setPendingOp(null);
    setPrevValue(null);
    setShouldResetDisplay(false);
  };

  const handleBackspace = () => {
    if (display.length <= 1) {
      setDisplay('0');
    } else {
      setDisplay(prev => prev.slice(0, -1));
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

  const compute = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b !== 0 ? a / b : 0;
      default: return b;
    }
  };

  const handleUseAmount = () => {
    const amt = parseFloat(display);
    if (!isNaN(amt) && amt >= 0) {
      onApplyAmount(amt);
    }
  };

  return (
    <div className="bg-obsidian-950 border border-obsidian-700 rounded-xl p-3 max-w-xs mx-auto shadow-inner">
      {/* Display */}
      <div className="bg-obsidian-900 border border-obsidian-600 rounded-lg px-3 py-2 text-right mb-2.5">
        <div className="text-[10px] text-slate-400 font-mono h-3">
          {prevValue !== null ? `${prevValue} ${pendingOp || ''}` : ''}
        </div>
        <div className="text-xl font-bold font-mono text-white tracking-wider truncate">
          ₹{display}
        </div>
      </div>

      {/* Keypad Grid */}
      <div className="grid grid-cols-4 gap-1.5 text-xs font-semibold">
        {/* Row 1 */}
        <button
          type="button"
          onClick={handleClear}
          className="p-2.5 rounded bg-rose-900/40 text-rose-300 hover:bg-rose-900/60 transition-colors"
        >
          C
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          className="p-2.5 rounded bg-obsidian-800 text-slate-300 hover:bg-obsidian-700 flex items-center justify-center transition-colors"
        >
          <Delete className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleOperator('÷')}
          className="p-2.5 rounded bg-obsidian-800 text-ember hover:bg-obsidian-700 transition-colors font-bold text-sm"
        >
          ÷
        </button>
        <button
          type="button"
          onClick={() => handleOperator('×')}
          className="p-2.5 rounded bg-obsidian-800 text-ember hover:bg-obsidian-700 transition-colors font-bold text-sm"
        >
          ×
        </button>

        {/* Row 2 */}
        <button type="button" onClick={() => handleDigit('7')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">7</button>
        <button type="button" onClick={() => handleDigit('8')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">8</button>
        <button type="button" onClick={() => handleDigit('9')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">9</button>
        <button
          type="button"
          onClick={() => handleOperator('-')}
          className="p-2.5 rounded bg-obsidian-800 text-ember hover:bg-obsidian-700 transition-colors font-bold text-sm"
        >
          −
        </button>

        {/* Row 3 */}
        <button type="button" onClick={() => handleDigit('4')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">4</button>
        <button type="button" onClick={() => handleDigit('5')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">5</button>
        <button type="button" onClick={() => handleDigit('6')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">6</button>
        <button
          type="button"
          onClick={() => handleOperator('+')}
          className="p-2.5 rounded bg-obsidian-800 text-ember hover:bg-obsidian-700 transition-colors font-bold text-sm"
        >
          +
        </button>

        {/* Row 4 */}
        <button type="button" onClick={() => handleDigit('1')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">1</button>
        <button type="button" onClick={() => handleDigit('2')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">2</button>
        <button type="button" onClick={() => handleDigit('3')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors">3</button>
        <button
          type="button"
          onClick={handleEquals}
          className="p-2.5 rounded bg-ember text-white font-bold hover:bg-ember-dark transition-colors row-span-2 flex items-center justify-center text-sm"
        >
          =
        </button>

        {/* Row 5 */}
        <button type="button" onClick={() => handleDigit('0')} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors col-span-2">0</button>
        <button type="button" onClick={handleDot} className="p-2.5 rounded bg-obsidian-800 text-white hover:bg-obsidian-700 transition-colors font-bold">.</button>
      </div>

      {/* Use this amount CTA */}
      <button
        type="button"
        onClick={handleUseAmount}
        className="w-full mt-2.5 py-2 bg-gradient-to-r from-ember-dark to-ember text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 hover:shadow-ember-glow transition-all active:scale-95"
      >
        <Check className="w-3.5 h-3.5" />
        Use This Amount (₹{display})
      </button>
    </div>
  );
};
