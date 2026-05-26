/**
 * Seeds 25 showcase products across Printing / Customized / Ready Made flows.
 * Uses real DB categories + Unsplash stock images (open source).
 * Run: node scripts/seed-25-showcase-products.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../config/db');

const PREFIX = '[Showcase]';

/** Unsplash — free to use (https://unsplash.com/license) */
const IMG = {
  visiting: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=1080&h=1080&fit=crop&q=80',
  visiting2: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=1080&h=1080&fit=crop&q=80',
  flyer: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1080&h=1080&fit=crop&q=80',
  envelope: 'https://images.unsplash.com/photo-1564868039048-4f42a0deb63c?w=1080&h=1080&fit=crop&q=80',
  letterhead: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=1080&h=1080&fit=crop&q=80',
  flex: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=1080&h=1080&fit=crop&q=80',
  sticker: 'https://images.unsplash.com/photo-1611532736579-6b16e2b50449?w=1080&h=1080&fit=crop&q=80',
  mug: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3e?w=1080&h=1080&fit=crop&q=80',
  tshirt: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1080&h=1080&fit=crop&q=80',
  frame: 'https://images.unsplash.com/photo-1513519245088-0e12902f06c2?w=1080&h=1080&fit=crop&q=80',
  badge: 'https://images.unsplash.com/photo-1556656793-08538906a9f8?w=1080&h=1080&fit=crop&q=80',
  notebook: 'https://images.unsplash.com/photo-1531346878377-a5be208d0cbb?w=1080&h=1080&fit=crop&q=80',
  file: 'https://images.unsplash.com/photo-1568667256549-094345857637?w=1080&h=1080&fit=crop&q=80',
  sunpack: 'https://images.unsplash.com/photo-1612287230402-2d0ada00021b?w=1080&h=1080&fit=crop&q=80',
  acrylic: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1080&h=1080&fit=crop&q=80',
  led: 'https://images.unsplash.com/photo-1513828583688-c52643de8279?w=1080&h=1080&fit=crop&q=80',
  certificate: 'https://images.unsplash.com/photo-1576956548160-77a9eae8c86b?w=1080&h=1080&fit=crop&q=80',
  gift: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=1080&h=1080&fit=crop&q=80',
  hoarding: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1080&h=1080&fit=crop&q=80'
};

const opt = (name, price, mrp, image = '') => ({
  name,
  price,
  b2bPrice: Math.round(price * 0.88),
  originalPrice: mrp,
  image
});

const optNoPrice = (name) => ({ name, price: null, b2bPrice: null, originalPrice: null, image: '' });

const gallery = (main, ...extra) => [...new Set([main, ...extra].filter(Boolean))];

const mockupCard = {
  enabled: true,
  showSafeMargin: true,
  showLowResWarning: true,
  useProductImageAsBase: true,
  views: [
    {
      id: 'front',
      label: 'Front',
      baseImage: '',
      printArea: { top: 28, left: 18, width: 64, height: 44, borderRadius: 3 },
      clickable: true
    },
    {
      id: 'back',
      label: 'Back',
      baseImage: '',
      printArea: { top: 28, left: 18, width: 64, height: 44, borderRadius: 3 },
      clickable: true
    }
  ]
};

const mockupProduct = {
  enabled: true,
  showSafeMargin: true,
  showLowResWarning: true,
  useProductImageAsBase: true,
  views: [
    {
      id: 'preview',
      label: 'Preview',
      baseImage: '',
      printArea: { top: 22, left: 20, width: 60, height: 52, borderRadius: 8 },
      clickable: true
    }
  ]
};

const metaPrinting = {
  design: {
    width: 1050,
    height: 600,
    unit: 'px',
    cardWidth: '80',
    cardHeight: '50',
    safeWidth: '72',
    safeHeight: '42',
    bleed: '3'
  },
  upload: {
    maxMb: 500,
    formats: 'PDF, CDR, PSD, JPEG, PNG',
    note: 'Upload print-ready PDF for best results. CMYK preferred.',
    dimensionsNote: 'Safe area 72×42 mm | Card 80×50 mm | Bleed 3 mm'
  },
  features: {
    designStudio: true,
    fileUpload: true,
    templates: true,
    whatsappDesign: true,
    liveMockup: true
  },
  mockup: mockupCard
};

const metaEnvelope = {
  ...metaPrinting,
  design: { width: 900, height: 650, unit: 'px', cardWidth: '220', cardHeight: '110', safeWidth: '200', safeHeight: '95', bleed: '5' },
  upload: {
    maxMb: 500,
    formats: 'PDF, CDR, PSD, JPEG, PNG',
    note: 'Match envelope flap layout.',
    dimensionsNote: 'Keep logos inside safe area.'
  }
};

const metaCustomized = {
  design: { width: 1200, height: 800, unit: 'px', cardWidth: '', cardHeight: '', safeWidth: '', safeHeight: '', bleed: '' },
  upload: {
    maxMb: 200,
    formats: 'JPEG, PNG, PDF',
    note: 'Use 300 DPI images for sharp prints.',
    dimensionsNote: 'Click mockup to open Design Studio.'
  },
  features: {
    designStudio: true,
    fileUpload: true,
    templates: true,
    whatsappDesign: true,
    liveMockup: true
  },
  mockup: mockupProduct
};

const metaReady = {
  design: { width: 800, height: 600, unit: 'px', cardWidth: '', cardHeight: '', safeWidth: '', safeHeight: '', bleed: '' },
  upload: {
    maxMb: 50,
    formats: 'JPEG, PNG, PDF',
    note: 'Optional artwork upload.',
    dimensionsNote: ''
  },
  features: {
    designStudio: false,
    fileUpload: true,
    templates: false,
    whatsappDesign: false,
    liveMockup: false
  },
  mockup: { enabled: false, useProductImageAsBase: true, views: [] }
};

function flowIntro(flow) {
  const map = {
    printing:
      '**Product type: Printing** — Live mockup, Design Studio, CMYK checks, safe margin & quantity price chart.\n',
    customized:
      '**Product type: Customized** — Click mockup to design on product; size/color variations with price table.\n',
    ready_made:
      '**Product type: Ready Made** — Simple buy: pick variation, add to cart. Fixed retail price with discount.\n'
  };
  return map[flow] || '';
}

function visitingVars(qtyOptions) {
  return [
    {
      groupName: 'Paper Finish',
      sortOrder: 0,
      displayAs: 'dropdown',
      required: true,
      options: [optNoPrice('Standard Matte'), optNoPrice('Premium Gloss'), optNoPrice('Luxury Texture')]
    },
    {
      groupName: 'Print Side',
      sortOrder: 1,
      displayAs: 'dropdown',
      required: true,
      options: [optNoPrice('Front Only'), optNoPrice('Front & Back')]
    },
    {
      groupName: 'Quantity',
      sortOrder: 2,
      displayAs: 'dropdown',
      required: true,
      options: qtyOptions
    }
  ];
}

function envelopeVars(qtyOptions) {
  return [
    {
      groupName: 'Paper',
      sortOrder: 0,
      displayAs: 'dropdown',
      required: true,
      options: [optNoPrice('80 GSM Map'), optNoPrice('100 GSM Map'), optNoPrice('120 GSM Map')]
    },
    {
      groupName: 'Print Side',
      sortOrder: 1,
      displayAs: 'dropdown',
      required: true,
      options: [optNoPrice('Single Side'), optNoPrice('Double Side')]
    },
    {
      groupName: 'Quantity',
      sortOrder: 2,
      displayAs: 'dropdown',
      required: true,
      options: qtyOptions
    }
  ];
}

function sizeQtyVars(sizeOpts, qtyOpts) {
  return [
    {
      groupName: 'Size / Format',
      sortOrder: 0,
      displayAs: 'dropdown',
      required: true,
      options: sizeOpts
    },
    {
      groupName: 'Quantity',
      sortOrder: 1,
      displayAs: 'dropdown',
      required: true,
      options: qtyOpts
    }
  ];
}

function readyVars(colorOpts) {
  return [
    {
      groupName: 'Color',
      sortOrder: 0,
      displayAs: 'chips',
      required: true,
      options: colorOpts
    }
  ];
}

/**
 * Real IDs from DB:
 * - typeId → product_types.id
 * - sub_category_id → product_sub_categories.id
 * - sub_category_type_id → product_sub_category_types.id
 */
const T = {
  visiting: { categoryId: 1, type: 52, sub: 52, subType: 73 },
  visitingGloss: { categoryId: 1, type: 52, sub: 52, subType: 74 },
  visitingMatt: { categoryId: 1, type: 52, sub: 52, subType: 76 },
  visitingMetal: { categoryId: 1, type: 56, sub: 54, subType: 79 },
  flyer: { categoryId: 2, type: 34, sub: 31, subType: 38 },
  sticker: { categoryId: 3, type: 49, sub: 49, subType: null },
  envelope: { categoryId: 4, type: 17, sub: 13, subType: 6 },
  letterhead: { categoryId: 7, type: 40, sub: 40, subType: 57 },
  flex: { categoryId: 11, type: 22, sub: 18, subType: null },
  tshirt: { categoryId: 10, type: 51, sub: 51, subType: 68 },
  giftCustom: { categoryId: 6, type: 39, sub: 37, subType: 56 },
  giftFrame: { categoryId: 6, type: 38, sub: 36, subType: 55 },
  badge: { categoryId: 8, type: 15, sub: 12, subType: null },
  sheet: { categoryId: 9, type: 10, sub: 7, subType: null },
  file: { categoryId: 5, type: 19, sub: 17, subType: 8 },
  sunpack: { categoryId: 16, type: 47, sub: 47, subType: 63 },
  acrylic: { categoryId: 13, type: 13, sub: 10, subType: null },
  led: { categoryId: 15, type: null, sub: null, subType: null },
  notebook: { categoryId: 7, type: 42, sub: 41, subType: 60 }
};

function mapRow(t, extra = {}) {
  return {
    categoryId: t.categoryId,
    typeId: t.type,
    sub_category_id: t.sub,
    sub_category_type_id: t.subType,
    ...extra
  };
}

const PRODUCTS = [
  // ───────── PRINTING (10) ─────────
  {
    title: `${PREFIX} [Printing] Premium Business Visiting Card`,
    description:
      flowIntro('printing') +
      'Professional 250 GSM visiting cards.\nCustomer sees: mockup, low-DPI warning, Design Studio, quantity price chart.',
    flow_type: 'printing',
    ...mapRow(T.visiting),
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.visiting2),
    discountedPrice: 0,
    mrp: 750,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 249, 320),
      opt('250 Cards', 399, 500),
      opt('500 Cards', 599, 750),
      opt('1000 Cards', 999, 1250)
    ]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] Gloss UV Visiting Card`,
    description: flowIntro('printing') + 'Rich gloss UV finish. Ideal for consultants and retail brands.',
    flow_type: 'printing',
    ...mapRow(T.visitingGloss),
    image: IMG.visiting2,
    gallery: gallery(IMG.visiting2, IMG.visiting),
    discountedPrice: 0,
    mrp: 820,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 299, 380),
      opt('500 Cards', 649, 820)
    ]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] Matt Laminated Visiting Card`,
    description: flowIntro('printing') + 'Soft-touch matt lamination. No glare under office lights.',
    flow_type: 'printing',
    ...mapRow(T.visitingMatt),
    image: IMG.visiting,
    gallery: gallery(IMG.visiting),
    discountedPrice: 0,
    mrp: 720,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([opt('250 Cards', 449, 560), opt('500 Cards', 579, 720)]),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Printing] Metal Foil Visiting Card 500 GSM`,
    description: flowIntro('printing') + 'Thick stock with foil accents for premium networking.',
    flow_type: 'printing',
    ...mapRow(T.visitingMetal),
    image: IMG.visiting2,
    gallery: gallery(IMG.visiting2, IMG.visiting),
    discountedPrice: 0,
    mrp: 1850,
    pack: 250,
    meta: metaPrinting,
    variations: visitingVars([opt('100 Cards', 899, 1100), opt('250 Cards', 1499, 1850)]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] A4 Marketing Flyer — 100 GSM`,
    description: flowIntro('printing') + 'Double-sided flyers for campaigns and store promos.',
    flow_type: 'printing',
    ...mapRow(T.flyer),
    image: IMG.flyer,
    gallery: gallery(IMG.flyer),
    discountedPrice: 0,
    mrp: 1200,
    pack: 100,
    meta: metaPrinting,
    variations: sizeQtyVars(
      [optNoPrice('A4 Single Side'), optNoPrice('A4 Double Side')],
      [opt('100 Sheets', 499, 650), opt('500 Sheets', 899, 1200)]
    ),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] Corporate Letterhead A4`,
    description: flowIntro('printing') + 'Branded letterheads on maplitho / bond paper.',
    flow_type: 'printing',
    ...mapRow(T.letterhead),
    image: IMG.letterhead,
    gallery: gallery(IMG.letterhead),
    discountedPrice: 0,
    mrp: 980,
    pack: 500,
    meta: metaPrinting,
    variations: sizeQtyVars(
      [optNoPrice('70 GSM Maplitho'), optNoPrice('100 GSM Bond')],
      [opt('100 Sheets', 349, 480), opt('500 Sheets', 799, 980)]
    ),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Printing] Branded Envelope 9×12`,
    description: flowIntro('printing') + 'Large envelope for brochures and catalogs.',
    flow_type: 'printing',
    ...mapRow(T.envelope),
    image: IMG.envelope,
    gallery: gallery(IMG.envelope),
    discountedPrice: 0,
    mrp: 1400,
    pack: 250,
    meta: metaEnvelope,
    variations: envelopeVars([opt('100 Envelopes', 449, 680), opt('500 Envelopes', 1099, 1400)]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] Star Flex Shop Banner`,
    description:
      flowIntro('printing') +
      'Outdoor flex with eyelets. Custom width × height — price by sq.ft in quantity group.',
    flow_type: 'printing',
    ...mapRow(T.flex),
    image: IMG.flex,
    gallery: gallery(IMG.flex, IMG.hoarding),
    discountedPrice: 0,
    mrp: 2500,
    pack: 1,
    meta: metaPrinting,
    variations: sizeQtyVars(
      [
        opt('4×2 ft', 399, 550, IMG.flex),
        opt('6×3 ft', 699, 950, IMG.flex),
        opt('8×4 ft', 999, 1400, IMG.flex)
      ],
      [opt('1 Piece', 399, 550), opt('2 Pieces', 749, 1000)]
    ),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Printing] Die-Cut Sticker Sheet A4`,
    description: flowIntro('printing') + 'Vinyl stickers for packaging and branding.',
    flow_type: 'printing',
    ...mapRow(T.sticker),
    image: IMG.sticker,
    gallery: gallery(IMG.sticker),
    discountedPrice: 0,
    mrp: 650,
    pack: 50,
    meta: metaPrinting,
    variations: sizeQtyVars(
      [optNoPrice('Matte Vinyl'), optNoPrice('Gloss Vinyl')],
      [opt('25 Sheets', 299, 400), opt('50 Sheets', 499, 650)]
    ),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Printing] Certificate Print 250 GSM`,
    description: flowIntro('printing') + 'Certificates and awards on thick art card.',
    flow_type: 'printing',
    ...mapRow(T.sheet),
    image: IMG.certificate,
    gallery: gallery(IMG.certificate),
    discountedPrice: 0,
    mrp: 450,
    pack: 50,
    meta: metaPrinting,
    variations: sizeQtyVars(
      [optNoPrice('A4 Portrait'), optNoPrice('A4 Landscape')],
      [opt('25 pcs', 199, 280), opt('50 pcs', 349, 450)]
    ),
    isFeatured: 0
  },

  // ───────── CUSTOMIZED (8) ─────────
  {
    title: `${PREFIX} [Customized] Personalised Photo Mug`,
    description: flowIntro('customized') + 'Upload photo or design in studio — preview on mug mockup.',
    flow_type: 'customized',
    ...mapRow(T.giftCustom),
    image: IMG.mug,
    gallery: gallery(IMG.mug, IMG.gift),
    discountedPrice: 0,
    mrp: 449,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Mug Type',
        sortOrder: 0,
        displayAs: 'chips',
        required: true,
        options: [optNoPrice('White Ceramic'), optNoPrice('Magic Mug')]
      },
      {
        groupName: 'Quantity',
        sortOrder: 1,
        displayAs: 'dropdown',
        required: true,
        options: [opt('1 Mug', 299, 449), opt('6 Mugs', 1499, 2199), opt('12 Mugs', 2699, 3999)]
      }
    ],
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Customized] DTF Custom T-Shirt Print`,
    description: flowIntro('customized') + 'Full-colour DTF print on cotton tees. Corporate & event orders.',
    flow_type: 'customized',
    ...mapRow(T.tshirt),
    image: IMG.tshirt,
    gallery: gallery(IMG.tshirt),
    discountedPrice: 0,
    mrp: 599,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Size',
        sortOrder: 0,
        displayAs: 'chips',
        required: true,
        options: [
          opt('S', 349, 499),
          opt('M', 349, 499),
          opt('L', 349, 499),
          opt('XL', 379, 549),
          opt('XXL', 399, 599)
        ]
      },
      {
        groupName: 'Quantity',
        sortOrder: 1,
        displayAs: 'dropdown',
        required: true,
        options: [opt('1 Shirt', 349, 499), opt('10 Shirts', 2999, 4200), opt('25 Shirts', 6499, 8999)]
      }
    ],
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Customized] Acrylic Photo Frame A4`,
    description: flowIntro('customized') + 'Wall/desk acrylic frame with your photo.',
    flow_type: 'customized',
    ...mapRow(T.giftFrame),
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.gift),
    discountedPrice: 0,
    mrp: 1099,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Size',
        sortOrder: 0,
        displayAs: 'dropdown',
        required: true,
        options: [
          opt('6×8 inch', 499, 699),
          opt('8×10 inch', 649, 899),
          opt('A4 Portrait', 799, 1099)
        ]
      }
    ],
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Customized] Polo T-Shirt — Corporate Logo`,
    description: flowIntro('customized') + 'Embroidery-ready polo with live mockup placement.',
    flow_type: 'customized',
    ...mapRow({ categoryId: 10, type: 51, sub: 50, subType: 65 }),
    image: IMG.tshirt,
    gallery: gallery(IMG.tshirt),
    discountedPrice: 0,
    mrp: 899,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Size',
        sortOrder: 0,
        displayAs: 'chips',
        required: true,
        options: [opt('M', 549, 749), opt('L', 549, 749), opt('XL', 579, 799)]
      },
      {
        groupName: 'Quantity',
        sortOrder: 1,
        displayAs: 'dropdown',
        required: true,
        options: [opt('1 Piece', 549, 749), opt('10 Pieces', 4999, 6999)]
      }
    ],
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Customized] Sublimation T-Shirt Full Print`,
    description: flowIntro('customized') + 'All-over sublimation for events and teams.',
    flow_type: 'customized',
    ...mapRow({ categoryId: 10, type: 50, sub: 50, subType: 67 }),
    image: IMG.tshirt,
    gallery: gallery(IMG.tshirt, IMG.flex),
    discountedPrice: 0,
    mrp: 799,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Size',
        sortOrder: 0,
        displayAs: 'chips',
        required: true,
        options: [opt('M', 449, 649), opt('L', 449, 649), opt('XL', 479, 699)]
      },
      {
        groupName: 'Quantity',
        sortOrder: 1,
        displayAs: 'dropdown',
        required: true,
        options: [opt('1 Shirt', 449, 649), opt('20 Shirts', 7999, 10999)]
      }
    ],
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Customized] Acrylic Wall Name Plate`,
    description: flowIntro('customized') + 'Office reception name plates with UV print.',
    flow_type: 'customized',
    ...mapRow(T.acrylic),
    image: IMG.acrylic,
    gallery: gallery(IMG.acrylic),
    discountedPrice: 0,
    mrp: 1299,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Size',
        sortOrder: 0,
        displayAs: 'dropdown',
        required: true,
        options: [
          opt('12×4 inch', 599, 899),
          opt('18×6 inch', 899, 1299),
          opt('24×8 inch', 1299, 1899)
        ]
      }
    ],
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Customized] Custom Gift Hamper Box`,
    description: flowIntro('customized') + 'Branded gift box with logo print — ideal for corporate gifting.',
    flow_type: 'customized',
    ...mapRow({ categoryId: 6, type: 38, sub: 37, subType: null }),
    image: IMG.gift,
    gallery: gallery(IMG.gift, IMG.mug),
    discountedPrice: 0,
    mrp: 1599,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Box Size',
        sortOrder: 0,
        displayAs: 'dropdown',
        required: true,
        options: [opt('Small', 799, 1099), opt('Medium', 1099, 1499), opt('Large', 1399, 1899)]
      }
    ],
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Customized] Collage Photo Frame 3-Panel`,
    description: flowIntro('customized') + 'Three-photo collage layout with design studio templates.',
    flow_type: 'customized',
    ...mapRow(T.giftFrame),
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.gift),
    discountedPrice: 0,
    mrp: 2199,
    pack: 1,
    meta: metaCustomized,
    variations: [
      {
        groupName: 'Layout',
        sortOrder: 0,
        displayAs: 'dropdown',
        required: true,
        options: [
          opt('Small panels', 1299, 1699),
          opt('Medium panels', 1699, 2199),
          opt('Large panels', 2099, 2699)
        ]
      }
    ],
    isFeatured: 0
  },

  // ───────── READY MADE (7) ─────────
  {
    title: `${PREFIX} [Ready Made] Starter Visiting Card Pack (100)`,
    description:
      flowIntro('ready_made') +
      'Pre-priced pack — no design studio. Select qty and add to cart.',
    flow_type: 'ready_made',
    ...mapRow(T.visiting),
    image: IMG.visiting,
    gallery: gallery(IMG.visiting),
    discountedPrice: 199,
    mrp: 299,
    pack: 100,
    meta: metaReady,
    variations: readyVars([
      opt('Standard', 199, 299),
      opt('Premium Gloss', 249, 349)
    ]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Ready Made] Office Stationery Combo`,
    description: flowIntro('ready_made') + 'Letterhead + envelope bundle at fixed B2C price.',
    flow_type: 'ready_made',
    ...mapRow(T.letterhead),
    image: IMG.letterhead,
    gallery: gallery(IMG.letterhead, IMG.envelope),
    discountedPrice: 599,
    mrp: 899,
    pack: 1,
    meta: metaReady,
    variations: readyVars([
      opt('100 sets', 599, 899),
      opt('250 sets', 1199, 1699)
    ]),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Ready Made] Round Pin Badge 58mm — 100 pcs`,
    description: flowIntro('ready_made') + 'Event badges with your artwork upload only.',
    flow_type: 'ready_made',
    ...mapRow(T.badge),
    image: IMG.badge,
    gallery: gallery(IMG.badge),
    discountedPrice: 899,
    mrp: 1299,
    pack: 100,
    meta: metaReady,
    variations: readyVars([opt('Matt', 899, 1299), opt('Gloss', 999, 1399)]),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Ready Made] PVC File Folder A4 Gloss`,
    description: flowIntro('ready_made') + 'Doctor file / presentation folder — ready to ship.',
    flow_type: 'ready_made',
    ...mapRow(T.file),
    image: IMG.file,
    gallery: gallery(IMG.file),
    discountedPrice: 45,
    mrp: 65,
    pack: 1,
    meta: metaReady,
    variations: readyVars([
      opt('Blue', 45, 65),
      opt('White', 45, 65),
      opt('Clear', 49, 69)
    ]),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Ready Made] Sunpack Sheet Standard Print`,
    description: flowIntro('ready_made') + 'Lightweight sunpack boards for indoor signage.',
    flow_type: 'ready_made',
    ...mapRow(T.sunpack),
    image: IMG.sunpack,
    gallery: gallery(IMG.sunpack),
    discountedPrice: 349,
    mrp: 499,
    pack: 1,
    meta: metaReady,
    variations: readyVars([
      opt('2×1 ft', 349, 499),
      opt('3×2 ft', 549, 749)
    ]),
    isFeatured: 1
  },
  {
    title: `${PREFIX} [Ready Made] Branded Notebook A5`,
    description: flowIntro('ready_made') + 'Corporate notebooks with logo — fixed retail price.',
    flow_type: 'ready_made',
    ...mapRow(T.notebook),
    image: IMG.notebook,
    gallery: gallery(IMG.notebook),
    discountedPrice: 89,
    mrp: 129,
    pack: 1,
    meta: metaReady,
    variations: readyVars([
      opt('Black cover', 89, 129),
      opt('Blue cover', 89, 129)
    ]),
    isFeatured: 0
  },
  {
    title: `${PREFIX} [Ready Made] LED Glow Sign Board 2×1 ft`,
    description: flowIntro('ready_made') + 'Plug-and-play LED board for shops — simple purchase flow.',
    flow_type: 'ready_made',
    ...mapRow(T.led),
    image: IMG.led,
    gallery: gallery(IMG.led, IMG.flex),
    discountedPrice: 2499,
    mrp: 3499,
    pack: 1,
    meta: metaReady,
    variations: readyVars([
      opt('Warm white', 2499, 3499),
      opt('Cool white', 2599, 3599)
    ]),
    isFeatured: 1
  }
];

const REVIEWS = [
  ['Rahul Sharma', 'rahul.s@email.com', 5, 'Showcase demo — excellent print quality on visiting cards.'],
  ['Priya Mehta', 'priya.m@email.com', 5, 'Mockup and design studio flow is very clear for clients.'],
  ['Amit Verma', '', 4, 'Good quantity pricing table on product page.'],
  ['Sneha Kapoor', 'sneha.k@email.com', 5, 'Custom mug preview looks professional.'],
  ['Karan Malhotra', '', 5, 'Ready made products add to cart instantly — perfect for demos.']
];

async function run() {
  console.log('Loading categories from DB...');
  const [cats] = await db.query('SELECT id, name FROM product_categories ORDER BY id');
  console.log(`  ${cats.length} categories found.`);

  const [old] = await db.query('SELECT id FROM products WHERE title LIKE ?', [`${PREFIX}%`]);
  if (old.length) {
    const ids = old.map((r) => r.id);
    await db.query(
      `DELETE FROM product_reviews WHERE product_id IN (${ids.map(() => '?').join(',')})`,
      ids
    );
    await db.query(`DELETE FROM products WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    console.log(`Removed ${old.length} previous showcase products.`);
  }

  const insertedIds = [];
  const counts = { printing: 0, customized: 0, ready_made: 0 };

  for (const p of PRODUCTS) {
    counts[p.flow_type]++;
    const [result] = await db.query(
      `INSERT INTO products (
        title, description, categoryId, typeId, image, gallery,
        discountedPrice, mrp, pack, flow_type, meta, variations,
        isFeatured, isActive, sub_category_id, sub_category_type_id, sub_type_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [
        p.title,
        p.description,
        p.categoryId,
        p.typeId || null,
        p.image,
        JSON.stringify(p.gallery),
        p.discountedPrice,
        p.mrp,
        p.pack,
        p.flow_type,
        JSON.stringify(p.meta),
        JSON.stringify(p.variations),
        p.isFeatured,
        p.sub_category_id || null,
        p.sub_category_type_id || null,
        p.sub_type_id || null
      ]
    );
    insertedIds.push(result.insertId);
    console.log(`  + #${result.insertId} [${p.flow_type}] ${p.title.replace(PREFIX + ' ', '')}`);
  }

  let ri = 0;
  for (const productId of insertedIds) {
    for (let i = 0; i < 2; i++) {
      const r = REVIEWS[ri % REVIEWS.length];
      ri++;
      await db.query(
        `INSERT INTO product_reviews (product_id, customer_name, customer_email, rating, review_text, status)
         VALUES (?, ?, ?, ?, ?, 'approved')`,
        [productId, r[0], r[1] || null, r[2], r[3]]
      );
    }
  }

  console.log('\n✅ Showcase seed complete');
  console.log(`   Printing:    ${counts.printing}`);
  console.log(`   Customized:  ${counts.customized}`);
  console.log(`   Ready Made:  ${counts.ready_made}`);
  console.log(`   Total:       ${insertedIds.length} products, ${ri} reviews`);
  console.log(`   IDs: ${insertedIds.join(', ')}`);
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
