/**
 * Start API with .env (local stage DB).
 * Usage: node scripts/start-env.js [.env] [--nodemon]
 */
const path = require('path');
const { spawn, execSync } = require('child_process');

const args = process.argv.slice(2);
const envName = args.find((a) => a.startsWith('.env')) || '.env';
const useNodemon = args.includes('--nodemon');

const root = path.join(__dirname, '..');
const envPath = path.join(root, envName);

require('dotenv').config({ path: envPath, override: true });
process.env.DOTENV_CONFIG_PATH = envPath;

execSync('node scripts/ensure-port-free.js', { cwd: root, stdio: 'inherit', env: process.env });

const child = spawn(
    useNodemon ? 'npx' : 'node',
    useNodemon ? ['nodemon', 'index.js'] : ['index.js'],
    {
        cwd: root,
        stdio: 'inherit',
        shell: true,
        env: { ...process.env, DOTENV_CONFIG_PATH: envPath }
    }
);

child.on('exit', (code) => process.exit(code ?? 0));
