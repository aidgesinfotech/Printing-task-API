const express = require('express');
const router = express.Router();
const controller = require('../controllers/designStudioDesignsController');

// Get all designs (list with pagination)
router.get('/', controller.getDesigns);

// Create design
router.post('/', controller.createDesign);

// Update design
router.put('/:id', controller.updateDesign);

// Get uploads
router.get('/uploads', controller.getUploads);

// Get design
router.get('/:id', controller.getDesign);

// Delete design
router.delete('/:id', controller.deleteDesign);

module.exports = router;
