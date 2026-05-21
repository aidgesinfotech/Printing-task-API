const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/couponsController');
const { auth } = require('../middlewares/auth');

router.post('/validate', auth, ctrl.validateForCustomer);

router.get('/', auth, ctrl.list);
router.get('/:id', auth, ctrl.getById);
router.post('/', auth, ctrl.create);
router.put('/:id', auth, ctrl.update);
router.delete('/:id', auth, ctrl.remove);

module.exports = router;
