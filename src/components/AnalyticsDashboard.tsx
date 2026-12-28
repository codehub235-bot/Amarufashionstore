import { useMemo, useState } from 'react';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  formatCurrency,
  formatDate,
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
  type BlogPost,
  type ChatThread,
  type Lead,
  type Order,
  type OrderStatus,
  type Product,
  type SocialPlatform,
  type UserProfile,
} from '../types';

type DateRange = '7d' | '30d' | '90d' | 'all';
type TrendMetric = 'revenue' | 'orders';

interface AnalyticsDashboardProps {
  leads: Lead[];
  orders: Order[];
  customers: UserProfile[];
  products: Product[];
  posts: BlogPost[];
  chats: ChatThread[];
  loading: boolean;
  onRefresh: () => void;
  onNavigateTab: (tab: 'leads' | 'orders' | 'catalog' | 'posts' | 'customers' | 'database') => void;
}

const RANGE_OPTIONS: { id: DateRange; label: string; days: number | null }[] = [
  { id: '7d', label: '7 Days', days: 7 },
  { id: '30d', label: '30 Days', days: 30 },
  { id: '90d', label: '90 Days', days: 90 },
  { id: 'all', label: 'All Time', days: null },
];

const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  Pending: '#C49A45',
  Confirmed: '#1D4ED8',
  Shipped: '#4B5563',
  Delivered: '#1F3A32',
  Cancelled: '#B91C1C',
};

function getMillis(ts: { toMillis?: () => number } | null | undefined): number {
  return typeof ts?.toMillis === 'function' ? ts.toMillis() : 0;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const content = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function AnalyticsDashboard({
  leads,
  orders,
  customers,
  products,
  posts,
  chats,
  loading,
  onRefresh,
  onNavigateTab,
}: AnalyticsDashboardProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const chartGrid = isDark ? '#282C2A' : '#ECEBE7';
  const chartMuted = isDark ? '#9E9B94' : '#666460';
  const chartSubtle = isDark ? '#84817B' : '#8E8B85';
  const chartBar = isDark ? '#3E8A70' : '#1F3A32';
  const chartBarHover = isDark ? '#F4F3EF' : '#111110';
  const donutTrack = isDark ? '#232725' : '#F2F1EE';

  const [range, setRange] = useState<DateRange>('30d');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('revenue');
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);
  const [hoveredStatus, setHoveredStatus] = useState<OrderStatus | null>(null);

  const rangeMeta = RANGE_OPTIONS.find((opt) => opt.id === range) || RANGE_OPTIONS[1];
  const cutoffMs = useMemo(() => {
    if (!rangeMeta.days) return 0;
    return Date.now() - rangeMeta.days * 24 * 60 * 60 * 1000;
  }, [rangeMeta.days]);

  const filteredOrders = useMemo(
    () => (cutoffMs === 0 ? orders : orders.filter((o) => getMillis(o.createdAt) >= cutoffMs)),
    [orders, cutoffMs]
  );

  const filteredLeads = useMemo(
    () => (cutoffMs === 0 ? leads : leads.filter((l) => getMillis(l.createdAt) >= cutoffMs)),
    [leads, cutoffMs]
  );

  const filteredCustomers = useMemo(
    () => (cutoffMs === 0 ? customers : customers.filter((c) => getMillis(c.createdAt) >= cutoffMs)),
    [customers, cutoffMs]
  );

  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => o.status !== 'Cancelled'),
    [filteredOrders]
  );

  const summary = useMemo(() => {
    const grossRevenue = activeOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const shippingCollected = activeOrders.reduce((sum, o) => sum + (Number(o.shippingFee) || 0), 0);
    const orderCount = activeOrders.length;
    const deliveredCount = activeOrders.filter((o) => o.status === 'Delivered').length;
    const avgOrderValue = orderCount > 0 ? grossRevenue / orderCount : 0;
    const fulfillmentRate = orderCount > 0 ? (deliveredCount / orderCount) * 100 : 0;

    const leadCount = filteredLeads.length;
    const convertedLeads = filteredLeads.filter((l) => l.status === 'Converted').length;
    const leadConversionRate = leadCount > 0 ? (convertedLeads / leadCount) * 100 : 0;

    const inventoryValue = products.reduce(
      (sum, p) => sum + (Number(p.price) || 0) * Math.max(0, Number(p.stock) || 0),
      0
    );
    const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
    const outOfStockCount = products.filter((p) => p.stock === 0).length;

    const openChats = chats.filter((c) => c.status === 'Open').length;
    const resolvedChats = chats.filter((c) => c.status === 'Resolved').length;
    const publishedPosts = posts.filter((p) => p.published).length;

    return {
      grossRevenue,
      shippingCollected,
      orderCount,
      deliveredCount,
      avgOrderValue,
      fulfillmentRate,
      leadCount,
      convertedLeads,
      leadConversionRate,
      newMembers: filteredCustomers.length,
      inventoryValue,
      lowStockCount,
      outOfStockCount,
      openChats,
      resolvedChats,
      publishedPosts,
    };
  }, [activeOrders, filteredLeads, filteredCustomers, products, chats, posts]);

  // Time-series buckets for Revenue & Order Volume
  const timeSeries = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; revenue: number; orders: number; startMs: number; endMs: number }[] = [];

    if (range === '7d' || range === '30d') {
      const days = range === '7d' ? 7 : 30;
      const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
      for (let i = 0; i < days; i++) {
        const d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i);
        const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        const label =
          days === 7
            ? new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric' }).format(d)
            : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
        buckets.push({
          key: d.toISOString().slice(0, 10),
          label,
          revenue: 0,
          orders: 0,
          startMs: d.getTime(),
          endMs: next.getTime(),
        });
      }
    } else if (range === '90d') {
      // 13 weekly buckets
      const weekCount = 13;
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      const weekMs = 7 * 24 * 60 * 60 * 1000;
      for (let i = weekCount - 1; i >= 0; i--) {
        const startMs = endOfToday - (i + 1) * weekMs;
        const endMs = endOfToday - i * weekMs;
        const d = new Date(startMs);
        buckets.push({
          key: d.toISOString().slice(0, 10),
          label: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d),
          revenue: 0,
          orders: 0,
          startMs,
          endMs,
        });
      }
    } else {
      // Monthly buckets across the last 6 months (or earlier if orders span further)
      let earliest = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      activeOrders.forEach((o) => {
        const ms = getMillis(o.createdAt);
        if (ms > 0) {
          const d = new Date(ms);
          const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
          if (monthStart < earliest) earliest = monthStart;
        }
      });
      const cursor = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
      const maxMonths = 12;
      const months: Date[] = [];
      while (cursor <= now && months.length < maxMonths) {
        months.push(new Date(cursor));
        cursor.setMonth(cursor.getMonth() + 1);
      }
      if (months.length === 0) months.push(new Date(now.getFullYear(), now.getMonth(), 1));
      months.forEach((d) => {
        const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        buckets.push({
          key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
          label: new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(d),
          revenue: 0,
          orders: 0,
          startMs: d.getTime(),
          endMs: next.getTime(),
        });
      });
    }

    activeOrders.forEach((o) => {
      const ms = getMillis(o.createdAt);
      if (ms === 0) return;
      const bucket = buckets.find((b) => ms >= b.startMs && ms < b.endMs);
      if (bucket) {
        bucket.revenue += Number(o.total) || 0;
        bucket.orders += 1;
      }
    });

    return buckets;
  }, [activeOrders, range]);

  const maxTrendValue = useMemo(() => {
    const peak = Math.max(
      0,
      ...timeSeries.map((b) => (trendMetric === 'revenue' ? b.revenue : b.orders))
    );
    return peak > 0 ? peak : 1;
  }, [timeSeries, trendMetric]);

  const hasTrendData = timeSeries.some((b) => b.revenue > 0 || b.orders > 0);

  // Lead conversion funnel
  const funnelStages = useMemo(() => {
    const stages: ('New' | 'Contacted' | 'Qualified' | 'Converted')[] = [
      'New',
      'Contacted',
      'Qualified',
      'Converted',
    ];
    const total = Math.max(1, filteredLeads.length);
    return stages.map((stage) => {
      const count = filteredLeads.filter((l) => l.status === stage).length;
      return {
        stage,
        count,
        share: filteredLeads.length > 0 ? (count / total) * 100 : 0,
      };
    });
  }, [filteredLeads]);

  const archivedLeadCount = useMemo(
    () => filteredLeads.filter((l) => l.status === 'Archived').length,
    [filteredLeads]
  );

  // Social channel performance
  const channelPerformance = useMemo(() => {
    const map = new Map<SocialPlatform, { total: number; converted: number }>();
    filteredLeads.forEach((lead) => {
      const entry = map.get(lead.socialPlatform) || { total: 0, converted: 0 };
      entry.total += 1;
      if (lead.status === 'Converted') entry.converted += 1;
      map.set(lead.socialPlatform, entry);
    });
    return Array.from(map.entries())
      .map(([platform, data]) => ({
        platform,
        total: data.total,
        converted: data.converted,
        share: filteredLeads.length > 0 ? (data.total / filteredLeads.length) * 100 : 0,
        rate: data.total > 0 ? (data.converted / data.total) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredLeads]);

  // Orders by status ring data
  const orderStatusBreakdown = useMemo(() => {
    const total = filteredOrders.length;
    return ORDER_STATUSES.map((status) => {
      const count = filteredOrders.filter((o) => o.status === status).length;
      return {
        status,
        count,
        share: total > 0 ? (count / total) * 100 : 0,
        color: ORDER_STATUS_COLORS[status],
      };
    }).filter((entry) => entry.count > 0);
  }, [filteredOrders]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    activeOrders.forEach((o) => {
      const entry = map.get(o.paymentMethod) || { count: 0, total: 0 };
      entry.count += 1;
      entry.total += Number(o.total) || 0;
      map.set(o.paymentMethod, entry);
    });
    return Array.from(map.entries())
      .map(([method, data]) => ({ method, ...data }))
      .sort((a, b) => b.total - a.total);
  }, [activeOrders]);

  // Top selling products + Category summary
  const productPerformance = useMemo(() => {
    const salesMap = new Map<string, { title: string; units: number; revenue: number }>();
    activeOrders.forEach((order) => {
      order.items.forEach((item) => {
        const key = item.productId || item.title;
        const existing = salesMap.get(key) || { title: item.title, units: 0, revenue: 0 };
        existing.units += Number(item.quantity) || 0;
        existing.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 0);
        salesMap.set(key, existing);
      });
    });

    const rows = Array.from(salesMap.entries()).map(([productId, stats]) => {
      const catalogMatch = products.find((p) => p.id === productId);
      return {
        productId,
        title: catalogMatch?.title || stats.title,
        category: catalogMatch?.category || '—',
        units: stats.units,
        revenue: stats.revenue,
        stock: catalogMatch ? catalogMatch.stock : null,
      };
    });

    return rows.sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  }, [activeOrders, products]);

  const categoryValuation = useMemo(() => {
    const revenueByCategory = new Map<string, number>();
    activeOrders.forEach((order) => {
      order.items.forEach((item) => {
        const match = products.find((p) => p.id === item.productId);
        if (match) {
          revenueByCategory.set(
            match.category,
            (revenueByCategory.get(match.category) || 0) +
              (Number(item.price) || 0) * (Number(item.quantity) || 0)
          );
        }
      });
    });

    return PRODUCT_CATEGORIES.map((category) => {
      const items = products.filter((p) => p.category === category);
      const stockUnits = items.reduce((s, p) => s + Math.max(0, p.stock), 0);
      const inventoryVal = items.reduce((s, p) => s + p.price * Math.max(0, p.stock), 0);
      return {
        category,
        skus: items.length,
        stockUnits,
        inventoryVal,
        revenue: revenueByCategory.get(category) || 0,
      };
    }).sort((a, b) => b.inventoryVal - a.inventoryVal);
  }, [products, activeOrders]);

  // SVG Donut math
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let cumulativeOffset = 0;

  // Report export handlers
  const stamp = new Date().toISOString().slice(0, 10);

  const exportSalesReport = () => {
    downloadCsv(
      `amaru-sales-report-${range}-${stamp}.csv`,
      ['Order Number', 'Date', 'Customer', 'Email', 'Phone', 'Payment Method', 'Status', 'Subtotal', 'Shipping', 'Total'],
      filteredOrders.map((o) => [
        o.orderNumber,
        formatDate(o.createdAt, true),
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.paymentMethod,
        o.status,
        o.subtotal.toFixed(2),
        o.shippingFee.toFixed(2),
        o.total.toFixed(2),
      ])
    );
  };

  const exportLeadsReport = () => {
    downloadCsv(
      `amaru-leads-report-${range}-${stamp}.csv`,
      ['Name', 'Phone', 'Email', 'Platform', 'Status', 'Notes', 'Added Date'],
      filteredLeads.map((l) => [
        l.name,
        l.phone,
        l.email,
        l.socialPlatform,
        l.status,
        l.notes || '',
        formatDate(l.createdAt, true),
      ])
    );
  };

  const exportInventoryReport = () => {
    downloadCsv(
      `amaru-inventory-report-${stamp}.csv`,
      ['Product', 'Category', 'Price (ZAR)', 'Stock', 'Inventory Value (ZAR)', 'Featured', 'Availability'],
      products.map((p) => [
        p.title,
        p.category,
        p.price.toFixed(2),
        p.stock,
        (p.price * Math.max(0, p.stock)).toFixed(2),
        p.featured ? 'Yes' : 'No',
        p.stock === 0 ? 'Out of stock' : p.stock <= 5 ? 'Low stock' : 'In stock',
      ])
    );
  };

  const exportMembersReport = () => {
    downloadCsv(
      `amaru-members-report-${range}-${stamp}.csv`,
      ['Member Name', 'Role', 'Preferred Size', 'City', 'Joined Date'],
      filteredCustomers.map((c) => [
        c.displayName,
        c.role === 'admin' ? 'Admin' : 'Customer',
        c.preferredSize || 'Unset',
        c.city || '',
        formatDate(c.createdAt, true),
      ])
    );
  };

  const activeBucket = hoveredBucket !== null ? timeSeries[hoveredBucket] : null;
  const activeStatusObj = hoveredStatus
    ? orderStatusBreakdown.find((s) => s.status === hoveredStatus)
    : null;

  return (
    <div className="space-y-6 analytics-print-root">
      {/* Toolbar: Date Range & Actions */}
      <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 print:border-0 print:px-0">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Report date range"
            className="inline-flex items-center p-1 bg-[#F2F1EE] dark:bg-[#1D201E] gap-1 no-print"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setHoveredBucket(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  range === opt.id
                    ? 'bg-white dark:bg-[#2B302D] text-[#111110] dark:text-[#F4F3EF] shadow-xs'
                    : 'text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#666460] dark:text-[#9E9B94]">
            Period: {rangeMeta.label} · {filteredOrders.length} orders · {filteredLeads.length} leads
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Print-only executive header */}
      <div className="hidden print:block border-b border-[#111110] dark:border-[#F4F3EF] pb-3 mb-4">
        <p className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF]">Amaru Fashion Store — Analytics Report</p>
        <p className="text-xs text-[#666460] dark:text-[#9E9B94]">
          Range: {rangeMeta.label} · Generated {formatDate(new Date(), true)} · Shop no 30 Rustenburg Mall
        </p>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] divide-y lg:divide-y-0 lg:divide-x divide-[#E6E5E1] dark:divide-[#282C2A]">
        <div className="p-6">
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1.5">Gross Revenue</p>
          <p className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
            {formatCurrency(summary.grossRevenue)}
          </p>
          <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] mt-1 tabular-nums">
            AOV {formatCurrency(summary.avgOrderValue)} · Shipping {formatCurrency(summary.shippingCollected)}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1.5">Active Orders</p>
          <p className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
            {summary.orderCount}
          </p>
          <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] mt-1 tabular-nums">
            {summary.deliveredCount} delivered · {summary.fulfillmentRate.toFixed(0)}% fulfilled
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1.5">Lead Conversion</p>
          <p className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
            {summary.leadConversionRate.toFixed(1)}%
          </p>
          <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] mt-1 tabular-nums">
            {summary.convertedLeads} of {summary.leadCount} leads converted
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1.5">Catalog Inventory</p>
          <p className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
            {formatCurrency(summary.inventoryValue)}
          </p>
          <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] mt-1 tabular-nums">
            {summary.newMembers} new members · {summary.lowStockCount} low stock · {summary.outOfStockCount} out
          </p>
        </div>
      </div>

      {/* Primary Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Revenue / Orders Trend Chart */}
        <section className="lg:col-span-8 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                {trendMetric === 'revenue' ? 'Revenue Over Time' : 'Order Volume Over Time'}
              </h2>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5 tabular-nums min-h-[16px]">
                {activeBucket
                  ? `${activeBucket.label} · ${formatCurrency(activeBucket.revenue)} · ${activeBucket.orders} order${activeBucket.orders === 1 ? '' : 's'}`
                  : 'Excludes cancelled orders · Hover a bar to inspect period totals'}
              </p>
            </div>
            <div className="inline-flex p-1 bg-[#F2F1EE] dark:bg-[#1D201E] gap-1 no-print">
              <button
                type="button"
                onClick={() => setTrendMetric('revenue')}
                className={`px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  trendMetric === 'revenue'
                    ? 'bg-white dark:bg-[#2B302D] text-[#111110] dark:text-[#F4F3EF]'
                    : 'text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setTrendMetric('orders')}
                className={`px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  trendMetric === 'orders'
                    ? 'bg-white dark:bg-[#2B302D] text-[#111110] dark:text-[#F4F3EF]'
                    : 'text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
                }`}
              >
                Orders
              </button>
            </div>
          </div>

          {!hasTrendData ? (
            <div className="h-[230px] border border-dashed border-[#E6E5E1] dark:border-[#282C2A] flex flex-col items-center justify-center text-center px-6">
              <p className="text-sm text-[#111110] dark:text-[#F4F3EF] font-medium mb-1">
                No sales recorded for {rangeMeta.label.toLowerCase()}
              </p>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-4">
                Completed storefront checkouts will automatically plot here.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('orders')}
                className="px-4 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer no-print"
              >
                View Orders
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 680 230"
                className="w-full h-[230px] block"
                role="img"
                aria-label={`${trendMetric === 'revenue' ? 'Revenue' : 'Order volume'} bar chart`}
                onMouseLeave={() => setHoveredBucket(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = 186 - tick * 156;
                  const val = maxTrendValue * tick;
                  const label =
                    trendMetric === 'revenue'
                      ? val >= 1000
                        ? `R${(val / 1000).toFixed(1)}k`
                        : `R${Math.round(val)}`
                      : String(Math.round(val));
                  return (
                    <g key={tick}>
                      <line x1="48" x2="668" y1={y} y2={y} stroke={chartGrid} strokeWidth="1" />
                      <text
                        x="42"
                        y={y + 4}
                        textAnchor="end"
                        fill={chartSubtle}
                        fontSize="10"
                        className="font-mono tabular-nums"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {timeSeries.map((bucket, idx) => {
                  const plotWidth = 620;
                  const step = plotWidth / Math.max(1, timeSeries.length);
                  const barWidth = Math.max(6, Math.min(34, step * 0.62));
                  const val = trendMetric === 'revenue' ? bucket.revenue : bucket.orders;
                  const height = Math.max(val > 0 ? 3 : 0, (val / maxTrendValue) * 156);
                  const x = 48 + idx * step + (step - barWidth) / 2;
                  const y = 186 - height;
                  const isHovered = hoveredBucket === idx;
                  const showTick =
                    timeSeries.length <= 13 ||
                    idx === 0 ||
                    idx === timeSeries.length - 1 ||
                    idx % Math.ceil(timeSeries.length / 6) === 0;

                  return (
                    <g
                      key={bucket.key}
                      tabIndex={0}
                      className="outline-none cursor-pointer"
                      onMouseEnter={() => setHoveredBucket(idx)}
                      onFocus={() => setHoveredBucket(idx)}
                      onBlur={() => setHoveredBucket(null)}
                    >
                      <rect
                        x={48 + idx * step}
                        y={20}
                        width={step}
                        height={170}
                        fill="transparent"
                      />
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={height}
                        fill={isHovered ? chartBarHover : chartBar}
                        opacity={hoveredBucket !== null && !isHovered ? 0.55 : 1}
                      />
                      {showTick && (
                        <text
                          x={x + barWidth / 2}
                          y="206"
                          textAnchor="middle"
                          fill={chartMuted}
                          fontSize="10"
                        >
                          {bucket.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        {/* Order Fulfillment Status Donut */}
        <section className="lg:col-span-4 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Order Status Breakdown</h2>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
              Distribution across {filteredOrders.length} total order{filteredOrders.length === 1 ? '' : 's'}
            </p>
          </div>

          {orderStatusBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center py-8 text-xs text-[#666460] dark:text-[#9E9B94]">
              No orders in this period yet.
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="relative mx-auto w-[152px] h-[152px]">
                <svg viewBox="0 0 152 152" className="w-full h-full -rotate-90" role="img" aria-label="Order status ring chart">
                  <circle
                    cx="76"
                    cy="76"
                    r={donutRadius}
                    fill="none"
                    stroke={donutTrack}
                    strokeWidth="16"
                  />
                  {orderStatusBreakdown.map((seg) => {
                    const segLength = (seg.share / 100) * donutCircumference;
                    const offset = cumulativeOffset;
                    cumulativeOffset += segLength;
                    const active = hoveredStatus === seg.status;
                    return (
                      <circle
                        key={seg.status}
                        cx="76"
                        cy="76"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={active ? 19 : 16}
                        strokeDasharray={`${segLength} ${donutCircumference - segLength}`}
                        strokeDashoffset={-offset}
                        opacity={hoveredStatus && !active ? 0.45 : 1}
                        className="cursor-pointer transition-opacity duration-150"
                        onMouseEnter={() => setHoveredStatus(seg.status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="font-mono text-2xl font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                    {activeStatusObj ? activeStatusObj.count : filteredOrders.length}
                  </span>
                  <span className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                    {activeStatusObj ? activeStatusObj.status : 'Orders'}
                  </span>
                </div>
              </div>

              <ul className="space-y-2 text-xs">
                {orderStatusBreakdown.map((seg) => (
                  <li
                    key={seg.status}
                    className="flex items-center justify-between gap-2 cursor-pointer"
                    onMouseEnter={() => setHoveredStatus(seg.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                  >
                    <span className="flex items-center gap-2 text-[#111110] dark:text-[#F4F3EF]">
                      <span
                        className="w-2.5 h-2.5 shrink-0"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      {seg.status}
                    </span>
                    <span className="font-mono text-[#666460] dark:text-[#9E9B94] tabular-nums">
                      {seg.count} ({seg.share.toFixed(0)}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Leads Funnel + Acquisition Channels */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Lead Pipeline Funnel</h2>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                Current stage distribution in {rangeMeta.label.toLowerCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('leads')}
              className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer no-print"
            >
              Open CRM
            </button>
          </div>

          {filteredLeads.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#666460] dark:text-[#9E9B94]">
              No leads recorded in this period.
            </p>
          ) : (
            <div className="space-y-4">
              {funnelStages.map((stage, idx) => (
                <div key={stage.stage}>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#111110] dark:text-[#F4F3EF]">
                      {idx + 1}. {stage.stage}
                    </span>
                    <span className="font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                      {stage.count} · {stage.share.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-3 bg-[#F2F1EE] dark:bg-[#1D201E] w-full">
                    <div
                      className="h-full bg-[#1F3A32] dark:bg-[#2E6A57]"
                      style={{
                        width: `${stage.count > 0 ? Math.max(4, stage.share) : 0}%`,
                        opacity: 1 - idx * 0.14,
                      }}
                    />
                  </div>
                </div>
              ))}
              {archivedLeadCount > 0 && (
                <p className="text-[11px] text-[#8E8B85] dark:text-[#84817B] pt-2 border-t border-[#F2F1EE] dark:border-[#222624] tabular-nums">
                  Archived leads excluded from active funnel: {archivedLeadCount}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Acquisition Channels</h2>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                Social platform lead share and conversion rate
              </p>
            </div>
          </div>

          {channelPerformance.length === 0 ? (
            <p className="p-10 text-center text-xs text-[#666460] dark:text-[#9E9B94]">
              Add leads to compare social platform performance.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Platform</th>
                    <th className="py-2.5 px-4 font-medium text-right">Leads</th>
                    <th className="py-2.5 px-4 font-medium text-right">Share</th>
                    <th className="py-2.5 px-4 font-medium text-right">Converted</th>
                    <th className="py-2.5 px-4 font-medium text-right">Conv. Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                  {channelPerformance.map((ch) => (
                    <tr key={ch.platform} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                      <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{ch.platform}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                        {ch.total}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                        {ch.share.toFixed(0)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                        {ch.converted}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#1F3A32] dark:text-[#66B99C]">
                        {ch.rate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Product Sales + Category Valuation + Payment/Operations */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Top Selling Pieces</h2>
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                Ranked by revenue in {rangeMeta.label.toLowerCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('catalog')}
              className="text-xs font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer no-print"
            >
              Catalog
            </button>
          </div>
          {productPerformance.length === 0 ? (
            <p className="p-10 text-center text-xs text-[#666460] dark:text-[#9E9B94]">
              Item-level sales rankings appear once orders are placed.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Piece</th>
                    <th className="py-2.5 px-4 font-medium">Category</th>
                    <th className="py-2.5 px-4 font-medium text-right">Units</th>
                    <th className="py-2.5 px-4 font-medium text-right">Revenue</th>
                    <th className="py-2.5 px-4 font-medium text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                  {productPerformance.map((row) => (
                    <tr key={row.productId} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                      <td className="py-3 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{row.title}</td>
                      <td className="py-3 px-4 text-[#666460] dark:text-[#9E9B94]">{row.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{row.units}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#111110] dark:text-[#F4F3EF]">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                        {row.stock === null
                          ? '—'
                          : row.stock === 0
                            ? 'Out of stock'
                            : row.stock <= 5
                              ? `${row.stock} (Low)`
                              : row.stock}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Inventory by Category</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFAFA] dark:bg-[#0D0E0D] text-[#666460] dark:text-[#9E9B94] border-b border-[#E6E5E1] dark:border-[#282C2A]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Category</th>
                    <th className="py-2.5 px-4 font-medium text-right">SKUs</th>
                    <th className="py-2.5 px-4 font-medium text-right">Units</th>
                    <th className="py-2.5 px-4 font-medium text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F1EE] dark:divide-[#222624]">
                  {categoryValuation.map((cat) => (
                    <tr key={cat.category} className="hover:bg-[#FAFAFA] dark:hover:bg-[#1B1E1C]">
                      <td className="py-2.5 px-4 font-medium text-[#111110] dark:text-[#F4F3EF]">{cat.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                        {cat.skus}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                        {cat.stockUnits}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                        {formatCurrency(cat.inventoryVal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Payment & Operations</h2>
            {paymentBreakdown.length === 0 ? (
              <p className="text-xs text-[#666460] dark:text-[#9E9B94]">Payment preferences appear after checkout orders.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {paymentBreakdown.map((pm) => (
                  <li key={pm.method} className="flex items-center justify-between border-b border-[#F2F1EE] dark:border-[#222624] pb-2">
                    <span className="text-[#111110] dark:text-[#F4F3EF]">{pm.method}</span>
                    <span className="font-mono tabular-nums text-[#666460] dark:text-[#9E9B94]">
                      {pm.count} · {formatCurrency(pm.total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-3 gap-3 pt-2 text-xs border-t border-[#E6E5E1] dark:border-[#282C2A]">
              <div>
                <p className="text-[#666460] dark:text-[#9E9B94]">Open Chats</p>
                <p className="font-mono text-lg font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF] mt-0.5">
                  {summary.openChats}
                </p>
              </div>
              <div>
                <p className="text-[#666460] dark:text-[#9E9B94]">Resolved</p>
                <p className="font-mono text-lg font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF] mt-0.5">
                  {summary.resolvedChats}
                </p>
              </div>
              <div>
                <p className="text-[#666460] dark:text-[#9E9B94]">Blog Posts</p>
                <p className="font-mono text-lg font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF] mt-0.5">
                  {summary.publishedPosts}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Exportable Reports */}
      <section className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 no-print">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">Export Reports (CSV)</h2>
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
            Download spreadsheet-ready reports generated live from Cloud Firestore records for{' '}
            {rangeMeta.label.toLowerCase()}.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Sales & Orders', count: `${filteredOrders.length} rows`, action: exportSalesReport, disabled: filteredOrders.length === 0 },
            { label: 'Leads & Sources', count: `${filteredLeads.length} rows`, action: exportLeadsReport, disabled: filteredLeads.length === 0 },
            { label: 'Inventory Valuation', count: `${products.length} SKUs`, action: exportInventoryReport, disabled: products.length === 0 },
            { label: 'Member Growth', count: `${filteredCustomers.length} rows`, action: exportMembersReport, disabled: filteredCustomers.length === 0 },
          ].map((rep) => (
            <button
              key={rep.label}
              type="button"
              disabled={rep.disabled}
              onClick={rep.action}
              className="flex items-center justify-between gap-3 px-4 py-3 border border-[#D4D2CC] dark:border-[#393F3C] text-left hover:border-[#111110] dark:hover:border-[#8C8980] disabled:opacity-45 disabled:hover:border-[#D4D2CC] transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-medium text-[#111110] dark:text-[#F4F3EF]">{rep.label}</p>
                <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] tabular-nums">{rep.count}</p>
              </div>
              <Download className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C] shrink-0" strokeWidth={1.5} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
