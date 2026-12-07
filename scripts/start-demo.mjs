import { spawnSync } from 'node:child_process';
import process from 'node:process';

function execute(script, overrides = {}) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', script], {
    env: { ...process.env, ...overrides },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

execute('scripts/migrate.ts');
if (process.env.UNI_PRESENTATION_PASSWORD) {
  execute('scripts/seed-presentation.ts', { UNI_LOAD_PRESENTATION: '1' });
}
await import('../server/production.ts');
