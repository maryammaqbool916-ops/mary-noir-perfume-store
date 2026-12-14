import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPkr, getEffectivePrice, setPageTitle } from '../lib/formatters';
import { ProductCard } from '../components/ProductCard';
import type { FragranceCategory } from '../types/store';

interface ShopPageProps {
  presetCategory?: FragranceCategory;
  presetCollection?: 'gifts' | 'bestsellers';
}

const PAGE_SIZE = 9;

export function ShopPage({ presetCategory, presetCollection }: ShopPageProps) {
  const { products, brands } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const [searchText, setSearchText] = useState(initialQuery);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    presetCategory || 'all',
  );
  const [selectedFamily, setSelectedFamily] = useState<string>('all');
  const [selectedFocus, setSelectedFocus] = useState<string>(
    presetCollection || 'all',
  );
  const [maxPrice, setMaxPrice] = useState<number>(120000);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('featured');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedCategory(presetCategory || 'all');
  }, [presetCategory]);

  useEffect(() => {
    setSelectedFocus(presetCollection || 'all');
  }, [presetCollection]);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setSearchText(q);
  }, [searchParams]);

  const pageHeading = presetCategory
    ? `${presetCategory}’s Fragrances`
    : presetCollection === 'gifts'
      ? 'Gifts & Signature Sets'
      : presetCollection === 'bestsellers'
        ? 'Best Sellers'
        : 'All Fragrances';

  useEffect(() => {
    setPageTitle(pageHeading);
  }, [pageHeading]);

  const activeProducts = useMemo(
    () => products.filter((p) => !p.archived),
    [products],
  );

  const fragranceFamilies = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeProducts) {
      if (p.fragranceFamily) set.add(p.fragranceFamily);
    }
    return Array.from(set).sort();
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();

    const list = activeProducts.filter((p) => {
      if (selectedBrandId !== 'all' && p.brandId !== selectedBrandId) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedFamily !== 'all' && p.fragranceFamily !== selectedFamily) return false;
      if (selectedFocus === 'gifts' && !p.giftWorthy && !p.bestSeller) return false;
      if (selectedFocus === 'bestsellers' && !p.bestSeller) return false;
      if (selectedFocus === 'new' && !p.newArrival) return false;

      const price = getEffectivePrice(p.pricePkr, p.salePricePkr);
      if (price > maxPrice) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;

      if (q) {
        const haystack = [
          p.name,
          p.brandName,
          p.fragranceFamily,
          p.concentration,
          p.sku,
          p.notesTop || '',
          p.notesHeart || '',
          p.notesBase || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      const priceA = getEffectivePrice(a.pricePkr, a.salePricePkr);
      const priceB = getEffectivePrice(b.pricePkr, b.salePricePkr);
      if (sortBy === 'price-asc') return priceA - priceB;
      if (sortBy === 'price-desc') return priceB - priceA;
      if (sortBy === 'popularity') return b.popularityScore - a.popularityScore;
      if (sortBy === 'newest') return Number(b.newArrival) - Number(a.newArrival);
      // featured default
      if (a.featured !== b.featured) return Number(b.featured) - Number(a.featured);
      return b.popularityScore - a.popularityScore;
    });
  }, [
    activeProducts,
    inStockOnly,
    maxPrice,
    searchText,
    selectedBrandId,
    selectedCategory,
    selectedFamily,
    selectedFocus,
    sortBy,
  ]);

  const displayedProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredProducts.length;

  const resetFilters = () => {
    setSearchText('');
    setSearchParams({});
    setSelectedBrandId('all');
    setSelectedCategory(presetCategory || 'all');
    setSelectedFamily('all');
    setSelectedFocus(presetCollection || 'all');
    setMaxPrice(120000);
    setInStockOnly(false);
    setSortBy('featured');
    setVisibleCount(PAGE_SIZE);
  };

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <label htmlFor="shop-search" className="block text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold mb-2">
          Search
        </label>
        <input
          id="shop-search"
          type="text"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Name, brand, note, SKU..."
          className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
        />
      </div>

      <div>
        <label htmlFor="filter-category" className="block text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold mb-2">
          Category
        </label>
        <select
          id="filter-category"
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
        >
          <option value="all">All Categories</option>
          <option value="Men">Men</option>
          <option value="Women">Women</option>
          <option value="Unisex">Unisex</option>
        </select>
      </div>

      <div>
        <label htmlFor="filter-brand" className="block text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold mb-2">
          Fragrance House
        </label>
        <select
          id="filter-brand"
          value={selectedBrandId}
          onChange={(e) => {
            setSelectedBrandId(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
        >
          <option value="all">All Houses</option>
          {brands
            .filter((b) => b.active)
            .map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-family" className="block text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold mb-2">
          Fragrance Family
        </label>
        <select
          id="filter-family"
          value={selectedFamily}
          onChange={(e) => {
            setSelectedFamily(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
        >
          <option value="all">All Families</option>
          {fragranceFamilies.map((family) => (
            <option key={family} value={family}>
              {family}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-collection" className="block text-xs uppercase tracking-[0.14em] text-[#525866] font-semibold mb-2">
          Curation
        </label>
        <select
          id="filter-collection"
          value={selectedFocus}
          onChange={(e) => {
            setSelectedFocus(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full px-3.5 py-2.5 bg-white border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
        >
          <option value="all">All Releases</option>
          <option value="bestsellers">Best Sellers</option>
          <option value="new">New Arrivals</option>
          <option value="gifts">Gift Worthy</option>
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs mb-2">
          <label htmlFor="filter-price" className="uppercase tracking-[0.14em] text-[#525866] font-semibold">
            Max Price
          </label>
          <span className="font-mono tabular-nums text-[#101B35] font-medium">
            {formatPkr(maxPrice)}
          </span>
        </div>
        <input
          id="filter-price"
          type="range"
          min={25000}
          max={120000}
          step={2500}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setVisibleCount(PAGE_SIZE);
          }}
          className="w-full accent-[#101B35]"
        />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-[#1C1F26] cursor-pointer">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => setInStockOnly(e.target.checked)}
          className="w-4 h-4 accent-[#101B35]"
        />
        <span>In stock only</span>
      </label>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2.5 px-4 border border-black/15 text-xs font-medium text-[#1C1F26] hover:bg-[#F2EFE9] transition-colors"
      >
        Reset Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-black/10 pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
            MARY NOIR Vault
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#101B35] mt-1">
            {pageHeading}
          </h1>
          <p className="text-sm text-[#525866] mt-2 tabular-nums">
            Showing {displayedProducts.length} of {filteredProducts.length} curated fragrances
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 border border-black/15 bg-white text-xs font-medium"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-xs text-[#525866] whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2.5 bg-white border border-black/15 text-xs font-medium text-[#1C1F26] focus:outline-none focus:border-[#101B35]"
            >
              <option value="featured">Featured</option>
              <option value="popularity">Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">New Arrivals</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="bg-white border border-black/[0.07] p-6 sticky top-24">
            {filterPanel}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {displayedProducts.length === 0 ? (
            <div className="bg-white border border-black/[0.07] p-12 text-center space-y-4">
              <h2 className="font-serif text-2xl text-[#101B35]">
                No fragrances matched your current selection
              </h2>
              <p className="text-sm text-[#525866]">
                Adjust your brand, price ceiling, or search keywords to explore the full collection.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63] transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {displayedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {hasMore && (
                <div className="mt-10 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="px-8 py-3 border border-[#101B35] text-[#101B35] text-xs font-semibold tracking-wide hover:bg-[#101B35] hover:text-[#FAF8F4] transition-colors"
                  >
                    Load More Fragrances ({filteredProducts.length - displayedProducts.length} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#101B35]/60 lg:hidden">
          <div className="w-80 max-w-[85vw] bg-[#FAF8F4] h-full p-6 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-black/10 pb-4 mb-6">
              <h2 className="font-serif text-2xl text-[#101B35]">Refine Catalogue</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-[#525866]"
                aria-label="Close filters"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterPanel}
          </div>
          <div className="flex-1" onClick={() => setMobileFiltersOpen(false)} />
        </div>
      )}
    </div>
  );
}
