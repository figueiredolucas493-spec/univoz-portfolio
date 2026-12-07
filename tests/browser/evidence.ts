import type { Page } from '@playwright/test';

export async function captureEvidence(page: Page, name: string, { fullPage = true } = {}) {
  if (process.env.UNI_CAPTURE_SCREENSHOTS !== '1') return;
  await page.screenshot({
    path: `docs/screenshots/${name}.png`,
    animations: 'disabled',
    fullPage,
  });
}
