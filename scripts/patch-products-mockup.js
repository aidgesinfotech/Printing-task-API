/**
 * Enable live mockup on existing printing/customized products (one-time patch).
 * Run: node scripts/patch-products-mockup.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../config/db');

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

async function run() {
  const [rows] = await db.execute(
    `SELECT id, flow_type, meta FROM products WHERE flow_type IN ('printing', 'customized')`
  );
  let updated = 0;
  for (const row of rows) {
    let meta = {};
    try {
      meta = row.meta ? JSON.parse(row.meta) : {};
    } catch {
      meta = {};
    }
    if (meta.mockup?.enabled) continue;
    meta.features = meta.features || {};
    meta.features.liveMockup = true;
    meta.mockup = row.flow_type === 'customized' ? mockupFrame : mockupCard;
    await db.execute('UPDATE products SET meta = ? WHERE id = ?', [JSON.stringify(meta), row.id]);
    updated++;
  }
  console.log(`Patched mockup on ${updated} product(s).`);
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
