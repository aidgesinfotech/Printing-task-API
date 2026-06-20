const db = require('../config/db');

const BrandConfig = {
    create: async (data) => {
        const sql = 'INSERT INTO brand_config (brandId, logo, whiteLogo, blackLogo, favicon, primaryColor, twitterURL, youtubeURL, instagramURL, facebookURL, mobile, email, domain, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())';
        try {
            const [results] = await db.execute(sql, [
                data.brandId,
                data.logo || '',
                data.whiteLogo || '',
                data.blackLogo || '',
                data.favicon || '',
                data.primaryColor || '',
                data.twitterURL || '',
                data.youtubeURL || '',
                data.instagramURL || '',
                data.facebookURL || '',
                data.mobile || '',
                data.email || '',
                data.domain || ''
            ]);

            let dataJSON = {
                status: 'success',
                data: results
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    getByBrand: async (brandId) => {
        try {
            const [results] = await db.execute(`SELECT * FROM brand_config WHERE brandId = ?`, [brandId]);
            let dataJSON = {
                status: 'success',
                data: results.length > 0 ? results[0] : null
            };
            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    getDefault: async () => {
        try {
            const [results] = await db.execute(
                `SELECT * FROM brand_config ORDER BY id ASC LIMIT 1`
            );
            return {
                status: 'success',
                data: results.length > 0 ? results[0] : null
            };
        } catch (err) {
            throw err;
        }
    },

    getById: async (id) => {
        try {
            const [results] = await db.execute(`SELECT * FROM brand_config WHERE id = ?`, [id]);
            return results[0] || null;
        } catch (err) {
            throw err;
        }
    },

    update: async (id, data) => {
        const fields = [];
        const params = [];

        if (data.logo !== undefined) {
            fields.push('logo = ?');
            params.push(data.logo);
        }
        if (data.whiteLogo !== undefined) {
            fields.push('whiteLogo = ?');
            params.push(data.whiteLogo);
        }
        if (data.blackLogo !== undefined) {
            fields.push('blackLogo = ?');
            params.push(data.blackLogo);
        }
        if (data.favicon !== undefined) {
            fields.push('favicon = ?');
            params.push(data.favicon);
        }
        if (data.primaryColor !== undefined) {
            fields.push('primaryColor = ?');
            params.push(data.primaryColor);
        }
        if (data.twitterURL !== undefined) {
            fields.push('twitterURL = ?');
            params.push(data.twitterURL);
        }
        if (data.youtubeURL !== undefined) {
            fields.push('youtubeURL = ?');
            params.push(data.youtubeURL);
        }
        if (data.instagramURL !== undefined) {
            fields.push('instagramURL = ?');
            params.push(data.instagramURL);
        }
        if (data.facebookURL !== undefined) {
            fields.push('facebookURL = ?');
            params.push(data.facebookURL);
        }
        if (data.mobile !== undefined) {
            fields.push('mobile = ?');
            params.push(data.mobile);
        }
        if (data.email !== undefined) {
            fields.push('email = ?');
            params.push(data.email);
        }
        if (data.domain !== undefined) {
            fields.push('domain = ?');
            params.push(data.domain);
        }

        if (data.address !== undefined) {
            fields.push('address = ?');
            params.push(data.address);
        }

        if (data.currency_symbol !== undefined) {
            fields.push('currency_symbol = ?');
            params.push(data.currency_symbol);
        }

        if (data.currency !== undefined) {
            fields.push('currency = ?');
            params.push(data.currency);
        }
        if (data.address !== undefined) {
            fields.push('address = ?');
            params.push(data.address);
        }

        if (data.currency_symbol !== undefined) {
            fields.push('currency_symbol = ?');
            params.push(data.currency_symbol);
        }

        if (data.currency !== undefined) {
            fields.push('currency = ?');
            params.push(data.currency);
        }

        // ── Invoice / GST fields ──────────────────────────
        if (data.company_name !== undefined) {
            fields.push('company_name = ?');
            params.push(data.company_name);
        }
        if (data.gst_number !== undefined) {
            fields.push('gst_number = ?');
            params.push(data.gst_number);
        }
        if (data.pan_number !== undefined) {
            fields.push('pan_number = ?');
            params.push(data.pan_number);
        }
        if (data.invoice_prefix !== undefined) {
            fields.push('invoice_prefix = ?');
            params.push(data.invoice_prefix);
        }
        if (data.invoice_terms !== undefined) {
            fields.push('invoice_terms = ?');
            params.push(data.invoice_terms);
        }
        if (data.invoice_footer_note !== undefined) {
            fields.push('invoice_footer_note = ?');
            params.push(data.invoice_footer_note);
        }
        if (data.bank_name !== undefined) {
            fields.push('bank_name = ?');
            params.push(data.bank_name);
        }
        if (data.bank_account_number !== undefined) {
            fields.push('bank_account_number = ?');
            params.push(data.bank_account_number);
        }
        if (data.bank_ifsc !== undefined) {
            fields.push('bank_ifsc = ?');
            params.push(data.bank_ifsc);
        }
        if (data.bank_account_name !== undefined) {
            fields.push('bank_account_name = ?');
            params.push(data.bank_account_name);
        }

        if (fields.length === 0) {
            return { status: 'success', data: { affectedRows: 0 } };
        }

        let sql = `UPDATE brand_config SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`;
        params.push(id);

        try {
            const [results] = await db.execute(sql, params);

            let dataJSON = {
                status: 'success',
                data: results
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    updateByBrand: async (brandId, data) => {
        const fields = [];
        const params = [];

        if (data.logo !== undefined) {
            fields.push('logo = ?');
            params.push(data.logo);
        }
        if (data.whiteLogo !== undefined) {
            fields.push('whiteLogo = ?');
            params.push(data.whiteLogo);
        }
        if (data.blackLogo !== undefined) {
            fields.push('blackLogo = ?');
            params.push(data.blackLogo);
        }
        if (data.favicon !== undefined) {
            fields.push('favicon = ?');
            params.push(data.favicon);
        }
        if (data.primaryColor !== undefined) {
            fields.push('primaryColor = ?');
            params.push(data.primaryColor);
        }
        if (data.twitterURL !== undefined) {
            fields.push('twitterURL = ?');
            params.push(data.twitterURL);
        }
        if (data.youtubeURL !== undefined) {
            fields.push('youtubeURL = ?');
            params.push(data.youtubeURL);
        }
        if (data.instagramURL !== undefined) {
            fields.push('instagramURL = ?');
            params.push(data.instagramURL);
        }
        if (data.facebookURL !== undefined) {
            fields.push('facebookURL = ?');
            params.push(data.facebookURL);
        }
        if (data.mobile !== undefined) {
            fields.push('mobile = ?');
            params.push(data.mobile);
        }
        if (data.email !== undefined) {
            fields.push('email = ?');
            params.push(data.email);
        }
        if (data.domain !== undefined) {
            fields.push('domain = ?');
            params.push(data.domain);
        }

        if (fields.length === 0) {
            return { status: 'success', data: { affectedRows: 0 } };
        }

        let sql = `UPDATE brand_config SET ${fields.join(', ')}, updated_at = NOW() WHERE brandId = ?`;
        params.push(brandId);

        try {
            const [results] = await db.execute(sql, params);

            let dataJSON = {
                status: 'success',
                data: results
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    delete: async (id) => {
        try {
            const [results] = await db.execute('DELETE FROM brand_config WHERE id = ?', [id]);
            return results;
        } catch (err) {
            throw err;
        }
    },
};

module.exports = BrandConfig;
