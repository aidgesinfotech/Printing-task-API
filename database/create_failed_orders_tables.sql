-- Create failed_orders table
CREATE TABLE IF NOT EXISTS failed_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(50) NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_status ENUM('failed', 'cancelled') DEFAULT 'failed',
  order_status ENUM('failed', 'cancelled') DEFAULT 'failed',
  razorpay_order_id VARCHAR(100),
  razorpay_payment_id VARCHAR(100),
  failure_reason TEXT,
  shipping_address TEXT,
  billing_address TEXT,
  customer_name VARCHAR(255),
  customer_email VARCHAR(255),
  customer_phone VARCHAR(20),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Create failed_order_items table
CREATE TABLE IF NOT EXISTS failed_order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  failed_order_id INT NOT NULL,
  product_id INT NOT NULL,
  product_title VARCHAR(255) NOT NULL,
  product_image VARCHAR(500),
  quantity INT NOT NULL,
  pack_size INT DEFAULT 1,
  total_items INT NOT NULL,
  price_per_item DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  variations JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (failed_order_id) REFERENCES failed_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX idx_failed_orders_customer_id ON failed_orders(customer_id);
CREATE INDEX idx_failed_orders_payment_status ON failed_orders(payment_status);
CREATE INDEX idx_failed_orders_created_at ON failed_orders(created_at);
CREATE INDEX idx_failed_order_items_failed_order_id ON failed_order_items(failed_order_id);
CREATE INDEX idx_failed_order_items_product_id ON failed_order_items(product_id);
