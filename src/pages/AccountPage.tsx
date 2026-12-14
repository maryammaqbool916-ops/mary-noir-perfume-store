import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { LogOut, Plus, RotateCcw, Shield, Trash2, MapPin, Package } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatPkr,
  formatTimestamp,
  generateId,
  isValidPakistaniMobile,
  setPageTitle,
} from '../lib/formatters';
import type { Order, SavedAddress } from '../types/store';

export function AccountPage() {
  const {
    user,
    authReady,
    isAdmin,
    profile,
    products,
    signInWithGoogle,
    signOutUser,
    saveProfile,
    addToCart,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [defaultCity, setDefaultCity] = useState('Karachi');
  const [savingProfile, setSavingProfile] = useState(false);

  // New address form state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrMobile, setAddrMobile] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrArea, setAddrArea] = useState('');
  const [addrCity, setAddrCity] = useState('Karachi');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrNotes, setAddrNotes] = useState('');

  // Manual ref submission per pending order
  const [refOrderMap, setRefOrderMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setPageTitle('My Account');
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setMobileNumber(profile.mobileNumber || '');
      setDefaultCity(profile.defaultCity || 'Karachi');
      setAddrName((prev) => prev || profile.fullName || '');
      setAddrMobile((prev) => prev || profile.mobileNumber || '');
    }
  }, [profile]);

  const loadAccountData = async (uid: string) => {
    setLoadingData(true);
    try {
      const [ordersSnap, addrSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'orders'),
            where('customerUid', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(30),
          ),
        ),
        getDocs(query(collection(db, `users/${uid}/addresses`), limit(15))),
      ]);
      setOrders(ordersSnap.docs.map((d) => d.data() as Order));
      setAddresses(addrSnap.docs.map((d) => d.data() as SavedAddress));
    } catch (error) {
      console.error('Load account error:', error);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      void loadAccountData(user.uid);
    } else {
      setOrders([]);
      setAddresses([]);
    }
  }, [authReady, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    if (mobileNumber.trim() && !isValidPakistaniMobile(mobileNumber)) {
      showToast('Please enter a valid Pakistani mobile number.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await saveProfile({ fullName, mobileNumber, defaultCity });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isValidPakistaniMobile(addrMobile)) {
      showToast('Please enter a valid mobile number for this address.', 'error');
      return;
    }
    const id = generateId('addr');
    const path = `users/${user.uid}/addresses`;
    try {
      const payload: SavedAddress = {
        id,
        uid: user.uid,
        label: addrLabel.trim() || 'Home',
        fullName: addrName.trim(),
        mobileNumber: addrMobile.trim(),
        streetAddress: addrStreet.trim(),
        area: addrArea.trim(),
        city: addrCity.trim(),
        ...(addrPostal.trim() ? { postalCode: addrPostal.trim() } : {}),
        ...(addrNotes.trim() ? { deliveryNotes: addrNotes.trim() } : {}),
        isDefault: addresses.length === 0,
      };
      await setDoc(doc(db, path, id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAddresses((prev) => [...prev, payload]);
      setShowAddressForm(false);
      setAddrStreet('');
      setAddrArea('');
      setAddrPostal('');
      setAddrNotes('');
      showToast('Delivery address saved.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!user) return;
    const path = `users/${user.uid}/addresses/${addressId}`;
    try {
      await deleteDoc(doc(db, `users/${user.uid}/addresses`, addressId));
      setAddresses((prev) => prev.filter((a) => a.id !== addressId));
      showToast('Address removed.', 'neutral');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleReorder = (order: Order) => {
    let addedCount = 0;
    for (const item of order.items) {
      const liveProduct = products.find((p) => p.id === item.productId && !p.archived);
      if (liveProduct && liveProduct.stockQuantity > 0) {
        addToCart(liveProduct, item.quantity, false);
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      showToast(`Added ${addedCount} fragrance(s) from ${order.orderNumber} to your bag.`, 'success');
    } else {
      showToast('Those items are currently out of stock.', 'error');
    }
  };

  const handleUpdatePaymentReference = async (order: Order) => {
    const newRef = (refOrderMap[order.id] || '').trim();
    if (newRef.length < 4) {
      showToast('Please enter a valid transaction reference (at least 4 characters).', 'error');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        transactionReference: newRef,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'payments', order.id), {
        transactionReference: newRef,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, transactionReference: newRef } : o)),
      );
      showToast('Payment reference updated for admin verification.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#525866]">
        Checking account session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <div className="bg-white border border-black/[0.08] p-10 text-center space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
            MARY NOIR Client Portal
          </p>
          <h1 className="font-serif text-4xl text-[#101B35]">Sign In to Your Account</h1>
          <p className="text-sm text-[#525866] leading-relaxed">
            Access your saved delivery addresses, inspect order status updates, submit transfer references, and reorder favourite fragrances with one click.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full sm:w-auto px-8 py-3.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63] transition-colors"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="bg-[#101B35] text-[#FAF8F4] p-7 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#B89A62]">
            Client Account
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl mt-1">
            {profile?.fullName || user.displayName || 'Welcome'}
          </h1>
          <p className="text-xs text-[#FAF8F4]/75 mt-1">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B89A62] text-[#101B35] text-xs font-semibold hover:bg-[#C9AE79] transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Dashboard</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/20 text-xs font-medium hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-black/10 gap-6">
        {[
          { id: 'orders', label: `Order History (${orders.length})` },
          { id: 'addresses', label: `Saved Addresses (${addresses.length})` },
          { id: 'profile', label: 'Profile Settings' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as 'orders' | 'profile' | 'addresses')}
            className={`pb-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'border-[#101B35] text-[#101B35]'
                : 'border-transparent text-[#525866] hover:text-[#101B35]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Order History Tab */}
      {tab === 'orders' && (
        <div className="space-y-5">
          {loadingData ? (
            <p className="text-sm text-[#525866]">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-black/[0.07] p-12 text-center space-y-4">
              <Package className="w-8 h-8 text-[#9E814B] mx-auto" />
              <h2 className="font-serif text-2xl text-[#101B35]">No Orders Yet</h2>
              <p className="text-sm text-[#525866]">
                Your placed fragrance orders and live courier updates will appear here.
              </p>
              <Link
                to="/shop"
                className="inline-block px-6 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
              >
                Explore Fragrances
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-black/[0.08] p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.06] pb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-semibold text-[#101B35]">
                        {order.orderNumber}
                      </span>
                      <span className="text-xs text-[#9E814B] font-semibold">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#525866] mt-1">
                      Placed {formatTimestamp(order.createdAt)} · {order.paymentMethod} ({order.paymentStatus})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-base font-semibold text-[#101B35] tabular-nums">
                      {formatPkr(order.totalPkr)}
                    </span>
                    <Link
                      to={`/track/${order.orderNumber}`}
                      className="px-3.5 py-2 border border-black/15 text-xs font-medium hover:bg-[#F2EFE9]"
                    >
                      Track
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#101B35] text-[#FAF8F4] text-xs font-medium hover:bg-[#243B63]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reorder</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="space-y-2">
                    <p className="uppercase tracking-[0.12em] text-[#525866] font-semibold">
                      Items
                    </p>
                    {order.items.map((item) => (
                      <div key={item.productId} className="flex justify-between gap-2">
                        <span>
                          {item.brandName} · {item.name} ({item.sizeMl} ml × {item.quantity})
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatPkr(item.lineTotalPkr)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <p className="uppercase tracking-[0.12em] text-[#525866] font-semibold">
                      Delivery & Courier
                    </p>
                    <p className="text-[#1C1F26]">
                      {order.deliveryAddress}, {order.area}, {order.city}
                    </p>
                    <p className="text-[#525866]">{order.deliveryMethod}</p>
                    {order.courierTrackingRef && (
                      <p className="font-mono text-[#101B35]">
                        Courier Ref ({order.courierName || 'Courier'}): {order.courierTrackingRef}
                      </p>
                    )}
                    {order.transactionReference && (
                      <p className="font-mono text-[#525866]">
                        Payment Ref: {order.transactionReference}
                      </p>
                    )}
                  </div>
                </div>

                {order.status === 'New / Pending' &&
                  (order.paymentMethod === 'Bank Transfer' ||
                    order.paymentMethod === 'JazzCash / Easypaisa') && (
                    <div className="pt-3 border-t border-black/[0.06] flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="text"
                        value={refOrderMap[order.id] ?? order.transactionReference ?? ''}
                        onChange={(e) =>
                          setRefOrderMap((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Update payment transaction reference"
                        className="flex-1 px-3 py-2 border border-black/15 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUpdatePaymentReference(order)}
                        className="px-4 py-2 border border-[#101B35] text-[#101B35] text-xs font-semibold hover:bg-[#F2EFE9]"
                      >
                        Submit Reference
                      </button>
                    </div>
                  )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved Addresses Tab */}
      {tab === 'addresses' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#101B35]">Delivery Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddressForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddressForm ? 'Cancel' : 'Add Address'}</span>
            </button>
          </div>

          {showAddressForm && (
            <form
              onSubmit={handleAddAddress}
              className="bg-white border border-black/[0.08] p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Label</label>
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Home / Office"
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Recipient Name</label>
                  <input
                    type="text"
                    required
                    value={addrName}
                    onChange={(e) => setAddrName(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={addrMobile}
                    onChange={(e) => setAddrMobile(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Area / Sector</label>
                  <input
                    type="text"
                    required
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={addrPostal}
                    onChange={(e) => setAddrPostal(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Notes</label>
                <input
                  type="text"
                  value={addrNotes}
                  onChange={(e) => setAddrNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63]"
              >
                Save Address
              </button>
            </form>
          )}

          {addresses.length === 0 ? (
            <div className="bg-white border border-black/[0.07] p-10 text-center space-y-2">
              <MapPin className="w-7 h-7 text-[#9E814B] mx-auto" />
              <p className="text-sm text-[#525866]">No saved addresses yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="bg-white border border-black/[0.08] p-5 flex justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-[#9E814B] uppercase tracking-[0.12em]">
                      {addr.label}
                    </p>
                    <p className="text-sm font-semibold text-[#101B35]">{addr.fullName}</p>
                    <p className="text-[#1C1F26]">{addr.mobileNumber}</p>
                    <p className="text-[#525866]">
                      {addr.streetAddress}, {addr.area}, {addr.city}
                      {addr.postalCode ? ` ${addr.postalCode}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(addr.id)}
                    className="text-[#525866] hover:text-red-700 self-start p-1"
                    aria-label="Delete address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile Settings Tab */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-xl bg-white border border-black/[0.08] p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/[0.06] pb-3">
            Personal Details
          </h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-black/15 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-email" className="block text-xs font-semibold mb-1">
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={user.email || ''}
              className="w-full px-3.5 py-2.5 border border-black/10 bg-[#F2EFE9] text-sm text-[#525866]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-mobile" className="block text-xs font-semibold mb-1">
                Mobile Number
              </label>
              <input
                id="prof-mobile"
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 border border-black/15 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-xs font-semibold mb-1">
                Default City
              </label>
              <input
                id="prof-city"
                type="text"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-black/15 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63] disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </div>
  );
}
