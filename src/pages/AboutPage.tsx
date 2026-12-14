import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, PackageCheck, Globe } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ATELIER_EDITORIAL_IMAGE } from '../data/seedCatalog';
import { setPageTitle } from '../lib/formatters';
import { ResilientImage } from '../components/ResilientImage';

export function AboutPage() {
  const { siteContent } = useStore();

  useEffect(() => {
    setPageTitle('About MARY NOIR');
  }, []);

  return (
    <div>
      <section className="bg-[#101B35] text-[#FAF8F4] border-b border-[#B89A62]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B89A62]">
              About MARY NOIR
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl leading-tight">
              A Dependable Standard for Fine Fragrance in Pakistan
            </h1>
            <p className="text-sm sm:text-base text-[#FAF8F4]/80 leading-relaxed">
              {siteContent.aboutStory}
            </p>
          </div>
          <div className="lg:col-span-6 aspect-[16/9] bg-[#0B1326] overflow-hidden">
            <ResilientImage
              src={ATELIER_EDITORIAL_IMAGE}
              alt="MARY NOIR Fragrance Curation Studio"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-black/[0.07] p-7 space-y-3">
            <ShieldCheck className="w-6 h-6 text-[#9E814B]" />
            <h2 className="font-serif text-2xl text-[#101B35]">Candid Provenance</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              MARY NOIR operates as an independent luxury curator. We never misrepresent ourselves as an authorised brand boutique and always state product origin, condition, and return terms explicitly.
            </p>
          </div>

          <div className="bg-white border border-black/[0.07] p-7 space-y-3">
            <PackageCheck className="w-6 h-6 text-[#9E814B]" />
            <h2 className="font-serif text-2xl text-[#101B35]">Batch & Seal Inspection</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Every bottle enters climate-controlled storage after verifying outer cellophane integrity, engraved lot codes, and batch consistency prior to publication in our catalogue.
            </p>
          </div>

          <div className="bg-white border border-black/[0.07] p-7 space-y-3">
            <Globe className="w-6 h-6 text-[#9E814B]" />
            <h2 className="font-serif text-2xl text-[#101B35]">Nationwide Precision</h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Transparent PKR pricing with Cash on Delivery in major cities, verified IBAN bank transfer, mobile wallet support, and real-time order tracking from dispatch to arrival.
            </p>
          </div>
        </div>

        <div className="bg-[#F2EFE9] border border-black/[0.07] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h3 className="font-serif text-3xl text-[#101B35]">Explore the Vault</h3>
            <p className="text-sm text-[#525866]">
              Browse signature releases across Chanel, Creed, Dior, Tom Ford, YSL, and Maison Francis Kurkdjian.
            </p>
          </div>
          <Link
            to="/shop"
            className="px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63] transition-colors whitespace-nowrap shrink-0"
          >
            Shop Catalogue
          </Link>
        </div>
      </section>
    </div>
  );
}
