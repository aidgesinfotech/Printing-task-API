const db = require('../config/db');

async function updateOrdersTable() {
  try {
    console.log('Updating orders table structure...');

    // Check if columns exist, if not add them
    const [columns] = await db.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = 'orders' 
      AND TABLE_SCHEMA = DATABASE()
    `);

    const columnNames = columns.map(col => col.COLUMN_NAME);

    const columnsToAdd = [
      'product_id',
      'product_title',
      'product_image',
      'quantity',
      'pack_size',
      'total_items',
      'price_per_item',
      'total_price',
      'variations',
      'design_files'
    ];

    for (const column of columnsToAdd) {
      if (!columnNames.includes(column)) {
        console.log(`Adding column: ${column}`);
        
        if (column === 'product_id') {
          await db.execute(`ALTER TABLE orders ADD COLUMN product_id INT NULL`);
        } else if (column === 'product_title') {
          await db.execute(`ALTER TABLE orders ADD COLUMN product_title VARCHAR(255) NULL`);
        } else if (column === 'product_image') {
          await db.execute(`ALTER TABLE orders ADD COLUMN product_image TEXT NULL`);
        } else if (column === 'quantity') {
          await db.execute(`ALTER TABLE orders ADD COLUMN quantity INT DEFAULT 1`);
        } else if (column === 'pack_size') {
          await db.execute(`ALTER TABLE orders ADD COLUMN pack_size INT DEFAULT 1`);
        } else if (column === 'total_items') {
          await db.execute(`ALTER TABLE orders ADD COLUMN total_items INT DEFAULT 1`);
        } else if (column === 'price_per_item') {
          await db.execute(`ALTER TABLE orders ADD COLUMN price_per_item DECIMAL(10, 2) DEFAULT 0`);
        } else if (column === 'total_price') {
          await db.execute(`ALTER TABLE orders ADD COLUMN total_price DECIMAL(10, 2) DEFAULT 0`);
        } else if (column === 'variations') {
          await db.execute(`ALTER TABLE orders ADD COLUMN variations TEXT NULL`);
        } else if (column === 'design_files') {
          await db.execute(`ALTER TABLE orders ADD COLUMN design_files TEXT NULL`);
        }
      }
    }

    console.log('Orders table updated successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error updating orders table:', error);
    process.exit(1);
  }
}

updateOrdersTable();
