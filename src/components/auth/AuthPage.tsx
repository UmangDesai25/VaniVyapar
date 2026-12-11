import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import {
  Smartphone, Lock, User, Mail, ArrowRight, ShieldCheck,
  Mic, BookOpen, TrendingUp, Sun, Moon, Sparkles
} from 'lucide-react';

export const AuthPage: React.FC = () => {
  const { signIn, signInWithGoogle, signUp, savedAccounts, switchAccount, settings, toggleTheme } = useStore();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [phoneOrEmail, setPhoneOrEmail] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!phoneOrEmail.trim() || phoneOrEmail.trim().length < 6) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (pin.trim().length < 4) {
        setError('Please choose a 4-digit security PIN.');
        return;
      }
      signUp(name.trim(), phoneOrEmail.trim(), email.trim() || undefined);
    } else {
      if (!phoneOrEmail.trim()) {
        setError('Please enter your mobile number or email.');
        return;
      }
      if (pin.trim().length < 4) {
        setError('Please enter your 4-digit PIN or OTP (demo: 1234).');
        return;
      }
      signIn(phoneOrEmail.trim());
    }
  };

  const handleDemoLogin = () => {
    signIn('9876543210', 'Ramesh Sharma');
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Enable Google Sign-In in Firebase Console → Authentication → Sign-in method first.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Add this domain (e.g. localhost) in Firebase Console → Authentication → Settings → Authorized domains.');
      } else {
        setError(err?.message || 'Google sign-in failed. Check internet connection or use PIN / Demo login.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-center px-4 py-8 relative">
      {/* Top Calm Theme Toggle */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 p-2.5 rounded-full bg-surface border border-line text-ink-secondary hover:text-ink shadow-calm transition-colors"
        title={settings.theme === 'dark' ? 'Switch to Calm Daylight' : 'Switch to Calm Night'}
      >
        {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-md mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-7">
          <img
            src="/logo.png"
            alt="VaniVyapar"
            className="w-24 h-24 rounded-2xl object-cover mx-auto mb-3.5 shadow-calm-md border border-line bg-white"
          />
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Vani<span className="text-calm-600">Vyapar</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Calm Voice Billing, Digital Khata &amp; Smart Accounting
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-surface border border-line rounded-3xl p-6 sm:p-7 shadow-calm-lg">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-muted rounded-2xl mb-6">
            <button
              type="button"
              data-testid="auth-tab-signin"
              onClick={() => { setMode('signin'); setError(''); }}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'signin'
                  ? 'bg-surface text-ink shadow-calm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              data-testid="auth-tab-signup"
              onClick={() => { setMode('signup'); setError(''); }}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-surface text-ink shadow-calm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  Owner Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Ramesh Sharma"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink placeholder-ink-muted outline-none focus:border-calm-600 transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                {mode === 'signup' ? 'Mobile Number' : 'Mobile Number or Email'}
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  data-testid="auth-phone-input"
                  value={phoneOrEmail}
                  onChange={e => setPhoneOrEmail(e.target.value)}
                  placeholder={mode === 'signup' ? '9876543210' : '9876543210 or merchant@shop.in'}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink placeholder-ink-muted outline-none focus:border-calm-600 transition-colors"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  Email Address <span className="text-ink-muted font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="ramesh@store.in"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink placeholder-ink-muted outline-none focus:border-calm-600 transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-ink-secondary">
                  {mode === 'signup' ? 'Set 4-Digit PIN' : '4-Digit PIN or OTP'}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setOtpSent(true); setPin('1234'); }}
                    className="text-[11px] font-semibold text-calm-600 hover:text-calm-700"
                  >
                    {otpSent ? 'OTP Filled (1234)' : 'Get Demo OTP'}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  data-testid="auth-pin-input"
                  maxLength={6}
                  inputMode="numeric"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  placeholder="••••"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm font-mono tracking-widest text-ink placeholder-ink-muted outline-none focus:border-calm-600 transition-colors"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              data-testid="auth-submit-button"
              className="w-full py-3.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-calm-md transition-all active:scale-[0.99]"
            >
              <span>{mode === 'signin' ? 'Sign In to Shop' : 'Continue to Shop Setup'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Divider & Google / Quick Demo */}
          <div className="mt-5 pt-5 border-t border-line space-y-2.5">
            <button
              type="button"
              data-testid="auth-google-button"
              disabled={googleLoading}
              onClick={handleGoogleLogin}
              className="w-full py-2.5 rounded-xl bg-surface hover:bg-surface-subtle border border-line text-ink text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.5 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z" />
              </svg>
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
            <button
              type="button"
              data-testid="auth-demo-button"
              onClick={handleDemoLogin}
              className="w-full py-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink-secondary hover:text-ink text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-calm-600" />
              <span>Quick Demo Sign In (No Password Needed)</span>
            </button>
          </div>
        </div>

          {/* Saved Shop Accounts (1-Tap Switch — preserves each shop's category & Udhaar) */}
          {savedAccounts.length > 0 && (
            <div className="mt-5 pt-4 border-t border-line space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Saved Shop Accounts (1-Tap Switch)
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {savedAccounts.map(acct => (
                  <button
                    key={acct.accountKey}
                    type="button"
                    data-testid={`auth-saved-account-${acct.accountKey}`}
                    onClick={() => switchAccount(acct.accountKey)}
                    className="w-full p-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line flex items-center justify-between gap-2 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">
                        {acct.storeName || acct.authUser.name}
                      </p>
                      <p className="text-[10px] text-ink-muted truncate">
                        {acct.authUser.email || acct.authUser.phone} · {acct.shopCategory}
                      </p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-calm-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Calm Highlights */}
        <div className="grid grid-cols-3 gap-2.5 mt-6 text-center">
          <div className="p-3 rounded-2xl bg-surface border border-line">
            <Mic className="w-4 h-4 text-calm-600 mx-auto mb-1" />
            <p className="text-[11px] font-semibold text-ink">Voice Billing</p>
            <p className="text-[10px] text-ink-muted">EN · हिं · ગુ</p>
          </div>
          <div className="p-3 rounded-2xl bg-surface border border-line">
            <BookOpen className="w-4 h-4 text-calm-600 mx-auto mb-1" />
            <p className="text-[11px] font-semibold text-ink">Dual Khata</p>
            <p className="text-[10px] text-ink-muted">Buyer &amp; Vendor</p>
          </div>
          <div className="p-3 rounded-2xl bg-surface border border-line">
            <TrendingUp className="w-4 h-4 text-calm-600 mx-auto mb-1" />
            <p className="text-[11px] font-semibold text-ink">Live P&amp;L</p>
            <p className="text-[10px] text-ink-muted">Cash &amp; Assets</p>
          </div>
        </div>

        <p className="text-[11px] text-ink-muted text-center mt-5 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-calm-600" />
          <span>Local-first encrypted storage with cloud backup</span>
        </p>
      </div>
    </div>
  );
};
