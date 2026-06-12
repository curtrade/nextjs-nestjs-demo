import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Стриминг отзывов добавляет ~800 мс — щедрые таймауты надёжнее.
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Playwright сам поднимет Next (или переиспользует уже запущенный).
  // NestJS API на :3001 должен быть запущен заранее — см. главу 15.
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
