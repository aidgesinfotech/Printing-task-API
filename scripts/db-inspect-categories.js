require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../config/db');

(async () => {
  const [cats] = await db.query(
    'SELECT id, name FROM product_categories WHERE isActive = 1 ORDER BY name'
  );
  const [subs] = await db.query(
    'SELECT id, name, category_id FROM product_sub_categories ORDER BY category_id, name'
  );
  const [types] = await db.query(
    'SELECT id, name, sub_category_id FROM product_sub_category_types ORDER BY sub_category_id, name'
  );
  const [cnt] = await db.query('SELECT flow_type, COUNT(*) AS c FROM products GROUP BY flow_type');
  const [total] = await db.query('SELECT COUNT(*) AS c FROM products');
  console.log(JSON.stringify({ cats, subs, types, cnt, total: total[0] }, null, 2));
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
