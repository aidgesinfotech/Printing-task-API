/**
 * Vercel serverless entry — all HTTP traffic is rewritten here.
 * Express routes stay the same: /health, /api/*
 */
const app = require('../index');

module.exports = app;
