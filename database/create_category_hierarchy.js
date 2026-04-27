require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');

async function run() {
  console.log('Creating 4-level category hierarchy...');

  // 1. Sub Categories
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS product_sub_categories (
      id INT PRIMARY KEY AUTO_INCREMENT,
      category_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      image VARCHAR(500) NULL,
      isActive TINYINT(1) DEFAULT 1,
      sortOrder INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE CASCADE,
      INDEX idx_category_id (category_id)
    )`);
    console.log('product_sub_categories created');
  } catch(e) { console.log('product_sub_categories:', e.message); }

  // 2. Sub Category Types
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS product_sub_category_types (
      id INT PRIMARY KEY AUTO_INCREMENT,
      sub_category_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      image VARCHAR(500) NULL,
      isActive TINYINT(1) DEFAULT 1,
      sortOrder INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (sub_category_id) REFERENCES product_sub_categories(id) ON DELETE CASCADE,
      INDEX idx_sub_category_id (sub_category_id)
    )`);
    console.log('product_sub_category_types created');
  } catch(e) { console.log('product_sub_category_types:', e.message); }

  // 3. Sub Category Sub Types
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS product_sub_category_sub_types (
      id INT PRIMARY KEY AUTO_INCREMENT,
      type_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      image VARCHAR(500) NULL,
      isActive TINYINT(1) DEFAULT 1,
      sortOrder INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (type_id) REFERENCES product_sub_category_types(id) ON DELETE CASCADE,
      INDEX idx_type_id (type_id)
    )`);
    console.log('product_sub_category_sub_types created');
  } catch(e) { console.log('product_sub_category_sub_types:', e.message); }

  // 4. Add new FK columns to products table
  try {
    await db.query('ALTER TABLE products ADD COLUMN sub_category_id INT NULL');
    console.log('products.sub_category_id added');
  } catch(e) { console.log('products.sub_category_id:', e.message); }

  try {
    await db.query('ALTER TABLE products ADD COLUMN sub_type_id INT NULL');
    console.log('products.sub_type_id added');
  } catch(e) { console.log('products.sub_type_id:', e.message); }

  console.log('Done!');
  process.exit(0);
}
run();
