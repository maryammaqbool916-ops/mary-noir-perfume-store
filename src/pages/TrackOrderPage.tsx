import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Search, Package, Truck, CheckCircle2 } from 'lucide-react';
import { db } from '../lib/firebase';
import { formatPkr, formatTimestamp, setPageTitle } from '../lib/formatters';
import type { OrderStatusPublic } from '../types/store';

const LINEAR_STEPS = ['New / Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function TrackOrderPage() {
  const { orderNumber: paramOrder } = useParams<{ orderNumber: string }>();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(paramOrder || '');
  const [statusDoc, setStatusDoc] = useState<OrderStatusPublic | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setPageTitle('Track Order');
  }, []);

  const fetchOrderStatus = async (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setErrorMessage('');
    setStatusDoc(null);
    try {
      const snap = await getDoc(doc(db, 'orderStatuses', cleaned));
      if (!snap.exists()) {
        setErrorMessage(`No order found matching "${cleaned}". Please verify your order number (e.g. MN-2026-XXXXXX).`);
        return;
      }
      setStatusDoc(snap.data() as OrderStatusPublic);
    } catch (error) {
      console.error('Order lookup error:', error);
      setErrorMessage('Unable to look up order status right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramOrder) {
      setLookupInput(paramOrder);
      void fetchOrderStatus(paramOrder);
    }
  }, [paramOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/track/${cleaned}`);
    void fetchOrderStatus(cleaned);
  };

  const currentStepIdx = statusDoc ? LINEAR_STEPS.indexOf(statusDoc.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="text-center max-w-xl mx-auto space-y-3">
        <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
          Order Tracking
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#101B35]">
          Track Your Fragrance Delivery
        </h1>
        <p className="text-sm text-[#525866]">
          Enter your unique MARY NOIR order number to inspect live fulfilment and courier status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-xl mx-auto flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#525866] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="MN-2026-XXXXXX"
            aria-label="Order Number"
            className="w-full pl-10 pr-4 py-3 bg-white border border-black/15 text-sm font-mono uppercase focus:outline-none focus:border-[#101B35]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63] transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'Checking...' : 'Track'}
        </button>
      </form>

      {errorMessage && (
        <div className="max-w-xl mx-auto bg-white border border-red-200 p-5 text-sm text-red-800 text-center">
          {errorMessage}
        </div>
      )}

      {statusDoc && (
        <div className="bg-white border border-black/[0.08] p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/10 pb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#525866]">Order Number</p>
              <h2 className="font-mono text-2xl font-semibold text-[#101B35]">
                {statusDoc.orderNumber}
              </h2>
            </div>
            <div className="sm:text-right space-y-1">
              <p className="text-xs text-[#525866]">Current Status</p>
              <p className="text-base font-semibold text-[#9E814B]">{statusDoc.status}</p>
            </div>
          </div>

          {/* Progress Steps */}
          {currentStepIdx >= 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {LINEAR_STEPS.map((step, idx) => {
                const completed = idx <= currentStepIdx;
                return (
                  <div
                    key={step}
                    className={`p-3 border text-xs ${
                      completed
                        ? 'border-[#101B35] bg-[#101B35] text-[#FAF8F4]'
                        : 'border-black/10 bg-[#FAF8F4] text-[#525866]'
                    }`}
                  >
                    <p className="font-mono text-[11px] opacity-75">0{idx + 1}</p>
                    <p className="font-semibold mt-1">{step}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 bg-[#FAF8F4] border border-black/15 text-sm text-[#101B35] font-medium">
              Order Status: {statusDoc.status}
            </div>
          )}

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
            <div className="p-4 bg-[#FAF8F4] border border-black/[0.06] space-y-1">
              <p className="text-[#525866] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#9E814B]" />
                <span>Order Summary</span>
              </p>
              <p className="font-semibold text-[#101B35] tabular-nums">
                {statusDoc.itemCount} item{statusDoc.itemCount === 1 ? '' : 's'} · {formatPkr(statusDoc.totalPkr)}
              </p>
            </div>

            <div className="p-4 bg-[#FAF8F4] border border-black/[0.06] space-y-1">
              <p className="text-[#525866] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#9E814B]" />
                <span>Payment</span>
              </p>
              <p className="font-semibold text-[#101B35]">
                {statusDoc.paymentMethod} · {statusDoc.paymentStatus}
              </p>
            </div>

            <div className="p-4 bg-[#FAF8F4] border border-black/[0.06] space-y-1">
              <p className="text-[#525866] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#9E814B]" />
                <span>Courier Reference</span>
              </p>
              <p className="font-semibold text-[#101B35] font-mono">
                {statusDoc.courierTrackingRef
                  ? `${statusDoc.courierName || 'Courier'}: ${statusDoc.courierTrackingRef}`
                  : 'Assigned upon dispatch'}
              </p>
            </div>
          </div>

          {/* Status History */}
          <div className="space-y-3 pt-2">
            <h3 className="font-serif text-2xl text-[#101B35]">Status History</h3>
            <div className="space-y-3">
              {[...statusDoc.statusHistory].reverse().map((event, idx) => (
                <div
                  key={`${event.timestampIso}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/[0.06] text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#101B35]">{event.status}</p>
                    <p className="text-[#525866]">{event.note}</p>
                  </div>
                  <span className="text-[#525866] tabular-nums shrink-0">
                    {formatTimestamp(event.timestampIso)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
