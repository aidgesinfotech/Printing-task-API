const Designs = require('../models/designStudioDesignsModel');
const Files = require('../models/filesModel');
const {
  parseIntSafe,
  requireCustomerId,
  assertCustomerIdMatch
} = require('../utils/designStudioAuth');

function parseSourceContext(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatDesignRow(d) {
  let elements = [];
  let pages = null;
  try {
    elements = JSON.parse(d.elementsJson || '[]');
  } catch {
    elements = [];
  }
  try {
    pages = d.pages_json ? JSON.parse(d.pages_json) : null;
  } catch {
    pages = null;
  }
  const firstPage = Array.isArray(pages) && pages.length ? pages[0] : null;
  const sourceContext = parseSourceContext(d.source_context_json);

  return {
    id: d.id,
    customerId: d.customerId,
    name: d.name,
    categoryId: d.categoryId,
    studioMode: d.studio_mode || 'image',
    widthPx: d.widthPx,
    heightPx: d.heightPx,
    bleedPx: d.bleedPx,
    safeMarginPx: d.safeMarginPx,
    backgroundColor: d.backgroundColor,
    backgroundImage: d.backgroundImage,
    previewImage: d.backgroundImage,
    elements: firstPage?.elements?.length ? firstPage.elements : elements,
    pages,
    version: d.version,
    isBooked: !!d.is_booked,
    bookedAt: d.booked_at,
    bookedOrderId: d.booked_order_id,
    sourceProductId: d.source_product_id || null,
    sourceProductImage: d.source_product_image || null,
    sourceContext,
    updatedAt: d.updated_at,
    createdAt: d.created_at
  };
}

// Get list of designs with pagination
exports.getDesigns = async (req, res) => {
  try {
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

    const page = parseIntSafe(req.query.page) || 1;
    const limit = parseIntSafe(req.query.limit) || 20;
    const search = req.query.search || undefined;
    const categoryId = parseIntSafe(req.query.categoryId) || undefined;

    const result = await Designs.listByCustomer(customerIdNum, {
      page,
      limit,
      search,
      categoryId,
      mediaType: req.query.mediaType || undefined
    });

    const formattedData = result.data.map((d) => formatDesignRow(d));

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
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

    const {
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
      version: version !== undefined ? parseIntSafe(version) : 1,
      studioMode: req.body.studioMode || 'image',
      sourceProductId:
        req.body.sourceProductId !== undefined ? parseIntSafe(req.body.sourceProductId) : null,
      sourceProductImage: req.body.sourceProductImage ?? null,
      sourceContext: req.body.sourceContext ?? null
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
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const {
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
      version: version !== undefined ? parseIntSafe(version) : undefined,
      sourceProductId:
        req.body.sourceProductId !== undefined ? parseIntSafe(req.body.sourceProductId) : undefined,
      sourceProductImage:
        req.body.sourceProductImage !== undefined ? req.body.sourceProductImage : undefined,
      sourceContext: req.body.sourceContext !== undefined ? req.body.sourceContext : undefined
    });

    if (result.booked) {
      return res.status(403).json({
        status: 'error',
        code: 'DESIGN_BOOKED',
        message: 'This design is booked and cannot be edited.'
      });
    }

    if (!result.affectedRows) {
      return res.status(404).json({
        status: 'error',
        code: 'DESIGN_NOT_FOUND',
        message: 'Design not found or access denied'
      });
    }

    return res.json({ status: 'success', message: 'Design saved' });
  } catch (err) {
    console.error('updateDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getDesign = async (req, res) => {
  try {
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const design = await Designs.getById(id, customerIdNum);
    if (!design) {
      return res.status(404).json({
        status: 'error',
        code: 'DESIGN_NOT_FOUND',
        message: 'Design not found or access denied'
      });
    }

    return res.json({
      status: 'success',
      data: formatDesignRow(design)
    });
  } catch (err) {
    console.error('getDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.deleteDesign = async (req, res) => {
  try {
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

    const id = parseIntSafe(req.params.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Invalid id' });
    }

    const result = await Designs.deleteById(id, customerIdNum);

    if (result.booked) {
      return res.status(403).json({
        status: 'error',
        code: 'DESIGN_BOOKED',
        message: 'Booked designs cannot be deleted.'
      });
    }

    if (!result.affectedRows) {
      return res.status(404).json({
        status: 'error',
        code: 'DESIGN_NOT_FOUND',
        message: 'Design not found or access denied'
      });
    }

    return res.json({ status: 'success', message: 'Design deleted successfully' });
  } catch (err) {
    console.error('deleteDesign error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
};

exports.getUploads = async (req, res) => {
  try {
    const customerIdNum = requireCustomerId(req, res);
    if (!customerIdNum) return;
    if (!assertCustomerIdMatch(req, res, customerIdNum)) return;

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
