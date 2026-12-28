import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Heart,
  MapPin,
  MessageSquare,
  Scissors,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { JOURNAL_CRAFT_IMAGE } from '../data/starterData';

const HERO_BACKGROUND_IMAGE = '/src/assets/images/product_cashmere_knit_1798472181376.jpg';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  PRODUCT_CATEGORIES,
  STORE_CONTACT,
  type AppView,
  type Product,
  type ProductCategory,
} from '../types';
import { SafeImage } from './SafeImage';

interface StorefrontProps {
  products: Product[];
  loading: boolean;
  onAddToBag: (product: Product, size: string) => void;
  onOpenProduct: (product: Product) => void;
  onNavigate: (view: AppView) => void;
}

const HERO_FEATURES = [
  { label: 'Rustenburg Mall Pickup', detail: 'Ready in 24 hours at Shop no 30' },
  { label: 'Live Stylist Support', detail: 'Sizing & order help in real time' },
  { label: 'Natural Fiber Craft', detail: 'Double-faced wool, silk & cashmere' },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    number: '01.',
    title: 'Explore & Choose',
    description:
      'Browse seasonal outerwear, bias-cut silk, tailoring, and knitwear with detailed material notes and transparent pricing.',
  },
  {
    number: '02.',
    title: 'Personalize Your Fit',
    description:
      'Use our measurement guide or open Live Chat to confirm exact drape, sleeve length, or in-store stock before ordering.',
  },
  {
    number: '03.',
    title: 'Pickup or Local Delivery',
    description:
      'Collect directly at Shop no 30 Rustenburg Mall or select courier delivery across Rustenburg, North West, and nationwide.',
  },
] as const;

const STORE_BENEFITS = [
  {
    icon: MapPin,
    title: 'Complimentary Boutique Pickup',
    description:
      'Reserve online and collect in person at Shop no 30 Rustenburg Mall, Rustenburg 0299 with zero pickup fee.',
  },
  {
    icon: MessageSquare,
    title: 'Direct Atelier Live Chat',
    description:
      'Message our styling team directly from any page or reach us on WhatsApp at 0678144919 for immediate assistance.',
  },
  {
    icon: Scissors,
    title: 'Enduring Natural Fibers',
    description:
      'Every piece is crafted from breathable virgin wool, mulberry silk, Belgian linen, and Grade-A cashmere built to last.',
  },
  {
    icon: CreditCard,
    title: 'Flexible Payment Options',
    description:
      'Complete orders seamlessly with Cash on Delivery, Card on Pickup at the boutique, or direct Bank Transfer.',
  },
  {
    icon: Truck,
    title: 'Reliable Courier Dispatch',
    description:
      'Standard 3–5 day delivery (complimentary over R 2,500) or 1–2 day express dispatch tracked inside your member account.',
  },
  {
    icon: ShieldCheck,
    title: '30-Day Easy Exchanges',
    description:
      'Unworn garments can be exchanged for another size or returned within 30 days in-store or via courier.',
  },
] as const;

export function Storefront({
  products,
  loading,
  onAddToBag,
  onOpenProduct,
  onNavigate,
}: StorefrontProps) {
  const { wishlist, toggleWishlist } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.subtitle || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.material || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'name') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    return sorted;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const isWishlisted = (productId: string) => wishlist.some((item) => item.productId === productId);

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D]">
      {/* Hero Campaign with Full-Bleed Background Image */}
      <section
        aria-labelledby="hero-heading"
        className="relative overflow-hidden border-b border-[#E6E5E1] dark:border-[#282C2A] bg-[#141715]"
      >
        <img
          src={HERO_BACKGROUND_IMAGE}
          alt="Deep forest-green ribbed cashmere knit sweater resting on warm travertine stone — Amaru Fashion Store hero backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0D0F0E]/90 via-[#0D0F0E]/74 to-[#0D0F0E]/32"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D0F0E]/75 via-transparent to-[#0D0F0E]/20"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12 py-16 sm:py-20 lg:py-24 min-h-[520px] lg:min-h-[600px] flex flex-col justify-between">
          <div className="max-w-2xl">
            <p className="text-xs text-[#E5E3DD] tracking-[0.06em] mb-4">
              {STORE_CONTACT.addressLine1} · {STORE_CONTACT.addressLine2}
            </p>
            <h1
              id="hero-heading"
              className="font-display text-[clamp(2.6rem,4.8vw,4.35rem)] leading-[1.04] font-normal text-white text-balance mb-5"
            >
              Quiet tailoring shaped for everyday permanence.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#E5E3DD] max-w-[46ch] mb-8">
              Architectural coats, fluid mulberry silk, and traceable cashmere crafted in small
              numbered runs for shoppers in Rustenburg and across South Africa.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <a
                href="#collection"
                className="btn-smooth inline-flex items-center gap-2 px-6 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] hover:shadow-md whitespace-nowrap shrink-0"
              >
                Explore Collection
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </a>
              <a
                href="#how-it-works"
                className="btn-smooth inline-flex items-center gap-2 px-5 py-3 border border-white/55 bg-white/10 backdrop-blur-sm text-white text-sm font-medium hover:bg-white/20 hover:border-white whitespace-nowrap shrink-0"
              >
                How It Works
              </a>
            </div>
          </div>

          {/* Hero Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 mt-12 border-t border-white/20 max-w-3xl">
            {HERO_FEATURES.map((feat) => (
              <div key={feat.label}>
                <p className="text-xs font-semibold text-white">{feat.label}</p>
                <p className="text-[11px] text-[#D8D5CD] mt-0.5 leading-snug">{feat.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Collection */}
      <section
        id="collection"
        aria-labelledby="collection-heading"
        className="max-w-[1280px] mx-auto px-6 py-16 lg:py-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E6E5E1] dark:border-[#282C2A]">
          <div>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-2">
              Amaru Ready-to-Wear · <span className="tabular-nums">{filteredProducts.length}</span> pieces
            </p>
            <h2
              id="collection-heading"
              className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal"
            >
              Current Collection
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#666460] dark:text-[#9E9B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search garments or fabrics..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] text-sm text-[#111110] dark:text-[#F4F3EF] placeholder:text-[#8E8B85] transition-colors focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
              />
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] text-sm text-[#111110] dark:text-[#F4F3EF] transition-colors focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81] cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto py-5 mb-4">
          {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`btn-smooth px-3.5 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#111110] dark:bg-[#2B2E2C] text-white'
                    : 'bg-transparent text-[#666460] dark:text-[#9E9B94] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {[0, 1, 2].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] bg-[#ECEAE4] mb-4" />
                <div className="h-3 w-20 bg-[#ECEAE4] mb-2" />
                <div className="h-5 w-48 bg-[#ECEAE4] mb-2" />
                <div className="h-4 w-16 bg-[#ECEAE4]" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] py-16 px-6 text-center">
            <h3 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">No pieces match your filter</h3>
            <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-6">
              Try clearing your search or selecting another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="btn-smooth px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filteredProducts.map((product) => {
              const saved = isWishlisted(product.id);
              return (
                <article
                  key={product.id}
                  className="card-lift group bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-[3/4] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="w-full h-full block text-left cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={`${product.title} – Amaru Fashion Store Rustenburg`}
                        fallbackLabel={product.title}
                        fallbackCategory={product.category}
                        className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </button>

                    <button
                      type="button"
                      aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
                      onClick={() => void toggleWishlist(product)}
                      className="btn-smooth absolute top-3 right-3 w-9 h-9 bg-white/85 dark:bg-[#151716]/85 backdrop-blur-sm hover:bg-white dark:hover:bg-[#1D201E] flex items-center justify-center border border-[#E6E5E1] dark:border-[#282C2A] cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${saved ? 'fill-[#1F3A32] dark:fill-[#66B99C] text-[#1F3A32] dark:text-[#66B99C]' : 'text-[#111110] dark:text-[#F4F3EF]'}`}
                        strokeWidth={1.5}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddToBag(product, product.sizes[0] || 'M')}
                      className="btn-smooth absolute inset-x-3 bottom-3 py-2.5 bg-white/90 dark:bg-[#151716]/90 backdrop-blur-sm hover:bg-[#111110] dark:hover:bg-[#383C3A] hover:text-white text-[#111110] dark:text-[#F4F3EF] text-xs font-medium border border-[#E6E5E1] dark:border-[#282C2A] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    >
                      Quick Add ({product.sizes[0] || 'M'})
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#666460] dark:text-[#9E9B94] mb-1">
                      <span>{product.category}</span>
                      {product.tag && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.tag}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="text-[15px] font-semibold text-[#111110] dark:text-[#F4F3EF] hover:text-[#1F3A32] dark:hover:text-[#66B99C] text-left transition-colors cursor-pointer"
                      >
                        {product.title}
                      </button>
                      <span className="text-[15px] font-medium text-[#111110] dark:text-[#F4F3EF] tabular-nums shrink-0">
                        {formatCurrency(product.price)}
                      </span>
                    </div>
                    {product.subtitle && (
                      <p className="text-[13px] text-[#666460] dark:text-[#9E9B94] mt-1 line-clamp-1">
                        {product.subtitle}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="bg-white dark:bg-[#151716] border-t border-b border-[#E6E5E1] dark:border-[#282C2A]"
      >
        <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-20">
          <div className="max-w-xl mb-12">
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-2">Seamless Ordering · Online to Boutique</p>
            <h2
              id="how-it-works-heading"
              className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-3"
            >
              How It Works
            </h2>
            <p className="text-[15px] text-[#666460] dark:text-[#9E9B94] leading-relaxed">
              Designed for effortless shopping whether you visit us inside Rustenburg Mall or order
              for doorstep courier delivery.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div
                key={step.number}
                className="card-lift bg-[#FAFAFA] dark:bg-[#0D0E0D] border border-[#E6E5E1] dark:border-[#282C2A] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] p-7 flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono text-xs text-[#1F3A32] dark:text-[#66B99C] block mb-4">
                    {step.number}
                  </span>
                  <h3 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-2.5">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#666460] dark:text-[#9E9B94]">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Grid */}
      <section
        id="benefits"
        aria-labelledby="benefits-heading"
        className="max-w-[1280px] mx-auto px-6 py-16 lg:py-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-xl">
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-2">Why Shop With Amaru</p>
            <h2
              id="benefits-heading"
              className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal"
            >
              Crafted service for every order
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="btn-smooth self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] bg-white dark:bg-[#151716] text-[#111110] dark:text-[#F4F3EF] text-xs font-medium hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
            Speak with a Stylist
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {STORE_BENEFITS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="card-lift bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] p-6"
            >
              <div className="w-10 h-10 bg-[#F2F1EE] dark:bg-[#1D201E] flex items-center justify-center mb-4">
                <Icon className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
              </div>
              <h3 className="text-[15px] font-semibold text-[#111110] dark:text-[#F4F3EF] mb-2">{title}</h3>
              <p className="text-sm leading-relaxed text-[#666460] dark:text-[#9E9B94]">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Visit Rustenburg Mall & Journal Bridge */}
      <section
        id="visit"
        aria-labelledby="visit-heading"
        className="bg-white dark:bg-[#151716] border-t border-[#E6E5E1] dark:border-[#282C2A]"
      >
        <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 aspect-[4/3] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden border border-[#E6E5E1] dark:border-[#282C2A]">
            <SafeImage
              src={JOURNAL_CRAFT_IMAGE}
              alt="Inside the Amaru Fashion Store atelier drafting table with natural linen bolts and tailoring shears"
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              fallbackLabel="Amaru Atelier Notes"
              fallbackCategory="Journal"
            />
          </div>
          <div className="lg:col-span-6 max-w-lg">
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-3">
              Local Boutique · Rustenburg, North West
            </p>
            <h2
              id="visit-heading"
              className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal leading-tight mb-4"
            >
              Visit us at Rustenburg Mall or explore the Journal.
            </h2>
            <p className="text-[15px] leading-relaxed text-[#666460] dark:text-[#9E9B94] mb-6">
              Try seasonal tailoring in person at {STORE_CONTACT.fullAddress}, open Monday–Saturday
              09:00–18:00 and Sunday 09:00–15:00. Need directions or stock confirmation? Message us
              on WhatsApp at {STORE_CONTACT.phoneDisplay}.
            </p>

            <div className="flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="btn-smooth inline-flex items-center gap-2 px-6 py-3 bg-[#111110] dark:bg-[#2B2E2C] text-white text-sm font-medium hover:bg-[#1F3A32] hover:shadow-md cursor-pointer"
              >
                Read the Journal
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <a
                href={STORE_CONTACT.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-smooth inline-flex items-center gap-2 px-5 py-3 border border-[#D4D2CC] dark:border-[#393F3C] text-[#111110] dark:text-[#F4F3EF] text-sm font-medium hover:border-[#111110] dark:hover:border-[#8C8980]"
              >
                WhatsApp Boutique
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
