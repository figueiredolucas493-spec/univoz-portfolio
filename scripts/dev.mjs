import { spawn } from 'node:child_process';
import process from "node:process";
import console from "node:console";

const args = process.argv.slice(2);
const index = args.indexOf('--port');
const port = index >= 0 ? args[index + 1] : '3000';
const env = { ...process.env, ...(index >= 0 && !process.env.APP_ORIGIN ? { APP_ORIGIN: 'http://localhost:' + port } : {}) };
const children = [
  spawn(process.execPath, ['--env-file-if-exists=.env', '--import', 'tsx', 'server/local.ts'], { env,stdio:'inherit' }),
  spawn(process.execPath, ['./node_modules/vite/bin/vite.js', ...(args.includes('--host') ? [] : ['--host','127.0.0.1']), ...args], { env,stdio:'inherit' }),
];
let closing = false;
function shutdown(code) {
  if (closing) return;
  closing = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
}
for (const child of children) {
  child.on('exit', code => shutdown(code ?? 1));
  child.on('error', error => { console.error(error.message); shutdown(1); });
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
