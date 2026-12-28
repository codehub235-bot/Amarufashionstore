import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Search, Share2, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BLOG_CATEGORIES,
  formatCurrency,
  formatDate,
  type BlogCategory,
  type BlogPost,
  type Product,
} from '../types';
import { SafeImage } from './SafeImage';

interface JournalProps {
  posts: BlogPost[];
  products: Product[];
  loading: boolean;
  onOpenProduct: (product: Product) => void;
  onAddToBag: (product: Product, size: string) => void;
  onNavigateAdmin?: () => void;
}

export function Journal({
  posts,
  products,
  loading,
  onOpenProduct,
  onAddToBag,
  onNavigateAdmin,
}: JournalProps) {
  const { isAdmin, notify } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | BlogCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (!post.published) return false;
      if (selectedCategory !== 'All' && post.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q)
      );
    });
  }, [posts, selectedCategory, searchQuery]);

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#journal`;
    try {
      await navigator.clipboard.writeText(`${activePost?.title || 'Amaru Journal'} — ${url}`);
      setCopiedLink(true);
      notify('Article link copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      notify('Unable to copy link in this browser.', 'info');
    }
  };

  if (activePost) {
    const readNext = posts.filter((p) => p.published && p.id !== activePost.id).slice(0, 2);
    const featuredProducts = products.slice(0, 3);

    return (
      <article className="bg-white dark:bg-[#151716] min-h-[75vh] py-12 lg:py-16">
        <div className="max-w-4xl mx-auto px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <button
              type="button"
              onClick={() => {
                setActivePost(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="btn-smooth inline-flex items-center gap-2 text-sm text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              Back to Journal
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="btn-smooth inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D2CC] dark:border-[#393F3C] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1F3A32] dark:text-[#66B99C]" /> : <Share2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
              {copiedLink ? 'Copied' : 'Share Story'}
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#666460] dark:text-[#9E9B94] mb-3">
              <span>{activePost.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activePost.author}</span>
              <span aria-hidden="true">·</span>
              <span>{activePost.readTime}</span>
              {activePost.createdAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatDate(activePost.createdAt)}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-5xl text-[#111110] dark:text-[#F4F3EF] font-normal leading-[1.08] mb-5 text-balance">
              {activePost.title}
            </h1>
            <p className="text-lg text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed mb-8">{activePost.excerpt}</p>
          </div>

          {activePost.imageUrl && (
            <div className="aspect-[16/10] bg-[#F2F1EE] dark:bg-[#1D201E] mb-10 overflow-hidden border border-[#E6E5E1] dark:border-[#282C2A]">
              <SafeImage
                src={activePost.imageUrl}
                alt={activePost.title}
                fallbackLabel={activePost.title}
                fallbackCategory={activePost.category}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="max-w-3xl space-y-5 text-[16px] leading-[1.75] text-[#272624] pb-12 border-b border-[#E6E5E1] dark:border-[#282C2A]">
            {activePost.content.split(/\n\s*\n/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>

          {/* Shop Featured Pieces */}
          {featuredProducts.length > 0 && (
            <section className="py-12 border-b border-[#E6E5E1] dark:border-[#282C2A]">
              <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">Shop This Story</p>
              <h2 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-6">
                Featured Atelier Pieces
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {featuredProducts.map((product) => (
                  <div key={product.id} className="card-lift bg-[#FAFAFA] dark:bg-[#0D0E0D] border border-[#E6E5E1] dark:border-[#282C2A] flex flex-col">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="aspect-[3/4] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden block cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.title}
                        fallbackLabel={product.title}
                        fallbackCategory={product.category}
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">{product.category}</p>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF] hover:text-[#1F3A32] dark:hover:text-[#66B99C] text-left cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <p className="text-xs tabular-nums text-[#4B4945] dark:text-[#C9C7C1] mt-0.5">
                          {formatCurrency(product.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddToBag(product, product.sizes[0] || 'M')}
                        className="btn-smooth w-full py-2 bg-[#111110] dark:bg-[#2B2E2C] text-white text-xs font-medium hover:bg-[#1F3A32] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Add to Bag
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Read Next */}
          {readNext.length > 0 && (
            <section className="pt-12">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-5">Read Next</h2>
              <div className="grid sm:grid-cols-2 gap-6">
                {readNext.map((next) => (
                  <button
                    key={next.id}
                    type="button"
                    onClick={() => {
                      setActivePost(next);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="card-lift text-left bg-[#FAFAFA] dark:bg-[#0D0E0D] border border-[#E6E5E1] dark:border-[#282C2A] hover:border-[#1F3A32] dark:hover:border-[#4E9A81] p-5 cursor-pointer"
                  >
                    <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] mb-1.5">
                      {next.category} · {next.readTime}
                    </p>
                    <h3 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] leading-snug mb-1.5">
                      {next.title}
                    </h3>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] line-clamp-2">{next.excerpt}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </article>
    );
  }

  const featured = visiblePosts[0];
  const rest = visiblePosts.slice(1);

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh]">
      <section className="max-w-[1280px] mx-auto px-6 py-14 lg:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E6E5E1] dark:border-[#282C2A]">
          <div>
            <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-2">
              Amaru Editorial Blog · <span className="tabular-nums">{visiblePosts.length}</span> stories
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[#111110] dark:text-[#F4F3EF] font-normal">
              The Journal
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#666460] dark:text-[#9E9B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] text-sm text-[#111110] dark:text-[#F4F3EF] placeholder:text-[#8E8B85] focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
              />
            </div>
            {isAdmin && onNavigateAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="btn-smooth px-4 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] cursor-pointer whitespace-nowrap"
              >
                Manage Posts
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto py-5 mb-6">
          {(['All', ...BLOG_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`btn-smooth px-3.5 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#111110] dark:bg-[#2B2E2C] text-white'
                  : 'text-[#666460] dark:text-[#9E9B94] hover:bg-[#F2F1EE] dark:hover:bg-[#232725] hover:text-[#111110] dark:hover:text-[#F4F3EF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-72 bg-[#ECEAE4] animate-pulse" />
        ) : !featured ? (
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] py-16 px-6 text-center">
            <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">No articles found</h2>
            <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-5">Try another search term or category.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="btn-smooth px-5 py-2 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium cursor-pointer"
            >
              Show All Stories
            </button>
          </div>
        ) : (
          <div className="space-y-14">
            {/* Lead Story */}
            <article className="card-lift bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] grid lg:grid-cols-12 items-stretch overflow-hidden">
              <div className="lg:col-span-7 aspect-[4/3] lg:aspect-auto lg:min-h-[380px] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden">
                <SafeImage
                  src={featured.imageUrl}
                  alt={featured.title}
                  fallbackLabel={featured.title}
                  fallbackCategory={featured.category}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </div>
              <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center">
                <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-3">
                  {featured.category} · {featured.readTime}
                </p>
                <h2 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF] font-normal leading-tight mb-4">
                  {featured.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#666460] dark:text-[#9E9B94] mb-6">{featured.excerpt}</p>
                <div className="flex items-center justify-between pt-4 border-t border-[#F2F1EE] dark:border-[#222624]">
                  <span className="text-xs text-[#666460] dark:text-[#9E9B94]">{featured.author}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePost(featured);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="btn-smooth inline-flex items-center gap-1.5 text-sm font-medium text-[#1F3A32] dark:text-[#66B99C] hover:underline cursor-pointer"
                  >
                    Read Article
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </article>

            {/* Remaining Grid */}
            {rest.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {rest.map((post) => (
                  <article
                    key={post.id}
                    className="card-lift bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] flex flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActivePost(post);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="aspect-[4/3] bg-[#F2F1EE] dark:bg-[#1D201E] overflow-hidden block cursor-pointer"
                    >
                      <SafeImage
                        src={post.imageUrl}
                        alt={post.title}
                        fallbackLabel={post.title}
                        fallbackCategory={post.category}
                        className="w-full h-full object-cover hover:scale-[1.04] transition-transform duration-300"
                      />
                    </button>
                    <div className="p-6 flex-1 flex flex-col">
                      <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-2">
                        {post.category} · {post.readTime}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePost(post);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] text-left leading-snug hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors mb-2.5 cursor-pointer"
                      >
                        {post.title}
                      </button>
                      <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed line-clamp-3 mb-5 flex-1">
                        {post.excerpt}
                      </p>
                      <div className="flex items-center justify-between pt-3 border-t border-[#F2F1EE] dark:border-[#222624] text-xs text-[#666460] dark:text-[#9E9B94]">
                        <span>{post.author}</span>
                        <span>{post.createdAt ? formatDate(post.createdAt) : 'Editorial'}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
