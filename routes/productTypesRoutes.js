const express = require('express');
const router = express.Router();
const productTypesController = require('../controllers/productTypesController');
const { auth } = require('../middlewares/auth');

// Public route - no auth needed
router.get('/public', productTypesController.getAllProductTypes);

// Admin routes
router.get('/', auth, productTypesController.getAllProductTypes);
router.get('/:id', auth, productTypesController.getProductTypeById);
router.post('/', auth, productTypesController.createProductType);
router.put('/:id', auth, productTypesController.updateProductType);
router.delete('/:id', auth, productTypesController.deleteProductType);
router.patch('/:id/status', auth, productTypesController.updateProductTypeStatus);

module.exports = router;
