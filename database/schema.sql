-- UV Global Enterprises - MySQL Schema for Shop, Orders, Customers & Razorpay Payments
-- Run this script in phpMyAdmin or MySQL CLI before using the PHP API endpoints.

CREATE DATABASE IF NOT EXISTS uv_global_shop
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE uv_global_shop;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  description TEXT NULL,
  image VARCHAR(255) NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  mobile VARCHAR(30) NOT NULL,
  country VARCHAR(100) NOT NULL DEFAULT 'India',
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  receipt VARCHAR(64) NOT NULL UNIQUE,
  customer_id INT UNSIGNED NOT NULL,
  customer_name VARCHAR(200) NOT NULL,
  customer_email VARCHAR(180) NOT NULL,
  customer_mobile VARCHAR(30) NOT NULL,
  shipping_country VARCHAR(100) NOT NULL DEFAULT 'India',
  shipping_address TEXT NOT NULL,
  shipping_city VARCHAR(100) NOT NULL,
  shipping_state VARCHAR(100) NOT NULL,
  shipping_pincode VARCHAR(20) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  razorpay_order_id VARCHAR(100) NULL UNIQUE,
  status ENUM('created', 'paid', 'failed', 'cancelled') NOT NULL DEFAULT 'created',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  product_slug VARCHAR(100) NOT NULL,
  product_name VARCHAR(200) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  qty INT UNSIGNED NOT NULL,
  line_total DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  customer_id INT UNSIGNED NOT NULL,
  customer_name VARCHAR(200) NOT NULL,
  customer_mobile VARCHAR(30) NOT NULL,
  razorpay_order_id VARCHAR(100) NOT NULL,
  razorpay_payment_id VARCHAR(100) NULL UNIQUE,
  razorpay_signature VARCHAR(255) NULL,
  amount DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  payment_method VARCHAR(50) NULL,
  success TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('pending', 'captured', 'failed') NOT NULL DEFAULT 'pending',
  error_reason VARCHAR(255) NULL,
  paid_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_payments_rp_order (razorpay_order_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO products (slug, name, description, image, price) VALUES
  ('jute-bags', 'Eco-Friendly Jute Bags', 'Durable natural-fibre carry bags crafted for everyday use. Size: 12x10x5.', 'assets/images/joutebag-1.jpg', 425.00),
  ('wooden-agarbatti-stand', 'Premium Wooden Agarbatti stand', 'Hand-finished traditional wooden agarbatti stand for home and temple rituals.', 'assets/images/stand.jpg', 425.00),
  ('premium-dhoopbatti', 'Premium DhoopBatti', 'Rich aromatic dhoopbatti made from traditional natural herbs and resins.', 'assets/images/agarbatti-dhoop.jpg', 400.00),
  ('handcrafted-brass', 'Handcrafted Brass Items', 'Heritage brass decor and ritual pieces forged by skilled Indian artisans.', 'assets/images/brass.webp', 100.00),
  ('cow-dung-kande', 'Traditional Cow Dung Kande (Cakes)', 'Pure, sun-dried traditional cow dung kande ideal for havan and sacred rituals.', 'assets/images/cowdung.jpg', 200.00),
  ('leather-toys', 'Artisan-Crafted Leather Toys', 'Traditional hand-painted leather toys celebrating folk craftsmanship.', 'assets/images/toys.webp', 100.00),
  ('pooja-samagri', 'Pooja Samagri', 'Complete assortment of authentic, pure pooja samagri for daily worship.', 'assets/images/pooja samagri.webp', 100.00),
  ('dhoopbatti', 'Dhoopbatti', 'Classic long-burning dhoopbatti cones for serene, calming ambience.', 'assets/images/dhoop.webp', 100.00)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  image = VALUES(image),
  price = VALUES(price);
