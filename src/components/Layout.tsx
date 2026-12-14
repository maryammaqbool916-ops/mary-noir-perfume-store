import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CartDrawer } from './CartDrawer';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    user,
    isAdmin,
    cartCount,
    setIsCartOpen,
    siteContent,
    toast,
  } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchModalOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-[13px] tracking-wide whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
      isActive
        ? 'text-[#B89A62] border-[#B89A62]'
        : 'text-[#FAF8F4]/85 border-transparent hover:text-[#FAF8F4] hover:border-[#B89A62]/60'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1F26]">
      {!bannerDismissed && siteContent.announcementText && (
        <div className="no-print bg-[#0B1326] text-[#FAF8F4]/90 border-b border-[#B89A62]/20 px-4 py-1.5 text-[12px] flex items-center justify-center relative">
          <p className="text-center pr-8 truncate">{siteContent.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="absolute right-3 p-1 text-[#FAF8F4]/60 hover:text-[#FAF8F4]"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-40 bg-[#101B35] text-[#FAF8F4] border-b border-[#B89A62]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#FAF8F4]/85 hover:text-[#FAF8F4]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.16em] text-[#FAF8F4] whitespace-nowrap shrink-0"
            >
              MARY NOIR
            </Link>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7"
          >
            <NavLink to="/shop" className={navLinkClass}>
              Shop All
            </NavLink>
            <NavLink to="/brands" className={navLinkClass}>
              Brands
            </NavLink>
            <NavLink to="/men" className={navLinkClass}>
              Men
            </NavLink>
            <NavLink to="/women" className={navLinkClass}>
              Women
            </NavLink>
            <NavLink to="/gifts" className={navLinkClass}>
              Gifts
            </NavLink>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              className="p-2 text-[#FAF8F4]/85 hover:text-[#B89A62] transition-colors whitespace-nowrap shrink-0"
              aria-label="Search fragrances"
            >
              <Search className="w-4 h-4" />
            </button>
            <Link
              to="/account"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#FAF8F4]/85 hover:text-[#B89A62] transition-colors whitespace-nowrap shrink-0"
              aria-label="My Account"
            >
              <UserIcon className="w-4 h-4" />
              <span>{user ? 'Account' : 'Sign In'}</span>
            </Link>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#B89A62] text-[#101B35] text-xs font-semibold tracking-wide hover:bg-[#C9AE79] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Quick Search Bar Modal */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#101B35]/70 backdrop-blur-[2px] flex items-start justify-center pt-20 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Search catalogue"
        >
          <div className="bg-white w-full max-w-2xl p-6 border border-black/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#101B35]">Search the Vault</h2>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="p-1.5 text-[#525866] hover:text-[#101B35]"
                aria-label="Close search"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSearchSubmit} className="flex gap-3">
              <input
                type="text"
                autoFocus
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by perfume, house (Creed, Tom Ford, Dior), or note..."
                className="flex-1 px-4 py-3 border border-black/15 text-sm focus:outline-none focus:border-[#101B35]"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wide hover:bg-[#243B63] transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>
            <div className="flex flex-wrap gap-3 text-xs text-[#525866] pt-1">
              <span>Popular:</span>
              {['Aventus', 'Baccarat Rouge 540', 'Oud Wood', 'Sauvage', 'Libre'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setSearchModalOpen(false);
                    navigate(`/shop?q=${encodeURIComponent(term)}`);
                  }}
                  className="text-[#243B63] hover:text-[#B89A62] underline underline-offset-2"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#101B35]/60">
          <div className="w-80 max-w-[85vw] bg-[#101B35] text-[#FAF8F4] h-full p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="font-serif text-xl tracking-[0.16em]">MARY NOIR</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-[#FAF8F4]/70 hover:text-[#FAF8F4]"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col space-y-3 text-sm">
                {[
                  { to: '/', label: 'Home' },
                  { to: '/shop', label: 'Shop All' },
                  { to: '/brands', label: 'Brands' },
                  { to: '/men', label: 'Men' },
                  { to: '/women', label: 'Women' },
                  { to: '/unisex', label: 'Unisex' },
                  { to: '/gifts', label: 'Gifts / Best Sellers' },
                  { to: '/track', label: 'Track Order' },
                  { to: '/about', label: 'About MARY NOIR' },
                  { to: '/contact', label: 'Contact & Policies' },
                  { to: '/account', label: 'My Account' },
                  ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard' }] : []),
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1.5 text-[#FAF8F4]/90 hover:text-[#B89A62] transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="pt-6 border-t border-white/10 text-xs text-[#FAF8F4]/60 space-y-1">
              <p>{siteContent.supportEmail}</p>
              <p>{siteContent.supportPhone}</p>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <main className="flex-1">{children}</main>

      <footer className="no-print bg-[#101B35] text-[#FAF8F4] border-t border-[#B89A62]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl tracking-[0.16em] text-[#FAF8F4]">
              MARY NOIR
            </h2>
            <p className="text-xs leading-relaxed text-[#FAF8F4]/75">
              Independent luxury fragrance boutique in Pakistan. Curated international houses with transparent sourcing, intact batch coding, and PKR checkout.
            </p>
            <p className="text-[11px] leading-relaxed text-[#FAF8F4]/55">
              Disclosure: MARY NOIR is an independent curator and does not claim authorised brand boutique status unless explicitly stated.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[#B89A62] font-semibold">
              Catalogue
            </h3>
            <ul className="space-y-2 text-xs text-[#FAF8F4]/80">
              <li><Link to="/shop" className="hover:text-[#B89A62]">Shop All Fragrances</Link></li>
              <li><Link to="/brands" className="hover:text-[#B89A62]">Luxury Houses</Link></li>
              <li><Link to="/men" className="hover:text-[#B89A62]">Men’s Collection</Link></li>
              <li><Link to="/women" className="hover:text-[#B89A62]">Women’s Collection</Link></li>
              <li><Link to="/unisex" className="hover:text-[#B89A62]">Unisex & Private Blend</Link></li>
              <li><Link to="/gifts" className="hover:text-[#B89A62]">Gifts & Best Sellers</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[#B89A62] font-semibold">
              Client Care
            </h3>
            <ul className="space-y-2 text-xs text-[#FAF8F4]/80">
              <li><Link to="/track" className="hover:text-[#B89A62]">Track Order Status</Link></li>
              <li><Link to="/account" className="hover:text-[#B89A62]">My Account & Orders</Link></li>
              <li><Link to="/about" className="hover:text-[#B89A62]">About MARY NOIR</Link></li>
              <li><Link to="/contact" className="hover:text-[#B89A62]">Contact & FAQs</Link></li>
              <li><Link to="/contact?tab=shipping" className="hover:text-[#B89A62]">Shipping & Returns</Link></li>
              <li><Link to="/contact?tab=privacy" className="hover:text-[#B89A62]">Privacy & Terms</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[#B89A62] font-semibold">
              Concierge & Portal
            </h3>
            <div className="space-y-2 text-xs text-[#FAF8F4]/80">
              <p>Email: {siteContent.supportEmail}</p>
              <p>Phone: {siteContent.supportPhone}</p>
              <p>WhatsApp: {siteContent.supportWhatsapp}</p>
              <p className="pt-2">
                <Link
                  to="/admin"
                  className="inline-block text-[#B89A62] hover:underline underline-offset-4"
                >
                  Admin Dashboard
                </Link>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#FAF8F4]/60">
            <p>© {new Date().getFullYear()} MARY NOIR. All prices displayed in PKR.</p>
            <p>Nationwide COD · Verified Bank Transfer · JazzCash / Easypaisa · Card</p>
          </div>
        </div>
      </footer>

      <CartDrawer />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 px-5 py-3 shadow-xl border text-xs font-medium max-w-sm ${
            toast.tone === 'error'
              ? 'bg-red-950 text-white border-red-700'
              : toast.tone === 'success'
                ? 'bg-[#101B35] text-[#FAF8F4] border-[#B89A62]/60'
                : 'bg-white text-[#1C1F26] border-black/15'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
