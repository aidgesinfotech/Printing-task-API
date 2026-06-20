function parseIntSafe(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function requireCustomerId(req, res) {
  if (req.userDetails?.type !== 'Customer') {
    res.status(403).json({
      status: 'error',
      code: 'CUSTOMER_REQUIRED',
      message: 'Customer login required'
    });
    return null;
  }

  const id = parseIntSafe(req.userDetails.data?.id);
  if (!id || id <= 0) {
    res.status(401).json({ status: 'error', message: 'Customer not found in session' });
    return null;
  }

  return id;
}

function assertCustomerIdMatch(req, res, authenticatedId) {
  const queryId = parseIntSafe(req.query.customerId);
  const bodyId = parseIntSafe(req.body?.customerId);
  const sent = queryId || bodyId;

  if (sent && sent !== authenticatedId) {
    res.status(403).json({
      status: 'error',
      code: 'DESIGN_ACCESS_DENIED',
      message: 'You can only access your own designs'
    });
    return false;
  }

  return true;
}

module.exports = {
  parseIntSafe,
  requireCustomerId,
  assertCustomerIdMatch
};
