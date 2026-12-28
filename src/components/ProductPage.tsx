import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageSquare,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE, type Product } from '../types';
import { SafeImage } from './SafeImage';

interface ProductPageProps {
  product: Product;
  allProducts: Product[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product, size: string, quantity: number) => void;
  onBuyNow: (product: Product, size: string, quantity: number) => void;
  onOpenChat: () => void;
}

const SIZE_GUIDE_ROWS = [
  { size: 'XS', chest: '32–34"', waist: '25–27"', hips: '35–37"' },
  { size: 'S', chest: '34–36"', waist: '27–29"', hips: '37–39"' },
  { size: 'M', chest: '37–39"', waist: '30–32"', hips: '40–42"' },
  { size: 'L', chest: '40–42"', waist: '33–35"', hips: '43–45"' },
  { size: 'XL', chest: '43–45"', waist: '36–38"', hips: '46–48"' },
];

export function ProductPage({
  product,
  allProducts,
  onBack,
  onSelectProduct,
  onAddToBag,
  onBuyNow,
  onOpenChat,
}: ProductPageProps) {
  const { wishlist, toggleWishlist } = useAuth();
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'M');
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<'details' | 'shipping' | 'care' | null>('details');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    setSelectedSize(product.sizes[0] || 'M');
    setQuantity(1);
    setOpenAccordion('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const scriptId = 'amaru-product-schema';
    document.getElementById(scriptId)?.remove();
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: product.description || product.subtitle || product.title,
      category: product.category,
      material: product.material || undefined,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'ZAR',
        price: product.price,
        availability:
          product.stock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'ClothingStore',
          name: 'Amaru Fashion Store',
        },
      },
    });
    document.head.appendChild(script);
    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [product]);

  const isWishlisted = wishlist.some((w) => w.productId === product.id);
  const outOfStock = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(20, product.stock || 1));

  const relatedProducts = useMemo(() => {
    const sameCategory = allProducts.filter(
      (p) => p.id !== product.id && p.category === product.category
    );
    const others = allProducts.filter(
      (p) => p.id !== product.id && p.category !== product.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [allProducts, product.id, product.category]);

  const toggleSection = (section: 'details' | 'shipping' | 'care') => {
    setOpenAccordion((prev) => (prev === section ? null : section));
  };

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] pb-24 lg:pb-16">
      <div className="max-w-[1280px] mx-auto px-6 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-2 text-xs text-[#666460] dark:text-[#9E9B94] min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 hover:text-[#111110] dark:hover:text-[#F4F3EF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              Shop
            </button>
            <span aria-hidden="true">/</span>
            <span className="whitespace-nowrap shrink-0">{product.category}</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#111110] dark:text-[#F4F3EF] truncate">{product.title}</span>
          </div>
        </div>

        {/* Main 2-column Contiguous Purchase Module */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Sticky Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#F2F1EE] dark:bg-[#1D201E] aspect-[3/4] sm:aspect-[4/5] overflow-hidden border border-[#E6E5E1] dark:border-[#282C2A]">
              <SafeImage
                src={product.imageUrl}
                alt={product.title}
                fallbackLabel={product.title}
                fallbackCategory={product.category}
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-5 flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF]">Complimentary Shipping</p>
                  <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                    Free standard delivery on orders over {formatCurrency(FREE_SHIPPING_THRESHOLD)}.
                  </p>
                </div>
              </div>
              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-5 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF]">Atelier Guarantee</p>
                  <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                    30-day unworn returns and minor tailoring consultations via Live Chat.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sticky Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs text-[#666460] dark:text-[#9E9B94] mb-2">
              <span>{product.category}</span>
              {product.tag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.tag}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className={outOfStock ? 'text-[#B91C1C] dark:text-[#F87171] font-medium' : 'text-[#1F3A32] dark:text-[#66B99C] font-medium'}>
                {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal leading-tight mb-2">
              {product.title}
            </h1>
            {product.subtitle && (
              <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-4">{product.subtitle}</p>
            )}

            <p className="text-2xl font-medium text-[#111110] dark:text-[#F4F3EF] tabular-nums pb-6 mb-6 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              {formatCurrency(product.price)}
            </p>

            {/* Size Selection */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF]">
                  Size: <span className="text-[#666460] dark:text-[#9E9B94] font-normal">{selectedSize}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Size Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[52px] px-3.5 py-2.5 text-xs font-medium border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#111110] dark:bg-[#2B2E2C] text-white border-[#111110] dark:border-[#F4F3EF]'
                        : 'bg-white dark:bg-[#151716] text-[#111110] dark:text-[#F4F3EF] border-[#D4D2CC] dark:border-[#393F3C] hover:border-[#111110] dark:hover:border-[#8C8980]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="mb-6">
              <span className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-2">Quantity</span>
              <div className="inline-flex items-center border border-[#D4D2CC] dark:border-[#393F3C]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2.5 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-5 text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="px-3 py-2.5 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="space-y-3 mb-6">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToBag(product, selectedSize, quantity)}
                className="w-full py-3.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {outOfStock
                  ? 'Currently Unavailable'
                  : `Add to Bag — ${formatCurrency(product.price * quantity)}`}
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onBuyNow(product, selectedSize, quantity)}
                className="w-full py-3 bg-[#111110] dark:bg-[#2B2E2C] text-white text-sm font-medium hover:bg-[#272624] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Buy Now — Proceed to Checkout
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleWishlist(product)}
                  className="py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#1F3A32] dark:fill-[#66B99C] text-[#1F3A32] dark:text-[#66B99C]' : ''}`}
                    strokeWidth={1.5}
                  />
                  {isWishlisted ? 'Saved' : 'Save Piece'}
                </button>
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Ask Stylist
                </button>
              </div>
            </div>

            {/* Collapsible Details */}
            <div className="divide-y divide-[#E6E5E1] dark:divide-[#282C2A] border-t border-b border-[#E6E5E1] dark:border-[#282C2A]">
              {[
                {
                  id: 'details' as const,
                  title: 'Design Notes & Composition',
                  body: (
                    <div className="space-y-2 text-xs leading-relaxed text-[#4B4945] dark:text-[#C9C7C1]">
                      <p>{product.description || product.subtitle}</p>
                      {product.material && (
                        <p>
                          Fabric: <span className="font-medium text-[#111110] dark:text-[#F4F3EF]">{product.material}</span>
                        </p>
                      )}
                    </div>
                  ),
                },
                {
                  id: 'shipping' as const,
                  title: 'Delivery & Returns',
                  body: (
                    <p className="text-xs leading-relaxed text-[#4B4945] dark:text-[#C9C7C1]">
                      Standard courier ships within 3–5 business days ({formatCurrency(STANDARD_SHIPPING_FEE)}, or complimentary over{' '}
                      {formatCurrency(FREE_SHIPPING_THRESHOLD)}). Express 1–2 day air delivery and
                      complimentary boutique pickup are selectable at checkout. Unworn pieces may be
                      exchanged or returned within 30 days.
                    </p>
                  ),
                },
                {
                  id: 'care' as const,
                  title: 'Garment Care',
                  body: (
                    <p className="text-xs leading-relaxed text-[#4B4945] dark:text-[#C9C7C1]">
                      Air on a wide sculpted hanger between wears and steam lightly rather than
                      over-pressing. Dry clean natural wool and silk minimally using a specialist
                      eco-cleaner. Fold knitwear flat out of direct sunlight.
                    </p>
                  ),
                },
              ].map((sec) => {
                const open = openAccordion === sec.id;
                return (
                  <div key={sec.id}>
                    <button
                      type="button"
                      onClick={() => toggleSection(sec.id)}
                      className="w-full py-3.5 flex items-center justify-between text-xs font-medium text-[#111110] dark:text-[#F4F3EF] cursor-pointer"
                    >
                      {sec.title}
                      {open ? <ChevronUp className="w-4 h-4 text-[#666460] dark:text-[#9E9B94]" /> : <ChevronDown className="w-4 h-4 text-[#666460] dark:text-[#9E9B94]" />}
                    </button>
                    {open && <div className="pb-4">{sec.body}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Related Pieces */}
        {relatedProducts.length > 0 && (
          <section className="mt-20 pt-12 border-t border-[#E6E5E1] dark:border-[#282C2A]">
            <div className="flex items-end justify-between mb-8">
              <div>
                <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">Curated Pairing</p>
                <h2 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal">
                  Complete the Look
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {relatedProducts.map((rel) => (
                <article key={rel.id} className="group">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(rel)}
                    className="w-full block text-left cursor-pointer"
                  >
                    <div className="aspect-[3/4] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden mb-3">
                      <SafeImage
                        src={rel.imageUrl}
                        alt={rel.title}
                        fallbackLabel={rel.title}
                        fallbackCategory={rel.category}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-0.5">{rel.category}</p>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] group-hover:text-[#1F3A32] transition-colors">
                        {rel.title}
                      </h3>
                      <span className="text-sm tabular-nums text-[#111110] dark:text-[#F4F3EF] shrink-0">
                        {formatCurrency(rel.price)}
                      </span>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white dark:bg-[#151716] border-t border-[#E6E5E1] dark:border-[#282C2A] px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] truncate">{product.title}</p>
          <p className="text-sm font-semibold tabular-nums text-[#111110] dark:text-[#F4F3EF]">
            {formatCurrency(product.price * quantity)} · {selectedSize}
          </p>
        </div>
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => onAddToBag(product, selectedSize, quantity)}
          className="px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
        >
          {outOfStock ? 'Sold Out' : 'Add to Bag'}
        </button>
      </div>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] max-w-md w-full p-6"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF]">Amaru Size Guide</h2>
              <button
                type="button"
                aria-label="Close size guide"
                onClick={() => setSizeGuideOpen(false)}
                className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-4">
              Body measurements in inches. Between sizes? Take your larger size for relaxed layering.
            </p>
            <table className="w-full text-left text-xs border-t border-[#E6E5E1] dark:border-[#282C2A]">
              <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Size</th>
                  <th className="py-2.5 px-3 font-medium">Chest</th>
                  <th className="py-2.5 px-3 font-medium">Waist</th>
                  <th className="py-2.5 px-3 font-medium">Hips</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624] tabular-nums">
                {SIZE_GUIDE_ROWS.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2.5 px-3 font-semibold text-[#111110] dark:text-[#F4F3EF]">{row.size}</td>
                    <td className="py-2.5 px-3 text-[#4B4945] dark:text-[#C9C7C1]">{row.chest}</td>
                    <td className="py-2.5 px-3 text-[#4B4945] dark:text-[#C9C7C1]">{row.waist}</td>
                    <td className="py-2.5 px-3 text-[#4B4945] dark:text-[#C9C7C1]">{row.hips}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
