require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');

// ── DB init guard (runs once per cold start on Vercel) ──────────────────────
let dbInitialized = false;
let dbInitPromise = null;

async function ensureDbInitialized() {
  if (dbInitialized) return;
  if (dbInitPromise) return dbInitPromise;
  const initializeDatabase = require('./config/initDb');
  dbInitPromise = initializeDatabase()
    .then(() => { dbInitialized = true; dbInitPromise = null; })
    .catch((err) => { dbInitPromise = null; console.error('DB init error:', err); });
  return dbInitPromise;
}

const fileuploadRoutes = require("./routes/fileuploadRoutes");
const customerUploadsRoutes = require('./routes/customerUploadsRoutes');

const usersRoutes = require('./routes/usersRoutes');
const superadminUsersRoutes = require('./routes/superadminUsersRoutes');
const rolesRoutes = require('./routes/rolesRoutes');
const permissionsRoutes = require('./routes/permissionsRoutes');
const pagesRoutes = require('./routes/pagesRoutes');
const pagescategoryRoutes = require('./routes/pagescategoryRoutes');
const siteconfigRoutes = require('./routes/siteconfigRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const brandsRoutes = require('./routes/brandsRoutes');
const brandingRoutes = require('./routes/brandingRoutes');
const brandUsersRoutes = require('./routes/brandUsersRoutes');
const pageCategoriesRoutes = require('./routes/pageCategoriesRoutes');
const cmsPagesRoutes = require('./routes/cmsPagesRoutes');
const brandRolesRoutes = require('./routes/brandRolesRoutes');
const brandPermissionsRoutes = require('./routes/brandPermissionsRoutes');
const brandConfigRoutes = require('./routes/brandConfigRoutes');
const customersRoutes = require('./routes/customersRoutes');
const customerAddressesRoutes = require('./routes/customerAddressesRoutes');
const vendorsRoutes = require('./routes/vendorsRoutes');
const productsRoutes = require('./routes/productsRoutes');
const contactLeadsRoutes = require('./routes/contactLeadsRoutes');
const productCategoriesRoutes = require('./routes/productCategoriesRoutes');
const productTypesRoutes = require('./routes/productTypesRoutes');
const bannersRoutes = require('./routes/bannersRoutes');
const aboutUsRoutes = require('./routes/aboutUsRoutes');
const designStudioDesignsRoutes = require('./routes/designStudioDesignsRoutes');
const designStudioTemplatesRoutes = require('./routes/designStudioTemplatesRoutes');
const designStudioExportRoutes = require('./routes/designStudioExportRoutes');
const hordingCategoriesRoutes = require('./routes/hordingCategoriesRoutes');
const hoardingsRoutes = require('./routes/hoardingsRoutes');
const bookingsRoutes = require('./routes/bookingsRoutes');
const paymentSettingsRoutes = require('./routes/paymentSettingsRoutes');
const ordersRoutes = require('./routes/ordersRoutes');
const walletRoutes = require('./routes/walletRoutes');
const complaintsRoutes = require('./routes/complaintsRoutes');
const productReviewsRoutes = require('./routes/productReviewsRoutes');
const categoryHierarchyRoutes = require('./routes/categoryHierarchyRoutes');
const radioAdsRoutes = require('./routes/radioAdsRoutes');
const influencersRoutes = require('./routes/influencersRoutes');
const razorpayRoutes = require('./routes/razorpayRoutes');
const testimonialsRoutes = require('./routes/testimonialsRoutes');
const couponsRoutes = require('./routes/couponsRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', true);

const corsOptions = {
  // `origin: '*'` is invalid together with `credentials: true` in browsers
  origin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
    : true,
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.use(bodyParser.json({ limit: '50mb' }));

// Health check — no DB wait (fast probe for dev / monitoring)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'API is running',
    port: PORT,
    dbInitialized
  });
});

// ── Ensure DB is initialized on every request (Vercel serverless safe) ──────
app.use(async (req, res, next) => {
  try {
    await ensureDbInitialized();
    next();
  } catch (err) {
    console.error('DB init middleware error:', err);
    next(); // Don't block requests even if init fails
  }
});

app.use("/api/file", fileuploadRoutes);
app.use('/api/customer-uploads', customerUploadsRoutes);

app.use('/api/superadmin', superadminUsersRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/pages', pagesRoutes);
app.use('/api/pagescategory', pagescategoryRoutes);
app.use('/api/siteconfig', siteconfigRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/brands', brandsRoutes);
app.use('/api/branding', brandingRoutes);
app.use('/api/brand-users', brandUsersRoutes);
app.use('/api/cms/page-categories', pageCategoriesRoutes);
app.use('/api/cms/pages', cmsPagesRoutes);
app.use('/api/brand-roles', brandRolesRoutes);
app.use('/api/brand-permissions', brandPermissionsRoutes);
app.use('/api/brand-config', brandConfigRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/customer-addresses', customerAddressesRoutes);
app.use('/api/vendors', vendorsRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/contact-leads', contactLeadsRoutes);
app.use('/api/product-categories', productCategoriesRoutes);
app.use('/api/product-types', productTypesRoutes);
app.use('/api/banners', bannersRoutes);
app.use('/api/about-us', aboutUsRoutes);
app.use('/api/design-studio/designs', designStudioDesignsRoutes);
app.use('/api/design-studio/templates', designStudioTemplatesRoutes);
app.use('/api/design-studio/export', designStudioExportRoutes);
app.use('/api/hording-categories', hordingCategoriesRoutes);
app.use('/api/hoardings', hoardingsRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/payment-settings', paymentSettingsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/complaints', complaintsRoutes);
app.use('/api', productReviewsRoutes);
app.use('/api/categories', categoryHierarchyRoutes);
app.use('/api/radio-ads', radioAdsRoutes);
app.use('/api/influencers', influencersRoutes);
app.use('/api/razorpay', razorpayRoutes);
app.use('/api/testimonials', testimonialsRoutes);
app.use('/api/coupons', couponsRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Export app for Vercel serverless
module.exports = app;

// Start server only if running locally (not on Vercel)
if (require.main === module) {
  const initializeDatabase = require('./config/initDb');

  let server = null;

  function startServer() {
    server = app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\nPort ${PORT} is already in use.`);
        console.error('Run: npm run prestart   (or close the other terminal running the API)\n');
        process.exit(1);
      }
      console.error('Server listen error:', err);
      process.exit(1);
    });

    return server;
  }

  function shutdown(signal) {
    if (!server) return process.exit(0);
    console.log(`\n${signal}: closing server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGUSR2', () => {
    if (server) {
      server.close();
    }
  });

  initializeDatabase()
    .then(() => startServer())
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
