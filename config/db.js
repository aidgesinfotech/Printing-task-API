const path = require('path');
require('dotenv').config({
    path: process.env.DOTENV_CONFIG_PATH || path.join(__dirname, '..', '.env')
});
const mysql = require('mysql2');

const RETRYABLE_DB_ERRORS = new Set([
    'ECONNRESET',
    'PROTOCOL_CONNECTION_LOST',
    'ETIMEDOUT',
    'EPIPE',
    'ECONNREFUSED'
]);

async function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(fn, args, opts = {}) {
    const {
        retries = 3,
        baseDelayMs = 150,
        maxDelayMs = 1500
    } = opts;

    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await fn(...args);
        } catch (err) {
            lastErr = err;
            const code = err?.code;
            const shouldRetry = RETRYABLE_DB_ERRORS.has(code);
            if (!shouldRetry || attempt === retries) {
                throw err;
            }
            const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
            await sleep(delay);
        }
    }
    throw lastErr;
}

// Vercel serverless: small pool. VPS (PM2): larger pool with keep-alive.
const isServerless = !!process.env.VERCEL;
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    enableKeepAlive: !isServerless,
    keepAliveInitialDelay: isServerless ? 0 : 10000,
    connectTimeout: 10000,
    connectionLimit: isServerless ? 1 : Number(process.env.DB_POOL_SIZE || 10),
    queueLimit: 0,
    idleTimeout: isServerless ? 60000 : 300000,
    maxIdle: isServerless ? 0 : 10
});

pool.on('error', (err) => {
    // Pool errors are rare but important for stability diagnostics
    console.error('MySQL Pool Error:', err);
});

// Promisify the pool query method for convenience
const db = pool.promise();

// Wrap execute/query with retry logic so the whole project benefits without refactoring models.
const _execute = db.execute.bind(db);
const _query = db.query.bind(db);

db.execute = async (...args) => withRetry(_execute, args);
db.query = async (...args) => withRetry(_query, args);

// Expose getConnection for transaction support (returns a promise-based connection)
const _getConnection = db.getConnection.bind(db);
db.getConnection = async () => withRetry(_getConnection, []);

module.exports = db;
