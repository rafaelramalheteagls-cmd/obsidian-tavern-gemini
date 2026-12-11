import { test, describe, expect } from 'vitest'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { move, snapshot, type Repository, type State } from '@tavern/core'
import { MemoryRepository, SqliteRepository, recover, restore, type Fault } from './src/index.ts'

const file = () => join(process.env.TAVERN_TEST_ROOT!, randomUUID()+'.sqlite')
const root = { branch:'main', head:'root', epoch:0 }
function seed(s: State) {
  s.stories.one = { id:'one',title:'Test',root:'root',created:1,version:1 }
  s.branches.main = { ...root, story:'one', name:'Main', fork:'root', source:null }
  s.revisions.root = { id:'root',story:'one',parent:null,derived:null,slot:'0',actor:'system',
    role:'system',kind:'root',text:'',at:1,attempt:null }
  s.snapshots.root = snapshot('root',10)
  s.attempts.run = { ...root, id:'run',owner:'a',mode:'normal',base:'root',target:null,
    status:'running',prefix:'',reason:'',profile:'mock',created:1 }
}
function publish(s: State) {
  if (s.receipts.operation) return s.receipts.operation.result
  s.revisions.a = {...s.revisions.root!,id:'a',slot:'1',role:'assistant',actor:'guide',parent:'root',
    kind:'normal',text:'[spend 3]',attempt:'run'}
  s.snapshots.a = snapshot('a',7)
  s.attempts.run!.status = 'accepted'
  s.candidates.run = { attempt:'run',text:'[spend 3]',revision:'a' }
  s.receipts.operation = {digest:'same',result:'a'}
  move(s,root,'a')
  return 'a'
}
for (const kind of ['memory','sqlite']) describe('T03 '+kind, () => {
  const make = (fault?:Fault):Repository => kind === 'memory' ? new MemoryRepository(fault) : new SqliteRepository(file(),fault)
  test('atomic receipt, revision, job, snapshot and epoch', () => {
    const repo = make()
    repo.write(seed)
    repo.write(publish)
    const published = repo.read()
    expect(repo.write(publish)).toBe('a')
    expect(repo.read()).toEqual(published)
    expect(published.snapshots.a?.coins).toBe(7)
    expect(published.jobs['main:1']?.status).toBe('pending')
    expect(() => repo.write(s => move(s,root,'a'))).toThrow('stale')
    expect(() => repo.write(s => {s.snapshots.a = snapshot('a',8)})).toThrow('immutable')
    expect(() => repo.write(s => {s.branches.main = {...s.branches.main!,head:'root'}})).toThrow('invalid-epoch')
    expect(repo.read()).toEqual(published)
    repo.close()
  })
  test.each(['beforeSnapshot','beforeCommit','afterCommit'])('fault at %s', stage => {
    let armed = false
    const repo = make(point => {if (armed && point === stage) throw Error('fault')})
    repo.write(seed)
    const before = repo.read()
    armed = true
    expect(() => repo.write(publish)).toThrow('fault')
    armed = false
    if (stage !== 'afterCommit') expect(repo.read()).toEqual(before)
    else expect(repo.read().branches.main?.head).toBe('a')
    repo.write(publish)
    expect(repo.read().branches.main?.epoch).toBe(1)
    repo.close()
  })
})
test('T03 migration, backup restore, actual reopen, restart and future-version refusal', () => {
  const db = file(), backup = file(), restored = file()
  let repo = new SqliteRepository(db)
  repo.write(seed)
  repo.backup(backup)
  repo.write(publish)
  const accepted = repo.read()
  repo.close()
  repo = new SqliteRepository(db)
  expect(repo.read()).toEqual(accepted)
  repo.close()
  restore(backup,restored)
  expect(() => restore(backup,restored)).toThrow()
  repo = new SqliteRepository(restored)
  recover(repo)
  expect(repo.read().attempts.run?.status).toBe('interrupted')
  expect(repo.read().branches.main?.head).toBe('root')
  repo.close()
  const conn = new DatabaseSync(restored)
  conn.exec('PRAGMA user_version = 99')
  conn.close()
  expect(() => new SqliteRepository(restored)).toThrow('unsupported-version')
  const check = new DatabaseSync(restored)
  expect(check.prepare('pragma user_version').get()?.user_version).toBe(99)
  check.close()
})
