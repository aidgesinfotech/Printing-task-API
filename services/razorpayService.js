const crypto = require('crypto');
const Razorpay = require('razorpay');
const db = require('../config/db');

function normalizeCredential(value) {
  return String(value || '')
    .trim()
    .replace(/\r/g, '')
    .replace(/\n/g, '');
}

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
    this.keyId = normalizeCredential(settings?.razorpayKeyId || process.env.RAZORPAY_KEY_ID);
    this.keySecret = normalizeCredential(settings?.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET);

    if (this.keyId === 'YOUR_RAZORPAY_KEY_ID' || this.keyId === 'YOUR_KEY_ID') this.keyId = '';
    if (this.keySecret === 'YOUR_RAZORPAY_KEY_SECRET' || this.keySecret === 'YOUR_KEY_SECRET') {
      this.keySecret = '';
    }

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

  safeEqual(a, b) {
    try {
      const bufA = Buffer.from(String(a), 'utf8');
      const bufB = Buffer.from(String(b), 'utf8');
      if (bufA.length !== bufB.length) return false;
      return crypto.timingSafeEqual(bufA, bufB);
    } catch {
      return String(a) === String(b);
    }
  }

  verifyHmacSignature(orderId, paymentId, signature) {
    if (!this.keySecret || !orderId || !paymentId || !signature) {
      return false;
    }

    const generatedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    return this.safeEqual(generatedSignature, signature);
  }

  async verifyPaymentViaApi(orderId, paymentId) {
    if (!this.razorpay || !orderId || !paymentId) {
      return false;
    }

    try {
      const payment = await this.razorpay.payments.fetch(paymentId);
      if (!payment) return false;

      const paymentOrderId = String(payment.order_id || '').trim();
      const expectedOrderId = String(orderId).trim();
      const statusOk = payment.status === 'captured' || payment.status === 'authorized';

      return paymentOrderId === expectedOrderId && statusOk;
    } catch (error) {
      console.error('Razorpay payments.fetch failed:', error.message || error);
      return false;
    }
  }

  async createOrder(amount, receipt, notes = {}) {
    try {
      await this.getCredentials();

      if (!this.keyId || !this.keySecret) {
        throw new Error(
          'Razorpay credentials not configured. Please go to Admin → Payment Settings and enter your Razorpay Key ID and Key Secret.'
        );
      }

      if (!this.razorpay) {
        throw new Error('Razorpay instance could not be initialized. Check your credentials.');
      }

      const options = {
        amount: Math.round(amount * 100),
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
        console.error('Razorpay key secret not configured');
        return false;
      }

      const paymentIdStr = normalizeCredential(paymentId);
      const orderIdStr = normalizeCredential(orderId);
      const signatureStr = normalizeCredential(signature);

      if (!paymentIdStr || !orderIdStr) {
        return false;
      }

      if (signatureStr && this.verifyHmacSignature(orderIdStr, paymentIdStr, signatureStr)) {
        return true;
      }

      const apiValid = await this.verifyPaymentViaApi(orderIdStr, paymentIdStr);
      if (apiValid) {
        if (signatureStr) {
          console.warn(
            'Razorpay HMAC mismatch but payment verified via API. Check Key Secret in Payment Settings (no extra spaces).'
          );
        }
        return true;
      }

      return false;
    } catch (error) {
      console.error('Error verifying payment:', error);
      return false;
    }
  }

  generateInvoiceUrl(bookingId, paymentId) {
    return `https://razorpay.com/invoices/${paymentId}`;
  }
}

module.exports = new RazorpayService();
