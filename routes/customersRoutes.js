const express = require('express');
const router = express.Router();
const customersController = require('../controllers/customersController');
const { auth } = require('../middlewares/auth');

// Customer public routes
router.post('/login', customersController.customerLogin);
router.post('/register', customersController.customerRegister);
router.get('/exists', customersController.checkExists);

// Customer protected routes (requires authentication)
router.post('/change-password', auth, customersController.changePassword);

// ── Corporate routes (customer auth) ──────────────────────────────────────
router.post('/corporate/request-upgrade', auth, customersController.requestCorporateUpgrade);
router.get('/corporate/profile', auth, customersController.getCorporateProfile);
router.get('/corporate/gst-report', auth, customersController.getGSTReport);
router.get('/corporate/b2b-price/:productId', auth, customersController.getB2BPrice);

// Admin protected routes
router.post('/', auth, customersController.createCustomer);
router.get('/', auth, customersController.getAllCustomers);
router.get('/paginated', auth, customersController.getAllCustomersByPage);
router.get('/:id', auth, customersController.getCustomerById);
router.put('/:id', auth, customersController.updateCustomer);
router.put('/:id/corporate', auth, customersController.adminUpdateCorporate);
router.delete('/:id', auth, customersController.deleteCustomer);

module.exports = router;
