const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/categoryHierarchyController');
const { auth } = require('../middlewares/auth');

// Tree view (public for customer, admin uses same)
router.get('/tree', ctrl.getCategoryTree);

// Sub Categories
router.get('/sub-categories', ctrl.getAllSubCategories);
router.get('/sub-categories/:id', ctrl.getSubCategoryById);
router.post('/sub-categories', auth, ctrl.createSubCategory);
router.put('/sub-categories/:id', auth, ctrl.updateSubCategory);
router.delete('/sub-categories/:id', auth, ctrl.deleteSubCategory);

// Sub Category Types
router.get('/sub-category-types', ctrl.getAllSubCategoryTypes);
router.get('/sub-category-types/:id', ctrl.getSubCategoryTypeById);
router.post('/sub-category-types', auth, ctrl.createSubCategoryType);
router.put('/sub-category-types/:id', auth, ctrl.updateSubCategoryType);
router.delete('/sub-category-types/:id', auth, ctrl.deleteSubCategoryType);

// Sub Category Sub Types
router.get('/sub-types', ctrl.getAllSubTypes);
router.get('/sub-types/:id', ctrl.getSubTypeById);
router.post('/sub-types', auth, ctrl.createSubType);
router.put('/sub-types/:id', auth, ctrl.updateSubType);
router.delete('/sub-types/:id', auth, ctrl.deleteSubType);

module.exports = router;
