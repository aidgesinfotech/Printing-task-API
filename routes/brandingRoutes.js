const express = require('express');
const router = express.Router();
const brandsController = require('../controllers/brandsController');

// Public branding for single-company deployment (no brand code)
router.get('/', brandsController.getBranding);
router.get('/config', brandsController.getBranding);

module.exports = router;
