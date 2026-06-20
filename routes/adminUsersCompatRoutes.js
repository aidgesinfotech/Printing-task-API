/**
 * Back-compat for ADMIN builds still calling /api/brand-users.
 * Single-company: proxies to unified users table/API.
 */
const express = require('express');
const router = express.Router();
const usersController = require('../controllers/usersController');
const Users = require('../models/usersModel');
const { auth } = require('../middlewares/auth');

router.use(auth);

router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 500;
    const page = parseInt(req.query.page, 10) || 1;
    const searchtxt = req.query.searchTxt || req.query.searchtxt || '';
    const results = await Users.getAllByPage(limit, page, searchtxt);
    return res.status(200).json(results);
  } catch (err) {
    console.error('adminUsersCompat GET:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', (req, res) => usersController.createUser(req, res));

router.put('/:id', (req, res) => usersController.updateUser(req, res));

router.delete('/:id', (req, res) => {
  req.body = { isActive: 0 };
  return usersController.updateUserStatus(req, res);
});

module.exports = router;
