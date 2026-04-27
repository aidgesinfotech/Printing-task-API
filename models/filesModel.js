const db = require('../config/db');

const files = {
    createFormUpload: async (data) => {
        const sql = 'INSERT INTO files (url, directory, created_at) VALUES (?, ?, NOW())';
        try {
            let results;
            results = await db.execute(sql, [data.url, data.directory]);
            
            let dataJSON = {
                status: 'success',
                data: results
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },
    createCustomerUpload: async (data) => {
        const sql = 'INSERT INTO files (url, directory, customerId, created_at) VALUES (?, ?, ?, NOW())';
        try {
            const results = await db.execute(sql, [data.url, data.directory, data.customerId]);
            return {
                status: 'success',
                data: results
            };
        } catch (err) {
            throw err;
        }
    },
    getFilesByPath: async (path) => {
        try {
            const [results] = await db.execute(`SELECT * FROM files WHERE files.directory = ? ORDER BY created_at DESC`, [path]);
    
            if (results.length === 0) {
                return {
                    status: 'error',
                    message: 'File not found'
                };
            }

            return {
                status: 'success',
                data: results,
                totalCount: results.length
            };
        } catch (err) {
            throw err;
        }
    },
    listCustomerUploads: async (customerId, page = 1, limit = 30) => {
        try {
            const p = Number(page) || 1;
            const l = Math.min(100, Math.max(1, Number(limit) || 30));
            const offset = (p - 1) * l;

            const [rows] = await db.execute(
                'SELECT * FROM files WHERE customerId = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
                [customerId, l, offset]
            );
            const [countRows] = await db.execute(
                'SELECT COUNT(*) AS totalCount FROM files WHERE customerId = ?',
                [customerId]
            );

            return {
                status: 'success',
                data: rows,
                page: p,
                limit: l,
                totalCount: countRows?.[0]?.totalCount ?? 0
            };
        } catch (err) {
            throw err;
        }
    }
}

module.exports = files;