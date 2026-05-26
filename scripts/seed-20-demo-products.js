/**
 * Seeds 20 demo products (Visiting Card, Envelope, Photo Frame) + reviews.
 * Run: node scripts/seed-20-demo-products.js
 * Uses API/.env DB credentials.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../config/db');

const IMG = {
  visiting: 'https://media.ashwiniproductionandcompany.com/products/1777454485181.jpg',
  envelope: 'https://media.ashwiniproductionandcompany.com/products/1778328861358.jpg',
  frame: 'https://media.ashwiniproductionandcompany.com/products/1777457158981.jpg',
  catVisiting: 'https://media.ashwiniproductionandcompany.com/product-categories/1770973514475.webp',
  catEnvelope: 'https://media.ashwiniproductionandcompany.com/product-categories/1770980801176.webp',
  catGift: 'https://media.ashwiniproductionandcompany.com/product-categories/1770981278514.webp',
  template1: 'https://media.ashwiniproductionandcompany.com/design-studio/templates//1773665315792.png',
  template2: 'https://media.ashwiniproductionandcompany.com/design-studio/templates//1774106446736.png',
  flex: 'https://media.ashwiniproductionandcompany.com/hoardings/1776246002682.webp',
  sheet: 'https://media.ashwiniproductionandcompany.com/categories/1777713359308.jpg'
};

const opt = (name, price, mrp, image = '') => ({
  name,
  price,
  b2bPrice: Math.round(price * 0.88),
  originalPrice: mrp,
  image
});

const optNoPrice = (name) => ({ name, price: null, b2bPrice: null, originalPrice: null, image: '' });

function visitingVars(qtyOptions) {
  return [
    {
      groupName: 'Category',
      sortOrder: 0,
      displayAs: 'dropdown',
      required: true,
      options: [
        optNoPrice('Standard Matte'),
        optNoPrice('Premium Gloss'),
        optNoPrice('Luxury Texture')
      ]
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

function frameVars(sizeOptions) {
  return [
    {
      groupName: 'Frame Type',
      sortOrder: 0,
      displayAs: 'dropdown',
      required: true,
      options: [
        optNoPrice('Acrylic'),
        optNoPrice('Glass'),
        optNoPrice('Laminated Wood')
      ]
    },
    {
      groupName: 'Finish',
      sortOrder: 1,
      displayAs: 'chips',
      required: true,
      options: [optNoPrice('Matte'), optNoPrice('Gloss'), optNoPrice('LED Backlit')]
    },
    {
      groupName: 'Size',
      sortOrder: 2,
      displayAs: 'dropdown',
      required: true,
      options: sizeOptions
    }
  ];
}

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

const mockupFrame = {
  enabled: true,
  showSafeMargin: true,
  showLowResWarning: true,
  useProductImageAsBase: true,
  views: [
    {
      id: 'preview',
      label: 'Preview',
      baseImage: '',
      printArea: { top: 14, left: 12, width: 76, height: 72, borderRadius: 2 },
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
    note: 'Enjoy ₹10 off when you upload your file in PDF format.',
    dimensionsNote:
      'Total Size: 83 x 52 mm | Safe Area: 72 x 42 mm | Actual Card Size: 80 x 50 mm. PDF Page 1 = Front, Page 2 = Back.'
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
    note: 'Enjoy ₹10 off when you upload your file in PDF format.',
    dimensionsNote: 'Match envelope flap layout. Keep logos inside safe area.'
  }
};

const metaFrame = {
  design: { width: 1200, height: 800, unit: 'px', cardWidth: '304', cardHeight: '406', safeWidth: '', safeHeight: '', bleed: '' },
  upload: {
    maxMb: 200,
    formats: 'JPEG, PNG, PDF',
    note: 'Upload high-resolution photos (300 DPI) for sharp prints.',
    dimensionsNote: 'Recommended 300 DPI at selected frame size.'
  },
  features: { designStudio: true, fileUpload: true, templates: false, whatsappDesign: true, liveMockup: true },
  mockup: mockupFrame
};

function gallery(main, ...extra) {
  return [...new Set([main, ...extra].filter(Boolean))];
}

const PRODUCTS = [
  // ── VISITING CARDS (7) ──
  {
    title: 'Premium Business Visiting Card — 500 Pcs',
    description:
      'High-quality visiting cards printed on premium 250 GSM art card.\nSharp text, vibrant colours, professional first impression.\nIdeal for business owners, freelancers, and corporate teams.\nMatt or gloss lamination available.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 52,
    sub_category_type_id: 73,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.catVisiting, IMG.template1, IMG.template2),
    discountedPrice: 0,
    mrp: 500,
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
    title: 'Gloss UV Visiting Card — 250 GSM',
    description:
      'Gloss UV coated visiting cards with rich colour depth.\nScratch-resistant finish for daily use.\nPerfect for retail, real estate, and consultants.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 52,
    sub_category_type_id: 74,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.template1, IMG.catVisiting),
    discountedPrice: 0,
    mrp: 550,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 299, 380),
      opt('250 Cards', 449, 560),
      opt('500 Cards', 649, 820)
    ]),
    isFeatured: 1
  },
  {
    title: 'Matt Laminated Visiting Card',
    description:
      'Elegant matt lamination with soft-touch feel.\nNo glare under office lighting.\nPremium look at an affordable price.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 52,
    sub_category_type_id: 76,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.template2),
    discountedPrice: 0,
    mrp: 480,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 279, 350),
      opt('500 Cards', 579, 720)
    ]),
    isFeatured: 0
  },
  {
    title: 'Metal Foil Visiting Card — 500 GSM',
    description:
      'Ultra-thick 500 GSM card stock with foil accents.\nStand out at networking events.\nIncludes matt UV and optional die-cut.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 54,
    sub_category_type_id: 79,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.catVisiting, IMG.template1),
    discountedPrice: 0,
    mrp: 1200,
    pack: 250,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 899, 1100),
      opt('250 Cards', 1499, 1850)
    ]),
    isFeatured: 1
  },
  {
    title: 'Executive Visiting Card — Front & Back',
    description:
      'Double-sided layout with dedicated back for services map or QR.\nBalanced typography and brand colours.\nShips in 3–5 business days.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 52,
    sub_category_type_id: 73,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.template1, IMG.template2, IMG.catVisiting),
    discountedPrice: 0,
    mrp: 600,
    pack: 500,
    meta: metaPrinting,
    variations: visitingVars([
      opt('250 Cards', 499, 620),
      opt('500 Cards', 699, 880)
    ]),
    isFeatured: 0
  },
  {
    title: 'Startup Visiting Card Pack — 100 Pcs',
    description:
      'Budget-friendly pack for new businesses.\nQuick turnaround.\nUpload your logo and we handle the rest.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 52,
    sub_category_id: 52,
    sub_category_type_id: 78,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.catVisiting),
    discountedPrice: 199,
    mrp: 280,
    pack: 100,
    meta: metaPrinting,
    variations: visitingVars([opt('100 Cards', 199, 280)]),
    isFeatured: 0
  },
  {
    title: 'Luxury Texture Visiting Card',
    description:
      'Velvet texture finish with spot UV highlights.\nPremium tactile experience.\nRecommended for boutique brands and designers.',
    flow_type: 'printing',
    categoryId: 1,
    typeId: 55,
    sub_category_id: 55,
    sub_category_type_id: 83,
    image: IMG.visiting,
    gallery: gallery(IMG.visiting, IMG.template2, IMG.catVisiting),
    discountedPrice: 0,
    mrp: 950,
    pack: 250,
    meta: metaPrinting,
    variations: visitingVars([
      opt('100 Cards', 749, 950),
      opt('250 Cards', 1199, 1500)
    ]),
    isFeatured: 1
  },

  // ── ENVELOPES (7) ──
  {
    title: 'Corporate Window Envelope DL',
    description:
      'Professional DL window envelope for invoices and letters.\nCrisp branding on 100 GSM map paper.\nWindow aligned for A4 tri-fold inserts.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 16,
    sub_category_id: 13,
    sub_category_type_id: 2,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope, IMG.template1),
    discountedPrice: 0,
    mrp: 450,
    pack: 500,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('100 Envelopes', 299, 450),
      opt('500 Envelopes', 899, 1200),
      opt('1000 Envelopes', 1599, 2100)
    ]),
    isFeatured: 1
  },
  {
    title: 'Business Envelope 9×12',
    description:
      'Large format envelope for brochures and catalogs.\nReinforced seams.\nFull-colour front print available.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 16,
    sub_category_id: 14,
    sub_category_type_id: 6,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope),
    discountedPrice: 0,
    mrp: 680,
    pack: 250,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('100 Envelopes', 449, 680),
      opt('250 Envelopes', 999, 1400)
    ]),
    isFeatured: 0
  },
  {
    title: 'Peel & Seal Envelope 6.25×9.25',
    description:
      'Convenient peel-and-seal strip for fast packing.\nIdeal for e-commerce and billing.\nMoisture-resistant adhesive.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 17,
    sub_category_id: 15,
    sub_category_type_id: 5,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope, IMG.template2),
    discountedPrice: 0,
    mrp: 520,
    pack: 500,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('250 Envelopes', 399, 520),
      opt('500 Envelopes', 649, 820)
    ]),
    isFeatured: 1
  },
  {
    title: 'Premium Map Envelope 120 GSM',
    description:
      'Thicker 120 GSM map paper for a premium feel.\nRich colour reproduction.\nSuitable for invitations and corporate mailers.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 18,
    sub_category_id: 15,
    sub_category_type_id: 5,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope, IMG.template1),
    discountedPrice: 0,
    mrp: 590,
    pack: 500,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('100 Envelopes', 349, 590),
      opt('500 Envelopes', 1099, 1450)
    ]),
    isFeatured: 0
  },
  {
    title: 'Legal Size Envelope 5×11',
    description:
      'Slim legal envelope for contracts and certificates.\nProfessional teal or custom brand artwork.\nFits A4 folded once.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 16,
    sub_category_id: 13,
    sub_category_type_id: 4,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope),
    discountedPrice: 0,
    mrp: 400,
    pack: 500,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('100 Envelopes', 279, 400),
      opt('500 Envelopes', 799, 1100)
    ]),
    isFeatured: 0
  },
  {
    title: 'Invitation Envelope 5.25×8.25',
    description:
      'Elegant invitation size with optional liner print.\nPerfect for weddings and events.\nAdd gold foil on request.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 17,
    sub_category_id: 14,
    sub_category_type_id: 3,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.template2, IMG.catEnvelope),
    discountedPrice: 0,
    mrp: 480,
    pack: 250,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('100 Envelopes', 329, 480),
      opt('250 Envelopes', 699, 950)
    ]),
    isFeatured: 1
  },
  {
    title: 'Branded Return Envelope 9×4',
    description:
      'Compact return envelope for feedback forms and coupons.\nEasy-open flap.\nGreat for retail loyalty programs.',
    flow_type: 'printing',
    categoryId: 4,
    typeId: 16,
    sub_category_id: 13,
    sub_category_type_id: 7,
    image: IMG.envelope,
    gallery: gallery(IMG.envelope, IMG.catEnvelope),
    discountedPrice: 0,
    mrp: 360,
    pack: 1000,
    meta: metaEnvelope,
    variations: envelopeVars([
      opt('500 Envelopes', 499, 720),
      opt('1000 Envelopes', 899, 1200)
    ]),
    isFeatured: 0
  },

  // ── PHOTO FRAMES (6) ──
  {
    title: 'LED Backlit Translite Frame 12×18',
    description:
      'Vibrant backlit display for shop fronts and rooms.\nEven light diffusion.\nIncludes wall-mount hardware.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 38,
    sub_category_id: 37,
    sub_category_type_id: 54,
    sub_type_id: 2,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.flex, IMG.catGift),
    discountedPrice: 0,
    mrp: 2499,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('12×18 inch', 1899, 2499),
      opt('18×24 inch', 2799, 3499),
      opt('24×36 inch', 3999, 4999)
    ]),
    isFeatured: 1
  },
  {
    title: '3mm Acrylic Photo Frame — Desk',
    description:
      'Crystal-clear 3mm acrylic with polished edges.\nDesk stand included.\nUpload your favourite photo or artwork.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 38,
    sub_category_id: 37,
    sub_category_type_id: 54,
    sub_type_id: 3,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.catGift),
    discountedPrice: 0,
    mrp: 899,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('6×8 inch', 499, 699),
      opt('8×10 inch', 649, 899),
      opt('A4 Portrait', 799, 1099)
    ]),
    isFeatured: 1
  },
  {
    title: '5mm Acrylic Wall Photo Frame',
    description:
      'Thick 5mm acrylic for a gallery-style wall look.\nUV-printed graphics stay vivid for years.\nSuitable for home and office décor.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 38,
    sub_category_id: 37,
    sub_category_type_id: 54,
    sub_type_id: 4,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.flex, IMG.sheet),
    discountedPrice: 0,
    mrp: 1599,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('12×12 inch', 999, 1299),
      opt('12×18 inch', 1299, 1599),
      opt('18×24 inch', 1899, 2399)
    ]),
    isFeatured: 0
  },
  {
    title: 'Glass Photo Frame with Mount',
    description:
      'Classic glass frame with white mount board.\nReady to hang.\nProtective packaging for safe delivery.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 38,
    sub_category_id: 36,
    sub_category_type_id: 55,
    sub_type_id: 5,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.catGift),
    discountedPrice: 0,
    mrp: 1199,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('5×7 inch', 449, 599),
      opt('8×10 inch', 699, 899),
      opt('11×14 inch', 999, 1199)
    ]),
    isFeatured: 0
  },
  {
    title: 'Laminated Customized Photo Frame A4',
    description:
      'Durable laminated finish resists moisture and dust.\nIdeal for certificates and family portraits.\nLightweight for gifting.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 38,
    sub_category_id: 36,
    sub_category_type_id: 55,
    sub_type_id: 6,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.catGift, IMG.sheet),
    discountedPrice: 0,
    mrp: 799,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('A4 Landscape', 399, 549),
      opt('A4 Portrait', 399, 549),
      opt('A3 Landscape', 599, 799)
    ]),
    isFeatured: 1
  },
  {
    title: 'Collage Photo Frame — 3 Panel',
    description:
      'Three-panel collage layout for vacations and events.\nSynchronized colour balance across panels.\nWall template included in design studio.',
    flow_type: 'customized',
    categoryId: 6,
    typeId: 39,
    sub_category_id: 37,
    sub_category_type_id: 55,
    sub_type_id: 6,
    image: IMG.frame,
    gallery: gallery(IMG.frame, IMG.flex, IMG.catGift),
    discountedPrice: 0,
    mrp: 2199,
    pack: 1,
    meta: metaFrame,
    variations: frameVars([
      opt('Small (3×5 each)', 1299, 1699),
      opt('Medium (4×6 each)', 1699, 2199),
      opt('Large (5×7 each)', 2099, 2699)
    ]),
    isFeatured: 0
  }
];

const REVIEW_NAMES = [
  ['Rahul Sharma', 'rahul.s@email.com', 5, 'Excellent print quality. Colours matched our brand PDF perfectly.'],
  ['Priya Mehta', 'priya.m@email.com', 5, 'Fast delivery and the matt lamination feels premium.'],
  ['Amit Verma', '', 4, 'Good service. One card had slight trim variance but reprint was quick.'],
  ['Sneha Kapoor', 'sneha.k@email.com', 5, 'Best visiting cards we have ordered for our clinic.'],
  ['Vikram Singh', '', 4, 'Envelope window alignment was perfect for our invoices.'],
  ['Anita Desai', 'anita.d@email.com', 5, 'Photo frame looks stunning on our office wall.'],
  ['Karan Malhotra', '', 5, 'Design studio integration saved us designer fees.'],
  ['Divya Nair', 'divya.n@email.com', 4, 'Value for money on 500 card pack. Will reorder.'],
  ['Mohit Jain', '', 5, 'WhatsApp support helped finalize bleed settings.'],
  ['Pooja Reddy', 'pooja.r@email.com', 5, 'Templates section is very useful for quick orders.']
];

async function run() {
  console.log('Connecting to database...');
  const [existing] = await db.query(
    "SELECT COUNT(*) AS c FROM products WHERE title LIKE '%Visiting Card%' OR title LIKE '%Envelope%' OR title LIKE '%Photo Frame%' OR title LIKE '%Translite%'"
  );
  if (existing[0].c >= 15) {
    console.log(`Found ${existing[0].c} similar demo products already. Skipping insert (delete manually to re-seed).`);
    process.exit(0);
  }

  const insertedIds = [];

  for (const p of PRODUCTS) {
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
    console.log(`  + Product #${result.insertId}: ${p.title}`);
  }

  let reviewIdx = 0;
  for (const productId of insertedIds) {
    const count = productId % 3 === 0 ? 4 : productId % 2 === 0 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const r = REVIEW_NAMES[reviewIdx % REVIEW_NAMES.length];
      reviewIdx++;
      await db.query(
        `INSERT INTO product_reviews (product_id, customer_name, customer_email, rating, review_text, status)
         VALUES (?, ?, ?, ?, ?, 'approved')`,
        [productId, r[0], r[1] || null, r[2], r[3]]
      );
    }
  }

  console.log(`\nDone. Inserted ${insertedIds.length} products and ${reviewIdx} approved reviews.`);
  console.log('IDs:', insertedIds.join(', '));
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
