const crypto = require('crypto');
const Razorpay = require('razorpay');
const db = require('../config/db');

class RazorpayService {
  constructor() {
    this.keyId = null;
    this.keySecret = null;
    this.razorpay = null;
  }

  async getPaymentSettings() {
    try {
      const [rows] = await db.execute('SELECT * FROM payment_settings LIMIT 1');
      return rows[0];
    } catch (error) {
      console.error('Error fetching payment settings:', error);
      return null;
    }
  }

  async getCredentials() {
    const settings = await this.getPaymentSettings();
    this.keyId = settings?.razorpayKeyId || process.env.RAZORPAY_KEY_ID;
    this.keySecret = settings?.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET;

    // Strip placeholder values
    if (this.keyId === 'YOUR_RAZORPAY_KEY_ID' || this.keyId === 'YOUR_KEY_ID') this.keyId = null;
    if (this.keySecret === 'YOUR_RAZORPAY_KEY_SECRET' || this.keySecret === 'YOUR_KEY_SECRET') this.keySecret = null;

    // Initialize Razorpay instance fresh each time (credentials may change)
    if (this.keyId && this.keySecret) {
      this.razorpay = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret
      });
    } else {
      this.razorpay = null;
    }

    return { keyId: this.keyId, keySecret: this.keySecret };
  }

  async createOrder(amount, receipt, notes = {}) {
    try {
      await this.getCredentials();

      if (!this.keyId || !this.keySecret) {
        throw new Error('Razorpay credentials not configured. Please go to Admin → Payment Settings and enter your Razorpay Key ID and Key Secret.');
      }

      if (!this.razorpay) {
        throw new Error('Razorpay instance could not be initialized. Check your credentials.');
      }

      const options = {
        amount: Math.round(amount * 100), // paise, must be integer
        currency: 'INR',
        receipt: receipt || `rcpt_${Date.now()}`,
        notes: notes
      };

      const order = await this.razorpay.orders.create(options);
      return order;
    } catch (error) {
      console.error('Error creating Razorpay order:', error);
      throw error;
    }
  }

  async verifyPayment(paymentId, orderId, signature) {
    try {
      await this.getCredentials();

      if (!this.keySecret) {
        throw new Error('Razorpay key secret not configured');
      }

      // Verify signature using HMAC SHA256
      const generatedSignature = crypto
        .createHmac('sha256', this.keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      return generatedSignature === signature;
    } catch (error) {
      console.error('Error verifying payment:', error);
      return false;
    }
  }

  generateInvoiceUrl(bookingId, paymentId) {
    // Generate invoice URL
    return `https://razorpay.com/invoices/${paymentId}`;
  }
}

module.exports = new RazorpayService();
