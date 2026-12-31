import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db } from './firebase';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { STARTER_POSTS, STARTER_PRODUCTS } from './data/starterData';
import { Account } from './components/Account';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { BagDrawer } from './components/BagDrawer';
import { CartPage } from './components/CartPage';
import { CheckoutPage } from './components/CheckoutPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingChatWidget } from './components/FloatingChatWidget';
import { Header } from './components/Header';
import { Journal } from './components/Journal';
import { LiveChat } from './components/LiveChat';
import { ProductPage } from './components/ProductPage';
import { Storefront } from './components/Storefront';
import {
  STORE_CONTACT,
  type AppliedPromo,
  type AppView,
  type BlogPost,
  type CartItem,
  type Product,
} from './types';

function AppShell() {
  const { toast, dismissToast, notify } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('shop');
  const [accountTab, setAccountTab] = useState<'profile' | 'orders' | 'wishlist'>('profile');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signup');
  const openAuth = useCallback((mode: AuthModalMode = 'signup') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('amaru_bag_v1');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [products, setProducts] = useState<Product[]>(STARTER_PRODUCTS);
  const [posts, setPosts] = useState<BlogPost[]>(STARTER_POSTS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem('amaru_bag_v1', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const loadProducts = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'products'), limit(50)));
      if (!snap.empty) {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
      } else {
        setProducts(STARTER_PRODUCTS);
      }
    } catch {
      setProducts(STARTER_PRODUCTS);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadPosts = useCallback(async () => {
    setPostsLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'posts'), where('published', '==', true), limit(50))
      );
      if (!snap.empty) {
        setPosts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })));
      } else {
        setPosts(STARTER_POSTS);
      }
    } catch {
      setPosts(STARTER_POSTS);
    } finally {
      setPostsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    void loadPosts();
  }, [loadProducts, loadPosts]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const provider = params.get('provider');
    const orderRef = params.get('order');
    if (paymentState === 'success' || paymentState === 'cancelled') {
      const label = provider === 'payu' ? 'PayU' : provider === 'payfast' ? 'PayFast' : 'Payment';
      const safeRef = orderRef && /^[a-zA-Z0-9_-]{1,40}$/.test(orderRef) ? ` (${orderRef})` : '';
      if (paymentState === 'success') {
        notify(`${label} payment submitted${safeRef}. Check Account → Orders for status updates.`, 'success');
        setAccountTab('orders');
        setActiveView('account');
      } else {
        notify(`${label} payment was cancelled${safeRef}. You can retry from your order history.`, 'info');
      }
      params.delete('payment');
      params.delete('provider');
      params.delete('order');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }
  }, [notify]);

  const navigate = useCallback((view: AppView) => {
    setActiveView(view);
    if (view !== 'account') setAccountTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProduct = useCallback((product: Product) => {
    setSelectedProductId(product.id);
    setActiveView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addToBag = useCallback(
    (product: Product, size: string, qty = 1, openDrawer = true) => {
      setCart((prev) => {
        const idx = prev.findIndex((it) => it.product.id === product.id && it.size === size);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], quantity: Math.min(20, updated[idx].quantity + qty) };
          return updated;
        }
        return [...prev, { product, size, quantity: Math.min(20, qty) }];
      });
      notify(`Added ${product.title} (${size}) to bag.`, 'success');
      if (openDrawer) setBagOpen(true);
    },
    [notify]
  );

  const buyNow = useCallback(
    (product: Product, size: string, qty = 1) => {
      addToBag(product, size, qty, false);
      setActiveView('checkout');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [addToBag]
  );

  const updateBagQty = useCallback((productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) =>
          it.product.id === productId && it.size === size
            ? { ...it, quantity: Math.min(20, it.quantity + delta) }
            : it
        )
        .filter((it) => it.quantity > 0)
    );
  }, []);

  const removeFromBag = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((it) => !(it.product.id === productId && it.size === size)));
  }, []);

  const clearBag = useCallback(() => {
    setCart([]);
    setAppliedPromo(null);
  }, []);

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) || products[0] || STARTER_PRODUCTS[0];
  const headerActiveView: AppView =
    activeView === 'product' || activeView === 'cart' || activeView === 'checkout'
      ? 'shop'
      : activeView;

  useEffect(() => {
    const titleMap: Record<AppView, string> = {
      shop: 'Amaru Fashion Store – Rustenburg Mall Boutique & Atelier',
      product: `${selectedProduct?.title || 'Collection'} – Amaru Fashion Store`,
      cart: 'Shopping Cart – Amaru Fashion Store Rustenburg',
      checkout: 'Checkout – Amaru Fashion Store Rustenburg',
      journal: 'The Journal – Amaru Fashion Store Editorial Blog',
      chat: 'Live Chat – Amaru Fashion Store Rustenburg Mall',
      account: 'Member Account – Amaru Fashion Store',
      admin: 'Admin Dashboard – Amaru Fashion Store',
    };
    document.title = titleMap[activeView];

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;
  }, [activeView, selectedProduct?.title]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF]">
      <Header
        activeView={headerActiveView}
        onNavigate={navigate}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenAuth={openAuth}
      />

      <main className="flex-1">
        <ErrorBoundary>
          {activeView === 'shop' && (
            <Storefront
              products={products}
              loading={catalogLoading}
              onAddToBag={(product, size) => addToBag(product, size, 1, true)}
              onOpenProduct={openProduct}
              onNavigate={navigate}
            />
          )}
          {activeView === 'product' && selectedProduct && (
            <ProductPage
              product={selectedProduct}
              allProducts={products}
              onBack={() => navigate('shop')}
              onSelectProduct={openProduct}
              onAddToBag={(product, size, qty) => addToBag(product, size, qty, true)}
              onBuyNow={buyNow}
              onOpenChat={() => navigate('chat')}
            />
          )}
          {activeView === 'cart' && (
            <CartPage
              items={cart}
              appliedPromo={appliedPromo}
              onApplyPromo={setAppliedPromo}
              onUpdateQty={updateBagQty}
              onRemove={removeFromBag}
              onClear={clearBag}
              onOpenProduct={openProduct}
              onContinueShopping={() => navigate('shop')}
              onProceedToCheckout={() => navigate('checkout')}
              onOpenAuth={openAuth}
            />
          )}
          {activeView === 'checkout' && (
            <CheckoutPage
              items={cart}
              appliedPromo={appliedPromo}
              onApplyPromo={setAppliedPromo}
              onClearBag={clearBag}
              onBackToCart={() => navigate('cart')}
              onContinueShopping={() => navigate('shop')}
              onViewOrders={() => {
                setAccountTab('orders');
                setActiveView('account');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenAuth={openAuth}
            />
          )}
          {activeView === 'journal' && (
            <Journal
              posts={posts}
              products={products}
              loading={postsLoading}
              onOpenProduct={openProduct}
              onAddToBag={(product, size) => addToBag(product, size, 1, true)}
              onNavigateAdmin={() => navigate('admin')}
            />
          )}
          {activeView === 'chat' && <LiveChat />}
          {activeView === 'account' && (
            <Account
              initialTab={accountTab}
              products={products}
              onAddToBag={(product, size) => addToBag(product, size, 1, true)}
              onOpenProduct={openProduct}
              onOpenChat={() => navigate('chat')}
              onNavigateAdmin={() => navigate('admin')}
            />
          )}
          {activeView === 'admin' && (
            <AdminDashboard
              onCatalogChanged={() => void loadProducts()}
              onPostsChanged={() => void loadPosts()}
            />
          )}
        </ErrorBoundary>
      </main>

      <footer className="bg-white dark:bg-[#151716] border-t border-[#E6E5E1] dark:border-[#282C2A]">
        <div className="max-w-[1280px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-[#666460] dark:text-[#9E9B94]">
          <div className="md:col-span-4 space-y-2">
            <span className="font-display text-2xl tracking-[0.14em] text-[#111110] dark:text-[#F4F3EF] block">
              AMARU
            </span>
            <p className="leading-relaxed max-w-xs">
              Contemporary ready-to-wear atelier offering tailored essentials, editorial essays, and
              direct client styling.
            </p>
            <p className="pt-2">
              © {new Date().getFullYear()} Amaru Fashion Store. All rights reserved.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2">
            <p className="text-[#111110] dark:text-[#F4F3EF] font-semibold mb-2.5">Visit & Contact</p>
            <p>{STORE_CONTACT.addressLine1}</p>
            <p>{STORE_CONTACT.addressLine2}</p>
            <p className="pt-1">
              <a
                href={`mailto:${STORE_CONTACT.email}`}
                className="hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors"
              >
                {STORE_CONTACT.email}
              </a>
            </p>
            <p>
              <a
                href={STORE_CONTACT.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors"
              >
                WhatsApp / Phone: {STORE_CONTACT.phoneDisplay}
              </a>
            </p>
          </div>

          <div className="md:col-span-4">
            <p className="text-[#111110] dark:text-[#F4F3EF] font-semibold mb-2.5">Store Links</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 max-w-[220px]">
              {(
                [
                  ['shop', 'Shop'],
                  ['cart', 'Cart'],
                  ['journal', 'Journal'],
                  ['chat', 'Live Chat'],
                  ['account', 'Account'],
                  ['admin', 'Admin'],
                ] as [AppView, string][]
              ).map(([view, label]) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => navigate(view)}
                  className="text-left hover:text-[#111110] dark:hover:text-[#F4F3EF] transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {activeView !== 'chat' && (
        <div className="no-print">
          <FloatingChatWidget
            liftOnMobile={activeView === 'product'}
            onExpandFullChat={() => navigate('chat')}
          />
        </div>
      )}

      <BagDrawer
        open={bagOpen}
        items={cart}
        onClose={() => setBagOpen(false)}
        onUpdateQty={updateBagQty}
        onRemove={removeFromBag}
        onViewCart={() => navigate('cart')}
        onProceedToCheckout={() => navigate('checkout')}
        onOpenAuth={openAuth}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[60] max-w-sm px-4 py-3 border text-xs font-medium flex items-center justify-between gap-4 shadow-sm ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] dark:bg-[#2C1616] border-[#FECACA] dark:border-[#5C2525] text-[#991B1B] dark:text-[#FCA5A5]'
              : toast.tone === 'success'
                ? 'bg-[#1F3A32] dark:bg-[#2E6A57] border-[#1F3A32] dark:border-[#4E9A81] text-white'
                : 'bg-[#111110] dark:bg-[#2B2E2C] border-[#111110] dark:border-[#F4F3EF] text-white'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={dismissToast}
            className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
