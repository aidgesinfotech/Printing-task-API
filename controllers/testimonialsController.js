const db = require('../config/db');

async function ensureTable() {
    try {
        await db.query(`
            CREATE TABLE IF NOT EXISTS testimonials (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                designation VARCHAR(255),
                company VARCHAR(255),
                avatar VARCHAR(500),
                review TEXT NOT NULL,
                rating TINYINT DEFAULT 5,
                isActive TINYINT(1) DEFAULT 1,
                sortOrder INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
    } catch(e) {}
}

exports.getAll = async (req, res) => {
    try {
        await ensureTable();
        const { page = 1, limit = 20, search = '' } = req.query;
        const offset = (page - 1) * limit;
        let q = 'SELECT * FROM testimonials WHERE 1=1';
        const p = [];
        if (search) { q += ' AND (name LIKE ? OR review LIKE ? OR company LIKE ?)'; p.push(`%${search}%`, `%${search}%`, `%${search}%`); }
        q += ' ORDER BY sortOrder ASC, created_at DESC LIMIT ? OFFSET ?';
        p.push(parseInt(limit), offset);
        const [rows] = await db.query(q, p);
        const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM testimonials');
        res.json({ status: 'success', data: rows, pagination: { page: parseInt(page), limit: parseInt(limit), total } });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getActive = async (req, res) => {
    try {
        await ensureTable();
        const [rows] = await db.query('SELECT * FROM testimonials WHERE isActive=1 ORDER BY sortOrder ASC, created_at DESC');
        res.json({ status: 'success', data: rows });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getById = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM testimonials WHERE id=?', [req.params.id]);
        if (!rows.length) return res.status(404).json({ error: 'Not found' });
        res.json({ status: 'success', data: rows[0] });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.create = async (req, res) => {
    try {
        await ensureTable();
        const { name, designation, company, avatar, review, rating = 5, isActive = 1, sortOrder = 0 } = req.body;
        if (!name || !review) return res.status(400).json({ error: 'name and review are required' });
        const [r] = await db.query(
            'INSERT INTO testimonials (name, designation, company, avatar, review, rating, isActive, sortOrder) VALUES (?,?,?,?,?,?,?,?)',
            [name, designation || null, company || null, avatar || null, review, rating, isActive, sortOrder]
        );
        res.status(201).json({ status: 'success', data: { id: r.insertId } });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.update = async (req, res) => {
    try {
        const { name, designation, company, avatar, review, rating, isActive, sortOrder } = req.body;
        const fields = [], vals = [];
        if (name !== undefined)        { fields.push('name=?');        vals.push(name); }
        if (designation !== undefined) { fields.push('designation=?'); vals.push(designation); }
        if (company !== undefined)     { fields.push('company=?');     vals.push(company); }
        if (avatar !== undefined)      { fields.push('avatar=?');      vals.push(avatar); }
        if (review !== undefined)      { fields.push('review=?');      vals.push(review); }
        if (rating !== undefined)      { fields.push('rating=?');      vals.push(rating); }
        if (isActive !== undefined)    { fields.push('isActive=?');    vals.push(isActive); }
        if (sortOrder !== undefined)   { fields.push('sortOrder=?');   vals.push(sortOrder); }
        if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
        vals.push(req.params.id);
        await db.query(`UPDATE testimonials SET ${fields.join(',')} WHERE id=?`, vals);
        res.json({ status: 'success', message: 'Updated' });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.remove = async (req, res) => {
    try {
        await db.query('DELETE FROM testimonials WHERE id=?', [req.params.id]);
        res.json({ status: 'success', message: 'Deleted' });
    } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateStatus = async (req, res) => {
    try {
        const { isActive } = req.body;
        await db.query('UPDATE testimonials SET isActive=? WHERE id=?', [isActive, req.params.id]);
        res.json({ status: 'success', message: 'Status updated' });
    } catch(e) { res.status(500).json({ error: e.message }); }
};
