const express = require('express');
const router = express.Router();
const controller = require('../controllers/designStudioTemplatesController');
const { auth } = require('../middlewares/auth');

// Public list for CUSTOMER (no auth)
router.get('/public', controller.listTemplatesPublic);
router.get('/public/:id', controller.getTemplatePublic);

// Admin CRUD (auth required)
router.post('/', auth, controller.createTemplate);
router.get('/', auth, controller.listTemplatesAdmin);
router.get('/:id', auth, controller.getTemplate);
router.put('/:id', auth, controller.updateTemplate);
router.delete('/:id', auth, controller.deleteTemplate);

module.exports = router;
