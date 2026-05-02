const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/testimonialsController');
const { auth } = require('../middlewares/auth');

// Public
router.get('/active', ctrl.getActive);

// Admin
router.get('/', auth, ctrl.getAll);
router.get('/:id', auth, ctrl.getById);
router.post('/', auth, ctrl.create);
router.put('/:id', auth, ctrl.update);
router.delete('/:id', auth, ctrl.remove);
router.patch('/:id/status', auth, ctrl.updateStatus);

module.exports = router;
