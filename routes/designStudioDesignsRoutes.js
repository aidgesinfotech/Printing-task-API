const express = require('express');
const router = express.Router();
const controller = require('../controllers/designStudioDesignsController');
const { auth } = require('../middlewares/auth');

router.get('/', auth, controller.getDesigns);
router.post('/', auth, controller.createDesign);
router.put('/:id', auth, controller.updateDesign);
router.get('/uploads', auth, controller.getUploads);
router.get('/:id', auth, controller.getDesign);
router.delete('/:id', auth, controller.deleteDesign);

module.exports = router;
