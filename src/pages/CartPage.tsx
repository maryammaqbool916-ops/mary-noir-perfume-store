import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPkr, setPageTitle } from '../lib/formatters';
import { ResilientImage } from '../components/ResilientImage';

export function CartPage() {
  const {
    cart,
    cartCount,
    cartSubtotalPkr,
    updateCartQty,
    removeFromCart,
    siteContent,
  } = useStore();

  useEffect(() => {
    setPageTitle('Shopping Bag');
  }, []);

  const freeThreshold = siteContent.freeDeliveryThresholdPkr || 45000;
  const standardFee =
    cartSubtotalPkr >= freeThreshold ? 0 : siteContent.standardDeliveryFeePkr || 450;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-black/10 pb-6 mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
            Your Selection
          </p>
          <h1 className="font-serif text-4xl text-[#101B35] mt-1">
            Shopping Bag ({cartCount})
          </h1>
        </div>
        <Link to="/shop" className="text-xs font-semibold text-[#243B63] hover:underline">
          Continue Shopping
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="bg-white border border-black/[0.07] p-14 text-center space-y-4">
          <h2 className="font-serif text-3xl text-[#101B35]">Your bag is empty</h2>
          <p className="text-sm text-[#525866] max-w-md mx-auto">
            Discover curated fragrances from Chanel, Creed, Dior, Tom Ford, and Maison Francis Kurkdjian.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wide hover:bg-[#243B63] transition-colors"
          >
            <span>Explore Fragrances</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-black/[0.07] divide-y divide-black/[0.07]">
            {cart.map((item) => (
              <div key={item.productId} className="p-6 flex flex-col sm:flex-row gap-5">
                <Link
                  to={`/product/${item.slug}`}
                  className="w-full sm:w-28 h-28 bg-[#F2EFE9] shrink-0 overflow-hidden"
                >
                  <ResilientImage
                    src={item.image}
                    alt={`${item.brandName} ${item.name}`}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[#525866]">
                        {item.brandName}
                      </p>
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-serif text-2xl text-[#101B35] hover:text-[#9E814B] transition-colors"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs text-[#525866] mt-1 tabular-nums">
                        {item.concentration} · {item.sizeMl} ml · SKU {item.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      className="text-xs text-[#525866] hover:text-red-700 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-black/15 bg-[#FAF8F4]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="px-3 py-2 text-[#1C1F26] hover:bg-[#F2EFE9]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-4 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="px-3 py-2 text-[#1C1F26] hover:bg-[#F2EFE9] disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-[#525866] tabular-nums">
                        {formatPkr(item.unitPricePkr)} each
                      </p>
                      <p className="text-base font-semibold text-[#101B35] tabular-nums">
                        {formatPkr(item.unitPricePkr * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-white border border-black/[0.07] p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/10 pb-3">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[#525866]">
                <span>Items Subtotal</span>
                <span className="tabular-nums font-medium text-[#1C1F26]">
                  {formatPkr(cartSubtotalPkr)}
                </span>
              </div>
              <div className="flex justify-between text-[#525866]">
                <span>Standard Delivery Estimate</span>
                <span className="tabular-nums font-medium text-[#1C1F26]">
                  {standardFee === 0 ? 'Complimentary' : formatPkr(standardFee)}
                </span>
              </div>
              <p className="text-xs text-[#525866] pt-1">
                {cartSubtotalPkr >= freeThreshold
                  ? 'Your order qualifies for complimentary insured courier delivery.'
                  : `Add ${formatPkr(freeThreshold - cartSubtotalPkr)} more for complimentary standard delivery.`}
              </p>
            </div>

            <div className="pt-4 border-t border-black/10 flex justify-between items-baseline">
              <span className="text-sm font-semibold text-[#101B35]">Estimated Total</span>
              <span className="text-xl font-semibold text-[#101B35] tabular-nums">
                {formatPkr(cartSubtotalPkr + standardFee)}
              </span>
            </div>

            <Link
              to="/checkout"
              className="w-full py-3.5 px-6 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-[#243B63] transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <p className="text-[11px] text-[#525866] leading-relaxed">
              Promo codes, delivery method, and payment selection (COD, Bank Transfer, JazzCash / Easypaisa, or Card) are confirmed at checkout.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
