const express = require('express');
const multer = require('multer');
const { uploadCustomerUpload, listCustomerUploads } = require('../controllers/customerUploadsController');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post('/upload', upload.single('file'), uploadCustomerUpload);
router.get('/', listCustomerUploads);

module.exports = router;
