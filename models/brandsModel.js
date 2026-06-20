const db = require('../config/db');
const { tableHasColumn } = require('../utils/dbSchema');

const Brands = {
    create: async (data) => {
        const settingsJson = JSON.stringify(data.settings || {});
        const hasBrandCode = await tableHasColumn('brands', 'brandCode');
        const hasIsActive = await tableHasColumn('brands', 'isActive');

        try {
            if (hasBrandCode) {
                const baseCode =
                    (data.brandName || 'company')
                        .toString()
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-+|-+$/g, '') || 'company';
                const [existing] = await db.execute('SELECT brandCode FROM brands WHERE brandCode LIKE ?', [
                    `${baseCode}%`
                ]);
                let brandCode = baseCode;
                if (existing?.length) {
                    let maxSuffix = 1;
                    existing.forEach((row) => {
                        const match = row.brandCode?.match(new RegExp(`^${baseCode}-(\\d+)$`));
                        if (match) {
                            const num = parseInt(match[1], 10);
                            if (num >= maxSuffix) maxSuffix = num + 1;
                        } else if (row.brandCode === baseCode && maxSuffix === 1) {
                            maxSuffix = 2;
                        }
                    });
                    if (maxSuffix > 1) brandCode = `${baseCode}-${maxSuffix}`;
                }
                const sql = `INSERT INTO brands (brandCode, brandName, domain, isActive, settingsJson, created_at, updated_at)
                               VALUES (?, ?, ?, 1, ?, NOW(), NOW())`;
                const [results] = await db.execute(sql, [
                    brandCode,
                    data.brandName || 'Company',
                    data.domain || null,
                    settingsJson
                ]);
                return { status: 'success', data: { insertId: results.insertId, brandCode } };
            }

            const cols = ['brandName'];
            const vals = [data.brandName || 'Company'];
            if (await tableHasColumn('brands', 'domain')) {
                cols.push('domain');
                vals.push(data.domain || null);
            }
            if (hasIsActive) {
                cols.push('isActive');
                vals.push(1);
            }
            if (await tableHasColumn('brands', 'settingsJson')) {
                cols.push('settingsJson');
                vals.push(settingsJson);
            }
            const ph = cols.map(() => '?').join(', ');
            const [results] = await db.execute(
                `INSERT INTO brands (${cols.join(', ')}, created_at, updated_at) VALUES (${ph}, NOW(), NOW())`,
                vals
            );
            return { status: 'success', data: { insertId: results.insertId } };
        } catch (err) {
            throw err;
        }
    },

    getAll: async () => {
        const [results] = await db.execute('SELECT * FROM brands ORDER BY id ASC');
        return { status: 'success', data: results };
    },

    getById: async (id) => {
        const [results] = await db.execute('SELECT * FROM brands WHERE id = ?', [id]);
        return results[0] || null;
    },

    getByCode: async (brandCode) => {
        try {
            if (await tableHasColumn('brands', 'brandCode')) {
                const [results] = await db.execute(
                    'SELECT * FROM brands WHERE brandCode = ? AND (isActive = 1 OR isActive IS NULL) LIMIT 1',
                    [brandCode]
                );
                if (results[0]) return results[0];
            }
            const [rows] = await db.execute('SELECT * FROM brands ORDER BY id ASC LIMIT 1');
            return rows[0] || null;
        } catch (err) {
            throw err;
        }
    },

    update: async (id, data) => {
        const settingsJson = JSON.stringify(data.settings || {});
        const sql = `UPDATE brands
                     SET brandName = ?, mobile = ?, email = ?, primaryColor = ?, whiteLogo = ?, blackLogo = ?, domain = ?, settingsJson = ?, updated_at = NOW()
                     WHERE id = ?`;
        const [results] = await db.execute(sql, [
            data.brandName,
            data.mobile,
            data.email,
            data.primaryColor,
            data.whiteLogo,
            data.blackLogo,
            data.domain || null,
            settingsJson,
            id
        ]);
        return { status: 'success', data: results };
    },

    updateStatus: async (id, isActive) => {
        const [results] = await db.execute('UPDATE brands SET isActive = ?, updated_at = NOW() WHERE id = ?', [
            isActive,
            id
        ]);
        return { status: 'success', data: results };
    },

    delete: async (id) => {
        const [results] = await db.execute('DELETE FROM brands WHERE id = ?', [id]);
        return results;
    }
};

module.exports = Brands;
