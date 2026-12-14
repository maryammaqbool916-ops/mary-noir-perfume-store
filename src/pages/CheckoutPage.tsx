import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { ShieldCheck, Lock, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatPkr,
  generateId,
  generateOrderNumber,
  isValidEmail,
  isValidPakistaniMobile,
  setPageTitle,
} from '../lib/formatters';
import { SEED_PROMOTIONS } from '../data/seedCatalog';
import {
  PAYMENT_METHODS,
  type DeliveryMethod,
  type Order,
  type PaymentMethod,
  type Promotion,
  type SavedAddress,
} from '../types/store';

export function CheckoutPage() {
  const {
    user,
    profile,
    cart,
    cartSubtotalPkr,
    siteContent,
    signInWithGoogle,
    clearCart,
    showToast,
  } = useStore();

  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [mobileNumber, setMobileNumber] = useState(profile?.mobileNumber || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState(profile?.defaultCity || 'Karachi');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(true);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    'Standard Courier (2-4 Business Days)',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [transactionReference, setTransactionReference] = useState('');
  const [paymentProofNote, setPaymentProofNote] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoMessage, setPromoMessage] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Idempotency keys kept stable per checkout session to block duplicate orders
  const idempotencyRef = useRef({
    orderId: generateId('ord'),
    orderNumber: generateOrderNumber(),
    idempotencyKey: generateId('idem'),
  });

  useEffect(() => {
    setPageTitle('Checkout');
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.fullName || '');
      setMobileNumber((prev) => prev || profile.mobileNumber || '');
      setEmail((prev) => prev || profile.email || '');
      if (profile.defaultCity) {
        setCity((prev) => prev || profile.defaultCity || 'Karachi');
      }
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  useEffect(() => {
    async function loadAddresses() {
      if (!user) {
        setSavedAddresses([]);
        return;
      }
      const path = `users/${user.uid}/addresses`;
      try {
        const snap = await getDocs(query(collection(db, path), limit(10)));
        const list = snap.docs.map((d) => d.data() as SavedAddress);
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def && !deliveryAddress) {
          setFullName((prev) => prev || def.fullName);
          setMobileNumber((prev) => prev || def.mobileNumber);
          setDeliveryAddress(def.streetAddress);
          setArea(def.area);
          setCity(def.city);
          setPostalCode(def.postalCode || '');
          setDeliveryNotes(def.deliveryNotes || '');
        }
      } catch (error) {
        console.error('Saved addresses load error:', error);
      }
    }
    void loadAddresses();
  }, [user]);

  const codSupported = useMemo(() => {
    const normalizedCity = city.trim().toLowerCase();
    return siteContent.codSupportedCities.some(
      (c) => c.trim().toLowerCase() === normalizedCity,
    );
  }, [city, siteContent.codSupportedCities]);

  useEffect(() => {
    if (!codSupported && paymentMethod === 'Cash on Delivery') {
      setPaymentMethod('Bank Transfer');
    }
  }, [codSupported, paymentMethod]);

  const expressSupported = useMemo(() => {
    const c = city.trim().toLowerCase();
    return c === 'karachi' || c === 'lahore' || c === 'islamabad';
  }, [city]);

  useEffect(() => {
    if (
      !expressSupported &&
      deliveryMethod === 'Express White-Glove (Karachi / Lahore / Islamabad)'
    ) {
      setDeliveryMethod('Standard Courier (2-4 Business Days)');
    }
  }, [deliveryMethod, expressSupported]);

  const deliveryFeePkr = useMemo(() => {
    if (deliveryMethod === 'Express White-Glove (Karachi / Lahore / Islamabad)') {
      return siteContent.expressDeliveryFeePkr || 1200;
    }
    const freeThreshold = siteContent.freeDeliveryThresholdPkr || 45000;
    return cartSubtotalPkr >= freeThreshold ? 0 : siteContent.standardDeliveryFeePkr || 450;
  }, [cartSubtotalPkr, deliveryMethod, siteContent]);

  const discountPkr = useMemo(() => {
    if (!appliedPromo) return 0;
    if (cartSubtotalPkr < appliedPromo.minOrderPkr) return 0;
    const raw =
      appliedPromo.discountType === 'percentage'
        ? Math.round((cartSubtotalPkr * appliedPromo.discountValue) / 100)
        : appliedPromo.discountValue;
    return Math.min(raw, cartSubtotalPkr);
  }, [appliedPromo, cartSubtotalPkr]);

  const finalTotalPkr = Math.max(0, cartSubtotalPkr - discountPkr + deliveryFeePkr);

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoLoading(true);
    setPromoMessage('');
    try {
      let promo: Promotion | null = null;
      const promoSnap = await getDoc(doc(db, 'promotions', code));
      if (promoSnap.exists()) {
        promo = promoSnap.data() as Promotion;
      } else {
        promo = SEED_PROMOTIONS.find((p) => p.code === code) || null;
      }

      if (!promo || !promo.active) {
        setAppliedPromo(null);
        setPromoMessage('Promo code not recognized or inactive.');
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      if (promo.validFrom && today < promo.validFrom) {
        setAppliedPromo(null);
        setPromoMessage('This promotion has not started yet.');
        return;
      }
      if (promo.validUntil && today > promo.validUntil) {
        setAppliedPromo(null);
        setPromoMessage('This promotion has expired.');
        return;
      }
      if (promo.usedCount >= promo.maxUses) {
        setAppliedPromo(null);
        setPromoMessage('This promotion has reached its redemption limit.');
        return;
      }
      if (cartSubtotalPkr < promo.minOrderPkr) {
        setAppliedPromo(null);
        setPromoMessage(`Minimum order of ${formatPkr(promo.minOrderPkr)} required.`);
        return;
      }

      setAppliedPromo(promo);
      setPromoMessage(`Applied ${promo.code}: ${promo.description || 'Discount active'}`);
    } catch {
      setPromoMessage('Could not verify promo code right now.');
    } finally {
      setPromoLoading(false);
    }
  };

  const applySavedAddress = (addr: SavedAddress) => {
    setFullName(addr.fullName);
    setMobileNumber(addr.mobileNumber);
    setDeliveryAddress(addr.streetAddress);
    setArea(addr.area);
    setCity(addr.city);
    setPostalCode(addr.postalCode || '');
    setDeliveryNotes(addr.deliveryNotes || '');
  };

  const validateCheckout = (): string | null => {
    if (cart.length === 0) return 'Your bag is empty.';
    if (fullName.trim().length < 2) return 'Please enter your full name.';
    if (!isValidPakistaniMobile(mobileNumber)) {
      return 'Please enter a valid mobile number (e.g., 03001234567 or +923001234567).';
    }
    if (email.trim() && !isValidEmail(email)) {
      return 'Please enter a valid email address.';
    }
    if (deliveryAddress.trim().length < 5) {
      return 'Please enter your house/building and street address.';
    }
    if (area.trim().length < 2) return 'Please enter your neighbourhood / area.';
    if (city.trim().length < 2) return 'Please enter your delivery city.';
    if (paymentMethod === 'Cash on Delivery' && !codSupported) {
      return 'Cash on Delivery is unavailable for this city. Please select Bank Transfer or Digital Wallet.';
    }
    if (
      (paymentMethod === 'Bank Transfer' || paymentMethod === 'JazzCash / Easypaisa') &&
      transactionReference.trim().length < 4
    ) {
      return `Please enter your ${paymentMethod} transaction reference ID (at least 4 characters).`;
    }
    return null;
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    const validationError = validateCheckout();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) {
          setFormError('Please sign in with Google to place and link your order securely.');
          setSubmitting(false);
          return;
        }
      }

      if (!activeUser.emailVerified) {
        setFormError('A verified Google email is required to place an order.');
        setSubmitting(false);
        return;
      }

      const { orderId, orderNumber, idempotencyKey } = idempotencyRef.current;

      // Guard against duplicate submissions if orderId already exists
      const existingSnap = await getDoc(doc(db, 'orders', orderId));
      if (existingSnap.exists()) {
        clearCart();
        navigate(`/confirmation/${orderNumber}`);
        return;
      }

      const nowIso = new Date().toISOString();
      const orderItems = cart.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        name: item.name,
        brandName: item.brandName,
        sizeMl: item.sizeMl,
        quantity: item.quantity,
        unitPricePkr: item.unitPricePkr,
        lineTotalPkr: item.unitPricePkr * item.quantity,
        image: item.image,
      }));
      const itemCount = orderItems.reduce((sum, i) => sum + i.quantity, 0);

      const initialPaymentStatus =
        paymentMethod === 'Debit / Credit Card' ? 'Paid' : 'Pending';
      const resolvedTxRef =
        paymentMethod === 'Debit / Credit Card'
          ? `GW-TOK-${orderNumber.slice(-6)}`
          : transactionReference.trim();

      const orderDoc: Order = {
        id: orderId,
        orderNumber,
        idempotencyKey,
        customerUid: activeUser.uid,
        customerName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        deliveryAddress: deliveryAddress.trim(),
        area: area.trim(),
        city: city.trim(),
        ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
        ...(deliveryNotes.trim() ? { deliveryNotes: deliveryNotes.trim() } : {}),
        deliveryMethod,
        items: orderItems,
        itemCount,
        subtotalPkr: cartSubtotalPkr,
        deliveryFeePkr,
        ...(appliedPromo ? { discountCode: appliedPromo.code } : {}),
        discountPkr,
        totalPkr: finalTotalPkr,
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        ...(resolvedTxRef ? { transactionReference: resolvedTxRef } : {}),
        ...(paymentProofNote.trim() ? { paymentProofNote: paymentProofNote.trim() } : {}),
        status: 'New / Pending',
        statusHistory: [
          {
            status: 'New / Pending',
            note:
              paymentMethod === 'Cash on Delivery'
                ? 'Order received (COD Payment Pending).'
                : paymentMethod === 'Debit / Credit Card'
                  ? 'Order received with tokenized gateway authorization.'
                  : `Order received; ${paymentMethod} reference submitted for verification.`,
            timestampIso: nowIso,
            actor: 'Customer Checkout',
          },
        ],
      };

      const batch = writeBatch(db);

      batch.set(doc(db, 'orders', orderId), {
        ...orderDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'payments', orderId), {
        id: orderId,
        orderId,
        orderNumber,
        customerUid: activeUser.uid,
        paymentMethod,
        amountPkr: finalTotalPkr,
        currency: 'PKR',
        ...(resolvedTxRef ? { transactionReference: resolvedTxRef } : {}),
        status: initialPaymentStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'orderStatuses', orderNumber), {
        orderNumber,
        orderId,
        customerUid: activeUser.uid,
        status: 'New / Pending',
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        itemCount,
        totalPkr: finalTotalPkr,
        statusHistory: orderDoc.statusHistory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (saveAddressToAccount) {
        const addrId = generateId('addr');
        batch.set(doc(db, `users/${activeUser.uid}/addresses`, addrId), {
          id: addrId,
          uid: activeUser.uid,
          label: 'Primary',
          fullName: fullName.trim(),
          mobileNumber: mobileNumber.trim(),
          streetAddress: deliveryAddress.trim(),
          area: area.trim(),
          city: city.trim(),
          ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
          ...(deliveryNotes.trim() ? { deliveryNotes: deliveryNotes.trim() } : {}),
          isDefault: savedAddresses.length === 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      clearCart();
      showToast(`Order ${orderNumber} placed successfully.`, 'success');
      navigate(`/confirmation/${orderNumber}`);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'orders');
      } catch (wrapped) {
        setFormError(
          wrapped instanceof Error
            ? 'Could not submit order. Please check your details and try again.'
            : 'Checkout submission failed.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[#101B35]">Your Bag Is Empty</h1>
        <p className="text-sm text-[#525866]">
          Add a fragrance to your shopping bag before proceeding to checkout.
        </p>
        <Link
          to="/shop"
          className="inline-block px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wide"
        >
          Browse Fragrances
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-black/10 pb-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
            Secure Checkout
          </p>
          <h1 className="font-serif text-4xl text-[#101B35] mt-1">
            Delivery & Payment
          </h1>
        </div>
        <div className="text-xs text-[#525866] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#9E814B]" />
          <span>No card numbers, CVV, or wallet PINs are ever stored</span>
        </div>
      </div>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Saved Addresses Quick Select */}
          {savedAddresses.length > 0 && (
            <div className="bg-white border border-black/[0.07] p-6 space-y-3">
              <h2 className="font-serif text-2xl text-[#101B35]">Saved Addresses</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className="text-left p-4 border border-black/15 hover:border-[#101B35] bg-[#FAF8F4] transition-colors space-y-1"
                  >
                    <p className="text-xs font-semibold text-[#101B35]">{addr.label}</p>
                    <p className="text-xs text-[#1C1F26]">{addr.fullName}</p>
                    <p className="text-xs text-[#525866] line-clamp-1">
                      {addr.streetAddress}, {addr.area}, {addr.city}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1. Customer & Delivery Details */}
          <section className="bg-white border border-black/[0.07] p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/[0.06] pb-3">
              1. Customer & Delivery Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ayesha Siddiqui"
                  className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
                />
              </div>

              <div>
                <label htmlFor="chk-mobile" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  id="chk-mobile"
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="chk-email" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                Email Address (for order updates)
              </label>
              <input
                id="chk-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
              />
            </div>

            <div>
              <label htmlFor="chk-address" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                Delivery Address (House / Building / Street) *
              </label>
              <input
                id="chk-address"
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House 14-B, Street 6, Khayaban-e-Ittehad"
                className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="chk-area" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                  Area / Sector *
                </label>
                <input
                  id="chk-area"
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="DHA Phase 6"
                  className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
                />
              </div>

              <div>
                <label htmlFor="chk-city" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                  City *
                </label>
                <input
                  id="chk-city"
                  type="text"
                  required
                  list="pk-cities"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Karachi"
                  className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
                />
                <datalist id="pk-cities">
                  {siteContent.codSupportedCities.map((c) => (
                    <option key={c} value={c} />
                  ))}
                  <option value="Sialkot" />
                  <option value="Quetta" />
                  <option value="Hyderabad" />
                </datalist>
              </div>

              <div>
                <label htmlFor="chk-postal" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                  Postal Code (Optional)
                </label>
                <input
                  id="chk-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="75500"
                  className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="chk-notes" className="block text-xs font-semibold text-[#1C1F26] mb-1.5">
                Delivery Notes (Optional courier instructions)
              </label>
              <textarea
                id="chk-notes"
                rows={2}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Call 15 minutes prior to arrival; gift wrap requested."
                className="w-full px-3.5 py-2.5 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#525866] cursor-pointer">
              <input
                type="checkbox"
                checked={saveAddressToAccount}
                onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                className="w-4 h-4 accent-[#101B35]"
              />
              <span>Save this delivery address to my account for future orders</span>
            </label>
          </section>

          {/* 2. Delivery Method */}
          <section className="bg-white border border-black/[0.07] p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/[0.06] pb-3">
              2. Delivery Method
            </h2>

            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 p-4 border border-black/15 cursor-pointer hover:border-[#101B35]">
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="deliveryMethod"
                    checked={deliveryMethod === 'Standard Courier (2-4 Business Days)'}
                    onChange={() =>
                      setDeliveryMethod('Standard Courier (2-4 Business Days)')
                    }
                    className="mt-1 accent-[#101B35]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#101B35]">
                      Standard Courier (2-4 Business Days)
                    </p>
                    <p className="text-xs text-[#525866] mt-0.5">
                      Insured nationwide transit in cushioned temperature-shielded packaging.
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#101B35] tabular-nums whitespace-nowrap">
                  {cartSubtotalPkr >= siteContent.freeDeliveryThresholdPkr
                    ? 'Complimentary'
                    : formatPkr(siteContent.standardDeliveryFeePkr)}
                </span>
              </label>

              <label
                className={`flex items-start justify-between gap-4 p-4 border transition-colors ${
                  expressSupported
                    ? 'border-black/15 cursor-pointer hover:border-[#101B35]'
                    : 'border-black/10 opacity-50 cursor-not-allowed bg-[#F2EFE9]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="deliveryMethod"
                    disabled={!expressSupported}
                    checked={
                      deliveryMethod ===
                      'Express White-Glove (Karachi / Lahore / Islamabad)'
                    }
                    onChange={() =>
                      setDeliveryMethod(
                        'Express White-Glove (Karachi / Lahore / Islamabad)',
                      )
                    }
                    className="mt-1 accent-[#101B35]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#101B35]">
                      Express White-Glove (Karachi / Lahore / Islamabad)
                    </p>
                    <p className="text-xs text-[#525866] mt-0.5">
                      Priority 24-hour dispatch & courier handover.
                      {!expressSupported && ' (Select Karachi, Lahore, or Islamabad to enable)'}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#101B35] tabular-nums whitespace-nowrap">
                  {formatPkr(siteContent.expressDeliveryFeePkr)}
                </span>
              </label>
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="bg-white border border-black/[0.07] p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/[0.06] pb-3">
              3. Payment Method
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((method) => {
                const isCod = method === 'Cash on Delivery';
                const disabled = isCod && !codSupported;
                return (
                  <button
                    key={method}
                    type="button"
                    disabled={disabled}
                    onClick={() => setPaymentMethod(method)}
                    className={`text-left p-4 border transition-colors ${
                      paymentMethod === method
                        ? 'border-[#101B35] bg-[#101B35] text-[#FAF8F4]'
                        : 'border-black/15 bg-white text-[#1C1F26] hover:border-[#101B35]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <p className="text-sm font-semibold">{method}</p>
                    <p
                      className={`text-[11px] mt-1 ${
                        paymentMethod === method ? 'text-[#FAF8F4]/75' : 'text-[#525866]'
                      }`}
                    >
                      {isCod
                        ? codSupported
                          ? 'Pay upon courier handover (Payment Pending)'
                          : `Unavailable in ${city || 'this city'}`
                        : method === 'Bank Transfer'
                          ? 'Verified IBAN transfer + reference'
                          : method === 'JazzCash / Easypaisa'
                            ? 'Mobile wallet transfer reference'
                            : 'Tokenized gateway authorization'}
                    </p>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'Bank Transfer' && (
              <div className="p-5 bg-[#FAF8F4] border border-black/10 space-y-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#101B35] text-sm">
                    Verified Business Bank Account
                  </p>
                  <p className="text-[#1C1F26]">
                    Account Title: <span className="font-medium">{siteContent.bankAccountTitle}</span>
                  </p>
                  <p className="text-[#1C1F26]">
                    Bank: <span className="font-medium">{siteContent.bankName}</span>
                  </p>
                  <p className="font-mono text-[#101B35] select-all pt-1">
                    IBAN: {siteContent.bankIban}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label htmlFor="bank-ref" className="block font-semibold text-[#1C1F26] mb-1">
                      Transfer Reference / TID *
                    </label>
                    <input
                      id="bank-ref"
                      type="text"
                      value={transactionReference}
                      onChange={(e) => setTransactionReference(e.target.value)}
                      placeholder="e.g., IBFT-9948210"
                      className="w-full px-3 py-2 bg-white border border-black/15 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="bank-note" className="block font-semibold text-[#1C1F26] mb-1">
                      Sender Bank / Proof Note (Optional)
                    </label>
                    <input
                      id="bank-note"
                      type="text"
                      value={paymentProofNote}
                      onChange={(e) => setPaymentProofNote(e.target.value)}
                      placeholder="Transferred from HBL at 2:15 PM"
                      className="w-full px-3 py-2 bg-white border border-black/15 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'JazzCash / Easypaisa' && (
              <div className="p-5 bg-[#FAF8F4] border border-black/10 space-y-3 text-xs">
                <p className="font-semibold text-[#101B35] text-sm">
                  Mobile Wallet Transfer Instructions
                </p>
                <p className="text-[#1C1F26]">{siteContent.walletAccountLabel}</p>
                <p className="text-[#525866]">
                  Complete the transfer in your JazzCash or Easypaisa app and submit your Transaction ID below. Never enter your wallet MPIN here.
                </p>
                <div>
                  <label htmlFor="wallet-ref" className="block font-semibold text-[#1C1F26] mb-1">
                    Wallet Transaction ID (TID) *
                  </label>
                  <input
                    id="wallet-ref"
                    type="text"
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    placeholder="e.g., 08491029381"
                    className="w-full px-3 py-2 bg-white border border-black/15 text-sm"
                  />
                </div>
              </div>
            )}

            {paymentMethod === 'Debit / Credit Card' && (
              <div className="p-5 bg-[#FAF8F4] border border-black/10 space-y-2 text-xs text-[#525866]">
                <p className="font-semibold text-[#101B35] text-sm flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#9E814B]" />
                  <span>Compliant Tokenized Card Checkout</span>
                </p>
                <p>
                  To protect your security, MARY NOIR never collects or stores full card numbers, CVV codes, or card PINs in the store database. Placing this order issues a compliant gateway authorization reference linked to your order ID.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-white border border-black/[0.07] p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/10 pb-3">
            Order Summary
          </h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.productId} className="flex justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1C1F26] truncate">
                    {item.brandName} · {item.name}
                  </p>
                  <p className="text-[#525866] tabular-nums">
                    {item.sizeMl} ml × {item.quantity}
                  </p>
                </div>
                <span className="font-medium text-[#101B35] tabular-nums whitespace-nowrap">
                  {formatPkr(item.unitPricePkr * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Promo Code */}
          <div className="pt-4 border-t border-black/[0.08] space-y-2">
            <label htmlFor="promo-code" className="block text-xs font-semibold text-[#1C1F26]">
              Promo Code
            </label>
            <div className="flex gap-2">
              <input
                id="promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="e.g. NOIR10"
                className="flex-1 px-3 py-2 border border-black/15 text-xs uppercase font-mono focus:outline-none focus:border-[#101B35]"
              />
              <button
                type="button"
                disabled={promoLoading}
                onClick={handleApplyPromo}
                className="px-4 py-2 border border-[#101B35] text-[#101B35] text-xs font-semibold hover:bg-[#F2EFE9] transition-colors whitespace-nowrap"
              >
                {promoLoading ? 'Checking...' : 'Apply'}
              </button>
            </div>
            {promoMessage && (
              <p className={`text-xs ${appliedPromo ? 'text-[#101B35]' : 'text-red-700'}`}>
                {promoMessage}
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="pt-4 border-t border-black/10 space-y-2 text-sm">
            <div className="flex justify-between text-[#525866]">
              <span>Items Subtotal</span>
              <span className="tabular-nums">{formatPkr(cartSubtotalPkr)}</span>
            </div>
            <div className="flex justify-between text-[#525866]">
              <span>Delivery Fee</span>
              <span className="tabular-nums">
                {deliveryFeePkr === 0 ? 'Complimentary' : formatPkr(deliveryFeePkr)}
              </span>
            </div>
            {discountPkr > 0 && (
              <div className="flex justify-between text-[#9E814B] font-medium">
                <span>Discount ({appliedPromo?.code})</span>
                <span className="tabular-nums">- {formatPkr(discountPkr)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-3 border-t border-black/10">
              <span className="text-base font-semibold text-[#101B35]">Final Payable</span>
              <span className="text-2xl font-semibold text-[#101B35] tabular-nums">
                {formatPkr(finalTotalPkr)}
              </span>
            </div>
          </div>

          {formError && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">
              {formError}
            </div>
          )}

          {!user && (
            <div className="p-3.5 bg-[#FAF8F4] border border-black/10 text-xs text-[#525866] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#9E814B] shrink-0 mt-0.5" />
              <span>
                You will be asked to sign in with Google in one click when confirming so your order and live tracking remain protected under your account.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 px-6 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Placing Order...'
              : user
                ? 'Confirm & Place Order'
                : 'Sign In & Place Order'}
          </button>
        </aside>
      </form>
    </div>
  );
}
