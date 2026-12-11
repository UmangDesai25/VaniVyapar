import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { ShopCategory } from '../../types';
import { CATEGORY_PALETTES, applyCategoryPalette } from '../../utils/categoryThemes';
import { getCategoryExamples } from '../../utils/categoryCatalogs';
import { inferPincodeFromAddress, lookupPincodeOnline } from '../../utils/pincodeLookup';
import {
  Store, ArrowRight, ArrowLeft, CheckCircle2, QrCode,
  FileText, MapPin, Wallet, Landmark, Phone, User
} from 'lucide-react';

const SHOP_CATEGORIES: ShopCategory[] = [
  'Kirana & Grocery',
  'Pharmacy & Medical',
  'Clothing & Apparel',
  'Electronics & Mobile',
  'Hardware & Electrical',
  'Stationery & Books',
  'Bakery & Dairy',
  'Salon & Beauty',
  'Cafe & Restaurant',
  'General & Other',
];

export const OnboardingPage: React.FC = () => {
  const { settings, authUser, completeOnboarding } = useStore();
  const [step, setStep] = useState<1 | 2>(1);

  const [storeName, setStoreName] = useState(
    settings.storeName === 'My VaniVyapar Store' ? '' : settings.storeName
  );
  const [ownerName, setOwnerName] = useState(settings.ownerName || authUser?.name || '');
  const [shopCategory, setShopCategory] = useState<ShopCategory>(settings.shopCategory || 'Kirana & Grocery');
  const [phone, setPhone] = useState(settings.phone || authUser?.phone || '');
  const [gstEnabled, setGstEnabled] = useState(settings.gstEnabled || false);
  const [gstNumber, setGstNumber] = useState(settings.gstNumber || '');
  const [gstRate, setGstRate] = useState(settings.gstRate || 5);

  const [storeUpiId, setStoreUpiId] = useState(settings.storeUpiId || '');
  const [address, setAddress] = useState(settings.address || '');
  const [city, setCity] = useState(settings.city || '');
  const [pincode, setPincode] = useState(settings.pincode || '');
  const [pincodeAutoFilled, setPincodeAutoFilled] = useState(false);
  const [openingCash, setOpeningCash] = useState(String(settings.openingCash ?? 5000));
  const [openingBank, setOpeningBank] = useState(String(settings.openingBank ?? 15000));
  const [offersDelivery, setOffersDelivery] = useState(settings.offersDelivery || false);
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(settings.deliveryRadiusKm || '');
  const [error, setError] = useState('');

  // Auto-fill Pincode (and City if empty) from typed Address
  useEffect(() => {
    const local = inferPincodeFromAddress(address, city);
    if (local) {
      setPincode(local.pincode);
      setPincodeAutoFilled(true);
      if (local.city && !city.trim()) setCity(local.city);
      return;
    }
    if (address.trim().length < 4) return;
    const timer = setTimeout(async () => {
      const online = await lookupPincodeOnline(address);
      if (online) {
        setPincode(online.pincode);
        setPincodeAutoFilled(true);
        if (online.city && !city.trim()) setCity(online.city);
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [address]);

  const handleNext = () => {
    setError('');
    if (!storeName.trim()) {
      setError('Please enter your shop name.');
      return;
    }
    setStep(2);
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!address.trim()) {
      setError('Shop address is required.');
      return;
    }
    completeOnboarding({
      storeName: storeName.trim() || 'My VaniVyapar Store',
      ownerName: ownerName.trim() || 'Merchant',
      shopCategory,
      phone: phone.trim(),
      gstEnabled,
      gstNumber: gstNumber.trim().toUpperCase(),
      gstRate: Number(gstRate) || 0,
      storeUpiId: storeUpiId.trim(),
      address: address.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      offersDelivery,
      deliveryRadiusKm: offersDelivery ? deliveryRadiusKm.trim() : '',
      openingCash: Math.max(0, parseFloat(openingCash) || 0),
      openingBank: Math.max(0, parseFloat(openingBank) || 0)
    });
  };

  const handleSkipSetup = () => {
    const cleanSample = getCategoryExamples(shopCategory).shopPlaceholder.replace(/^e\.g\.\s*/i, '');
    completeOnboarding({
      storeName: storeName.trim() || cleanSample,
      ownerName: ownerName.trim() || authUser?.name || 'Merchant',
      shopCategory,
      phone: phone.trim() || '9876543210'
    });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-lg mx-auto">
        {/* Progress Header */}
        <div className="flex items-center justify-between mb-6 px-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-calm-600 text-white flex items-center justify-center shadow-calm">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-ink">Set Up Your Shop</h1>
              <p className="text-xs text-ink-muted">Step {step} of 2 — Customizes invoices, GST &amp; UPI QR</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="onboarding-skip-button"
            onClick={handleSkipSetup}
            className="text-xs font-semibold text-ink-muted hover:text-calm-600 transition-colors"
          >
            Skip for now
          </button>
        </div>

        {/* Step Bar */}
        <div className="grid grid-cols-2 gap-2 mb-6">
          <div className="h-1.5 rounded-full bg-calm-600" />
          <div className={`h-1.5 rounded-full transition-colors ${step === 2 ? 'bg-calm-600' : 'bg-line'}`} />
        </div>

        <form onSubmit={handleFinish} className="bg-surface border border-line rounded-3xl p-6 shadow-calm-lg">
          {step === 1 ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  Shop / Business Name *
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    data-testid="onboarding-shop-name"
                    value={storeName}
                    onChange={e => setStoreName(e.target.value)}
                    placeholder={getCategoryExamples(shopCategory).shopPlaceholder}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                    Owner Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={ownerName}
                      onChange={e => setOwnerName(e.target.value)}
                      placeholder="Ramesh Bhai"
                      className="w-full pl-10 pr-3 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                    Business WhatsApp / Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full pl-10 pr-3 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
              </div>

              {/* Shop Category */}
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-2">
                  Shop Category <span className="text-ink-muted font-normal">(Locked after setup — sets stock, GST &amp; theme)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SHOP_CATEGORIES.map(cat => {
                    const pal = CATEGORY_PALETTES[cat];
                    const selected = shopCategory === cat;
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => {
                          setShopCategory(cat);
                          applyCategoryPalette(cat);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-all flex items-center gap-2 ${
                          selected
                            ? 'bg-calm-50 dark:bg-calm-800/30 border-calm-600 text-calm-700 dark:text-calm-200'
                            : 'bg-surface-subtle border-line text-ink-secondary hover:border-line-strong'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: pal.c600 }}
                        />
                        <span className="truncate">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GST Registration */}
              <div className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-calm-600" />
                    <div>
                      <p className="text-xs font-bold text-ink">GST Billing</p>
                      <p className="text-[11px] text-ink-muted">Enable if you have a GSTIN number</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGstEnabled(!gstEnabled)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      gstEnabled ? 'bg-calm-600' : 'bg-line-strong'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        gstEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {gstEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-line">
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        GSTIN Number
                      </label>
                      <input
                        type="text"
                        maxLength={15}
                        value={gstNumber}
                        onChange={e => setGstNumber(e.target.value.toUpperCase())}
                        placeholder="24AABCU9603R1ZM"
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs font-mono uppercase text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Default GST %
                      </label>
                      <select
                        value={gstRate}
                        onChange={e => setGstRate(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                      >
                        <option value={0}>0% (Exempt)</option>
                        <option value={5}>5% GST</option>
                        <option value={12}>12% GST</option>
                        <option value={18}>18% GST</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <p className="text-xs text-rose-600 font-medium bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="button"
                data-testid="onboarding-next-button"
                onClick={handleNext}
                className="w-full py-3.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-calm-md transition-all"
              >
                <span>Next: UPI, Address &amp; Cashbook</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* UPI ID */}
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  Shop UPI ID <span className="text-ink-muted font-normal">(For instant QR on bills)</span>
                </label>
                <div className="relative">
                  <QrCode className="w-4 h-4 text-calm-600 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    data-testid="onboarding-upi-input"
                    value={storeUpiId}
                    onChange={e => setStoreUpiId(e.target.value)}
                    placeholder="yourshop@okicici  or  9876543210@ybl"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>

              {/* Required Address + Auto-Filled Pincode & City */}
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                    Shop Address * <span className="text-ink-muted font-normal">(Auto-fills Pincode)</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-ink-muted absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      data-testid="onboarding-address-input"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      placeholder="12 Main Market, Navrangpura, Ahmedabad"
                      className="w-full pl-10 pr-3 py-3 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder="Ahmedabad"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-ink-secondary">Pincode</label>
                      {pincodeAutoFilled && (
                        <span className="text-[10px] font-bold text-emerald-600">Auto-filled</span>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      inputMode="numeric"
                      data-testid="onboarding-pincode-input"
                      value={pincode}
                      onChange={e => { setPincode(e.target.value.replace(/\D/g, '').slice(0, 6)); setPincodeAutoFilled(false); }}
                      placeholder="380009"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <p className="text-xs text-rose-600 font-medium bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              {/* Opening Cash & Bank Balances */}
              <div className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-3">
                <p className="text-xs font-bold text-ink">Starting Cash &amp; Bank Balances</p>
                <p className="text-[11px] text-ink-muted -mt-2">
                  Helps calculate accurate Cash in Hand, Bank Balance, and Assets from day one.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1 mb-1">
                      <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                      Cash in Galla (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={openingCash}
                      onChange={e => setOpeningCash(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-surface border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1 mb-1">
                      <Landmark className="w-3.5 h-3.5 text-calm-600" />
                      Bank Balance (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={openingBank}
                      onChange={e => setOpeningBank(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-surface border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Home Delivery Question */}
              <div className="p-4 rounded-2xl bg-surface-subtle border border-line space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-ink">Do you do home delivery? (Optional)</p>
                    <p className="text-[11px] text-ink-muted">Only enabled if you deliver orders to customers</p>
                  </div>
                  <div className="flex items-center gap-1 bg-surface p-0.5 rounded-xl border border-line text-xs">
                    <button
                      type="button"
                      onClick={() => setOffersDelivery(false)}
                      className={`px-3 py-1 rounded-lg font-bold ${!offersDelivery ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => setOffersDelivery(true)}
                      className={`px-3 py-1 rounded-lg font-bold ${offersDelivery ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
                    >
                      Yes
                    </button>
                  </div>
                </div>
                {offersDelivery && (
                  <input
                    type="text"
                    value={deliveryRadiusKm}
                    onChange={e => setDeliveryRadiusKm(e.target.value)}
                    placeholder="Delivery area / radius (e.g. Up to 3 km, Free above ₹300)"
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                )}
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-3.5 rounded-xl bg-surface-muted text-ink-secondary hover:text-ink text-xs font-bold flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="submit"
                  data-testid="onboarding-complete-button"
                  className="flex-1 py-3.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-calm-md transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete Setup &amp; Open Shop</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
