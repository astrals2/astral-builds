import { defineConfig, devices } from '@playwright/test'
const PORT = 3111
/** Runs against the production build with its own database. Build first: npm run build. */
export default defineConfig({
  testDir: 'tests/e2e', workers: 4, fullyParallel: true, retries: process.env.CI ? 1 : 0, reporter: [['list']], timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone/ }],
  webServer: { command: 'node -e "require(\'node:fs\').rmSync(\'.data/e2e\',{recursive:true,force:true})" && npx tsx scripts/db-seed.ts && npx tsx tests/e2e/setup-admin.ts && node node_modules/next/dist/bin/next start --port 3111', url: `http://localhost:${PORT}/api/health`, timeout: 120_000, env: { EMBEDDED_DB_DIR: '.data/e2e', CRON_SECRET: 'e2e-secret' } },
})
