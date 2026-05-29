const db = require('../config/db');

function normalizeStr(v) {
    if (typeof v !== 'string') return '';
    return v.trim();
}

function applyHoardingsWhere({ search, city, state, location, type, visibility, size, facing, company, code }, params) {
    let where = ' WHERE 1=1';

    if (search) {
        where += ' AND (name LIKE ? OR code LIKE ? OR location LIKE ?)';
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (code) {
        where += ' AND code = ?';
        params.push(code);
    }

    if (state) {
        where += ' AND state = ?';
        params.push(state);
    }
    if (city) {
        where += ' AND city = ?';
        params.push(city);
    }
    if (location) {
        where += ' AND location = ?';
        params.push(location);
    }

    if (type) {
        where += ' AND type = ?';
        params.push(type);
    }
    if (visibility) {
        where += ' AND visibility = ?';
        params.push(visibility);
    }
    if (size) {
        where += ' AND size = ?';
        params.push(size);
    }
    if (facing) {
        where += ' AND facing = ?';
        params.push(facing);
    }
    if (company) {
        where += ' AND company = ?';
        params.push(company);
    }

    return where;
}

async function getDistinctValues(column, whereSql, whereParams) {
    const [rows] = await db.query(
        `SELECT DISTINCT ${column} AS v
         FROM hoardings
         ${whereSql}
           AND ${column} IS NOT NULL AND ${column} != ''
         ORDER BY ${column} ASC`,
        whereParams
    );
    return rows.map(r => r.v);
}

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

// Get filter dropdown options (only values that exist)
// Supports dependent filtering via query: state, city
exports.getHoardingFilterOptions = async (req, res) => {
    try {
        const state = normalizeStr(req.query.state);
        const city = normalizeStr(req.query.city);

        // Use a base where to scope dependent dropdowns (optional)
        const baseParams = [];
        let baseWhere = ' WHERE 1=1';
        if (state) { baseWhere += ' AND state = ?'; baseParams.push(state); }
        if (city) { baseWhere += ' AND city = ?'; baseParams.push(city); }

        const [states, cities, locations, types, visibilities, sizes, facings, companies] = await Promise.all([
            getDistinctValues('state', ' WHERE 1=1', []),
            getDistinctValues('city', state ? ' WHERE 1=1 AND state = ?' : ' WHERE 1=1', state ? [state] : []),
            getDistinctValues('location', baseWhere, [...baseParams]),
            getDistinctValues('type', baseWhere, [...baseParams]),
            getDistinctValues('visibility', baseWhere, [...baseParams]),
            getDistinctValues('size', baseWhere, [...baseParams]),
            getDistinctValues('facing', baseWhere, [...baseParams]),
            getDistinctValues('company', baseWhere, [...baseParams]),
        ]);

        res.status(200).json({
            status: 'success',
            data: { states, cities, locations, types, visibilities, sizes, facings, companies }
        });
    } catch (err) {
        console.error('Error fetching hoarding filter options:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get all hoardings with pagination and search
exports.getAllHoardings = async (req, res) => {
    try {
        const {
            search,
            page = 1,
            limit = 10,
            startDate,
            endDate,
            city,
            state,
            location,
            type,
            visibility,
            size,
            facing,
            company,
            code
        } = req.query;
        const offset = (page - 1) * limit;

        const whereParams = [];
        const whereSql = applyHoardingsWhere(
            {
                search: normalizeStr(search),
                city: normalizeStr(city),
                state: normalizeStr(state),
                location: normalizeStr(location),
                type: normalizeStr(type),
                visibility: normalizeStr(visibility),
                size: normalizeStr(size),
                facing: normalizeStr(facing),
                company: normalizeStr(company),
                code: normalizeStr(code),
            },
            whereParams
        );

        // Date range filtering for availability
        let availabilitySql = '';
        if (startDate && endDate) {
            availabilitySql = ` AND id NOT IN (
                SELECT hoardingId FROM bookings
                WHERE (startDate <= ? AND endDate >= ?)
            )`;
            whereParams.push(endDate, startDate);
        }

        let query = `SELECT * FROM hoardings${whereSql}${availabilitySql} ORDER BY created_at DESC LIMIT ? OFFSET ?`;
        const params = [...whereParams, parseInt(limit), offset];

        const [hoardings] = await db.query(query, params);

        // Get count for pagination
        const countParams = [];
        const countWhereSql = applyHoardingsWhere(
            {
                search: normalizeStr(search),
                city: normalizeStr(city),
                state: normalizeStr(state),
                location: normalizeStr(location),
                type: normalizeStr(type),
                visibility: normalizeStr(visibility),
                size: normalizeStr(size),
                facing: normalizeStr(facing),
                company: normalizeStr(company),
                code: normalizeStr(code),
            },
            countParams
        );
        let countQuery = `SELECT COUNT(*) as total FROM hoardings${countWhereSql}`;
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
