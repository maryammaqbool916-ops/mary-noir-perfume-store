import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { CheckCircle2, Printer, ArrowRight } from 'lucide-react';
import { db } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { formatPkr, formatTimestamp, setPageTitle } from '../lib/formatters';
import type { Order } from '../types/store';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { user } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPageTitle(`Order ${orderNumber || 'Confirmed'}`);
  }, [orderNumber]);

  useEffect(() => {
    async function loadOrder() {
      if (!user || !orderNumber) {
        setLoading(false);
        return;
      }
      try {
        const q = query(
          collection(db, 'orders'),
          where('customerUid', '==', user.uid),
          where('orderNumber', '==', orderNumber),
          limit(1),
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          setOrder(snap.docs[0].data() as Order);
        }
      } catch (error) {
        console.error('Load confirmation error:', error);
      } finally {
        setLoading(false);
      }
    }
    void loadOrder();
  }, [orderNumber, user]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#525866]">
        Loading order confirmation...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <div className="bg-white border border-black/[0.08] p-8 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-black/10 pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9E814B] uppercase tracking-[0.16em]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Order Recorded</span>
            </div>
            <h1 className="font-serif text-4xl text-[#101B35]">
              Thank You{order ? `, ${order.customerName.split(' ')[0]}` : ''}
            </h1>
            <p className="text-sm text-[#525866]">
              Order Number:{' '}
              <span className="font-mono font-semibold text-[#101B35] select-all">
                {orderNumber}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2 border border-black/15 text-xs font-medium hover:bg-[#F2EFE9] transition-colors self-start"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>

        {order ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div className="space-y-1.5">
                <p className="uppercase tracking-[0.14em] text-[#525866] font-semibold">
                  Order & Payment Status
                </p>
                <p className="text-sm font-semibold text-[#101B35]">{order.status}</p>
                <p className="text-[#525866]">
                  Payment: {order.paymentMethod} ({order.paymentStatus})
                </p>
                {order.transactionReference && (
                  <p className="font-mono text-[#1C1F26]">
                    Ref: {order.transactionReference}
                  </p>
                )}
                <p className="text-[#525866]">Placed: {formatTimestamp(order.createdAt)}</p>
              </div>

              <div className="space-y-1.5">
                <p className="uppercase tracking-[0.14em] text-[#525866] font-semibold">
                  Delivery Destination
                </p>
                <p className="text-sm font-semibold text-[#101B35]">{order.customerName}</p>
                <p className="text-[#1C1F26]">{order.mobileNumber}</p>
                <p className="text-[#525866]">
                  {order.deliveryAddress}, {order.area}, {order.city}
                  {order.postalCode ? ` ${order.postalCode}` : ''}
                </p>
                <p className="text-[#525866]">{order.deliveryMethod}</p>
              </div>
            </div>

            <div className="border-t border-b border-black/10 py-5 space-y-3">
              <p className="text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold">
                Items Ordered
              </p>
              {order.items.map((item) => (
                <div key={item.productId} className="flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-[#1C1F26]">
                      {item.brandName} — {item.name}
                    </p>
                    <p className="text-xs text-[#525866] tabular-nums">
                      {item.sizeMl} ml · Qty {item.quantity} × {formatPkr(item.unitPricePkr)}
                    </p>
                  </div>
                  <span className="font-semibold text-[#101B35] tabular-nums">
                    {formatPkr(item.lineTotalPkr)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-sm max-w-xs ml-auto">
              <div className="flex justify-between text-[#525866]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPkr(order.subtotalPkr)}</span>
              </div>
              <div className="flex justify-between text-[#525866]">
                <span>Delivery</span>
                <span className="tabular-nums">
                  {order.deliveryFeePkr === 0 ? 'Complimentary' : formatPkr(order.deliveryFeePkr)}
                </span>
              </div>
              {order.discountPkr > 0 && (
                <div className="flex justify-between text-[#9E814B]">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatPkr(order.discountPkr)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-[#101B35] pt-2 border-t border-black/10 text-base">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatPkr(order.totalPkr)}</span>
              </div>
            </div>

            <div className="p-5 bg-[#FAF8F4] border border-black/10 text-xs text-[#525866] space-y-1.5">
              <p className="font-semibold text-[#101B35]">Next Steps</p>
              {order.paymentMethod === 'Cash on Delivery' ? (
                <p>
                  Our concierge is reviewing your order for dispatch. Please keep {formatPkr(order.totalPkr)} ready for courier collection upon delivery.
                </p>
              ) : order.paymentMethod === 'Bank Transfer' ||
                order.paymentMethod === 'JazzCash / Easypaisa' ? (
                <p>
                  Our finance team is verifying your submitted reference ({order.transactionReference}). Once confirmed, your order will advance to Confirmed & Processing.
                </p>
              ) : (
                <p>
                  Your gateway payment has been authorized and your fragrance is being prepared in cushioned packaging for dispatch.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-[#525866]">
            Your order <span className="font-mono font-semibold">{orderNumber}</span> has been recorded. Sign in with the purchasing account or use Order Tracking below to view status updates.
          </p>
        )}

        <div className="no-print flex flex-wrap gap-3 pt-2">
          <Link
            to={`/track/${orderNumber}`}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wide hover:bg-[#243B63] transition-colors"
          >
            <span>Track Order Status</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/account"
            className="inline-flex items-center gap-2 px-5 py-3 border border-black/15 text-[#1C1F26] text-xs font-semibold hover:bg-[#F2EFE9] transition-colors"
          >
            <span>View My Account</span>
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-[#243B63] hover:underline"
          >
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
