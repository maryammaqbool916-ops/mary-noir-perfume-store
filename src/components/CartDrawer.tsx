import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPkr } from '../lib/formatters';
import { ResilientImage } from './ResilientImage';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotalPkr,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    siteContent,
  } = useStore();

  if (!isCartOpen) return null;

  const freeThreshold = siteContent.freeDeliveryThresholdPkr || 45000;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotalPkr);
  const estimatedDelivery =
    cartSubtotalPkr >= freeThreshold ? 0 : siteContent.standardDeliveryFeePkr || 450;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#101B35]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div
        className="fixed inset-0"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-[#FAF8F4] text-[#1C1F26] h-full flex flex-col border-l border-black/10 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-black/10 bg-white">
          <div>
            <h2 className="font-serif text-2xl text-[#101B35]">
              Shopping Bag ({cartCount})
            </h2>
            <p className="text-xs text-[#525866]">
              {remainingForFree === 0
                ? 'Complimentary insured courier unlocked'
                : `Add ${formatPkr(remainingForFree)} more for complimentary delivery`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-2 text-[#525866] hover:text-[#101B35] transition-colors"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-serif text-2xl text-[#101B35]">Your bag is empty</p>
              <p className="text-sm text-[#525866] max-w-xs mx-auto">
                Explore our curated Paris, Milan, and niche fragrance collections.
              </p>
              <Link
                to="/shop"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-medium tracking-wide hover:bg-[#243B63] transition-colors"
              >
                <span>Browse Fragrances</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 pb-5 border-b border-black/[0.08]"
              >
                <Link
                  to={`/product/${item.slug}`}
                  onClick={() => setIsCartOpen(false)}
                  className="w-20 h-24 bg-[#F2EFE9] shrink-0 overflow-hidden"
                >
                  <ResilientImage
                    src={item.image}
                    alt={`${item.brandName} ${item.name}`}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#525866]">
                        {item.brandName}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="text-[#525866] hover:text-red-700 p-1 -mt-1"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setIsCartOpen(false)}
                      className="text-sm font-semibold text-[#1C1F26] hover:text-[#243B63] line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#525866] mt-0.5 tabular-nums">
                      {item.sizeMl} ml · {formatPkr(item.unitPricePkr)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-black/15 bg-white">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="px-2.5 py-1.5 text-[#1C1F26] hover:bg-[#F2EFE9]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="px-2.5 py-1.5 text-[#1C1F26] hover:bg-[#F2EFE9] disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#101B35] tabular-nums">
                      {formatPkr(item.unitPricePkr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-black/10 bg-white px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#525866]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPkr(cartSubtotalPkr)}</span>
              </div>
              <div className="flex justify-between text-[#525866]">
                <span>Estimated Standard Courier</span>
                <span className="tabular-nums">
                  {estimatedDelivery === 0 ? 'Complimentary' : formatPkr(estimatedDelivery)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#101B35] pt-2 border-t border-black/[0.06]">
                <span>Estimated Total</span>
                <span className="tabular-nums">
                  {formatPkr(cartSubtotalPkr + estimatedDelivery)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/cart"
                onClick={() => setIsCartOpen(false)}
                className="text-center py-2.5 px-4 border border-[#101B35] text-[#101B35] text-xs font-semibold hover:bg-[#F2EFE9] transition-colors whitespace-nowrap"
              >
                View Full Bag
              </Link>
              <Link
                to="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="text-center py-2.5 px-4 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63] transition-colors whitespace-nowrap"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
