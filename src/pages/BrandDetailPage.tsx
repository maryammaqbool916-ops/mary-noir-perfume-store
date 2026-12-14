import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { setPageTitle } from '../lib/formatters';
import { ProductCard } from '../components/ProductCard';

export function BrandDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { brands, products } = useStore();

  const brand = useMemo(
    () => brands.find((b) => b.slug === slug || b.id === slug),
    [brands, slug],
  );

  const brandProducts = useMemo(() => {
    if (!brand) return [];
    return products.filter((p) => !p.archived && p.brandId === brand.id);
  }, [brand, products]);

  useEffect(() => {
    setPageTitle(brand ? brand.name : 'Brand Not Found');
  }, [brand]);

  if (!brand) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[#101B35]">Fragrance House Not Found</h1>
        <p className="text-sm text-[#525866]">
          The requested brand page could not be located in our current directory.
        </p>
        <Link
          to="/brands"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to All Brands</span>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <section className="bg-[#101B35] text-[#FAF8F4] border-b border-[#B89A62]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-4">
          <Link
            to="/brands"
            className="inline-flex items-center gap-1.5 text-xs text-[#B89A62] hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Fragrance Houses</span>
          </Link>

          <div className="max-w-3xl space-y-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[#FAF8F4]/70">
              {brand.originCountry}
              {brand.foundedYear ? ` · Established ${brand.foundedYear}` : ''}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#FAF8F4]">
              {brand.name}
            </h1>
            <p className="text-sm sm:text-base text-[#FAF8F4]/80 leading-relaxed">
              {brand.description}
            </p>
            <p className="text-xs text-[#FAF8F4]/60 pt-1">
              Note: MARY NOIR curates {brand.name} products independently with verified batch seals and is not an authorised brand boutique.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-center justify-between mb-8">
          <h2 className="font-serif text-3xl text-[#101B35]">
            Available {brand.name} Selection ({brandProducts.length})
          </h2>
          <Link to="/shop" className="text-xs font-semibold text-[#243B63] hover:underline">
            Browse Full Catalogue
          </Link>
        </div>

        {brandProducts.length === 0 ? (
          <div className="bg-white border border-black/[0.07] p-12 text-center space-y-3">
            <p className="font-serif text-2xl text-[#101B35]">
              Currently Restocking
            </p>
            <p className="text-sm text-[#525866]">
              New {brand.name} allocations are verified regularly. Check back soon or explore our other houses.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {brandProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
