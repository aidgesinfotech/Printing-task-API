const express = require('express');
const router = express.Router();
const controller = require('../controllers/designStudioExportController');

// Export design to PNG/JPG/PDF using server-side renderer
router.post('/', controller.exportDesign);

module.exports = router;
