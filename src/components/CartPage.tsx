import { useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  FREE_SHIPPING_THRESHOLD,
  PROMO_CODES,
  STANDARD_SHIPPING_FEE,
  WELCOME15_MIN_SUBTOTAL,
  type AppliedPromo,
  type CartItem,
  type Product,
} from '../types';
import { SafeImage } from './SafeImage';

interface CartPageProps {
  items: CartItem[];
  appliedPromo: AppliedPromo | null;
  onApplyPromo: (promo: AppliedPromo | null) => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemove: (productId: string, size: string) => void;
  onClear: () => void;
  onOpenProduct: (product: Product) => void;
  onContinueShopping: () => void;
  onProceedToCheckout: () => void;
  onOpenAuth: (mode: 'signup' | 'login') => void;
}

export function CartPage({
  items,
  appliedPromo,
  onApplyPromo,
  onUpdateQty,
  onRemove,
  onClear,
  onOpenProduct,
  onContinueShopping,
  onProceedToCheckout,
  onOpenAuth,
}: CartPageProps) {
  const { user, toggleWishlist, notify } = useAuth();
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const qualifiesDiscount =
    appliedPromo?.discountPercent &&
    (appliedPromo.code !== 'WELCOME15' || subtotal >= WELCOME15_MIN_SUBTOTAL);
  const discountAmount = qualifiesDiscount
    ? Number(((subtotal * (appliedPromo.discountPercent || 0)) / 100).toFixed(2))
    : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal);
  const shippingEstimate =
    items.length === 0
      ? 0
      : remainingForFree === 0 || appliedPromo?.freeShipping
        ? 0
        : STANDARD_SHIPPING_FEE;
  const estimatedTotal = discountedSubtotal + shippingEstimate;
  const progressPct = Math.min(100, (discountedSubtotal / FREE_SHIPPING_THRESHOLD) * 100);

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    const match = PROMO_CODES[code];
    if (!match) {
      setPromoError('Invalid promo code. Try AMARU10, WELCOME15, or FREESHIP.');
      return;
    }
    if (match.code === 'WELCOME15' && subtotal < WELCOME15_MIN_SUBTOTAL) {
      setPromoError(`WELCOME15 requires a subtotal of at least ${formatCurrency(WELCOME15_MIN_SUBTOTAL)}.`);
      return;
    }
    onApplyPromo(match);
    setPromoInput('');
    notify(`Applied promo code ${match.code}.`, 'success');
  };

  const handleMoveToWishlist = async (item: CartItem) => {
    await toggleWishlist(item.product);
    onRemove(item.product.id, item.size);
  };

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[78vh] py-12 px-6">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E6E5E1] dark:border-[#282C2A]">
          <div>
            <button
              type="button"
              onClick={onContinueShopping}
              className="inline-flex items-center gap-1.5 text-xs text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              Continue Shopping
            </button>
            <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal">
              Shopping Cart
            </h1>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors cursor-pointer"
            >
              Clear Cart
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] py-20 px-6 text-center">
            <h2 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] mb-2">Your cart is empty</h2>
            <p className="text-sm text-[#666460] dark:text-[#9E9B94] max-w-md mx-auto mb-8">
              Explore our current atelier collection to add outerwear, silk pieces, tailoring, or
              cashmere essentials.
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer"
            >
              Browse Collection
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-8 space-y-4">
              {/* Free shipping meter */}
              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#111110] dark:text-[#F4F3EF] font-medium">
                    {shippingEstimate === 0
                      ? 'Your order qualifies for complimentary standard shipping.'
                      : `Add ${formatCurrency(remainingForFree)} more for complimentary standard shipping.`}
                  </span>
                  <span className="text-[#666460] dark:text-[#9E9B94] tabular-nums">{Math.round(progressPct)}%</span>
                </div>
                <div className="h-1.5 bg-[#F2F1EE] dark:bg-[#1D201E] w-full">
                  <div
                    className="h-full bg-[#1F3A32] dark:bg-[#2E6A57] transition-all duration-300"
                    style={{ width: `${shippingEstimate === 0 ? 100 : progressPct}%` }}
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] divide-y divide-[#E6E5E1] dark:divide-[#282C2A]">
                {items.map((item) => (
                  <div
                    key={`${item.product.id}-${item.size}`}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row gap-5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProduct(item.product)}
                      className="w-24 sm:w-28 aspect-[3/4] bg-[#F2F1EE] dark:bg-[#1D201E] shrink-0 overflow-hidden block cursor-pointer"
                    >
                      <SafeImage
                        src={item.product.imageUrl}
                        alt={item.product.title}
                        fallbackLabel={item.product.title}
                        fallbackCategory={item.product.category}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-0.5">
                              {item.product.category} · Size {item.size}
                            </p>
                            <button
                              type="button"
                              onClick={() => onOpenProduct(item.product)}
                              className="text-base font-semibold text-[#111110] dark:text-[#F4F3EF] hover:text-[#1F3A32] dark:hover:text-[#66B99C] text-left cursor-pointer"
                            >
                              {item.product.title}
                            </button>
                          </div>
                          <p className="text-base font-medium text-[#111110] dark:text-[#F4F3EF] tabular-nums shrink-0">
                            {formatCurrency(item.product.price * item.quantity)}
                          </p>
                        </div>
                        <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-1 tabular-nums">
                          Unit price: {formatCurrency(item.product.price)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 mt-5 pt-3 border-t border-[#F2F1EE] dark:border-[#222624]">
                        <div className="inline-flex items-center border border-[#D4D2CC] dark:border-[#393F3C]">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${item.product.title}`}
                            onClick={() => onUpdateQty(item.product.id, item.size, -1)}
                            className="p-2 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-4 text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${item.product.title}`}
                            onClick={() => onUpdateQty(item.product.id, item.size, 1)}
                            className="p-2 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleMoveToWishlist(item)}
                            className="inline-flex items-center gap-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#1F3A32] dark:hover:text-[#66B99C] cursor-pointer"
                          >
                            <Heart className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Save for Later
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(item.product.id, item.size)}
                            className="inline-flex items-center gap-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary Sidebar */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-5">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] pb-3 border-b border-[#E6E5E1] dark:border-[#282C2A]">
                Order Summary
              </h2>

              {/* Promo Code */}
              <div>
                <form onSubmit={handlePromoSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#666460] dark:text-[#9E9B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo code (AMARU10)"
                      className="w-full pl-8 pr-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-[#111110] dark:border-[#F4F3EF] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:bg-[#111110] dark:hover:bg-[#383C3A] hover:text-white transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </form>
                {promoError && <p className="text-[11px] text-[#B91C1C] dark:text-[#F87171] mt-1.5">{promoError}</p>}
                {appliedPromo && (
                  <div className="mt-2 flex items-center justify-between text-xs text-[#1F3A32] dark:text-[#66B99C] bg-[#F2F1EE] dark:bg-[#1D201E] px-3 py-2">
                    <span>
                      {appliedPromo.code} · {appliedPromo.label}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove promo code"
                      onClick={() => onApplyPromo(null)}
                      className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 text-sm border-t border-[#E6E5E1] dark:border-[#282C2A] pt-4">
                <div className="flex justify-between text-[#4B4945] dark:text-[#C9C7C1]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#1F3A32] dark:text-[#66B99C]">
                    <span>Discount ({appliedPromo?.code})</span>
                    <span className="tabular-nums">−{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#4B4945] dark:text-[#C9C7C1]">
                  <span>Estimated Shipping</span>
                  <span className="tabular-nums">
                    {shippingEstimate === 0 ? 'Complimentary' : formatCurrency(shippingEstimate)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#111110] dark:text-[#F4F3EF] pt-3 border-t border-[#E6E5E1] dark:border-[#282C2A]">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">{formatCurrency(estimatedTotal)}</span>
                </div>
              </div>

              {!user && (
                <div className="p-3.5 bg-[#F2F1EE] dark:bg-[#1D201E] space-y-2.5">
                  <p className="text-xs text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed">
                    New to Amaru? Create an account or log in to place your online order and track
                    delivery.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="py-2 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium hover:bg-[#1F3A32] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer"
                    >
                      Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="py-2 border border-[#D4D2CC] dark:border-[#393F3C] bg-white dark:bg-[#151716] text-[#111110] dark:text-[#F4F3EF] text-xs font-medium hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors cursor-pointer"
                    >
                      Log In
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onProceedToCheckout}
                className="w-full py-3.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] text-center">
                Final shipping option and payment method selected at checkout.
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
