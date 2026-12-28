import type { BlogPost, Product } from '../types';

export const HERO_CAMPAIGN_IMAGE = '/src/assets/images/hero_amaru_campaign_1798472180322.jpg';
export const JOURNAL_CRAFT_IMAGE = '/src/assets/images/journal_atelier_craft_1798472181891.jpg';

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'kora-wool-trench',
    title: 'Kora Belted Wool Trench',
    subtitle: 'Double-faced brushed virgin wool in deep charcoal',
    category: 'Outerwear',
    price: 3890,
    stock: 14,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% Double-Faced Virgin Wool',
    description:
      'Tailored with a clean storm flap, horn buttons, and an elongated tie belt. Constructed without heavy internal lining so the drape moves effortlessly across cool transitions.',
    imageUrl: '/src/assets/images/product_atelier_trench_1798472180364.jpg',
    tag: 'Signature',
    featured: true,
    isStarter: true,
  },
  {
    id: 'sable-silk-slip-dress',
    title: 'Sable Bias Silk Dress',
    subtitle: 'Fluid heavy mulberry satin cut on the true bias',
    category: 'Dresses',
    price: 2490,
    stock: 9,
    sizes: ['XS', 'S', 'M', 'L'],
    material: '22-Momme Mulberry Silk Satin',
    description:
      'Draped for an understated cowl neckline and skimming ankle silhouette. Designed to layer smoothly beneath structured tailoring or stand quietly for evening wear.',
    imageUrl: '/src/assets/images/product_silk_slip_dress_1798472180239.jpg',
    tag: 'Limited Run',
    featured: true,
    isStarter: true,
  },
  {
    id: 'vesper-double-blazer',
    title: 'Vesper Structured Blazer',
    subtitle: 'Architectural double-breasted wool-linen suiting',
    category: 'Tailoring',
    price: 2990,
    stock: 18,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '68% Virgin Wool, 32% Belgian Linen',
    description:
      'Sharp peaked lapels meet a soft unpadded shoulder seam. Finished with matte corozo buttons and cupro sleeve lining for year-round breathability and poised structure.',
    imageUrl: '/src/assets/images/product_structured_blazer_1798472180429.jpg',
    tag: 'New Season',
    featured: true,
    isStarter: true,
  },
  {
    id: 'solis-rib-cashmere',
    title: 'Solis Ribbed Cashmere Knit',
    subtitle: 'Heavyweight fisherman rib in deep forest-slate',
    category: 'Knitwear',
    price: 1990,
    stock: 22,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% Grade-A Inner Mongolian Cashmere',
    description:
      'Spun from three-ply lofty yarn with a sculpted mock collar and full-fashioned saddle shoulders. Washed in soft mineral water for a calm, dry handfeel that softens further with wear.',
    imageUrl: '/src/assets/images/product_cashmere_knit_1798472181376.jpg',
    tag: 'Core Archive',
    featured: true,
    isStarter: true,
  },
  {
    id: 'tala-wide-trouser',
    title: 'Tala Pleated Wide Trouser',
    subtitle: 'High-rise fluid virgin wool trouser in obsidian',
    category: 'Tailoring',
    price: 1890,
    stock: 16,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    material: '100% Tropical Weight Virgin Wool',
    description:
      'Cut with generous front pleats and an elongated straight leg that breaks cleanly over low boots or minimalist flats. Internal waist tabs allow subtle tailoring without a belt.',
    imageUrl: '',
    tag: 'Atelier Staple',
    featured: false,
    isStarter: true,
  },
  {
    id: 'mira-woven-scarf',
    title: 'Mira Brushed Alpaca Scarf',
    subtitle: 'Oversized tonal wrap woven on vintage shuttle looms',
    category: 'Accessories',
    price: 1190,
    stock: 28,
    sizes: ['One Size'],
    material: '80% Baby Alpaca, 20% Merino Wool',
    description:
      'Loosely twisted fringes and a generous silhouette make this our quietest cold-weather anchor. Available exclusively in undyed slate mist and warm stone.',
    imageUrl: '',
    tag: 'In Stock',
    featured: false,
    isStarter: true,
  },
];

export const STARTER_POSTS: BlogPost[] = [
  {
    id: 'inside-the-autumn-atelier',
    title: 'Inside the Atelier: Cutting Silence Into Structure',
    excerpt:
      'How our pattern cutters balance raw linen drape against architectural wool tailoring across forty-two individual fittings.',
    content: `Every seasonal silhouette at Amaru begins flat on an unbleached oak drafting table with chalk, kraft paper, and matte tailor shears. Before a single meter of double-faced wool is cut for production, the garment spends three weeks in quiet observation on a live form.

Our latest collection studies restraint: removing unnecessary topstitching, softening shoulder canvas construction, and letting dense natural fibers dictate how a coat holds air. By reducing decorative hardware, seams become the primary architecture of each piece.

When you step into the Kora Belted Wool Trench, notice how the lapel rolls naturally without rigid fusing. That ease is deliberate—designed to outlast fast seasonal cycles and soften into your posture year after year.

Visit us in Live Chat anytime to request custom sleeve measurements or fabric swatches from our current atelier bolt archive.`,
    category: 'Atelier',
    author: 'Amaru Editorial Team',
    readTime: '4 min read',
    imageUrl: JOURNAL_CRAFT_IMAGE,
    published: true,
    isStarter: true,
  },
  {
    id: 'autumn-winter-layering-notes',
    title: 'Architectural Layering for Transitional Climates',
    excerpt:
      'Pairing heavyweight ribbed cashmere beneath crisp double-breasted wool-linen suiting without adding visual bulk.',
    content: `Effective transitional dressing relies on contrasting surface weights rather than stacking thick fabrics indiscriminately. Start with fluid bias-cut silk closest to the skin; its smooth luster prevents friction beneath coarse knits and keeps heat close to the core.

Layer the Solis Ribbed Cashmere Mock-Neck over your base for structural warmth at the neckline, then finish with an unlined double-faced wool coat. The muted palette of chalk ivory, charcoal wool, and deep forest-slate means every garment harmonizes effortlessly regardless of order.

For evening movement, remove the outer coat and let the draped silk carry the light against structured suiting trousers. Minimal effort, enduring proportion.`,
    category: 'Style Guide',
    author: 'Nadia Okafor',
    readTime: '3 min read',
    imageUrl: HERO_CAMPAIGN_IMAGE,
    published: true,
    isStarter: true,
  },
  {
    id: 'choosing-traceable-natural-fibers',
    title: 'Why We Build Exclusively Around Natural Fibers',
    excerpt:
      'From 22-momme mulberry silk to three-ply Inner Mongolian cashmere, a closer look at longevity, repair, and care.',
    content: `Synthetic blends promise wrinkle resistance at the cost of breathability and graceful aging. Across every Amaru garment, we prioritize single-origin natural fibers that respond cleanly to steam, air, and quiet care.

Double-faced virgin wool naturally sheds light drizzle and recovers its crease overnight on a wide wooden hanger. Belgian linen woven with tropical wool develops a softer matte sheen with every season, while Grade-A cashmere becomes loftier after gentle cold washes.

Every order includes printed garment care notes inside the parcel, and our styling team offers lifetime minor repair consultations via Live Chat.`,
    category: 'Materials',
    author: 'Lukas Meyer',
    readTime: '5 min read',
    imageUrl: '/src/assets/images/product_cashmere_knit_1798472181376.jpg',
    published: true,
    isStarter: true,
  },
  {
    id: 'rustenburg-seasonal-lookbook',
    title: 'Seasonal Lookbook: From Morning Light to Evening Wear',
    excerpt:
      'Four understated silhouettes photographed for warm North West afternoons and cool evening gatherings.',
    content: `Our seasonal lookbook celebrates clothes that transition quietly without a complete outfit change. Start with the Vesper Structured Blazer worn open over the Sable Bias Silk Dress during crisp mornings—letting architectural shoulders anchor fluid satin.

When temperatures soften, slip off the blazer and drape the Mira Brushed Alpaca Scarf across your shoulders. Paired with the Tala Pleated Wide Trouser, the entire wardrobe remains calm, tonal, and effortless.

Every piece featured in this lookbook is available for try-on and complimentary pickup at Shop no 30 Rustenburg Mall, Rustenburg 0299, or via direct courier delivery nationwide.`,
    category: 'Lookbook',
    author: 'Amaru Studio',
    readTime: '3 min read',
    imageUrl: '/src/assets/images/product_atelier_trench_1798472180364.jpg',
    published: true,
    isStarter: true,
  },
];
