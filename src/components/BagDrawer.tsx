import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE, type CartItem } from '../types';
import { SafeImage } from './SafeImage';

interface BagDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemove: (productId: string, size: string) => void;
  onViewCart: () => void;
  onProceedToCheckout: () => void;
  onOpenAuth: (mode: 'signup' | 'login') => void;
}

export function BagDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onViewCart,
  onProceedToCheckout,
  onOpenAuth,
}: BagDrawerProps) {
  const { user } = useAuth();
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#151716] h-full flex flex-col border-l border-[#E6E5E1] dark:border-[#282C2A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 h-16 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between">
          <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF]">Shopping Bag</h2>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="p-2 text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F2F1EE] dark:bg-[#1D201E] border-b border-[#E6E5E1] dark:border-[#282C2A] text-xs text-[#4B4945] dark:text-[#C9C7C1]">
            {remainingForFree === 0
              ? 'Your order qualifies for complimentary atelier shipping.'
              : `Add ${formatCurrency(remainingForFree)} more for complimentary shipping.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">Your bag is empty</p>
              <p className="text-sm text-[#666460] dark:text-[#9E9B94]">Explore the collection to add tailored pieces.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E5E1] dark:divide-[#282C2A]">
              {items.map((item) => (
                <li key={`${item.product.id}-${item.size}`} className="py-4 flex gap-4">
                  <div className="w-20 h-24 bg-[#F2F1EE] dark:bg-[#1D201E] shrink-0 overflow-hidden">
                    <SafeImage
                      src={item.product.imageUrl}
                      alt={item.product.title}
                      fallbackLabel={item.product.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-[#111110] dark:text-[#F4F3EF] truncate">
                          {item.product.title}
                        </h3>
                        <button
                          type="button"
                          aria-label={`Remove ${item.product.title}`}
                          onClick={() => onRemove(item.product.id, item.size)}
                          className="text-[#8E8B85] dark:text-[#84817B] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                        Size {item.size} · {item.product.category}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#D4D2CC] dark:border-[#393F3C]">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQty(item.product.id, item.size, -1)}
                          className="p-1.5 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-xs font-medium tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQty(item.product.id, item.size, 1)}
                          className="p-1.5 text-[#111110] dark:text-[#F4F3EF] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                        {formatCurrency(item.product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-[#E6E5E1] dark:border-[#282C2A] bg-[#FAFAFA] dark:bg-[#0D0E0D] space-y-2.5">
            <div className="flex justify-between text-sm text-[#666460] dark:text-[#9E9B94]">
              <span>Subtotal</span>
              <span className="tabular-nums text-[#111110] dark:text-[#F4F3EF] font-medium">
                {formatCurrency(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[#666460] dark:text-[#9E9B94] pb-2">
              <span>Estimated Shipping</span>
              <span className="tabular-nums">
                {shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
              className="w-full py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewCart();
              }}
              className="w-full py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] bg-white dark:bg-[#151716] text-[#111110] dark:text-[#F4F3EF] text-sm font-medium hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors cursor-pointer"
            >
              View Full Cart
            </button>
            {!user && (
              <p className="text-center text-xs text-[#666460] dark:text-[#9E9B94] pt-1">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('signup');
                  }}
                  className="font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                >
                  Sign Up / Log In
                </button>{' '}
                to buy online
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
