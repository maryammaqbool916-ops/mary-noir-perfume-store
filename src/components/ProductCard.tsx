import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import type { Product } from '../types/store';
import { formatPkr, getEffectivePrice } from '../lib/formatters';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useStore();
  const effectivePrice = getEffectivePrice(product.pricePkr, product.salePricePkr);
  const hasDiscount = effectivePrice < product.pricePkr;
  const outOfStock = product.stockQuantity <= 0;

  const kicker = outOfStock
    ? 'Out of Stock'
    : product.newArrival
      ? 'New Arrival'
      : product.bestSeller
        ? 'Best Seller'
        : null;

  return (
    <article className="group flex flex-col bg-white border border-black/[0.07] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-16px_rgba(16,27,53,0.22)]">
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EFE9]"
      >
        <ResilientImage
          src={product.images[0]}
          alt={`${product.brandName} ${product.name} ${product.sizeMl}ml bottle`}
          label={`${product.brandName} · ${product.name}`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#525866]">
            <span className="uppercase tracking-[0.12em] font-medium truncate">
              {product.brandName}
            </span>
            {kicker && (
              <span className="text-[#9E814B] font-medium whitespace-nowrap shrink-0">
                {kicker}
              </span>
            )}
          </div>

          <Link to={`/product/${product.slug}`} className="block">
            <h3 className="text-base font-semibold text-[#1C1F26] leading-snug group-hover:text-[#243B63] transition-colors line-clamp-2">
              {product.name}
            </h3>
          </Link>

          <p className="text-xs text-[#525866] flex items-center gap-1.5">
            <span>{product.concentration}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{product.sizeMl} ml</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </p>
        </div>

        <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold text-[#101B35] tabular-nums">
              {formatPkr(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#525866] line-through tabular-nums">
                {formatPkr(product.pricePkr)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => addToCart(product, 1, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 bg-[#101B35] text-[#FAF8F4] hover:bg-[#243B63] disabled:bg-[#E5E2DC] disabled:text-[#525866] disabled:cursor-not-allowed transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{outOfStock ? 'Sold Out' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
