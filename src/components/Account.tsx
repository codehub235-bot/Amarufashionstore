import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  LogOut,
  MessageSquare,
  Package,
  RotateCcw,
  Save,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatDate,
  getInitials,
  PREFERRED_SIZES,
  SOCIAL_PLATFORMS,
  VALIDATION,
  type Lead,
  type Order,
  type PreferredSize,
  type Product,
  type SocialPlatform,
} from '../types';
import { SafeImage } from './SafeImage';

type AccountTab = 'profile' | 'orders' | 'wishlist' | 'inquiries';

interface AccountProps {
  initialTab?: AccountTab;
  products?: Product[];
  onAddToBag: (product: Product, size: string) => void;
  onOpenProduct?: (product: Product) => void;
  onOpenChat?: () => void;
  onNavigateAdmin: () => void;
}

export function Account({
  initialTab = 'profile',
  products = [],
  onAddToBag,
  onOpenProduct,
  onOpenChat,
  onNavigateAdmin,
}: AccountProps) {
  const {
    authReady,
    user,
    profile,
    privateInfo,
    wishlist,
    isAdmin,
    authLoading,
    signInWithGoogle,
    signOutUser,
    updateAccountProfile,
    toggleWishlist,
    notify,
  } = useAuth();

  const [tab, setTab] = useState<AccountTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [inquiries, setInquiries] = useState<Lead[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inqPhone, setInqPhone] = useState('');
  const [inqPlatform, setInqPlatform] = useState<SocialPlatform>('Website');
  const [inqNotes, setInqNotes] = useState('');
  const [submittingInq, setSubmittingInq] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('');
  const [preferredSize, setPreferredSize] = useState<PreferredSize>('Unset');
  const [stylePreference, setStylePreference] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPreferredSize(profile?.preferredSize || 'Unset');
    setStylePreference(profile?.stylePreference || '');
    setCity(profile?.city || '');
    setNotificationsEnabled(profile?.notificationsEnabled ?? true);
    setPhone(privateInfo?.phone || '');
    setAddress(privateInfo?.address || '');
    setPostalCode(privateInfo?.postalCode || '');
    setInqPhone((prev) => prev || privateInfo?.phone || '');
  }, [profile, privateInfo, user]);

  const loadOrders = useCallback(async () => {
    if (!authReady || !user) return;
    setOrdersLoading(true);
    try {
      const q = query(
        collection(db, 'orders'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    } finally {
      setOrdersLoading(false);
    }
  }, [authReady, user]);

  const loadInquiries = useCallback(async () => {
    if (!authReady || !user) return;
    setInquiriesLoading(true);
    try {
      const q = query(
        collection(db, 'leads'),
        where('createdBy', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      setInquiries(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) })));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'leads');
    } finally {
      setInquiriesLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    if (authReady && user) {
      void loadOrders();
    }
  }, [authReady, user, loadOrders]);

  useEffect(() => {
    if (authReady && user && tab === 'inquiries') {
      void loadInquiries();
    }
  }, [authReady, user, tab, loadInquiries]);

  if (!user) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh] py-16 px-6">
        <div className="max-w-lg mx-auto bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-10 text-center">
          <div className="w-12 h-12 mx-auto border border-[#D4D2CC] dark:border-[#393F3C] flex items-center justify-center mb-5">
            <User className="w-5 h-5 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-3">
            Member Account
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-8">
            Self-manage your shopping profile, preferred size, Rustenburg or courier delivery
            address, order history with one-click reorder, wishlist, and styling inquiries.
          </p>
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="btn-smooth w-full py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 cursor-pointer"
          >
            {authLoading ? 'Signing in...' : 'Continue with Google'}
          </button>
        </div>
      </div>
    );
  }

  const activeOrderCount = orders.filter((o) =>
    ['Pending', 'Confirmed', 'Shipped'].includes(o.status)
  ).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAccountProfile({
        displayName,
        preferredSize,
        stylePreference,
        city,
        notificationsEnabled,
        phone,
        address,
        postalCode,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = (order: Order) => {
    order.items.forEach((item) => {
      const matched = products.find((p) => p.id === item.productId);
      const productToAdd: Product = matched || {
        id: item.productId,
        title: item.title,
        category: 'Tailoring',
        price: item.price,
        stock: 10,
        sizes: [item.size],
        imageUrl: item.imageUrl,
        featured: false,
      };
      onAddToBag(productToAdd, item.size);
    });
    notify(`Restored ${order.items.length} item(s) from ${order.orderNumber} to your bag.`, 'success');
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanPhone = inqPhone.trim();
    const cleanNotes = inqNotes.trim().slice(0, VALIDATION.NOTES_MAX);
    const cleanName = (profile?.displayName || user.displayName || 'Amaru Member').slice(
      0,
      VALIDATION.NAME_MAX
    );
    const cleanEmail = (user.email || privateInfo?.email || '').slice(0, VALIDATION.EMAIL_MAX);

    if (cleanPhone.length < 5 || !VALIDATION.EMAIL_PATTERN.test(cleanEmail)) {
      notify('Enter a valid phone number so our boutique can reply.', 'error');
      return;
    }
    if (!cleanNotes) {
      notify('Please include a short note about what you are looking for.', 'error');
      return;
    }

    setSubmittingInq(true);
    const id = `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'leads', id), {
        name: cleanName,
        phone: cleanPhone.slice(0, VALIDATION.PHONE_MAX),
        email: cleanEmail,
        socialPlatform: inqPlatform,
        status: 'New',
        notes: cleanNotes,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInqNotes('');
      notify('Styling inquiry submitted to the Amaru team.', 'success');
      await loadInquiries();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `leads/${id}`);
    } finally {
      setSubmittingInq(false);
    }
  };

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[78vh] py-12 px-6">
      <div className="max-w-[1080px] mx-auto">
        {/* Account Header */}
        <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-6">
          <div className="flex items-center gap-4 min-w-0">
            {profile?.photoURL || user.photoURL ? (
              <img
                src={profile?.photoURL || user.photoURL || ''}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-cover border border-[#E6E5E1] dark:border-[#282C2A] shrink-0"
              />
            ) : (
              <div className="w-14 h-14 bg-[#1F3A32] dark:bg-[#2E6A57] text-white flex items-center justify-center text-lg font-medium shrink-0">
                {getInitials(displayName || user.email || 'A')}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal truncate">
                {profile?.displayName || user.displayName || 'Amaru Member'}
              </h1>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] truncate">
                {user.email} · {isAdmin ? 'Administrator' : 'Member'} · Joined{' '}
                {formatDate(profile?.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenChat && (
              <button
                type="button"
                onClick={onOpenChat}
                className="btn-smooth inline-flex items-center gap-1.5 px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                Live Chat
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="btn-smooth px-4 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] cursor-pointer"
              >
                Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="btn-smooth inline-flex items-center gap-1.5 px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Shopping Self-Management Overview Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] divide-y md:divide-y-0 md:divide-x divide-[#E6E5E1] dark:divide-[#282C2A] mb-8">
          {[
            { label: 'Total Orders', value: String(orders.length), note: 'Lifetime purchases' },
            { label: 'Active Orders', value: String(activeOrderCount), note: 'Pending / in transit' },
            { label: 'Saved Wishlist', value: String(wishlist.length), note: 'Pieces saved for later' },
            {
              label: 'Preferred Size',
              value: profile?.preferredSize && profile.preferredSize !== 'Unset' ? profile.preferredSize : '—',
              note: 'Pre-selected on quick add',
            },
          ].map((stat) => (
            <div key={stat.label} className="p-5">
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">{stat.label}</p>
              <p className="font-mono text-2xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                {stat.value}
              </p>
              <p className="text-[11px] text-[#8E8B85] dark:text-[#84817B] mt-0.5">{stat.note}</p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E6E5E1] dark:border-[#282C2A] mb-8">
          {[
            { id: 'profile', label: 'Profile & Shipping', icon: User },
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
            { id: 'inquiries', label: 'Styling Inquiries', icon: MessageSquare },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as AccountTab)}
                className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#1F3A32] dark:border-[#4E9A81] text-[#111110] dark:text-[#F4F3EF]'
                    : 'border-transparent text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                {label}
              </button>
            );
          })}
        </div>

        {tab === 'profile' && (
          <form onSubmit={handleSave} className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-1">Personal Preferences</h2>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
                Defaults here auto-fill your checkout form and wishlist quick-adds. Contact and
                delivery details stay isolated in your private record.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Display Name</label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Preferred Size</label>
                <select
                  value={preferredSize}
                  onChange={(e) => setPreferredSize(e.target.value as PreferredSize)}
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                >
                  {PREFERRED_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Phone / WhatsApp</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0678144919"
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Rustenburg, Johannesburg, Pretoria..."
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Default Shipping Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address, complex, suburb"
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Postal Code</label>
                <input
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="0299"
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">Style Notes</label>
                <input
                  value={stylePreference}
                  onChange={(e) => setStylePreference(e.target.value)}
                  placeholder="e.g., Tailored minimalism, neutral tones"
                  className="w-full px-3.5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#4B4945] dark:text-[#C9C7C1] cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#1F3A32] dark:accent-[#4E9A81]"
              />
              Receive private lookbook previews and seasonal release updates
            </label>

            <div className="pt-4 border-t border-[#E6E5E1] dark:border-[#282C2A] flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="btn-smooth inline-flex items-center gap-2 px-6 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" strokeWidth={1.5} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {tab === 'orders' && (
          <div className="space-y-4">
            {ordersLoading ? (
              <div className="h-36 bg-[#ECEAE4] animate-pulse" />
            ) : orders.length === 0 ? (
              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-12 text-center">
                <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">No orders yet</p>
                <p className="text-sm text-[#666460] dark:text-[#9E9B94]">
                  Completed orders placed through checkout will appear here with instant reorder.
                </p>
              </div>
            ) : (
              orders.map((order) => {
                const expanded = expandedOrderId === order.id;
                return (
                  <div key={order.id} className="card-lift bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-medium text-[#111110] dark:text-[#F4F3EF]">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                          {formatDate(order.createdAt, true)} · {order.paymentMethod}
                          {order.paymentStatus ? ` (${order.paymentStatus})` : ''} ·{' '}
                          <span className="tabular-nums">{order.items.length} item(s)</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-5">
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                            {formatCurrency(order.total)}
                          </p>
                          <p className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C]">{order.status}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                          aria-label={expanded ? 'Collapse order details' : 'Expand order details'}
                          className="p-2 border border-[#E6E5E1] dark:border-[#282C2A] text-[#4B4945] dark:text-[#C9C7C1] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
                        >
                          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-4 pt-4 border-t border-[#F2F1EE] dark:border-[#222624] space-y-4">
                        <div className="space-y-2">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between text-xs text-[#4B4945] dark:text-[#C9C7C1]">
                              <span>
                                {item.quantity} × {item.title} (Size {item.size})
                              </span>
                              <span className="tabular-nums">
                                {formatCurrency(item.price * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="pt-3 border-t border-[#F2F1EE] dark:border-[#222624] flex flex-wrap items-center justify-between gap-4 text-xs text-[#666460] dark:text-[#9E9B94]">
                          <span>
                            Destination: <span className="text-[#111110] dark:text-[#F4F3EF]">{order.shippingAddress} ({order.postalCode})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReorder(order)}
                            className="btn-smooth inline-flex items-center gap-1.5 px-4 py-2 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium hover:bg-[#1F3A32] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Reorder Items
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            {wishlist.length === 0 ? (
              <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-12 text-center">
                <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">Your wishlist is empty</p>
                <p className="text-sm text-[#666460] dark:text-[#9E9B94]">
                  Save garments from the storefront or Journal to revisit them anytime.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {wishlist.map((item) => {
                  const matched = products.find((p) => p.id === item.productId);
                  const productProxy: Product = matched || {
                    id: item.productId,
                    title: item.title,
                    category: item.category as Product['category'],
                    price: item.price,
                    stock: 1,
                    sizes: ['XS', 'S', 'M', 'L', 'XL'],
                    imageUrl: item.imageUrl,
                    featured: false,
                  };
                  return (
                    <div
                      key={item.productId}
                      className="card-lift bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] flex flex-col overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProduct?.(productProxy)}
                        className="aspect-[3/4] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden block cursor-pointer"
                      >
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.title}
                          fallbackLabel={item.title}
                          fallbackCategory={item.category}
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                        />
                      </button>
                      <div className="p-4 flex flex-col gap-3">
                        <div className="flex justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-[#666460] dark:text-[#9E9B94]">{item.category}</p>
                            <button
                              type="button"
                              onClick={() => onOpenProduct?.(productProxy)}
                              className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] hover:text-[#1F3A32] dark:hover:text-[#66B99C] truncate block cursor-pointer"
                            >
                              {item.title}
                            </button>
                          </div>
                          <span className="text-sm font-medium tabular-nums shrink-0">
                            {formatCurrency(item.price)}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onAddToBag(
                                productProxy,
                                profile?.preferredSize && profile.preferredSize !== 'Unset'
                                  ? profile.preferredSize
                                  : 'M'
                              )
                            }
                            className="btn-smooth flex-1 py-2 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium hover:bg-[#1F3A32] cursor-pointer"
                          >
                            Add to Bag
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.title}`}
                            onClick={() => void toggleWishlist(productProxy)}
                            className="btn-smooth px-2.5 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'inquiries' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmitInquiry}
              className="lg:col-span-5 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-1">Request Styling Help</h2>
                <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
                  Ask about custom sizing, Rustenburg Mall holds, or restock dates.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  required
                  value={inqPhone}
                  onChange={(e) => setInqPhone(e.target.value)}
                  placeholder="0678144919"
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">
                  How did you find us?
                </label>
                <select
                  value={inqPlatform}
                  onChange={(e) => setInqPlatform(e.target.value as SocialPlatform)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                >
                  {SOCIAL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Your Request</label>
                <textarea
                  required
                  rows={4}
                  value={inqNotes}
                  onChange={(e) => setInqNotes(e.target.value)}
                  placeholder="Tell us the garment, preferred size, or pickup date..."
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
              <button
                type="submit"
                disabled={submittingInq}
                className="btn-smooth w-full py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                {submittingInq ? 'Submitting...' : 'Submit Inquiry'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A] text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                Your Submitted Inquiries ({inquiries.length})
              </div>
              {inquiriesLoading ? (
                <div className="p-6 h-32 bg-[#FAFAFA] dark:bg-[#0D0E0D] animate-pulse" />
              ) : inquiries.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#666460] dark:text-[#9E9B94]">
                  No styling inquiries submitted yet.
                </div>
              ) : (
                <ul className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                  {inquiries.map((inq) => (
                    <li key={inq.id} className="p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-[#1F3A32] dark:text-[#66B99C]">{inq.status}</span>
                        <span className="text-[#8E8B85] dark:text-[#84817B] tabular-nums">
                          {formatDate(inq.createdAt, true)}
                        </span>
                      </div>
                      <p className="text-sm text-[#111110] dark:text-[#F4F3EF]">{inq.notes}</p>
                      <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                        Via {inq.socialPlatform} · Phone: {inq.phone}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
