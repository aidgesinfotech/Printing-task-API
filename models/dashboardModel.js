const db = require('../config/db');

const Dashboard = {
  adminDashboard: async () => {
    try {
      // ── SAFE QUERY HELPER ─────────────────────────────────────────────────
      // Returns 0 if table/column doesn't exist
      const safeCount = async (sql) => {
        try {
          const [[row]] = await db.query(sql);
          return Number(Object.values(row)[0]) || 0;
        } catch { return 0; }
      };

      const safeSum = async (sql) => {
        try {
          const [[row]] = await db.query(sql);
          return Number(Object.values(row)[0]) || 0;
        } catch { return 0; }
      };

      const safeRows = async (sql) => {
        try {
          const [rows] = await db.query(sql);
          return rows || [];
        } catch { return []; }
      };

      // ── COUNTS ────────────────────────────────────────────────────────────
      const customers       = await safeCount(`SELECT COUNT(*) FROM customers`);
      const products        = await safeCount(`SELECT COUNT(*) FROM products`);
      const activeProducts  = await safeCount(`SELECT COUNT(*) FROM products WHERE isActive=1`);
      const hoardings       = await safeCount(`SELECT COUNT(*) FROM hoardings`);
      const radioAds        = await safeCount(`SELECT COUNT(*) FROM radio_ads`);
      const influencers     = await safeCount(`SELECT COUNT(*) FROM influencers`);

      // ── ORDERS (uses order_status int, total_amount, customer_id) ─────────
      const totalOrders     = await safeCount(`SELECT COUNT(*) FROM orders`);
      const pendingOrders   = await safeCount(`SELECT COUNT(*) FROM orders WHERE order_status=0`);
      const completedOrders = await safeCount(`SELECT COUNT(*) FROM orders WHERE order_status=1`);
      const orderRevenue    = await safeSum(`SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE payment_status=1`);

      // ── HOARDING BOOKINGS ─────────────────────────────────────────────────
      const hoardingBookings = await safeCount(`SELECT COUNT(*) FROM bookings`);
      const hoardingRevenue  = await safeSum(`SELECT COALESCE(SUM(amount),0) FROM bookings WHERE paymentStatus='Paid'`);
      const pendingBookings  = await safeCount(`SELECT COUNT(*) FROM bookings WHERE paymentStatus='Pending'`);

      // ── RADIO AD BOOKINGS ─────────────────────────────────────────────────
      const radioBookings  = await safeCount(`SELECT COUNT(*) FROM radio_ad_bookings`);
      const radioRevenue   = await safeSum(`SELECT COALESCE(SUM(amount),0) FROM radio_ad_bookings WHERE paymentStatus='Paid'`);

      // ── INFLUENCER BOOKINGS ───────────────────────────────────────────────
      const influencerBookings = await safeCount(`SELECT COUNT(*) FROM influencer_bookings`);
      const influencerRevenue  = await safeSum(`SELECT COALESCE(SUM(amount),0) FROM influencer_bookings WHERE paymentStatus='Paid'`);

      // ── TOTALS ────────────────────────────────────────────────────────────
      const totalRevenue  = orderRevenue + hoardingRevenue + radioRevenue + influencerRevenue;
      const totalBookings = hoardingBookings + radioBookings + influencerBookings;

      // ── ORDERS LAST 6 MONTHS ──────────────────────────────────────────────
      const ordersTimeline = await safeRows(`
        SELECT DATE_FORMAT(created_at,'%b %Y') AS month,
               COUNT(*) AS orders,
               COALESCE(SUM(total_amount),0) AS revenue
        FROM orders
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at,'%b %Y'), YEAR(created_at), MONTH(created_at)
        ORDER BY YEAR(created_at), MONTH(created_at)
      `);

      // ── BOOKINGS LAST 6 MONTHS ────────────────────────────────────────────
      const bookingsTimeline = await safeRows(`
        SELECT DATE_FORMAT(created_at,'%b %Y') AS month, COUNT(*) AS cnt
        FROM bookings
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at,'%b %Y'), YEAR(created_at), MONTH(created_at)
        ORDER BY YEAR(created_at), MONTH(created_at)
      `);

      // ── CUSTOMERS LAST 6 MONTHS ───────────────────────────────────────────
      const customersTimeline = await safeRows(`
        SELECT DATE_FORMAT(created_at,'%b %Y') AS month, COUNT(*) AS cnt
        FROM customers
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at,'%b %Y'), YEAR(created_at), MONTH(created_at)
        ORDER BY YEAR(created_at), MONTH(created_at)
      `);

      // ── ORDER STATUS BREAKDOWN ────────────────────────────────────────────
      const rawStatus = await safeRows(`SELECT order_status, COUNT(*) AS cnt FROM orders GROUP BY order_status`);
      const statusLabels = { 0: 'Pending', 1: 'Processing', 2: 'Shipped', 3: 'Delivered', 4: 'Cancelled' };
      const orderStatusBreakdown = rawStatus.map(r => ({
        status: statusLabels[r.order_status] || ('Status ' + r.order_status),
        cnt: r.cnt
      }));

      // ── RECENT ORDERS ─────────────────────────────────────────────────────
      const recentOrders = await safeRows(`
        SELECT o.id, o.total_amount AS totalAmount, o.order_status AS status,
               o.created_at, o.customer_name AS customerName, o.customer_email AS customerEmail
        FROM orders o
        ORDER BY o.created_at DESC LIMIT 8
      `);

      // Map numeric status to label for display
      recentOrders.forEach(o => {
        o.status = statusLabels[o.status] || ('Status ' + o.status);
      });

      // ── RECENT HOARDING BOOKINGS ──────────────────────────────────────────
      const recentHoardingBookings = await safeRows(`
        SELECT b.id, b.amount, b.paymentStatus, b.booking_status, b.created_at,
               h.name AS hoardingName, b.name AS customerName
        FROM bookings b
        LEFT JOIN hoardings h ON b.hoardingId = h.id
        ORDER BY b.created_at DESC LIMIT 5
      `);

      // ── RECENT RADIO BOOKINGS ─────────────────────────────────────────────
      const recentRadioBookings = await safeRows(`
        SELECT rb.id, rb.amount, rb.paymentStatus, rb.created_at,
               ra.name AS radioAdName, rb.name AS customerName
        FROM radio_ad_bookings rb
        LEFT JOIN radio_ads ra ON rb.radioAdId = ra.id
        ORDER BY rb.created_at DESC LIMIT 5
      `);

      // ── RECENT INFLUENCER BOOKINGS ────────────────────────────────────────
      const recentInfluencerBookings = await safeRows(`
        SELECT ib.id, ib.amount, ib.paymentStatus, ib.created_at,
               inf.name AS influencerName, ib.name AS customerName
        FROM influencer_bookings ib
        LEFT JOIN influencers inf ON ib.influencerId = inf.id
        ORDER BY ib.created_at DESC LIMIT 5
      `);

      return {
        status: 'success',
        data: [{
          customers, products, activeProducts,
          hoardings, radioAds, influencers,
          totalOrders, pendingOrders, completedOrders, orderRevenue,
          hoardingBookings, hoardingRevenue, pendingBookings,
          radioBookings, radioRevenue,
          influencerBookings, influencerRevenue,
          totalRevenue, totalBookings,
          ordersTimeline, bookingsTimeline, customersTimeline,
          orderStatusBreakdown,
          recentOrders, recentHoardingBookings, recentRadioBookings, recentInfluencerBookings,
        }]
      };
    } catch (err) {
      console.error('Dashboard model error:', err);
      throw err;
    }
  },
};

module.exports = Dashboard;
