const ftp = require('basic-ftp');
const streamifier = require('streamifier');
const config = require('../config/config');
const Files = require('../models/filesModel');

async function uploadCustomerUpload(req, res) {
    if (!req.file) {
        return res.status(400).json({ message: 'No file provided' });
    }

    const customerIdRaw = req.body.customerId;
    const customerId = parseInt(customerIdRaw, 10);
    if (!Number.isFinite(customerId) || customerId <= 0) {
        return res.status(400).json({ message: 'Invalid customerId' });
    }

    const client = new ftp.Client();
    client.ftp.verbose = true;

    const directoryName = `customers/${customerId}`;
    const timestamp = Date.now();
    const fileExtension = (req.file.originalname || '').split('.').pop() || 'bin';
    const fileName = `${timestamp}.${fileExtension}`;
    const remoteDir = `${config.uploadDir}${directoryName}/`;
    const remotePath = `${remoteDir}${fileName}`;

    try {
        await client.access({
            host: config.ftp.host,
            user: config.ftp.user,
            password: config.ftp.password,
            secure: config.ftp.secure
        });

        await client.ensureDir(remoteDir);

        const fileStream = streamifier.createReadStream(req.file.buffer);
        await client.uploadFrom(fileStream, remotePath);

        const fileUrl = `https://${config.ftp.baseURL}/${directoryName}/${fileName}`;

        const result = await Files.createCustomerUpload({
            url: fileUrl,
            directory: directoryName,
            customerId: customerId
        });

        res.status(200).json({
            message: 'File uploaded successfully',
            file: { url: fileUrl, directory: directoryName },
            fileId: result.data?.[0]?.insertId,
            dbRecord: result
        });
    } catch (err) {
        console.error('Customer Upload Error:', err);
        res.status(500).json({
            message: 'Upload Failed',
            error: err.message
        });
    } finally {
        client.close();
    }
}

async function listCustomerUploads(req, res) {
    const customerIdRaw = req.query.customerId;
    const customerId = parseInt(customerIdRaw, 10);
    if (!Number.isFinite(customerId) || customerId <= 0) {
        return res.status(400).json({ message: 'Invalid customerId' });
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 30;

    try {
        const results = await Files.listCustomerUploads(customerId, page, limit);
        return res.status(200).json(results);
    } catch (err) {
        console.error('Error listing customer uploads:', err);
        return res.status(500).json({ message: 'Internal server error', error: err.message });
    }
}

module.exports = { uploadCustomerUpload, listCustomerUploads };
