const db = require('../config/db');

// Ensure new columns exist
async function ensureBannerColumns() {
    try {
        const [cols] = await db.query(`SHOW COLUMNS FROM banners`);
        const names = cols.map(c => c.Field);
        const alters = [];
        if (!names.includes('title'))       alters.push('ADD COLUMN title VARCHAR(255) NULL AFTER image');
        if (!names.includes('description')) alters.push('ADD COLUMN description TEXT NULL AFTER title');
        if (!names.includes('buttons'))     alters.push('ADD COLUMN buttons JSON NULL AFTER description');
        if (alters.length) await db.query(`ALTER TABLE banners ${alters.join(', ')}`);
    } catch(e) { /* ignore */ }
}

// Parse buttons safely
function parseButtons(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try { return JSON.parse(raw) || []; } catch { return []; }
}

// Get all banners (admin — paginated)
exports.getAllBanners = async (req, res) => {
    try {
        await ensureBannerColumns();
        const { page = 1, limit = 10, search = '' } = req.query;
        const offset = (page - 1) * limit;

        let query = 'SELECT * FROM banners';
        let params = [];
        if (search) { query += ' WHERE (redirectURL LIKE ? OR title LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
        query += ' ORDER BY sortOrder ASC, created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), offset);

        const [banners] = await db.query(query, params);
        banners.forEach(b => { b.buttons = parseButtons(b.buttons); });

        let countQuery = 'SELECT COUNT(*) as total FROM banners';
        let countParams = [];
        if (search) { countQuery += ' WHERE (redirectURL LIKE ? OR title LIKE ?)'; countParams.push(`%${search}%`, `%${search}%`); }
        const [[{ total }]] = await db.query(countQuery, countParams);

        res.json({ status: 'success', data: banners, pagination: { page: parseInt(page), limit: parseInt(limit), total } });
    } catch (err) {
        console.error('Error fetching banners:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get active banners (public — for customer)
exports.getActiveBanners = async (req, res) => {
    try {
        await ensureBannerColumns();
        const [banners] = await db.query('SELECT * FROM banners WHERE isActive = 1 ORDER BY sortOrder ASC, created_at DESC');
        banners.forEach(b => { b.buttons = parseButtons(b.buttons); });
        res.json({ status: 'success', data: banners });
    } catch (err) {
        console.error('Error fetching active banners:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get banner by ID
exports.getBannerById = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM banners WHERE id = ?', [req.params.id]);
        if (!rows.length) return res.status(404).json({ error: 'Banner not found' });
        rows[0].buttons = parseButtons(rows[0].buttons);
        res.json({ status: 'success', data: rows[0] });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Create banner
exports.createBanner = async (req, res) => {
    try {
        await ensureBannerColumns();
        const { image, title, description, buttons, redirectURL, isActive = 1, sortOrder = 0 } = req.body;
        if (!image) return res.status(400).json({ error: 'Image is required' });

        const [result] = await db.query(
            'INSERT INTO banners (image, title, description, buttons, redirectURL, isActive, sortOrder) VALUES (?,?,?,?,?,?,?)',
            [image, title || null, description || null, buttons ? JSON.stringify(buttons) : null, redirectURL || null, isActive, sortOrder]
        );
        res.status(201).json({ status: 'success', message: 'Banner created', data: { id: result.insertId } });
    } catch (err) {
        console.error('Error creating banner:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update banner
exports.updateBanner = async (req, res) => {
    try {
        const { image, title, description, buttons, redirectURL, isActive, sortOrder } = req.body;
        const updates = [], params = [];

        if (image !== undefined)       { updates.push('image=?');       params.push(image); }
        if (title !== undefined)       { updates.push('title=?');       params.push(title || null); }
        if (description !== undefined) { updates.push('description=?'); params.push(description || null); }
        if (buttons !== undefined)     { updates.push('buttons=?');     params.push(buttons ? JSON.stringify(buttons) : null); }
        if (redirectURL !== undefined) { updates.push('redirectURL=?'); params.push(redirectURL || null); }
        if (isActive !== undefined)    { updates.push('isActive=?');    params.push(isActive); }
        if (sortOrder !== undefined)   { updates.push('sortOrder=?');   params.push(sortOrder); }

        if (!updates.length) return res.status(400).json({ error: 'Nothing to update' });
        params.push(req.params.id);

        const [result] = await db.query(`UPDATE banners SET ${updates.join(',')} WHERE id=?`, params);
        if (!result.affectedRows) return res.status(404).json({ error: 'Banner not found' });
        res.json({ status: 'success', message: 'Banner updated' });
    } catch (err) {
        console.error('Error updating banner:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Delete banner
exports.deleteBanner = async (req, res) => {
    try {
        const [result] = await db.query('DELETE FROM banners WHERE id=?', [req.params.id]);
        if (!result.affectedRows) return res.status(404).json({ error: 'Banner not found' });
        res.json({ status: 'success', message: 'Banner deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update banner status
exports.updateBannerStatus = async (req, res) => {
    try {
        const { isActive } = req.body;
        if (isActive === undefined) return res.status(400).json({ error: 'isActive required' });
        await db.query('UPDATE banners SET isActive=? WHERE id=?', [isActive, req.params.id]);
        res.json({ status: 'success', message: 'Status updated' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
};
