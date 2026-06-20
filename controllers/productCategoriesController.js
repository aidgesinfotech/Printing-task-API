const db = require('../config/db');

// Get all product categories with pagination and search
exports.getAllCategories = async (req, res) => {
    try {
        const { search, page = 1, limit = 1000, isActive, mediaType } = req.query;
        const offset = (page - 1) * limit;

        let query = 'SELECT * FROM product_categories WHERE 1=1';
        const params = [];

        if (search) {
            query += ' AND name LIKE ?';
            params.push(`%${search}%`);
        }

        if (isActive !== undefined) {
            query += ' AND isActive = ?';
            params.push(parseInt(isActive));
        }

        if (mediaType && ['image', 'video', 'audio'].includes(String(mediaType))) {
            query += ' AND media_type = ?';
            params.push(String(mediaType));
        }

        query += ' ORDER BY sortOrder ASC, created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), offset);

        const [categories] = await db.query(query, params);

        // Convert snake_case to camelCase for frontend
        const formattedCategories = categories.map(cat => ({
            id: cat.id,
            name: cat.name,
            mediaType: cat.media_type || 'image',
            image: cat.image,
            heightPx: cat.height_px,
            widthPx: cat.width_px,
            bleedPx: cat.bleed_px,
            safeMarginPx: cat.safe_margin_px,
            dpiRequired: cat.dpi_required,
            colorMode: cat.color_mode,
            maxLayers: cat.max_layers,
            minPages: cat.min_pages ?? 1,
            maxPages: cat.max_pages ?? 1,
            isActive: cat.isActive,
            sortOrder: cat.sortOrder,
            created_at: cat.created_at,
            updated_at: cat.updated_at
        }));

        // Get count for pagination
        let countQuery = 'SELECT COUNT(*) as total FROM product_categories WHERE 1=1';
        const countParams = [];
        if (search) {
            countQuery += ' AND name LIKE ?';
            countParams.push(`%${search}%`);
        }
        if (isActive !== undefined) {
            countQuery += ' AND isActive = ?';
            countParams.push(parseInt(isActive));
        }
        if (mediaType && ['image', 'video', 'audio'].includes(String(mediaType))) {
            countQuery += ' AND media_type = ?';
            countParams.push(String(mediaType));
        }
        const [count] = await db.query(countQuery, countParams);

        res.status(200).json({
            status: 'success',
            data: formattedCategories,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count[0].total,
                totalPages: Math.ceil(count[0].total / limit)
            }
        });
    } catch (err) {
        console.error('Error fetching categories:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Get category by ID
exports.getCategoryById = async (req, res) => {
    try {
        const { id } = req.params;
        const [category] = await db.query('SELECT * FROM product_categories WHERE id = ?', [id]);

        if (category.length === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        // Convert snake_case to camelCase
        const formattedCategory = {
            id: category[0].id,
            name: category[0].name,
            mediaType: category[0].media_type || 'image',
            image: category[0].image,
            heightPx: category[0].height_px,
            widthPx: category[0].width_px,
            bleedPx: category[0].bleed_px,
            safeMarginPx: category[0].safe_margin_px,
            dpiRequired: category[0].dpi_required,
            colorMode: category[0].color_mode,
            maxLayers: category[0].max_layers,
            minPages: category[0].min_pages ?? 1,
            maxPages: category[0].max_pages ?? 1,
            isActive: category[0].isActive,
            sortOrder: category[0].sortOrder,
            created_at: category[0].created_at,
            updated_at: category[0].updated_at
        };

        res.status(200).json({
            status: 'success',
            data: formattedCategory
        });
    } catch (err) {
        console.error('Error fetching category:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Create new category
exports.createCategory = async (req, res) => {
    try {
        const {
            name,
            image,
            heightPx = 0,
            widthPx = 0,
            bleedPx = 12,
            safeMarginPx = 20,
            dpiRequired = 300,
            colorMode = 'CMYK',
            maxLayers = 10,
            isActive = 1,
            sortOrder = 0,
            minPages = 1,
            maxPages = 1,
            mediaType = 'image'
        } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }

        if (!widthPx || widthPx < 100 || widthPx > 5000) {
            return res.status(400).json({ error: 'Width must be between 100 and 5000 pixels' });
        }

        if (!heightPx || heightPx < 100 || heightPx > 5000) {
            return res.status(400).json({ error: 'Height must be between 100 and 5000 pixels' });
        }

        const media = ['image', 'video', 'audio'].includes(String(mediaType)) ? String(mediaType) : 'image';

        const [result] = await db.query(
            'INSERT INTO product_categories (name, media_type, image, height_px, width_px, bleed_px, safe_margin_px, dpi_required, color_mode, max_layers, isActive, sortOrder, min_pages, max_pages) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [name, media, image, heightPx, widthPx, bleedPx, safeMarginPx, dpiRequired, colorMode, maxLayers, isActive, sortOrder, minPages, maxPages]
        );

        res.status(201).json({
            status: 'success',
            message: 'Category created successfully',
            data: {
                id: result.insertId,
                name,
                mediaType: media,
                image,
                heightPx,
                widthPx,
                bleedPx,
                safeMarginPx,
                dpiRequired,
                colorMode,
                maxLayers,
                isActive,
                sortOrder
            }
        });
    } catch (err) {
        console.error('Error creating category:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update category
exports.updateCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            name,
            image,
            heightPx,
            widthPx,
            bleedPx,
            safeMarginPx,
            dpiRequired,
            colorMode,
            maxLayers,
            isActive,
            sortOrder,
            mediaType
        } = req.body;

        const updates = [];
        const params = [];

        if (name !== undefined) {
            updates.push('name = ?');
            params.push(name);
        }
        if (mediaType !== undefined && ['image', 'video', 'audio'].includes(String(mediaType))) {
            updates.push('media_type = ?');
            params.push(String(mediaType));
        }
        if (image !== undefined) {
            updates.push('image = ?');
            params.push(image);
        }
        if (heightPx !== undefined) {
            updates.push('height_px = ?');
            params.push(heightPx);
        }
        if (widthPx !== undefined) {
            updates.push('width_px = ?');
            params.push(widthPx);
        }
        if (bleedPx !== undefined) {
            updates.push('bleed_px = ?');
            params.push(bleedPx);
        }
        if (safeMarginPx !== undefined) {
            updates.push('safe_margin_px = ?');
            params.push(safeMarginPx);
        }
        if (dpiRequired !== undefined) {
            updates.push('dpi_required = ?');
            params.push(dpiRequired);
        }
        if (colorMode !== undefined) {
            updates.push('color_mode = ?');
            params.push(colorMode);
        }
        if (maxLayers !== undefined) {
            updates.push('max_layers = ?');
            params.push(maxLayers);
        }
        if (isActive !== undefined) {
            updates.push('isActive = ?');
            params.push(isActive);
        }
        if (sortOrder !== undefined) {
            updates.push('sortOrder = ?');
            params.push(sortOrder);
        }
        if (req.body.minPages !== undefined) {
            updates.push('min_pages = ?');
            params.push(parseInt(req.body.minPages) || 1);
        }
        if (req.body.maxPages !== undefined) {
            updates.push('max_pages = ?');
            params.push(parseInt(req.body.maxPages));
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        params.push(id);
        const [result] = await db.query(
            `UPDATE product_categories SET ${updates.join(', ')} WHERE id = ?`,
            params
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Category updated successfully'
        });
    } catch (err) {
        console.error('Error updating category:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Delete category
exports.deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query('DELETE FROM product_categories WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Category deleted successfully'
        });
    } catch (err) {
        console.error('Error deleting category:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Update category status
exports.updateCategoryStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (isActive === undefined) {
            return res.status(400).json({ error: 'isActive is required' });
        }

        const [result] = await db.query(
            'UPDATE product_categories SET isActive = ? WHERE id = ?',
            [isActive, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.status(200).json({
            status: 'success',
            message: 'Category status updated successfully'
        });
    } catch (err) {
        console.error('Error updating category status:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
