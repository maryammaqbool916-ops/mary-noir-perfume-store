import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, ShieldCheck, Truck, CreditCard } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ATELIER_EDITORIAL_IMAGE, HERO_BANNER_IMAGE } from '../data/seedCatalog';
import { formatPkr, setPageTitle } from '../lib/formatters';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

export function HomePage() {
  const { brands, products, siteContent } = useStore();
  const [heroSearch, setHeroSearch] = useState('');
  const [collectionTab, setCollectionTab] = useState<'best' | 'new'>('best');
  const navigate = useNavigate();

  useEffect(() => {
    setPageTitle('Luxury Perfume Boutique');
  }, []);

  const activeProducts = useMemo(
    () => products.filter((p) => !p.archived),
    [products],
  );

  const featuredBrands = useMemo(
    () => brands.filter((b) => b.active).slice(0, 9),
    [brands],
  );

  const showcasedProducts = useMemo(() => {
    const filtered =
      collectionTab === 'best'
        ? activeProducts.filter((p) => p.bestSeller)
        : activeProducts.filter((p) => p.newArrival);
    return (filtered.length > 0 ? filtered : activeProducts)
      .sort((a, b) => b.popularityScore - a.popularityScore)
      .slice(0, 6);
  }, [activeProducts, collectionTab]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <div>
      {/* 1. Luxury Split Hero Section */}
      <section className="bg-[#101B35] text-[#FAF8F4] border-b border-[#B89A62]/20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 px-6 sm:px-10 lg:px-12 py-14 lg:py-20 flex flex-col justify-center space-y-7">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.22em] text-[#B89A62] font-medium">
                Pakistan Luxury Fragrance House
              </p>
              <h1
                className="font-serif text-4xl sm:text-5xl xl:text-[3.5rem] leading-[1.08] text-[#FAF8F4]"
                style={{ textWrap: 'balance' }}
              >
                {siteContent.heroTitle}
              </h1>
              <p className="text-[15px] leading-relaxed text-[#FAF8F4]/80 max-w-xl">
                {siteContent.heroSubtitle}
              </p>
            </div>

            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-2 max-w-xl"
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#FAF8F4]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search Chanel, Creed, Oud Wood, or note..."
                  aria-label="Search fragrances"
                  className="w-full pl-10 pr-4 py-3 bg-[#162447] border border-white/15 text-sm text-[#FAF8F4] placeholder:text-[#FAF8F4]/50 focus:outline-none focus:border-[#B89A62]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 bg-[#B89A62] text-[#101B35] text-xs font-semibold tracking-wider uppercase hover:bg-[#C9AE79] transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FAF8F4] text-[#101B35] text-xs font-semibold tracking-wide hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{siteContent.heroCtaLabel || 'Explore Catalogue'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/track"
                className="text-xs text-[#FAF8F4]/85 hover:text-[#B89A62] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Track Existing Order
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[520px] bg-[#0B1326]">
            <ResilientImage
              src={HERO_BANNER_IMAGE}
              alt="MARY NOIR sculpted midnight navy perfume bottle on cream travertine plinth"
              className="w-full h-full lg:h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#101B35]/60 via-transparent to-transparent pointer-events-none lg:hidden"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Full-width trust strip below hero split */}
        <div className="border-t border-white/10 bg-[#0D162C]">
          <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#FAF8F4]/80">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#B89A62] shrink-0" aria-hidden="true" />
              <span>Verified Batch Codes & Transparent Sourcing</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#B89A62] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Free Insured Courier Above {formatPkr(siteContent.freeDeliveryThresholdPkr)}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-[#B89A62] shrink-0" aria-hidden="true" />
              <span>COD · Bank Transfer · JazzCash / Easypaisa · Card</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Fragrance Houses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-black/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
              Curated Portfolio
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#101B35] mt-1">
              Featured Fragrance Houses
            </h2>
          </div>
          <Link
            to="/brands"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101B35] hover:text-[#B89A62] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View All Houses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {featuredBrands.slice(0, 5).map((brand) => (
            <Link
              key={brand.id}
              to={`/brand/${brand.slug}`}
              className="group bg-white border border-black/[0.07] p-5 flex flex-col justify-between gap-3 hover:border-[#B89A62] transition-colors"
            >
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#525866]">
                  {brand.originCountry}
                </p>
                <h3 className="font-serif text-xl text-[#101B35] mt-1 group-hover:text-[#9E814B] transition-colors">
                  {brand.name}
                </h3>
              </div>
              <span className="text-xs text-[#243B63] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                <span>Explore</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#525866]">
          <span className="font-medium text-[#1C1F26]">Also in vault:</span>
          {featuredBrands.slice(5).map((brand, idx) => (
            <React.Fragment key={brand.id}>
              {idx > 0 && <span aria-hidden="true">·</span>}
              <Link to={`/brand/${brand.slug}`} className="hover:text-[#101B35] underline underline-offset-4">
                {brand.name}
              </Link>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* 3. Best Sellers & New Arrivals Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
              Signature Selection
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#101B35] mt-1">
              {collectionTab === 'best' ? 'Most Requested Scents' : 'Recent Vault Arrivals'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="inline-flex bg-[#F2EFE9] p-1 border border-black/[0.06]">
              <button
                type="button"
                onClick={() => setCollectionTab('best')}
                className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === 'best'
                    ? 'bg-[#101B35] text-[#FAF8F4]'
                    : 'text-[#525866] hover:text-[#101B35]'
                }`}
              >
                Best Sellers
              </button>
              <button
                type="button"
                onClick={() => setCollectionTab('new')}
                className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  collectionTab === 'new'
                    ? 'bg-[#101B35] text-[#FAF8F4]'
                    : 'text-[#525866] hover:text-[#101B35]'
                }`}
              >
                New Arrivals
              </button>
            </div>

            <Link
              to="/shop"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#101B35] hover:text-[#B89A62] whitespace-nowrap shrink-0"
            >
              <span>Shop All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {showcasedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/men"
            className="px-5 py-2.5 border border-black/15 bg-white text-xs font-medium text-[#1C1F26] hover:border-[#101B35] transition-colors"
          >
            Shop Men
          </Link>
          <Link
            to="/women"
            className="px-5 py-2.5 border border-black/15 bg-white text-xs font-medium text-[#1C1F26] hover:border-[#101B35] transition-colors"
          >
            Shop Women
          </Link>
          <Link
            to="/unisex"
            className="px-5 py-2.5 border border-black/15 bg-white text-xs font-medium text-[#1C1F26] hover:border-[#101B35] transition-colors"
          >
            Shop Unisex
          </Link>
          <Link
            to="/gifts"
            className="px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-medium hover:bg-[#243B63] transition-colors"
          >
            Explore Gifts & Sets
          </Link>
        </div>
      </section>

      {/* 4. Provenance & Curation Editorial Section */}
      <section className="bg-white border-t border-black/[0.07]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 min-h-[280px] lg:min-h-[420px] bg-[#F2EFE9]">
            <ResilientImage
              src={ATELIER_EDITORIAL_IMAGE}
              alt="Perfumery essence flacons, agarwood oud, vanilla pods, and dried rose petals"
              className="w-full h-full lg:h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 px-6 sm:px-10 lg:px-14 py-14 flex flex-col justify-center space-y-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
              Sourcing & Integrity
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#101B35] leading-tight">
              Transparent Origin. Protected Transit.
            </h2>
            <p className="text-sm leading-relaxed text-[#525866]">
              Every flacon listed on MARY NOIR is inspected for intact cellophane wrapping, lot-code engraving, and temperature-controlled storage. We state sourcing origin, condition, and return terms candidly on every listing—without misleading boutique claims.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs text-[#1C1F26]">
              <div className="p-4 bg-[#FAF8F4] border border-black/[0.06] space-y-1">
                <p className="font-semibold text-[#101B35]">Sealed Batch Verification</p>
                <p className="text-[#525866]">
                  Lot codes and physical seal checks documented prior to dispatch.
                </p>
              </div>
              <div className="p-4 bg-[#FAF8F4] border border-black/[0.06] space-y-1">
                <p className="font-semibold text-[#101B35]">14-Day Sealed Return</p>
                <p className="text-[#525866]">
                  Straightforward returns on unopened packaging with intact cellophane.
                </p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#101B35] hover:text-[#B89A62] underline underline-offset-4"
              >
                <span>Read Our Sourcing Standards</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
