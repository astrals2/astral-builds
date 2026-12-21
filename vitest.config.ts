import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const src = fileURLToPath(new URL('./src', import.meta.url))
export default defineConfig({
  resolve: { alias: { '@': src, 'server-only': fileURLToPath(new URL('./tests/server-only.ts', import.meta.url)) } },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000 },
})
