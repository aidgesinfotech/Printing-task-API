const express = require('express');
const router = express.Router();
const pageCategoriesController = require('../controllers/pageCategoriesController');
const { auth } = require('../middlewares/auth');
router.get('/', auth, pageCategoriesController.getAllPageCategories);
router.get('/:id', auth, pageCategoriesController.getPageCategoryById);
router.post('/', auth, pageCategoriesController.createPageCategory);
router.put('/:id', auth, pageCategoriesController.updatePageCategory);
router.delete('/:id', auth, pageCategoriesController.deletePageCategory);

module.exports = router;
