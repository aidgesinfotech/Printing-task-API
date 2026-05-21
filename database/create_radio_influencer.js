require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');

async function run() {
  console.log('Creating radio_ads and influencers tables...');

  // ── RADIO ADS ──────────────────────────────────────────
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS radio_ads (
      id INT PRIMARY KEY AUTO_INCREMENT,
      thumbnail VARCHAR(500) NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      code VARCHAR(100) NOT NULL UNIQUE,
      station_name VARCHAR(255) NOT NULL,
      city VARCHAR(255) NULL,
      state VARCHAR(255) NULL,
      frequency VARCHAR(50) NULL,
      language VARCHAR(100) NULL,
      ad_type ENUM('Jingle','RJ Mention','Spot Ad','Contest','Sponsorship') DEFAULT 'Spot Ad',
      duration_seconds INT DEFAULT 30,
      price_per_second DECIMAL(10,2) DEFAULT 0,
      min_billing DECIMAL(12,2) DEFAULT 0,
      prime_time_rate DECIMAL(10,2) DEFAULT 0,
      normal_time_rate DECIMAL(10,2) DEFAULT 0,
      reach INT DEFAULT 0,
      listeners_per_day INT DEFAULT 0,
      benefits JSON NULL,
      isActive TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    console.log('radio_ads created');
  } catch(e) { console.log('radio_ads:', e.message); }

  // ── RADIO AD BOOKINGS ──────────────────────────────────
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS radio_ad_bookings (
      id INT PRIMARY KEY AUTO_INCREMENT,
      radioAdId INT NOT NULL,
      customerId INT NULL,
      name VARCHAR(255) NOT NULL,
      company VARCHAR(255) NULL,
      phone VARCHAR(20) NULL,
      email VARCHAR(150) NULL,
      address TEXT NULL,
      city VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      country VARCHAR(100) NULL,
      pincode VARCHAR(20) NULL,
      notes TEXT NULL,
      ad_type VARCHAR(100) NULL,
      duration_seconds INT DEFAULT 30,
      total_spots INT DEFAULT 1,
      amount DECIMAL(12,2) DEFAULT 0,
      script_files JSON NULL,
      audio_files JSON NULL,
      startDate DATE NULL,
      endDate DATE NULL,
      paymentStatus ENUM('Pending','Paid','Cancelled') DEFAULT 'Pending',
      booking_status VARCHAR(50) DEFAULT 'order_received',
      status_history JSON NULL,
      razorpayOrderId VARCHAR(255) NULL,
      razorpayPaymentId VARCHAR(255) NULL,
      razorpaySignature VARCHAR(500) NULL,
      wallet_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      gateway_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(20) NULL,
      coupon_id INT NULL,
      coupon_code VARCHAR(64) NULL,
      coupon_discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (radioAdId) REFERENCES radio_ads(id) ON DELETE CASCADE
    )`);
    console.log('radio_ad_bookings created');
  } catch(e) { console.log('radio_ad_bookings:', e.message); }

  // ── INFLUENCERS ────────────────────────────────────────
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS influencers (
      id INT PRIMARY KEY AUTO_INCREMENT,
      thumbnail VARCHAR(500) NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      code VARCHAR(100) NOT NULL UNIQUE,
      platform ENUM('Instagram','YouTube','Facebook','Twitter','LinkedIn','TikTok','Other') DEFAULT 'Instagram',
      username VARCHAR(255) NULL,
      category VARCHAR(255) NULL,
      city VARCHAR(255) NULL,
      state VARCHAR(255) NULL,
      gender ENUM('Male','Female','Other') DEFAULT 'Male',
      influencer_type ENUM('Nano','Micro','Macro','Mega') DEFAULT 'Micro',
      followers INT DEFAULT 0,
      avg_likes INT DEFAULT 0,
      avg_comments INT DEFAULT 0,
      avg_reel_plays INT DEFAULT 0,
      engagement_rate DECIMAL(5,2) DEFAULT 0,
      price_per_post DECIMAL(12,2) DEFAULT 0,
      price_per_reel DECIMAL(12,2) DEFAULT 0,
      price_per_story DECIMAL(12,2) DEFAULT 0,
      price_per_video DECIMAL(12,2) DEFAULT 0,
      benefits JSON NULL,
      isActive TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    console.log('influencers created');
  } catch(e) { console.log('influencers:', e.message); }

  // ── INFLUENCER BOOKINGS ────────────────────────────────
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS influencer_bookings (
      id INT PRIMARY KEY AUTO_INCREMENT,
      influencerId INT NOT NULL,
      customerId INT NULL,
      name VARCHAR(255) NOT NULL,
      company VARCHAR(255) NULL,
      phone VARCHAR(20) NULL,
      email VARCHAR(150) NULL,
      address TEXT NULL,
      city VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      country VARCHAR(100) NULL,
      pincode VARCHAR(20) NULL,
      notes TEXT NULL,
      content_type VARCHAR(50) DEFAULT 'Post',
      quantity INT DEFAULT 1,
      amount DECIMAL(12,2) DEFAULT 0,
      brief_files JSON NULL,
      services JSON NULL,
      startDate DATE NULL,
      endDate DATE NULL,
      paymentStatus ENUM('Pending','Paid','Cancelled') DEFAULT 'Pending',
      booking_status VARCHAR(50) DEFAULT 'order_received',
      status_history JSON NULL,
      razorpayOrderId VARCHAR(255) NULL,
      razorpayPaymentId VARCHAR(255) NULL,
      razorpaySignature VARCHAR(500) NULL,
      wallet_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      gateway_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method VARCHAR(20) NULL,
      coupon_id INT NULL,
      coupon_code VARCHAR(64) NULL,
      coupon_discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (influencerId) REFERENCES influencers(id) ON DELETE CASCADE
    )`);
    console.log('influencer_bookings created');
  } catch(e) { console.log('influencer_bookings:', e.message); }

  console.log('Done!');
  process.exit(0);
}
run();
