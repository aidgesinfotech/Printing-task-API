const Designs = require('../models/designStudioDesignsModel');
const Files = require('../models/filesModel');

function parseIntSafe(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

// Get list of designs with pagination
exports.getDesigns = async (req, res) => {
  try {
    const customerIdNum = parseIntSafe(req.query.customerId);
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid or missing customerId' });
    }

    const page = parseIntSafe(req.query.page) || 1;
    const limit = parseIntSafe(req.query.limit) || 20;
    const search = req.query.search || undefined;
    const categoryId = parseIntSafe(req.query.categoryId) || undefined;

    const result = await Designs.listByCustomer(customerIdNum, {
      page,
      limit,
      search,
      categoryId
    });

    // Format data for response
    const formattedData = result.data.map(d => ({
      id: d.id,
      customerId: d.customerId,
      name: d.name,
      categoryId: d.categoryId,
      widthPx: d.widthPx,
      heightPx: d.heightPx,
      bleedPx: d.bleedPx,
      safeMarginPx: d.safeMarginPx,
      backgroundColor: d.backgroundColor,
      backgroundImage: d.backgroundImage,
      previewImage: d.backgroundImage, // For thumbnail display
      version: d.version,
      updatedAt: d.updated_at,
      createdAt: d.created_at
    }));

    return res.json({
      status: 'success',
      data: formattedData,
      pagination: result.pagination
    });
  } catch (err) {
    console.error('getDesigns error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.createDesign = async (req, res) => {
  try {
    const {
      customerId,
      name,
      categoryId,
      widthPx,
      heightPx,
      bleedPx,
      safeMarginPx,
      backgroundColor,
      backgroundImage,
      elements,
      pages,
      version
    } = req.body || {};

    const customerIdNum = parseIntSafe(customerId);
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid customerId' });
    }

    const w = parseIntSafe(widthPx);
    const h = parseIntSafe(heightPx);
    if (!w || !h || w <= 0 || h <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid widthPx/heightPx' });
    }

    const nm = String(name || '').trim() || 'Untitled Design';

    const result = await Designs.create({
      customerId: customerIdNum,
      name: nm,
      categoryId: categoryId !== undefined ? parseIntSafe(categoryId) : null,
      widthPx: w,
      heightPx: h,
      bleedPx: bleedPx !== undefined ? parseIntSafe(bleedPx) : 12,
      safeMarginPx: safeMarginPx !== undefined ? parseIntSafe(safeMarginPx) : 20,
      backgroundColor: backgroundColor || '#ffffff',
      backgroundImage: backgroundImage ?? null,
      elements: Array.isArray(elements) ? elements : [],
      pages: Array.isArray(pages) ? pages : null,
      version: version !== undefined ? parseIntSafe(version) : 1
    });

    return res.status(201).json({
      status: 'success',
      data: { id: result.insertId }
    });
  } catch (err) {
    console.error('createDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.updateDesign = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const {
      customerId,
      name,
      categoryId,
      widthPx,
      heightPx,
      bleedPx,
      safeMarginPx,
      backgroundColor,
      backgroundImage,
      elements,
      pages,
      version
    } = req.body || {};

    const customerIdNum = parseIntSafe(customerId);
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid customerId' });
    }

    const result = await Designs.updateById(id, customerIdNum, {
      name: name !== undefined ? String(name) : undefined,
      categoryId: categoryId !== undefined ? parseIntSafe(categoryId) : undefined,
      widthPx: widthPx !== undefined ? parseIntSafe(widthPx) : undefined,
      heightPx: heightPx !== undefined ? parseIntSafe(heightPx) : undefined,
      bleedPx: bleedPx !== undefined ? parseIntSafe(bleedPx) : undefined,
      safeMarginPx: safeMarginPx !== undefined ? parseIntSafe(safeMarginPx) : undefined,
      backgroundColor,
      backgroundImage,
      elements: elements !== undefined ? (Array.isArray(elements) ? elements : []) : undefined,
      pages: pages !== undefined ? (Array.isArray(pages) ? pages : null) : undefined,
      version: version !== undefined ? parseIntSafe(version) : undefined
    });

    if (!result.affectedRows) {
      return res.status(404).json({ status: 'error', message: 'Design not found' });
    }

    return res.json({ status: 'success', message: 'Design saved' });
  } catch (err) {
    console.error('updateDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getDesign = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    const customerIdNum = parseIntSafe(req.query.customerId);

    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid customerId' });
    }

    const design = await Designs.getById(id, customerIdNum);
    if (!design) {
      return res.status(404).json({ status: 'error', message: 'Design not found' });
    }

    let elements = [];
    try {
      elements = JSON.parse(design.elementsJson || '[]');
    } catch {
      elements = [];
    }

    let pages = null;
    try {
      pages = design.pages_json ? JSON.parse(design.pages_json) : null;
    } catch {
      pages = null;
    }

    return res.json({
      status: 'success',
      data: {
        id: design.id,
        customerId: design.customerId,
        name: design.name,
        categoryId: design.categoryId,
        widthPx: design.widthPx,
        heightPx: design.heightPx,
        bleedPx: design.bleedPx,
        safeMarginPx: design.safeMarginPx,
        backgroundColor: design.backgroundColor,
        backgroundImage: design.backgroundImage,
        elements,
        pages,
        version: design.version,
        updatedAt: design.updated_at,
        createdAt: design.created_at
      }
    });
  } catch (err) {
    console.error('getDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.deleteDesign = async (req, res) => {
  try {
    const id = parseIntSafe(req.params.id);
    const customerIdNum = parseIntSafe(req.query.customerId) || parseIntSafe(req.body?.customerId);

    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid customerId' });
    }

    const result = await Designs.deleteById(id, customerIdNum);

    if (!result.affectedRows) {
      return res.status(404).json({ status: 'error', message: 'Design not found' });
    }

    return res.json({ status: 'success', message: 'Design deleted successfully' });
  } catch (err) {
    console.error('deleteDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getUploads = async (req, res) => {
  try {
    const customerIdNum = parseIntSafe(req.query.customerId);
    if (!customerIdNum || customerIdNum <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid or missing customerId' });
    }

    const page = parseIntSafe(req.query.page) || 1;
    const limit = parseIntSafe(req.query.limit) || 20;

    const results = await Files.listCustomerUploads(customerIdNum, page, limit);

    return res.json({
      status: 'success',
      data: results.data || [],
      pagination: results.pagination || { total: 0, page, limit, totalPages: 0 }
    });
  } catch (err) {
    console.error('getUploads error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};
