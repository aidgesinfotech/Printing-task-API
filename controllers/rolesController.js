const Roles = require('../models/rolesModel');
const { SuperAdminRoleLockedError } = require('../utils/superAdminRole');

function handleRoleError(err, res) {
  if (err instanceof SuperAdminRoleLockedError || err.name === 'SuperAdminRoleLockedError') {
    return res.status(403).json({ error: err.message });
  }
  console.error('Role error:', err);
  return res.status(500).json({ error: 'Internal server error' });
}

exports.createRole = async (req, res) => {
  try {
    const result = await Roles.create(req.body, req.userDetails);
    res.status(201).json({ message: 'Role created', id: result.data?.insertId });
  } catch (err) {
    handleRoleError(err, res);
  }
};

exports.getAllRoles = async (req, res) => {
  try {
    const results = await Roles.getAll();
    res.status(200).json(results);
  } catch (err) {
    console.error('Error fetching Roles:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.updateRole = async (req, res) => {
  const id = req.params.id;
  try {
    await Roles.update(id, req.body, req.userDetails);
    res.status(200).json({ message: 'Role updated' });
  } catch (err) {
    handleRoleError(err, res);
  }
};

exports.deleteRole = async (req, res) => {
  const id = req.params.id;
  try {
    await Roles.delete(id, req.userDetails);
    res.status(200).json({ message: 'Role deleted' });
  } catch (err) {
    handleRoleError(err, res);
  }
};
