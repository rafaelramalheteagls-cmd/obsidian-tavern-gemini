import { expect, test } from 'vitest'
import net from 'node:net'
import dns from 'node:dns'
import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'

test('T01 Windows toolchain and SQLite invariants', () => {
  expect(process.versions.node).toBe('24.24.0')
  const db = new DatabaseSync(':memory:')
  expect(db.prepare('select sqlite_version() as v').get()?.v).toBe('3.54.1')
  expect(db.prepare('pragma foreign_keys').get()?.foreign_keys).toBe(1)
  db.close()
})
test('T01 external transport and DNS fail closed', async () => {
  expect(() => net.connect(80,'192.0.2.1')).toThrow('external-network-denied')
  expect(() => dns.lookup('example.invalid', () => {})).toThrow('external-network-denied')
  await expect(fetch('https://example.invalid')).rejects.toThrow()
})
test('T01 graph rejects direct, dynamic, deep and type-only imports', () => {
  execFileSync(process.execPath, ['--input-type=module','-e', `
    import { inspect } from './scripts/boundaries.mjs'
    import { throws } from 'node:assert/strict'
    for (const code of ["import type { A } from '@tavern/database'", "import('node:fs')",
      "import '@tavern/core/src/x'", "export * from '../../core/src/index.ts'", "Date.now()"]) {
      throws(() => inspect('packages/chat-engine/src/a.ts', code, {'@tavern/core':'workspace:*'}))
    }
  `])
})
