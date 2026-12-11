import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node', include: ['**/*.test.ts'], exclude: ['**/node_modules/**', '**/dist/**', '.tools/**', '.pnpm-store/**'],
    setupFiles: ['./test/setup.ts'], pool: 'forks', maxWorkers: 3, testTimeout: 15000
  }
})
