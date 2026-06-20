/**
 * Frees PORT from .env before starting API (Windows-friendly).
 */
require('dotenv').config({
    path: process.env.DOTENV_CONFIG_PATH || require('path').join(__dirname, '..', '.env')
});
const { execSync } = require('child_process');

const port = String(process.env.PORT || 3000);

function getPidsOnPort(targetPort) {
  const pids = new Set();
  const suffix = `:${targetPort}`;

  try {
    const out = execSync('netstat -ano', { encoding: 'utf8', windowsHide: true });
    for (const line of out.split('\n')) {
      if (!line.includes('LISTENING')) continue;
      const idx = line.indexOf(suffix);
      if (idx === -1) continue;
      const nextChar = line[idx + suffix.length];
      if (nextChar && !/[\s]/.test(nextChar)) continue;

      const parts = line.trim().split(/\s+/);
      const pid = parseInt(parts[parts.length - 1], 10);
      if (pid > 0) pids.add(pid);
    }
  } catch {
    return [];
  }
  return [...pids];
}

const myPid = process.pid;
const pids = getPidsOnPort(port).filter((pid) => pid !== myPid);

if (!pids.length) {
  console.log(`Port ${port} is free`);
  process.exit(0);
}

for (const pid of pids) {
  try {
    execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore', windowsHide: true });
    console.log(`Freed port ${port} (stopped PID ${pid})`);
  } catch {
    console.warn(`Could not stop PID ${pid} on port ${port}`);
  }
}

process.exit(0);
