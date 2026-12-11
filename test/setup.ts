import { restrictNetwork } from './network.ts'
import { afterAll } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

restrictNetwork()
const root = mkdtempSync(join(tmpdir(), 'tavern-test-'))
process.env.TAVERN_TEST_ROOT = root
afterAll(() => rmSync(root, { recursive: true, force: true }))
