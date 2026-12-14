import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { setPageTitle } from '../lib/formatters';

export function BrandsPage() {
  const { brands, products } = useStore();

  useEffect(() => {
    setPageTitle('Luxury Fragrance Houses');
  }, []);

  const activeBrands = brands.filter((b) => b.active);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="max-w-2xl border-b border-black/10 pb-8 mb-10">
        <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
          Brand Directory
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#101B35] mt-1">
          Curated Fragrance Houses
        </h1>
        <p className="text-sm text-[#525866] mt-3 leading-relaxed">
          Explore internationally acclaimed perfumery houses stocked in our Pakistan vault. Each listing carries transparent sourcing notes and verified batch integrity.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {activeBrands.map((brand) => {
          const count = products.filter(
            (p) => !p.archived && p.brandId === brand.id,
          ).length;
          return (
            <Link
              key={brand.id}
              to={`/brand/${brand.slug}`}
              className="group bg-white border border-black/[0.07] p-7 flex flex-col justify-between gap-6 hover:border-[#B89A62] transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#525866]">
                  <span>{brand.originCountry}</span>
                  {brand.foundedYear && (
                    <span className="tabular-nums">Est. {brand.foundedYear}</span>
                  )}
                </div>
                <h2 className="font-serif text-3xl text-[#101B35] group-hover:text-[#9E814B] transition-colors">
                  {brand.name}
                </h2>
                <p className="text-sm text-[#525866] leading-relaxed">
                  {brand.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-xs">
                <span className="text-[#525866] tabular-nums">
                  {count} {count === 1 ? 'fragrance' : 'fragrances'} available
                </span>
                <span className="font-semibold text-[#101B35] inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
                  <span>View House</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
