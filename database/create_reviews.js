require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');
async function run() {
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS product_reviews (
      id INT PRIMARY KEY AUTO_INCREMENT,
      product_id INT NOT NULL,
      customer_id INT NULL,
      customer_name VARCHAR(100) NOT NULL,
      customer_email VARCHAR(150) NULL,
      rating TINYINT NOT NULL DEFAULT 5,
      review_text TEXT NULL,
      status ENUM('pending','approved','rejected') DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);
    console.log('product_reviews table created successfully');
  } catch(e) { console.log('Error:', e.message); }
  process.exit(0);
}
run();
