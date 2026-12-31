import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAILS = ['bogosimotlhake@gmail.com'] as const;

export const STORE_CONTACT = {
  email: 'bogosimotlhake@gmail.com',
  addressLine1: 'Shop no 30 Rustenburg Mall',
  addressLine2: 'Rustenburg 0299',
  fullAddress: 'Shop no 30 Rustenburg Mall, Rustenburg 0299',
  phoneDisplay: '0678144919',
  phoneHref: 'tel:0678144919',
  whatsappHref: 'https://wa.me/27678144919',
} as const;

export const ABSA_BANK_DETAILS = {
  bankName: 'Absa Bank',
  accountHolder: '',
  accountNumber: '',
  accountType: 'Business Cheque Account',
  branchCode: '632005',
  swiftCode: 'ABSAZAJJ',
  proofEmail: STORE_CONTACT.email,
  proofWhatsApp: STORE_CONTACT.phoneDisplay,
} as const;

export const SOCIAL_PLATFORMS = [
  'Instagram',
  'TikTok',
  'Facebook',
  'Pinterest',
  'X / Twitter',
  'WhatsApp',
  'YouTube',
  'Referral',
  'Website',
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Converted', 'Archived'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const PRODUCT_CATEGORIES = ['Outerwear', 'Tailoring', 'Dresses', 'Knitwear', 'Accessories'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const BLOG_CATEGORIES = ['Style Guide', 'Atelier', 'Materials', 'Lookbook'] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['PayFast', 'PayU', 'Card on Pickup', 'Cash on Delivery', 'Bank Transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['Pending', 'Awaiting Payment', 'Paid', 'Cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
export const PREFERRED_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'Unset'] as const;
export type PreferredSize = (typeof PREFERRED_SIZES)[number];

// Validation constants synchronized with firebase-blueprint.json
export const VALIDATION = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  NAME_MAX: 120,
  DISPLAY_NAME_MAX: 100,
  PHONE_MAX: 40,
  EMAIL_MAX: 160,
  ADDRESS_MAX: 240,
  POSTAL_MAX: 24,
  NOTES_MAX: 1000,
  TITLE_MAX: 140,
  POST_TITLE_MAX: 180,
  EXCERPT_MAX: 400,
  CONTENT_MAX: 10000,
  DESC_MAX: 2000,
  CHAT_MSG_MAX: 1200,
  URL_MAX: 500,
} as const;

export type AppView = 'shop' | 'product' | 'cart' | 'checkout' | 'journal' | 'chat' | 'account' | 'admin';

export interface ShippingOption {
  id: 'standard' | 'express' | 'pickup';
  label: string;
  eta: string;
  fee: number;
}

export const STANDARD_SHIPPING_FEE = 120;
export const EXPRESS_SHIPPING_FEE = 220;

export const SHIPPING_OPTIONS: ShippingOption[] = [
  { id: 'standard', label: 'Standard Atelier Courier', eta: '3–5 business days', fee: STANDARD_SHIPPING_FEE },
  { id: 'express', label: 'Express Air Delivery', eta: '1–2 business days', fee: EXPRESS_SHIPPING_FEE },
  { id: 'pickup', label: 'Boutique Pickup', eta: 'Ready in 24 hours', fee: 0 },
];

export const FREE_SHIPPING_THRESHOLD = 2500;
export const WELCOME15_MIN_SUBTOTAL = 1500;

export interface AppliedPromo {
  code: string;
  label: string;
  discountPercent?: number;
  freeShipping?: boolean;
}

export const PROMO_CODES: Record<string, AppliedPromo> = {
  AMARU10: { code: 'AMARU10', label: '10% off your order', discountPercent: 10 },
  WELCOME15: { code: 'WELCOME15', label: '15% off orders over R 1,500', discountPercent: 15 },
  FREESHIP: { code: 'FREESHIP', label: 'Complimentary standard shipping', freeShipping: true },
};

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  preferredSize?: PreferredSize;
  stylePreference?: string;
  city?: string;
  notificationsEnabled?: boolean;
  role: 'customer' | 'admin';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  postalCode?: string;
  updatedAt: Timestamp | null;
}

export interface WishlistItem {
  productId: string;
  userId: string;
  title: string;
  price: number;
  imageUrl?: string;
  category: string;
  createdAt: Timestamp | null;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  socialPlatform: SocialPlatform;
  status: LeadStatus;
  notes?: string;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Product {
  id: string;
  title: string;
  subtitle?: string;
  category: ProductCategory;
  price: number;
  stock: number;
  sizes: string[];
  material?: string;
  description?: string;
  imageUrl?: string;
  tag?: string;
  featured: boolean;
  createdBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isStarter?: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  author: string;
  readTime: string;
  imageUrl?: string;
  published: boolean;
  createdBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isStarter?: boolean;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  size: string;
  quantity: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentReference?: string;
  status: OrderStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatThread {
  id: string;
  userId: string;
  customerName: string;
  lastMessage?: string;
  lastSenderRole: 'customer' | 'admin';
  status: 'Open' | 'Resolved';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  text: string;
  createdAt: Timestamp | null;
}

export interface CartItem {
  product: Product;
  size: string;
  quantity: number;
}

export function formatCurrency(amount: number): string {
  return `R ${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function formatDate(ts: Timestamp | Date | null | undefined, includeTime = false): string {
  if (!ts) return 'Just now';
  const date = ts instanceof Date ? ts : typeof ts.toDate === 'function' ? ts.toDate() : null;
  if (!date) return 'Just now';
  if (includeTime) {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `item-${Date.now()}`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'A';
}
