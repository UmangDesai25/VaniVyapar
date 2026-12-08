import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ShieldCheck,
  Wallet,
  QrCode,
  CreditCard,
  Landmark,
  X,
  CheckCircle2,
  Lock,
  Loader2,
  Smartphone
} from 'lucide-react';
import { GatewayPaymentMethod } from '../../types';
import { formatINR } from '../../utils/currency';

export interface GatewayOrder {
  title: string;
  subtitle?: string;
  amount: number;
  allowWallet?: boolean;
  recipient?: string;
}

interface PaymentGatewayModalProps {
  order: GatewayOrder | null;
  walletBalance: number;
  storeName?: string;
  onClose: () => void;
  onSuccess: (method: GatewayPaymentMethod, referenceId: string) => void;
}

const POPULAR_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Bank of Baroda'
];

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  order,
  walletBalance,
  storeName,
  onClose,
  onSuccess
}) => {
  const allowWallet = order?.allowWallet !== false;
  const walletCanCover = allowWallet && order ? walletBalance >= order.amount : false;

  const [method, setMethod] = useState<GatewayPaymentMethod>('UPI');
  const [upiApp, setUpiApp] = useState<'GPay' | 'PhonePe' | 'Paytm' | 'BHIM'>('GPay');
  const [upiVpa, setUpiVpa] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState(storeName || '');
  const [selectedBank, setSelectedBank] = useState(POPULAR_BANKS[0]);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'select' | 'processing' | 'done'>('select');
  const [refId, setRefId] = useState('');

  useEffect(() => {
    if (!order) return;
    setStage('select');
    setError('');
    setRefId('');
    setMethod(order.allowWallet !== false && walletBalance >= order.amount ? 'Wallet' : 'UPI');
  }, [order, walletBalance]);

  if (!order) return null;

  const gatewayUpiUri = `upi://pay?${new URLSearchParams({
    pa: 'vanivyapar.pay@okicici',
    pn: 'VaniPay Gateway',
    am: order.amount.toFixed(2),
    cu: 'INR',
    tn: order.title.slice(0, 40)
  }).toString()}`;

  const handleCardInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    setCardNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
  };

  const handleExpiryInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  const handlePayNow = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (method === 'Wallet' && walletBalance < order.amount) {
      setError(`Insufficient Wallet Balance (${formatINR(walletBalance)}). Please top up or select UPI / Card / NetBanking.`);
      return;
    }

    if (method === 'Card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12) {
        setError('Enter a valid 12–16 digit Debit/Credit card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
        setError('Enter card expiry in MM/YY format.');
        return;
      }
      if (cardCvv.replace(/\D/g, '').length < 3) {
        setError('Enter a valid 3 or 4 digit CVV.');
        return;
      }
    }

    if (method === 'UPI' && upiVpa.trim() && !upiVpa.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@okaxis) or leave blank to pay via QR / UPI App.');
      return;
    }

    const generatedRef = `VVPAY${Date.now().toString().slice(-8)}`;
    setRefId(generatedRef);
    setStage('processing');

    setTimeout(() => {
      setStage('done');
      setTimeout(() => {
        onSuccess(method, generatedRef);
      }, 650);
    }, 850);
  };

  const tabs: Array<{ id: GatewayPaymentMethod; label: string; icon: typeof Wallet; hidden?: boolean }> = [
    { id: 'Wallet', label: 'Wallet', icon: Wallet, hidden: !allowWallet },
    { id: 'UPI', label: 'UPI / QR', icon: QrCode },
    { id: 'Card', label: 'Card', icon: CreditCard },
    { id: 'NetBanking', label: 'NetBanking', icon: Landmark }
  ];

  return createPortal(
    <div
      data-testid="payment-gateway-modal"
      className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={() => stage === 'select' && onClose()}
    >
      <div
        className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl max-w-md w-full shadow-calm-lg overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Gateway Brand Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight flex items-center gap-1.5">
                <span>VaniPay Secure Gateway</span>
                <Lock className="w-3 h-3 text-emerald-400" />
              </p>
              <p className="text-[11px] text-slate-300 truncate max-w-[230px]">
                {order.title}
              </p>
            </div>
          </div>
          {stage === 'select' && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Amount Banner */}
        <div className="px-5 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Total Payable</p>
            {order.subtitle && <p className="text-xs text-ink-secondary">{order.subtitle}</p>}
          </div>
          <span className="text-2xl font-black font-mono text-ink">{formatINR(order.amount)}</span>
        </div>

        {stage === 'processing' && (
          <div className="p-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-10 h-10 text-calm-600 animate-spin" />
            <h4 className="text-base font-extrabold text-ink">Authorizing Payment via {method}...</h4>
            <p className="text-xs text-ink-muted">Securing 256-bit encrypted checkout. Please do not close.</p>
          </div>
        )}

        {stage === 'done' && (
          <div className="p-10 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-extrabold text-ink">Payment Successful!</h4>
            <p className="text-xs font-mono text-ink-muted">Txn Ref: {refId}</p>
          </div>
        )}

        {stage === 'select' && (
          <form onSubmit={handlePayNow} className="p-5 space-y-4">
            {/* Method Tabs */}
            <div className={`grid gap-1.5 ${allowWallet ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {tabs.filter(t => !t.hidden).map(tab => {
                const Icon = tab.icon;
                const active = method === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`gateway-method-${tab.id}`}
                    onClick={() => {
                      setMethod(tab.id);
                      setError('');
                    }}
                    className={`py-2.5 px-2 rounded-xl border text-center flex flex-col items-center gap-1 transition-all ${
                      active
                        ? 'bg-calm-600 text-white border-calm-600 shadow-calm'
                        : 'bg-surface-subtle text-ink-secondary border-line hover:text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-bold">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* WALLET METHOD */}
            {method === 'Wallet' && (
              <div className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-secondary">Available VaniVyapar Wallet Balance</span>
                  <span className="text-base font-extrabold font-mono text-ink">{formatINR(walletBalance)}</span>
                </div>
                {walletCanCover ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                    Instant 1-click debit · Remaining balance after pay: {formatINR(walletBalance - order.amount)}
                  </p>
                ) : (
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                    Need {formatINR(order.amount - walletBalance)} more in wallet, or switch to UPI / Card / NetBanking above.
                  </p>
                )}
              </div>
            )}

            {/* UPI METHOD */}
            {method === 'UPI' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line flex items-center gap-3.5">
                  <div className="bg-white p-1.5 rounded-xl border border-slate-200 shrink-0">
                    <QRCodeSVG value={gatewayUpiUri} size={82} level="M" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-extrabold text-ink">Scan QR with any UPI App</p>
                    <p className="text-[10px] text-ink-muted font-mono truncate">vanivyapar.pay@okicici</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(['GPay', 'PhonePe', 'Paytm', 'BHIM'] as const).map(app => (
                        <button
                          key={app}
                          type="button"
                          onClick={() => setUpiApp(app)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                            upiApp === app
                              ? 'bg-calm-600 text-white border-calm-600'
                              : 'bg-surface text-ink-secondary border-line'
                          }`}
                        >
                          {app}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                    Or enter UPI ID / VPA (Optional)
                  </label>
                  <div className="relative">
                    <Smartphone className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-3" />
                    <input
                      type="text"
                      value={upiVpa}
                      onChange={e => setUpiVpa(e.target.value)}
                      placeholder={`yourname@okaxis (via ${upiApp})`}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CARD METHOD */}
            {method === 'Card' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Card Number *</label>
                  <input
                    type="text"
                    data-testid="gateway-card-number"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={e => handleCardInput(e.target.value)}
                    placeholder="4532 XXXX XXXX 1234"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Expiry (MM/YY) *</label>
                    <input
                      type="text"
                      data-testid="gateway-card-expiry"
                      inputMode="numeric"
                      value={cardExpiry}
                      onChange={e => handleExpiryInput(e.target.value)}
                      placeholder="09/29"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink-secondary mb-1">CVV *</label>
                    <input
                      type="password"
                      data-testid="gateway-card-cvv"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardCvv}
                      onChange={e => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="123"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Name on Card</label>
                  <input
                    type="text"
                    value={cardHolder}
                    onChange={e => setCardHolder(e.target.value)}
                    placeholder="Shopkeeper Name"
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
            )}

            {/* NETBANKING METHOD */}
            {method === 'NetBanking' && (
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-ink-secondary">Select Bank</label>
                <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto">
                  {POPULAR_BANKS.map(bank => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setSelectedBank(bank)}
                      className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between ${
                        selectedBank === bank
                          ? 'bg-calm-50 dark:bg-calm-800/30 border-calm-600 text-calm-700 dark:text-calm-200'
                          : 'bg-surface-subtle border-line text-ink'
                      }`}
                    >
                      <span>{bank}</span>
                      {selectedBank === bank && <CheckCircle2 className="w-4 h-4 text-calm-600" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              data-testid="gateway-confirm-pay-btn"
              disabled={method === 'Wallet' && !walletCanCover}
              className="w-full py-3.5 rounded-2xl bg-calm-600 hover:bg-calm-700 disabled:opacity-45 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-calm-md transition-all"
            >
              <Lock className="w-4 h-4" />
              <span>
                {method === 'Wallet'
                  ? `Pay ${formatINR(order.amount)} from VaniWallet`
                  : method === 'UPI'
                  ? `Verify & Pay ${formatINR(order.amount)} via ${upiApp}`
                  : method === 'Card'
                  ? `Pay ${formatINR(order.amount)} via Card`
                  : `Proceed via ${selectedBank.split('(')[0].trim()} (${formatINR(order.amount)})`}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
