import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Database,
  Download,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { STARTER_POSTS, STARTER_PRODUCTS } from '../data/starterData';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import {
  BLOG_CATEGORIES,
  formatCurrency,
  formatDate,
  getInitials,
  LEAD_STATUSES,
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
  sanitizeId,
  SOCIAL_PLATFORMS,
  VALIDATION,
  type BlogCategory,
  type BlogPost,
  type ChatThread,
  type Lead,
  type LeadStatus,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type SocialPlatform,
  type UserProfile,
} from '../types';

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'leads'
  | 'catalog'
  | 'posts'
  | 'orders'
  | 'customers'
  | 'database';

interface AdminDashboardProps {
  onCatalogChanged: () => void;
  onPostsChanged: () => void;
}

const LEAD_STATUS_STYLE: Record<LeadStatus, string> = {
  New: 'text-[#1F3A32] dark:text-[#66B99C]',
  Contacted: 'text-[#9A5B13] dark:text-[#FBBF24]',
  Qualified: 'text-[#1D4ED8] dark:text-[#93C5FD]',
  Converted: 'text-[#15803D] dark:text-[#6EE7B7]',
  Archived: 'text-[#666460] dark:text-[#9E9B94]',
};

export function AdminDashboard({ onCatalogChanged, onPostsChanged }: AdminDashboardProps) {
  const { authReady, user, isAdmin, authLoading, signInWithGoogle, signOutUser, notify } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [dbCounts, setDbCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  // Leads filters & forms
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'All' | LeadStatus>('All');
  const [leadPlatformFilter, setLeadPlatformFilter] = useState<'All' | SocialPlatform>('All');
  const [leadSort, setLeadSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    collection: 'leads' | 'products' | 'posts' | 'orders';
    id: string;
    label: string;
  } | null>(null);

  // Lead form fields
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPlatform, setLeadPlatform] = useState<SocialPlatform>('Instagram');
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('New');
  const [leadNotes, setLeadNotes] = useState('');
  const [savingLead, setSavingLead] = useState(false);

  // Product form
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodSubtitle, setProdSubtitle] = useState('');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('Outerwear');
  const [prodPrice, setProdPrice] = useState('1890');
  const [prodStock, setProdStock] = useState('10');
  const [prodSizes, setProdSizes] = useState('XS, S, M, L, XL');
  const [prodMaterial, setProdMaterial] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodTag, setProdTag] = useState('New Season');
  const [prodDesc, setProdDesc] = useState('');
  const [prodFeatured, setProdFeatured] = useState(true);

  // Post form
  const [showPostForm, setShowPostForm] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState<BlogCategory>('Style Guide');
  const [postAuthor, setPostAuthor] = useState('Amaru Editorial Team');
  const [postReadTime, setPostReadTime] = useState('4 min read');
  const [postImage, setPostImage] = useState('');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postPublished, setPostPublished] = useState(true);

  const [seeding, setSeeding] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoading(true);
    try {
      const [leadSnap, userSnap, prodSnap, postSnap, orderSnap, chatSnap] = await Promise.all([
        getDocs(query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'posts'), limit(100))),
        getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'chats'), limit(100))),
      ]);
      setLeads(leadSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) })));
      setCustomers(userSnap.docs.map((d) => d.data() as UserProfile));
      setProducts(prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
      setPosts(postSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })));
      setOrders(orderSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
      setChats(chatSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatThread, 'id'>) })));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    } finally {
      setLoading(false);
    }
  }, [authReady, user, isAdmin]);

  const loadCounts = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    const cols = ['leads', 'users', 'products', 'posts', 'orders', 'chats'];
    const entries = await Promise.all(
      cols.map(async (c) => {
        try {
          const snap = await getCountFromServer(collection(db, c));
          return [c, snap.data().count] as const;
        } catch {
          return [c, 0] as const;
        }
      })
    );
    setDbCounts(Object.fromEntries(entries));
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadAdminData();
      void loadCounts();
    }
  }, [authReady, user, isAdmin, loadAdminData, loadCounts]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    const list = leads.filter((lead) => {
      if (leadStatusFilter !== 'All' && lead.status !== leadStatusFilter) return false;
      if (leadPlatformFilter !== 'All' && lead.socialPlatform !== leadPlatformFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.socialPlatform.toLowerCase().includes(q) ||
        (lead.notes || '').toLowerCase().includes(q)
      );
    });
    const sorted = [...list];
    if (leadSort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (leadSort === 'oldest') {
      sorted.sort(
        (a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)
      );
    } else {
      sorted.sort(
        (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
      );
    }
    return sorted;
  }, [leads, leadSearch, leadStatusFilter, leadPlatformFilter, leadSort]);

  const kpis = useMemo(() => {
    const total = leads.length;
    const newCount = leads.filter((l) => l.status === 'New').length;
    const contactedCount = leads.filter((l) => l.status === 'Contacted').length;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const justJoined = customers.filter((c) => {
      const ms = c.createdAt?.toMillis?.() || 0;
      return ms >= sevenDaysAgo;
    }).length;
    return { total, newCount, contactedCount, justJoined };
  }, [leads, customers]);

  const platformBreakdown = useMemo(() => {
    const counts = new Map<SocialPlatform, number>();
    leads.forEach((lead) => {
      counts.set(lead.socialPlatform, (counts.get(lead.socialPlatform) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count);
  }, [leads]);

  // Lead CRUD
  const openAddLead = () => {
    setEditingLead(null);
    setLeadName('');
    setLeadPhone('');
    setLeadEmail('');
    setLeadPlatform('Instagram');
    setLeadStatus('New');
    setLeadNotes('');
    setShowLeadForm(true);
  };

  const openEditLead = (lead: Lead) => {
    setEditingLead(lead);
    setLeadName(lead.name);
    setLeadPhone(lead.phone);
    setLeadEmail(lead.email);
    setLeadPlatform(lead.socialPlatform);
    setLeadStatus(lead.status);
    setLeadNotes(lead.notes || '');
    setShowLeadForm(true);
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const name = leadName.trim().slice(0, VALIDATION.NAME_MAX);
    const phone = leadPhone.trim().slice(0, VALIDATION.PHONE_MAX);
    const email = leadEmail.trim().slice(0, VALIDATION.EMAIL_MAX);
    const notes = leadNotes.trim().slice(0, VALIDATION.NOTES_MAX);

    if (!name || phone.length < 5 || !VALIDATION.EMAIL_PATTERN.test(email)) {
      notify('Please enter a valid name, phone number, and email address.', 'error');
      return;
    }

    setSavingLead(true);
    try {
      if (editingLead) {
        await updateDoc(doc(db, 'leads', editingLead.id), {
          name,
          phone,
          email,
          socialPlatform: leadPlatform,
          status: leadStatus,
          notes,
          updatedAt: serverTimestamp(),
        });
        notify('Lead updated in Firebase Cloud.', 'success');
      } else {
        const id = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'leads', id), {
          name,
          phone,
          email,
          socialPlatform: leadPlatform,
          status: leadStatus,
          notes,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Added lead ${name} to Firebase Cloud.`, 'success');
      }
      setShowLeadForm(false);
      await loadAdminData();
      await loadCounts();
    } catch (error) {
      handleFirestoreError(error, editingLead ? OperationType.UPDATE : OperationType.CREATE, 'leads');
    } finally {
      setSavingLead(false);
    }
  };

  const handleQuickLeadStatus = async (leadId: string, nextStatus: LeadStatus) => {
    try {
      await updateDoc(doc(db, 'leads', leadId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l)));
      notify(`Lead status updated to ${nextStatus}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `leads/${leadId}`);
    }
  };

  const handleExportLeadsCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'Social Platform', 'Status', 'Notes', 'Created At'];
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = filteredLeads.map((l) => [
      escape(l.name),
      escape(l.phone),
      escape(l.email),
      escape(l.socialPlatform),
      escape(l.status),
      escape(l.notes || ''),
      escape(formatDate(l.createdAt, true)),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `amaru-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Product CRUD
  const openAddProduct = () => {
    setEditingProduct(null);
    setProdTitle('');
    setProdSubtitle('');
    setProdCategory('Outerwear');
    setProdPrice('1890');
    setProdStock('10');
    setProdSizes('XS, S, M, L, XL');
    setProdMaterial('');
    setProdImage('');
    setProdTag('New Season');
    setProdDesc('');
    setProdFeatured(true);
    setShowProductForm(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProdTitle(p.title);
    setProdSubtitle(p.subtitle || '');
    setProdCategory(p.category);
    setProdPrice(String(p.price));
    setProdStock(String(p.stock));
    setProdSizes(p.sizes.join(', '));
    setProdMaterial(p.material || '');
    setProdImage(p.imageUrl || '');
    setProdTag(p.tag || '');
    setProdDesc(p.description || '');
    setProdFeatured(p.featured);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const priceNum = Number(prodPrice);
    const stockNum = Math.max(0, Math.floor(Number(prodStock) || 0));
    const sizesArr = prodSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (!prodTitle.trim() || !(priceNum > 0) || sizesArr.length === 0) {
      notify('Enter a valid product title, positive price, and at least one size.', 'error');
      return;
    }

    try {
      const payload = {
        title: prodTitle.trim().slice(0, VALIDATION.TITLE_MAX),
        subtitle: prodSubtitle.trim().slice(0, 180),
        category: prodCategory,
        price: priceNum,
        stock: stockNum,
        sizes: sizesArr,
        material: prodMaterial.trim().slice(0, 160),
        description: prodDesc.trim().slice(0, VALIDATION.DESC_MAX),
        imageUrl: prodImage.trim().slice(0, VALIDATION.URL_MAX),
        tag: prodTag.trim().slice(0, 40),
        featured: prodFeatured,
        updatedAt: serverTimestamp(),
      };

      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), payload);
        notify('Product updated.', 'success');
      } else {
        const id = `${sanitizeId(prodTitle)}-${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('Product created.', 'success');
      }
      setShowProductForm(false);
      await loadAdminData();
      await loadCounts();
      onCatalogChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  };

  // Post CRUD
  const openAddPost = () => {
    setEditingPost(null);
    setPostTitle('');
    setPostCategory('Style Guide');
    setPostAuthor('Amaru Editorial Team');
    setPostReadTime('4 min read');
    setPostImage('');
    setPostExcerpt('');
    setPostContent('');
    setPostPublished(true);
    setShowPostForm(true);
  };

  const openEditPost = (p: BlogPost) => {
    setEditingPost(p);
    setPostTitle(p.title);
    setPostCategory(p.category);
    setPostAuthor(p.author);
    setPostReadTime(p.readTime);
    setPostImage(p.imageUrl || '');
    setPostExcerpt(p.excerpt);
    setPostContent(p.content);
    setPostPublished(p.published);
    setShowPostForm(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!postTitle.trim() || !postExcerpt.trim() || !postContent.trim()) {
      notify('Title, excerpt, and article body are required.', 'error');
      return;
    }

    try {
      const payload = {
        title: postTitle.trim().slice(0, VALIDATION.POST_TITLE_MAX),
        excerpt: postExcerpt.trim().slice(0, VALIDATION.EXCERPT_MAX),
        content: postContent.trim().slice(0, VALIDATION.CONTENT_MAX),
        category: postCategory,
        author: postAuthor.trim().slice(0, 100) || 'Amaru Editorial Team',
        readTime: postReadTime.trim().slice(0, 40) || '3 min read',
        imageUrl: postImage.trim().slice(0, VALIDATION.URL_MAX),
        published: postPublished,
        updatedAt: serverTimestamp(),
      };

      if (editingPost) {
        await updateDoc(doc(db, 'posts', editingPost.id), payload);
        notify('Journal article updated.', 'success');
      } else {
        const id = `${sanitizeId(postTitle)}-${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'posts', id), {
          ...payload,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('Journal article published.', 'success');
      }
      setShowPostForm(false);
      await loadAdminData();
      await loadCounts();
      onPostsChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'posts');
    }
  };

  // Orders update
  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      notify(`Order marked ${status}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // Delete confirmation handler
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, deleteTarget.collection, deleteTarget.id));
      notify(`Deleted ${deleteTarget.label}.`, 'info');
      setDeleteTarget(null);
      await loadAdminData();
      await loadCounts();
      if (deleteTarget.collection === 'products') onCatalogChanged();
      if (deleteTarget.collection === 'posts') onPostsChanged();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${deleteTarget.collection}/${deleteTarget.id}`
      );
    }
  };

  // Explicit one-click guarded starter seeding (<= 10 docs)
  const handleSeedStarterContent = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      STARTER_PRODUCTS.forEach((p) => {
        batch.set(doc(db, 'products', p.id), {
          title: p.title,
          subtitle: p.subtitle || '',
          category: p.category,
          price: p.price,
          stock: p.stock,
          sizes: p.sizes,
          material: p.material || '',
          description: p.description || '',
          imageUrl: p.imageUrl || '',
          tag: p.tag || '',
          featured: p.featured,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      STARTER_POSTS.forEach((post) => {
        batch.set(doc(db, 'posts', post.id), {
          title: post.title,
          excerpt: post.excerpt,
          content: post.content,
          category: post.category,
          author: post.author,
          readTime: post.readTime,
          imageUrl: post.imageUrl || '',
          published: post.published,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      notify('Published starter catalog (6 pieces) and journal (4 articles) to Firestore.', 'success');
      await loadAdminData();
      await loadCounts();
      onCatalogChanged();
      onPostsChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'starter-seed');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      leads,
      customers,
      products,
      posts,
      orders,
      chats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amaru-firestore-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Auth / Admin Gate
  if (!user) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh] py-16 px-6">
        <div className="max-w-lg mx-auto bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-10 text-center">
          <div className="w-12 h-12 mx-auto border border-[#D4D2CC] dark:border-[#393F3C] flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-3">
            Admin Console
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-8">
            Database management and the leads dashboard are restricted to the store administrator
            (<span className="font-medium text-[#111110] dark:text-[#F4F3EF]">bogosimotlhake@gmail.com</span>).
          </p>
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signInWithGoogle()}
            className="w-full py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {authLoading ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh] py-16 px-6">
        <div className="max-w-lg mx-auto bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-10 text-center">
          <div className="w-12 h-12 mx-auto border border-[#D4D2CC] dark:border-[#393F3C] flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-[#B91C1C] dark:text-[#F87171]" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-3">
            Restricted Access
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-2">
            Signed in as <span className="font-medium text-[#111110] dark:text-[#F4F3EF]">{user.email}</span>.
          </p>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-7">
            Database administration, leads, and analytics are restricted solely to the store
            administrator account (
            <span className="font-medium text-[#111110] dark:text-[#F4F3EF]">bogosimotlhake@gmail.com</span>).
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center justify-center gap-2 w-full py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out &amp; Switch Account
          </button>
        </div>
      </div>
    );
  }

  const SIDEBAR_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'leads', label: 'Leads CRM', icon: UserPlus },
    { id: 'catalog', label: 'Catalog', icon: ShoppingBag },
    { id: 'posts', label: 'Blog Posts', icon: FileText },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'customers', label: 'Just Joined', icon: Users },
    { id: 'database', label: 'Database', icon: Database },
  ];

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[82vh]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-3 no-print">
          <p className="px-3 pt-2 pb-3 text-[11px] font-medium tracking-[0.06em] uppercase text-[#666460] dark:text-[#9E9B94] border-b border-[#F2F1EE] dark:border-[#222624] mb-2">
            Admin Console
          </p>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                      : 'text-[#4B4945] dark:text-[#C9C7C1] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          {/* Top bar breadcrumb & primary action */}
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] px-6 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
            <div>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94]">Admin / {SIDEBAR_ITEMS.find((s) => s.id === activeTab)?.label}</p>
              <h1 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal">
                {activeTab === 'overview'
                  ? 'Leads & Store Dashboard'
                  : activeTab === 'analytics'
                    ? 'Analytics & Reporting'
                    : activeTab === 'leads'
                      ? 'Leads Management'
                      : activeTab === 'catalog'
                        ? 'Catalog Manager'
                        : activeTab === 'posts'
                          ? 'Journal Manager'
                          : activeTab === 'orders'
                            ? 'Order Fulfillment'
                            : activeTab === 'customers'
                              ? 'Who Just Joined'
                              : 'Auth & Cloud Database'}
              </h1>
            </div>
            <div className="flex items-center gap-2.5">
              {(activeTab === 'overview' || activeTab === 'leads') && (
                <button
                  type="button"
                  onClick={openAddLead}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Lead
                </button>
              )}
              {activeTab === 'catalog' && (
                <button
                  type="button"
                  onClick={openAddProduct}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              )}
              {activeTab === 'posts' && (
                <button
                  type="button"
                  onClick={openAddPost}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  New Article
                </button>
              )}
              {activeTab === 'database' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    void loadAdminData();
                    void loadCounts();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Refresh Counts
                </button>
              )}
            </div>
          </div>

          {/* KPI Strip on Overview & Leads */}
          {(activeTab === 'overview' || activeTab === 'leads') && (
            <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] divide-y lg:divide-y-0 lg:divide-x divide-[#E6E5E1] dark:divide-[#282C2A]">
              {[
                { label: 'Total Leads', value: kpis.total, note: 'Stored in Firestore' },
                { label: 'New Leads', value: kpis.newCount, note: 'Awaiting first contact' },
                { label: 'Contacted Leads', value: kpis.contactedCount, note: 'Active follow-ups' },
                { label: 'Just Joined (7d)', value: kpis.justJoined, note: `${customers.length} total accounts` },
              ].map((stat) => (
                <div key={stat.label} className="p-6">
                  <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1.5">{stat.label}</p>
                  <p className="font-mono text-3xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-[#8E8B85] dark:text-[#84817B] mt-1">{stat.note}</p>
                </div>
              ))}
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Recent Leads */}
              <div className="lg:col-span-7 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Recent Leads</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('leads')}
                    className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {loading ? (
                  <div className="p-6 h-48 bg-[#FAFAFA] dark:bg-[#0D0E0D] animate-pulse" />
                ) : leads.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-4">
                      No leads recorded yet. Add your first prospect to start tracking social
                      sources and contact status.
                    </p>
                    <button
                      type="button"
                      onClick={openAddLead}
                      className="px-4 py-2 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium cursor-pointer"
                    >
                      Add First Lead
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                        <tr>
                          <th className="py-2.5 px-4 font-medium">Name</th>
                          <th className="py-2.5 px-4 font-medium">Platform</th>
                          <th className="py-2.5 px-4 font-medium">Status</th>
                          <th className="py-2.5 px-4 font-medium text-right">Added</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                        {leads.slice(0, 6).map((lead) => (
                          <tr key={lead.id} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                            <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{lead.name}</td>
                            <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{lead.socialPlatform}</td>
                            <td className={`py-3 px-4 font-medium ${LEAD_STATUS_STYLE[lead.status]}`}>
                              {lead.status}
                            </td>
                            <td className="py-3 px-4 text-right text-[#666460] dark:text-[#9E9B94] tabular-nums">
                              {formatDate(lead.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Column: Who Just Joined + Source Breakdown */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
                  <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Who Just Joined</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('customers')}
                      className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                    >
                      Directory
                    </button>
                  </div>
                  {customers.length === 0 ? (
                    <p className="p-6 text-xs text-[#666460] dark:text-[#9E9B94]">No member profiles synced yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {customers.slice(0, 5).map((cust) => (
                        <li key={cust.uid} className="px-6 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 bg-[#F2F1EE] dark:bg-[#1D201E] text-[#111110] dark:text-[#F4F3EF] text-xs font-medium flex items-center justify-center shrink-0">
                              {getInitials(cust.displayName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#111110] dark:text-[#F4F3EF] truncate">
                                {cust.displayName}
                              </p>
                              <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                                {cust.role === 'admin' ? 'Admin' : 'Member'}
                                {cust.city ? ` · ${cust.city}` : ''}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#8E8B85] dark:text-[#84817B] tabular-nums shrink-0">
                            {formatDate(cust.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Lead Sources</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                    >
                      Full Analytics
                    </button>
                  </div>
                  {platformBreakdown.length === 0 ? (
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94]">Add leads to visualize acquisition channels.</p>
                  ) : (
                    <div className="space-y-3">
                      {platformBreakdown.map(({ platform, count }) => {
                        const pct = Math.round((count / Math.max(1, leads.length)) * 100);
                        return (
                          <div key={platform}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-[#111110] dark:text-[#F4F3EF]">{platform}</span>
                              <span className="text-[#666460] dark:text-[#9E9B94] tabular-nums">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 bg-[#F2F1EE] dark:bg-[#1D201E] w-full">
                              <div
                                className="h-full bg-[#1F3A32] dark:bg-[#2E6A57]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ANALYTICS & REPORTING */}
          {activeTab === 'analytics' && (
            <AnalyticsDashboard
              leads={leads}
              orders={orders}
              customers={customers}
              products={products}
              posts={posts}
              chats={chats}
              loading={loading}
              onRefresh={() => {
                void loadAdminData();
                void loadCounts();
              }}
              onNavigateTab={(nextTab) => setActiveTab(nextTab)}
            />
          )}

          {/* LEADS CRM */}
          {activeTab === 'leads' && (
            <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              <div className="p-4 sm:p-5 border-b border-[#E6E5E1] dark:border-[#282C2A] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-[#666460] dark:text-[#9E9B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder="Search name, phone, email, notes..."
                      className="w-full pl-9 pr-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>

                  <select
                    aria-label="Filter by status"
                    value={leadStatusFilter}
                    onChange={(e) => setLeadStatusFilter(e.target.value as 'All' | LeadStatus)}
                    className="px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                  >
                    <option value="All">All Statuses</option>
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by social platform"
                    value={leadPlatformFilter}
                    onChange={(e) => setLeadPlatformFilter(e.target.value as 'All' | SocialPlatform)}
                    className="px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                  >
                    <option value="All">All Platforms</option>
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sort leads"
                    value={leadSort}
                    onChange={(e) => setLeadSort(e.target.value as typeof leadSort)}
                    className="px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="name">Name A–Z</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportLeadsCsv}
                  disabled={filteredLeads.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>

              {filteredLeads.length === 0 ? (
                <div className="p-14 text-center">
                  <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">No leads found</p>
                  <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-5">
                    {leads.length === 0
                      ? 'Add your first lead with their name, phone, email, social platform, and status.'
                      : 'No leads match your current search or filter criteria.'}
                  </p>
                  <button
                    type="button"
                    onClick={leads.length === 0 ? openAddLead : () => {
                      setLeadSearch('');
                      setLeadStatusFilter('All');
                      setLeadPlatformFilter('All');
                    }}
                    className="px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer"
                  >
                    {leads.length === 0 ? 'Add Lead' : 'Clear Filters'}
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Name</th>
                        <th className="py-3 px-4 font-medium">Phone</th>
                        <th className="py-3 px-4 font-medium">Email</th>
                        <th className="py-3 px-4 font-medium">Platform</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Added</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {filteredLeads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#111110] dark:text-[#F4F3EF]">{lead.name}</p>
                            {lead.notes && (
                              <p className="text-[11px] text-[#8E8B85] dark:text-[#84817B] truncate max-w-[200px]">
                                {lead.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#4B4945] dark:text-[#C9C7C1] whitespace-nowrap">
                            {lead.phone}
                          </td>
                          <td className="py-3 px-4 text-[#4B4945] dark:text-[#C9C7C1]">{lead.email}</td>
                          <td className="py-3 px-4 text-[#4B4945] dark:text-[#C9C7C1] whitespace-nowrap">
                            {lead.socialPlatform}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              aria-label={`Status for ${lead.name}`}
                              value={lead.status}
                              onChange={(e) =>
                                void handleQuickLeadStatus(lead.id, e.target.value as LeadStatus)
                              }
                              className={`px-2 py-1 border border-[#D4D2CC] dark:border-[#393F3C] bg-white dark:bg-[#151716] text-xs font-medium focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81] cursor-pointer ${LEAD_STATUS_STYLE[lead.status]}`}
                            >
                              {LEAD_STATUSES.map((s) => (
                                <option key={s} value={s} className="text-[#111110] dark:text-[#F4F3EF]">
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94] tabular-nums whitespace-nowrap">
                            {formatDate(lead.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Edit ${lead.name}`}
                              onClick={() => openEditLead(lead)}
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${lead.name}`}
                              onClick={() =>
                                setDeleteTarget({ collection: 'leads', id: lead.id, label: lead.name })
                              }
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CATALOG */}
          {activeTab === 'catalog' && (
            <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              {products.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">
                    Cloud catalog is currently empty
                  </p>
                  <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-5">
                    Visitors currently view the starter showcase. Publish starter items to Firebase
                    or add your first custom product.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void handleSeedStarterContent()}
                      className="px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {seeding ? 'Publishing...' : 'Publish Starter Catalog'}
                    </button>
                    <button
                      type="button"
                      onClick={openAddProduct}
                      className="px-5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] cursor-pointer"
                    >
                      Add Custom Product
                    </button>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Product</th>
                        <th className="py-3 px-4 font-medium">Category</th>
                        <th className="py-3 px-4 font-medium text-right">Price</th>
                        <th className="py-3 px-4 font-medium text-right">Stock</th>
                        <th className="py-3 px-4 font-medium">Featured</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                          <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{p.title}</td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{p.category}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{formatCurrency(p.price)}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{p.stock}</td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{p.featured ? 'Yes' : 'No'}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ collection: 'products', id: p.id, label: p.title })
                              }
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* BLOG POSTS */}
          {activeTab === 'posts' && (
            <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              {posts.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">No cloud blog posts yet</p>
                  <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-5">
                    Create a new article or publish the starter editorial stories to Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={openAddPost}
                    className="px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer"
                  >
                    Create First Article
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Title</th>
                        <th className="py-3 px-4 font-medium">Category</th>
                        <th className="py-3 px-4 font-medium">Author</th>
                        <th className="py-3 px-4 font-medium">State</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {posts.map((post) => (
                        <tr key={post.id} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                          <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{post.title}</td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{post.category}</td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{post.author}</td>
                          <td className="py-3 px-4 font-medium text-[#1F3A32] dark:text-[#66B99C]">
                            {post.published ? 'Published' : 'Draft'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditPost(post)}
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ collection: 'posts', id: post.id, label: post.title })
                              }
                              className="p-1.5 text-[#666460] dark:text-[#9E9B94] hover:text-[#B91C1C] dark:hover:text-[#F87171] cursor-pointer ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ORDERS */}
          {activeTab === 'orders' && (
            <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              {orders.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#666460] dark:text-[#9E9B94]">
                  Customer orders placed through storefront checkout will appear here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Order</th>
                        <th className="py-3 px-4 font-medium">Customer</th>
                        <th className="py-3 px-4 font-medium">Payment</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                          <td className="py-3 px-4 font-mono font-medium text-[#111110] dark:text-[#F4F3EF]">
                            {ord.orderNumber}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#111110] dark:text-[#F4F3EF]">{ord.customerName}</p>
                            <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">{ord.customerPhone}</p>
                          </td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{ord.paymentMethod}</td>
                          <td className="py-3 px-4 text-right tabular-nums font-medium">
                            {formatCurrency(ord.total)}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                void handleOrderStatus(ord.id, e.target.value as OrderStatus)
                              }
                              className="px-2 py-1 border border-[#D4D2CC] dark:border-[#393F3C] bg-white dark:bg-[#151716] text-xs focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right text-[#666460] dark:text-[#9E9B94] tabular-nums">
                            {formatDate(ord.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {activeTab === 'customers' && (
            <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A]">
              {customers.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#666460] dark:text-[#9E9B94]">
                  No registered accounts yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Member</th>
                        <th className="py-3 px-4 font-medium">Role</th>
                        <th className="py-3 px-4 font-medium">Preferred Size</th>
                        <th className="py-3 px-4 font-medium">City</th>
                        <th className="py-3 px-4 font-medium text-right">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                      {customers.map((cust) => (
                        <tr key={cust.uid} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                          <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">
                            {cust.displayName}
                          </td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">
                            {cust.role === 'admin' ? 'Admin' : 'Customer'}
                          </td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">
                            {cust.preferredSize || 'Unset'}
                          </td>
                          <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{cust.city || '—'}</td>
                          <td className="py-3 px-4 text-right text-[#666460] dark:text-[#9E9B94] tabular-nums">
                            {formatDate(cust.createdAt, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* DATABASE TOOLS */}
          {activeTab === 'database' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] divide-y sm:divide-y-0 sm:divide-x divide-[#E6E5E1] dark:divide-[#282C2A]">
                {[
                  { key: 'leads', label: 'Leads' },
                  { key: 'users', label: 'Accounts' },
                  { key: 'products', label: 'Products' },
                  { key: 'posts', label: 'Articles' },
                  { key: 'orders', label: 'Orders' },
                  { key: 'chats', label: 'Chat Threads' },
                ].map(({ key, label }) => (
                  <div key={key} className="p-5">
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">{label}</p>
                    <p className="font-mono text-2xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                      {dbCounts[key] ?? 0}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] mb-2">
                      Authentication &amp; Access Control
                    </h2>
                    <dl className="space-y-2 text-xs text-[#666460] dark:text-[#9E9B94]">
                      <div className="flex justify-between gap-4 border-b border-[#F2F1EE] dark:border-[#222624] pb-2">
                        <dt>Provider</dt>
                        <dd className="text-[#111110] dark:text-[#F4F3EF] font-medium">Google Sign-In</dd>
                      </div>
                      <div className="flex justify-between gap-4 border-b border-[#F2F1EE] dark:border-[#222624] pb-2">
                        <dt>Active Admin</dt>
                        <dd className="text-[#111110] dark:text-[#F4F3EF] font-medium truncate">{user.email}</dd>
                      </div>
                      <div className="flex justify-between gap-4 pb-1">
                        <dt>Email Verification</dt>
                        <dd className="text-[#111110] dark:text-[#F4F3EF] font-medium">
                          {user.emailVerified ? 'Verified' : 'Pending'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('analytics')}
                      className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
                    >
                      Open Analytics
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-5">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] mb-2">
                      Sync Starter Catalog &amp; Journal
                    </h2>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-4">
                      Writes the 6 curated Amaru fashion pieces and 4 editorial journal articles into
                      Cloud Firestore in one batch so you can edit or delete them live.
                    </p>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void handleSeedStarterContent()}
                      className="px-5 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 cursor-pointer"
                    >
                      {seeding ? 'Syncing to Cloud...' : 'Publish Starter Data (10 docs)'}
                    </button>
                  </div>

                  <div className="pt-4 border-t border-[#F2F1EE] dark:border-[#222624]">
                    <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] mb-2">
                      Export Database Snapshot
                    </h2>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-4">
                      Download a JSON backup of leads, member accounts, products, journal posts,
                      orders, and live chat threads.
                    </p>
                    <button
                      type="button"
                      onClick={handleExportSnapshot}
                      className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Download JSON Backup
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ADD / EDIT LEAD MODAL */}
      {showLeadForm && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowLeadForm(false)}
        >
          <form
            onSubmit={handleSaveLead}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] max-w-lg w-full p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF]">
                {editingLead ? 'Edit Lead' : 'Add New Lead'}
              </h2>
              <button
                type="button"
                onClick={() => setShowLeadForm(false)}
                className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Full Name</label>
              <input
                required
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="e.g., Thandiwe Molefe"
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Phone Number</label>
                <input
                  required
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="+267 71 234 567"
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">
                  Social Platform Found Us
                </label>
                <select
                  value={leadPlatform}
                  onChange={(e) => setLeadPlatform(e.target.value as SocialPlatform)}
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
                <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Status</label>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1">Notes (Optional)</label>
              <textarea
                rows={3}
                value={leadNotes}
                onChange={(e) => setLeadNotes(e.target.value)}
                placeholder="Sizing interest, campaign post, or follow-up reminder..."
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E5E1] dark:border-[#282C2A]">
              <button
                type="button"
                onClick={() => setShowLeadForm(false)}
                className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingLead}
                className="px-5 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 cursor-pointer"
              >
                {savingLead ? 'Saving...' : editingLead ? 'Save Lead' : 'Create Lead'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {showProductForm && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowProductForm(false)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF]">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Title</label>
                <input
                  required
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Subtitle</label>
                <input
                  value={prodSubtitle}
                  onChange={(e) => setProdSubtitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716]"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Price (ZAR)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Stock</label>
                <input
                  required
                  type="number"
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Sizes (comma-separated)</label>
                <input
                  required
                  value={prodSizes}
                  onChange={(e) => setProdSizes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Material</label>
                <input
                  value={prodMaterial}
                  onChange={(e) => setProdMaterial(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tag</label>
                <input
                  value={prodTag}
                  onChange={(e) => setProdTag(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Image URL (optional)</label>
                <input
                  value={prodImage}
                  onChange={(e) => setProdImage(e.target.value)}
                  placeholder="/src/assets/images/..."
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4B4945] dark:text-[#C9C7C1] cursor-pointer">
              <input
                type="checkbox"
                checked={prodFeatured}
                onChange={(e) => setProdFeatured(e.target.checked)}
                className="accent-[#1F3A32] dark:accent-[#4E9A81]"
              />
              Feature this piece first in the collection
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E5E1] dark:border-[#282C2A]">
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT POST MODAL */}
      {showPostForm && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPostForm(false)}
        >
          <form
            onSubmit={handleSavePost}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF]">
                {editingPost ? 'Edit Article' : 'Publish Journal Article'}
              </h2>
              <button
                type="button"
                onClick={() => setShowPostForm(false)}
                className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Title</label>
              <input
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as BlogCategory)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm bg-white dark:bg-[#151716]"
                >
                  {BLOG_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Author</label>
                <input
                  required
                  value={postAuthor}
                  onChange={(e) => setPostAuthor(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Read Time</label>
                <input
                  required
                  value={postReadTime}
                  onChange={(e) => setPostReadTime(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Cover Image URL (optional)</label>
              <input
                value={postImage}
                onChange={(e) => setPostImage(e.target.value)}
                placeholder="/src/assets/images/..."
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Excerpt</label>
              <textarea
                required
                rows={2}
                value={postExcerpt}
                onChange={(e) => setPostExcerpt(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Article Body</label>
              <textarea
                required
                rows={6}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4B4945] dark:text-[#C9C7C1] cursor-pointer">
              <input
                type="checkbox"
                checked={postPublished}
                onChange={(e) => setPostPublished(e.target.checked)}
                className="accent-[#1F3A32] dark:accent-[#4E9A81]"
              />
              Publish visibly in the Journal
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E5E1] dark:border-[#282C2A]">
              <button
                type="button"
                onClick={() => setShowPostForm(false)}
                className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer"
              >
                Save Article
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] max-w-sm w-full p-6"
          >
            <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">Confirm Deletion</h2>
            <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-6">
              Permanently remove <span className="font-medium text-[#111110] dark:text-[#F4F3EF]">{deleteTarget.label}</span>{' '}
              from Firebase Cloud?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-medium hover:bg-[#991B1B] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
