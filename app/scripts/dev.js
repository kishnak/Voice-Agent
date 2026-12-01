// scripts/dev.js — run the API and the Vite dev server together (no extra deps).
import { spawn } from 'node:child_process';

const procs = [
  { name: 'server', color: '\x1b[32m', cmd: 'node', args: ['--watch', 'server/index.js'] },
  { name: 'web', color: '\x1b[36m', cmd: 'npm', args: ['--prefix', 'web', 'run', 'dev'] },
];

const children = procs.map((p) => {
  const child = spawn(p.cmd, p.args, { shell: process.platform === 'win32' });
  const tag = `${p.color}[${p.name}]\x1b[0m`;
  const pipe = (stream, out) =>
    stream.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => out.write(`${tag} ${l}\n`)));
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    process.stdout.write(`${tag} exited (${code})\n`);
    shutdown();
  });
  return child;
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    try {
      c.kill();
    } catch {
      /* ignore */
    }
  }
  process.exit();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
