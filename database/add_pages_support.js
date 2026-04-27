require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');
async function run() {
  try {
    await db.query('ALTER TABLE product_categories ADD COLUMN min_pages INT DEFAULT 1');
    console.log('min_pages added');
  } catch(e) { console.log('min_pages:', e.message); }
  try {
    await db.query('ALTER TABLE product_categories ADD COLUMN max_pages INT DEFAULT 1');
    console.log('max_pages added (-1 = unlimited)');
  } catch(e) { console.log('max_pages:', e.message); }
  try {
    await db.query('ALTER TABLE design_studio_designs ADD COLUMN pages_json LONGTEXT NULL');
    console.log('pages_json added');
  } catch(e) { console.log('pages_json:', e.message); }
  process.exit(0);
}
run();
