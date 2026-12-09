import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:4199';
export default defineConfig({
  testDir:'./tests/browser',
  testMatch:'**/*.spec.ts',
  workers:1,
  timeout:90000,
  reporter:'list',
  use:{
    baseURL,locale:'pt-BR',actionTimeout:8000,viewport:{width:1440,height:1040},screenshot:'only-on-failure',trace:'retain-on-failure',
    launchOptions:{executablePath:process.env.CHROMIUM_PATH || undefined},
  },
  webServer:{
    command:'node scripts/dev.mjs --host 127.0.0.1 --port 4199 --strictPort',
    url:baseURL+'/api/health',
    env:{APP_ORIGIN:baseURL,UNI_PRESENTATION_SHORTCUTS:'1'},
    reuseExistingServer:false,
    timeout:40000,
  },
});
