import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPkr, getEffectivePrice, setPageTitle } from '../lib/formatters';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, brands, addToCart, siteContent } = useStore();
  const navigate = useNavigate();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug],
  );

  const brand = useMemo(
    () => brands.find((b) => b.id === product?.brandId),
    [brands, product?.brandId],
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQty(1);
    setPageTitle(product ? `${product.brandName} ${product.name}` : 'Fragrance Not Found');
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter(
        (p) =>
          !p.archived &&
          p.id !== product.id &&
          (p.brandId === product.brandId || p.category === product.category),
      )
      .slice(0, 3);
  }, [product, products]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[#101B35]">Fragrance Not Found</h1>
        <p className="text-sm text-[#525866]">
          This item may have been archived or moved. Browse our active vault instead.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Catalogue</span>
        </Link>
      </div>
    );
  }

  const effectivePrice = getEffectivePrice(product.pricePkr, product.salePricePkr);
  const hasSale = effectivePrice < product.pricePkr;
  const outOfStock = product.stockQuantity <= 0;
  const activeImage = product.images[selectedImageIdx] || product.images[0];

  const handleBuyNow = () => {
    addToCart(product, qty, false);
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-[#525866] mb-8 flex items-center gap-2">
        <Link to="/" className="hover:text-[#101B35]">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/shop" className="hover:text-[#101B35]">Shop</Link>
        <span aria-hidden="true">/</span>
        {brand ? (
          <Link to={`/brand/${brand.slug}`} className="hover:text-[#101B35]">
            {product.brandName}
          </Link>
        ) : (
          <span>{product.brandName}</span>
        )}
        <span aria-hidden="true">/</span>
        <span className="text-[#1C1F26] font-medium truncate">{product.name}</span>
      </nav>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] w-full bg-[#F2EFE9] border border-black/[0.07] overflow-hidden">
            <ResilientImage
              src={activeImage}
              alt={`${product.brandName} ${product.name}`}
              label={`${product.brandName} · ${product.name}`}
              className="w-full h-full object-cover"
            />
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`aspect-[4/3] overflow-hidden border transition-colors bg-[#F2EFE9] ${
                    selectedImageIdx === idx
                      ? 'border-[#101B35] ring-1 ring-[#101B35]'
                      : 'border-black/10 opacity-75 hover:opacity-100'
                  }`}
                >
                  <ResilientImage
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Details Right */}
        <div className="lg:col-span-6 space-y-7">
          <div className="space-y-2 border-b border-black/10 pb-6">
            <div className="flex items-center justify-between gap-4">
              <Link
                to={brand ? `/brand/${brand.slug}` : '/brands'}
                className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-semibold hover:underline"
              >
                {product.brandName}
              </Link>
              <span className="font-mono text-xs text-[#525866]">SKU: {product.sku}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] text-[#101B35] leading-tight">
              {product.name}
            </h1>

            <p className="text-xs text-[#525866] flex flex-wrap items-center gap-2 pt-1">
              <span>{product.concentration}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.sizeMl} ml</span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.fragranceFamily}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="text-2xl sm:text-3xl font-semibold text-[#101B35] tabular-nums">
                {formatPkr(effectivePrice)}
              </span>
              {hasSale && (
                <span className="text-base text-[#525866] line-through tabular-nums">
                  {formatPkr(product.pricePkr)}
                </span>
              )}
            </div>

            <div className="text-xs font-medium">
              {outOfStock ? (
                <span className="text-red-700">Currently Out of Stock</span>
              ) : product.stockQuantity <= 5 ? (
                <span className="text-[#9E814B] tabular-nums">
                  Low Stock · {product.stockQuantity} bottle{product.stockQuantity === 1 ? '' : 's'} left
                </span>
              ) : (
                <span className="text-[#101B35] inline-flex items-center gap-1 tabular-nums">
                  <Check className="w-3.5 h-3.5 text-[#9E814B]" />
                  In Stock ({product.stockQuantity} available)
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-[#1C1F26] leading-relaxed">
            {product.fullDescription}
          </p>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="inline-flex items-center justify-between border border-black/20 bg-white px-2 h-12 sm:w-36">
                <button
                  type="button"
                  disabled={outOfStock || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2 text-[#1C1F26] disabled:opacity-30"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  disabled={outOfStock || qty >= product.stockQuantity}
                  onClick={() => setQty((q) => Math.min(product.stockQuantity, q + 1))}
                  className="p-2 text-[#1C1F26] disabled:opacity-30"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, qty, true)}
                className="flex-1 h-12 px-6 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase inline-flex items-center justify-center gap-2 hover:bg-[#243B63] disabled:bg-[#E5E2DC] disabled:text-[#525866] transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{outOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleBuyNow}
                className="h-12 px-6 border border-[#101B35] text-[#101B35] text-xs font-semibold tracking-wider uppercase hover:bg-[#F2EFE9] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                Buy Now
              </button>
            </div>
          </div>

          {/* Fragrance Notes Pyramid */}
          {(product.notesTop || product.notesHeart || product.notesBase) && (
            <div className="bg-white border border-black/[0.07] p-6 space-y-4">
              <h2 className="font-serif text-2xl text-[#101B35]">Olfactory Notes</h2>
              <dl className="space-y-3 text-sm">
                {product.notesTop && (
                  <div className="grid grid-cols-3 gap-2 border-b border-black/[0.06] pb-2.5">
                    <dt className="text-xs uppercase tracking-[0.12em] text-[#525866]">Top Notes</dt>
                    <dd className="col-span-2 text-[#1C1F26]">{product.notesTop}</dd>
                  </div>
                )}
                {product.notesHeart && (
                  <div className="grid grid-cols-3 gap-2 border-b border-black/[0.06] pb-2.5">
                    <dt className="text-xs uppercase tracking-[0.12em] text-[#525866]">Heart Notes</dt>
                    <dd className="col-span-2 text-[#1C1F26]">{product.notesHeart}</dd>
                  </div>
                )}
                {product.notesBase && (
                  <div className="grid grid-cols-3 gap-2">
                    <dt className="text-xs uppercase tracking-[0.12em] text-[#525866]">Base Notes</dt>
                    <dd className="col-span-2 text-[#1C1F26]">{product.notesBase}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Provenance, Condition & Delivery */}
          <div className="bg-[#F2EFE9] border border-black/[0.07] p-6 space-y-4 text-xs leading-relaxed">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#9E814B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#101B35] text-sm">
                  Provenance & Seller Disclosure
                </p>
                <p className="text-[#525866]">{product.authenticityNote}</p>
                <p className="text-[#1C1F26] pt-1">
                  <span className="font-semibold">Condition:</span> {product.condition}
                </p>
                <p className="text-[#1C1F26]">
                  <span className="font-semibold">Return Eligibility:</span> {product.returnEligibility}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-3 border-t border-black/[0.08]">
              <Truck className="w-4 h-4 text-[#9E814B] shrink-0 mt-0.5" />
              <div className="text-[#525866]">
                <p className="font-semibold text-[#101B35]">Pakistan Delivery</p>
                <p className="tabular-nums">
                  Standard courier {formatPkr(siteContent.standardDeliveryFeePkr)} (free above{' '}
                  {formatPkr(siteContent.freeDeliveryThresholdPkr)}). Express White-Glove available in Karachi, Lahore & Islamabad.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Fragrances */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 pt-12 border-t border-black/10">
          <h2 className="font-serif text-3xl text-[#101B35] mb-8">
            Complementary Fragrances
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
