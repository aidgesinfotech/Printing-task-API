const db = require('../config/db');

// Helper: calculate per-day price based on slabs
function getPricePerDay(pricingSlabs, totalDays, basePrice) {
    if (!pricingSlabs || !Array.isArray(pricingSlabs) || pricingSlabs.length === 0) {
        return Number(basePrice) || 0;
    }
    // Sort slabs by minDays ascending
    const sorted = [...pricingSlabs].sort((a, b) => a.minDays - b.minDays);
    let matched = sorted[0];
    for (const slab of sorted) {
        const min = Number(slab.minDays);
        const max = slab.maxDays ? Number(slab.maxDays) : Infinity;
        if (totalDays >= min && totalDays <= max) {
            matched = slab;
            break;
        }
    }
    return Number(matched?.pricePerDay) || Number(basePrice) || 0;
}

// Get unique cities from hoardings
exports.getHoardingCities = async (req, res) => {
    try {
        const [cities] = await db.query(
            `SELECT DISTINCT city FROM hoardings WHERE city IS NOT NULL AND city != '' ORDER BY city ASC`
        );
        res.status(200).json({
            status: 'success',
            data: cities.map(row => row.city)
        });
    } catch (err) {
        console.error('Error fetching hoarding cities:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get all hoardings with pagination and search
exports.getAllHoardings = async (req, res) => {
    try {
        const { search, page = 1, limit = 10, startDate, endDate, city } = req.query;
        const offset = (page - 1) * limit;

        let query = 'SELECT * FROM hoardings WHERE 1=1';
        const params = [];

        if (search) {
            query += ' AND (name LIKE ? OR code LIKE ? OR location LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (city) {
            query += ' AND city = ?';
            params.push(city);
        }

        // Date range filtering for availability
        if (startDate && endDate) {
            query += ` AND id NOT IN (
                SELECT hoardingId FROM bookings
                WHERE (startDate <= ? AND endDate >= ?)
            )`;
            params.push(endDate, startDate);
        }

        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), offset);

        const [hoardings] = await db.query(query, params);

        // Get count for pagination
        let countQuery = 'SELECT COUNT(*) as total FROM hoardings WHERE 1=1';
        const countParams = [];
        if (search) {
            countQuery += ' AND (name LIKE ? OR code LIKE ? OR location LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (city) {
            countQuery += ' AND city = ?';
            countParams.push(city);
        }
        if (startDate && endDate) {
            countQuery += ` AND id NOT IN (
                SELECT hoardingId FROM bookings
                WHERE (startDate <= ? AND endDate >= ?)
            )`;
            countParams.push(endDate, startDate);
        }
        const [count] = await db.query(countQuery, countParams);

        res.status(200).json({
            status: 'success',
            data: hoardings,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count[0].total,
                totalPages: Math.ceil(count[0].total / limit)
            }
        });
    } catch (err) {
        console.error('Error fetching hoardings:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get hoarding by ID
exports.getHordingById = async (req, res) => {
    try {
        const { id } = req.params;
        const [hoarding] = await db.query('SELECT * FROM hoardings WHERE id = ?', [id]);

        if (hoarding.length === 0) {
            return res.status(404).json({ error: 'Hording not found' });
        }

        // Parse JSON fields
        if (hoarding[0].benefits) {
            hoarding[0].benefits = JSON.parse(hoarding[0].benefits);
        }
        if (hoarding[0].services) {
            hoarding[0].services = JSON.parse(hoarding[0].services);
        }
        if (hoarding[0].gallery) {
            try { hoarding[0].gallery = JSON.parse(hoarding[0].gallery); } catch { hoarding[0].gallery = []; }
        } else {
            hoarding[0].gallery = [];
        }

        res.status(200).json({
            status: 'success',
            data: hoarding[0]
        });
    } catch (err) {
        console.error('Error fetching hording:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Calculate price for given hoarding + days (used by customer frontend)
exports.calculateHoardingPrice = async (req, res) => {
    try {
        const { id } = req.params;
        const { totalDays, selectedExtras } = req.body;

        const [rows] = await db.query('SELECT price, pricing_slabs, extra_option_groups FROM hoardings WHERE id = ?', [id]);
        if (!rows.length) return res.status(404).json({ error: 'Hoarding not found' });

        const hoarding = rows[0];
        const slabs = hoarding.pricing_slabs ? JSON.parse(hoarding.pricing_slabs) : [];
        const days = Number(totalDays) || 0;

        const pricePerDay = getPricePerDay(slabs, days, hoarding.price);
        const baseAmount = pricePerDay * days;

        // Calculate extras
        let extrasAmount = 0;
        const extrasBreakdown = [];
        if (selectedExtras && Array.isArray(selectedExtras)) {
            for (const extra of selectedExtras) {
                const price = Number(extra.price) || 0;
                extrasAmount += price;
                extrasBreakdown.push({ name: extra.name, price });
            }
        }

        res.status(200).json({
            status: 'success',
            data: {
                pricePerDay,
                totalDays: days,
                baseAmount,
                extrasAmount,
                extrasBreakdown,
                totalAmount: baseAmount + extrasAmount
            }
        });
    } catch (err) {
        console.error('Error calculating price:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Create new hording
exports.createHording = async (req, res) => {
    try {
        const {
            thumbnail, name, description, code, price,
            state, city, location, size, facing, type,
            visibility, dailyfootfall, nearby, company,
            benefits, services, minDays, pricingSlabs, extraOptionGroups,
            gallery, googleLocation, mrp
        } = req.body;

        if (!name || !code) {
            return res.status(400).json({ error: 'Name and code are required' });
        }

        const [result] = await db.query(
            `INSERT INTO hoardings (
                thumbnail, name, description, code, price, mrp,
                state, city, location, size, facing, type,
                visibility, dailyfootfall, nearby, company,
                benefits, services, min_days, pricing_slabs, extra_option_groups,
                gallery, google_location
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                thumbnail, name, description, code, price, mrp || null,
                state, city, location, size, facing, type,
                visibility, dailyfootfall, nearby, company,
                JSON.stringify(benefits || []), JSON.stringify(services || []),
                minDays || 3,
                pricingSlabs ? JSON.stringify(pricingSlabs) : null,
                extraOptionGroups ? JSON.stringify(extraOptionGroups) : null,
                gallery ? JSON.stringify(gallery) : null,
                googleLocation || null
            ]
        );

        res.status(201).json({
            status: 'success',
            message: 'Hording created successfully',
            data: { id: result.insertId }
        });
    } catch (err) {
        console.error('Error creating hording:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update hording
exports.updateHording = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            thumbnail, name, description, code, price,
            state, city, location, size, facing, type,
            visibility, dailyfootfall, nearby, company,
            benefits, services, minDays, pricingSlabs, extraOptionGroups,
            gallery, googleLocation, mrp
        } = req.body;

        const [result] = await db.query(
            `UPDATE hoardings SET
                thumbnail = ?, name = ?, description = ?, code = ?, price = ?, mrp = ?,
                state = ?, city = ?, location = ?, size = ?, facing = ?, type = ?,
                visibility = ?, dailyfootfall = ?, nearby = ?, company = ?,
                benefits = ?, services = ?, min_days = ?,
                pricing_slabs = ?, extra_option_groups = ?,
                gallery = ?, google_location = ?
            WHERE id = ?`,
            [
                thumbnail, name, description, code, price, mrp || null,
                state, city, location, size, facing, type,
                visibility, dailyfootfall, nearby, company,
                JSON.stringify(benefits || []), JSON.stringify(services || []),
                minDays || 3,
                pricingSlabs ? JSON.stringify(pricingSlabs) : null,
                extraOptionGroups ? JSON.stringify(extraOptionGroups) : null,
                gallery ? JSON.stringify(gallery) : null,
                googleLocation || null,
                id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Hording not found' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Hording updated successfully'
        });
    } catch (err) {
        console.error('Error updating hording:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Delete hording
exports.deleteHording = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query('DELETE FROM hoardings WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Hording not found' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Hording deleted successfully'
        });
    } catch (err) {
        console.error('Error deleting hording:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
