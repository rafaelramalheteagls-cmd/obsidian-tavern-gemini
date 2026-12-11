import { DatabaseSync } from 'node:sqlite'
import { constants, copyFileSync, existsSync } from 'node:fs'
import {loadLibrary,migrateLibrary,validateLibrary,writeLibrary} from './library.ts'
import {loadPersonas,migratePersonas,validatePersonas,writePersonas} from './personas.ts'
import {loadPresets,migratePresets,validatePresets,validatePresetBindings,writePresets} from './presets.ts'
import {adoptChronicle,emptyPersonas,emptyPresets,type PresetRevision,type PresetState,type PersonaState, emptyLibrary,type LibraryState,emptyState, ensure, pathTo, snapshot, type Repository, type State } from '@tavern/core'

type Table = keyof State
const tables = Object.keys(emptyState()) as Table[]
const workspaceTables=new Set<Table>(['campaigns','sessions','sessionConfigurations'])
const immutable = new Set<Table>(['stories','revisions','snapshots','receipts','memories','sessionConfigurations'])
export type Fault = (stage: 'beforeSnapshot' | 'beforeCommit' | 'afterCommit') => void
const noop: Fault = () => {}
const encode = (value: unknown) => JSON.stringify(value)

function validate(old: State, s: State) {
  for (const table of tables) {
    for (const [key, value] of Object.entries(old[table])) {
      ensure(Object.hasOwn(s[table], key), 'record-removed')
      if (immutable.has(table)) ensure(encode(value) === encode(s[table][key]), 'immutable')
    }
  }
  for (const [id, story] of Object.entries(s.stories)) {
    ensure(id === story.id && s.revisions[story.root]?.story === id && s.revisions[story.root]?.parent === null, 'invalid-root')
  }
  for(const [id,campaign] of Object.entries(s.campaigns))ensure(id===campaign.id,'invalid-campaign')
  for(const [id,session] of Object.entries(s.sessions)){
    const config=s.sessionConfigurations[session.configuration]
    ensure(id===session.id&&s.stories[id]&&s.campaigns[session.campaign]&&config?.session===id,'invalid-session')
    const prior=old.sessions[id]
    if(prior&&prior.configuration!==session.configuration)
      ensure(config.prior===prior.configuration,'invalid-configuration-head')
  }
  for(const [id,config] of Object.entries(s.sessionConfigurations)){
    ensure(id===config.id&&s.sessions[config.session],'invalid-configuration')
    const prior=config.prior?s.sessionConfigurations[config.prior]:undefined
    ensure(config.prior===null?config.number===1:
      prior?.session===config.session&&config.number===prior.number+1,'invalid-configuration-lineage')
  }
  for (const [id, r] of Object.entries(s.revisions)) {
    const snap = s.snapshots[id]
    ensure(r.id === id && snap && encode(snapshot(id, snap.coins)) === encode(snap), 'invalid-snapshot')
    ensure(s.stories[r.story] && (r.parent === null ? s.stories[r.story]?.root === id :
      s.revisions[r.parent]?.story === r.story), 'invalid-parent')
    if (r.derived) {
      const prior = s.revisions[r.derived]
      ensure(prior && prior.slot === r.slot && prior.parent === r.parent && prior.story === r.story, 'invalid-derivation')
    }
    if (!old.revisions[id]) ensure(pathTo(s,id)[0]?.id === s.stories[r.story]?.root, 'invalid-path')
    if (r.attempt) ensure(s.candidates[r.attempt]?.revision === id && s.attempts[r.attempt]?.status === 'accepted', 'invalid-publication')
  }
  ensure(Object.keys(s.snapshots).length === Object.keys(s.revisions).length, 'orphan-snapshot')
  for (const [key, b] of Object.entries(s.branches)) {
    const prev = old.branches[key]
    ensure(b.branch === key && s.revisions[b.head]?.story === b.story && s.revisions[b.fork]?.story === b.story &&
      (!b.source || s.branches[b.source]?.story === b.story), 'invalid-branch')
    ensure(Number.isSafeInteger(b.epoch) && b.epoch >= 0, 'invalid-epoch')
    if (prev && encode(b) !== encode(prev)) {
      ensure(prev.story === b.story && b.epoch === prev.epoch + 1, 'invalid-epoch')
      ensure(s.jobs[key + ':' + b.epoch]?.source === b.head, 'missing-job')
    }
  }
  for (const [id,a] of Object.entries(s.attempts)) {
    const b = s.branches[a.branch]
    ensure(id === a.id && b && s.revisions[a.base]?.story === b.story && s.revisions[a.head]?.story === b.story, 'invalid-attempt')
    if(a.configuration)ensure(s.sessionConfigurations[a.configuration]?.session===b.story,'invalid-attempt-configuration')
    const prior = old.attempts[id]
    if(a.modelPlan)ensure(a.configuration===a.modelPlan.configuration&&/^[a-f0-9]{64}$/.test(a.modelPlan.digest)&&
      a.modelPlan.profile.id===a.modelPlan.effective.profile.id&&a.modelPlan.profile.revision===a.modelPlan.effective.profile.revision&&
      (!a.compilation||a.compilation.planDigest===a.modelPlan.digest&&a.compilation.model?.revision===a.modelPlan.profile.revision),
      'invalid-attempt-configuration')
    if(prior)ensure(prior.configuration===a.configuration&&encode(prior.compilation)===encode(a.compilation)&&
      encode(prior.modelPlan)===encode(a.modelPlan),'immutable-attempt-configuration')
    if (prior && ['accepted','cancelled','failed','discarded','stale','interrupted'].includes(prior.status)) {
      ensure(encode(prior) === encode(a) && encode(old.candidates[id]) === encode(s.candidates[id]), 'terminal-attempt')
    }
  }
  for (const [id,c] of Object.entries(s.candidates)) ensure(c.attempt === id && s.attempts[id] &&
    (!c.revision || s.revisions[c.revision]?.attempt === id), 'invalid-candidate')
  for (const j of Object.values(s.jobs)) ensure(s.branches[j.branch]?.story === s.revisions[j.source]?.story && j.source === j.head, 'invalid-job')
  for (const m of Object.values(s.memories)) ensure(m.sources.length && m.sources.every(id => s.revisions[id]), 'invalid-evidence')
}

export class MemoryRepository implements Repository {
  private state = emptyState()
  private library = emptyLibrary()
  private personas = emptyPersonas()
  private presets = emptyPresets()
  private writing = false
  constructor(private fault: Fault = noop) {}
  read() { return structuredClone(this.state) }
  write<T>(change: (s: State) => T): T {
    ensure(!this.writing, 'nested-transaction')
    this.writing = true
    try {
      const draft = this.read()
      const result = change(draft)
      ensure(!(result instanceof Promise), 'async-transaction')
      validate(this.state, draft)
      validatePresetBindings(draft,id=>this.presets.presetRevisions[id])
      this.fault('beforeSnapshot')
      this.fault('beforeCommit')
      this.state = structuredClone(draft)
      this.fault('afterCommit')
      return result
    } finally { this.writing = false }
  }
  readLibrary(){return structuredClone(this.library)}
  writeLibrary<T>(change:(draft:LibraryState)=>T):T {
    ensure(!this.writing,'nested-transaction')
    this.writing=true
    try{
      const draft=this.readLibrary()
      const result=change(draft)
      ensure(!(result instanceof Promise),'async-transaction')
      validateLibrary(this.library,draft)
      this.library=structuredClone(draft)
      return result
    }finally{this.writing=false}
  }
  readPersonas(){return structuredClone(this.personas)}
  writePersonas<T>(change:(state:PersonaState)=>T):T {
    ensure(!this.writing,'nested-transaction')
    this.writing=true
    try{
      const draft=this.readPersonas()
      const result=change(draft)
      ensure(!(result instanceof Promise),'async-transaction')
      validatePersonas(this.personas,draft)
      this.personas=structuredClone(draft)
      return result
    }finally{this.writing=false}
  }
  readPresets(){return structuredClone(this.presets)}
  writePresets<T>(change:(state:PresetState)=>T):T {
    ensure(!this.writing,'nested-transaction')
    this.writing=true
    try{
      const draft=this.readPresets()
      const result=change(draft)
      ensure(!(result instanceof Promise),'async-transaction')
      validatePresets(this.presets,draft)
      this.presets=structuredClone(draft)
      return result
    }finally{this.writing=false}
  }
  close() {}
}

// JSON records retain typed domain payloads. Extracted foreign keys are checked
// at commit so a root, revision, attempt and snapshot can reference one another.
const references: Partial<Record<Table, Record<string, Table>>> = {
  stories: { root: 'revisions' }, revisions: { story:'stories', parent:'revisions', derived:'revisions', attempt:'attempts' },
  snapshots: { revision:'revisions' }, branches: { head:'revisions', story:'stories', fork:'revisions' },
  attempts: { branch:'branches', base:'revisions', head:'revisions' }, candidates: { attempt:'attempts',revision:'revisions' },
  jobs: { source:'revisions', branch:'branches' }
}
function migrate(db: DatabaseSync) {
  const v = db.prepare('PRAGMA user_version').get()?.user_version
  ensure(v === 0 || v === 1 || v === 2 || v === 3 || v === 4 || v === 5, 'unsupported-version')
  if (v === 5) return
  if(v===0)ensure(!db.prepare("SELECT name FROM sqlite_master WHERE type='table'").get(), 'unknown-database')
  db.exec('BEGIN IMMEDIATE')
  try {
    if(v!==0)verify(db,true)
    if(v===0){
      for (const t of tables.filter(t=>!workspaceTables.has(t))) {
        const links = Object.entries(references[t] ?? {}).map(([key, target]) =>
          ", " + key + " TEXT GENERATED ALWAYS AS (json_extract(data, '$." + key + "')) STORED REFERENCES " +
          target + "(id) DEFERRABLE INITIALLY DEFERRED").join('')
        db.exec('CREATE TABLE ' + t + '(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))' + links + ') STRICT')
      }
      db.exec('CREATE INDEX ancestry ON revisions(story,parent); CREATE UNIQUE INDEX once_per_attempt ON revisions(attempt)')
    }
    if(v<2)migrateLibrary(db)
    if(v<3)migratePersonas(db)
    if(Number(v)<4){
      for(const table of workspaceTables)
        db.exec('CREATE TABLE '+table+'(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))) STRICT')
      const state=load(db)
      for(const story of Object.values(state.stories))adoptChronicle(state,story)
      for(const attempt of Object.values(state.attempts)){
        const branch=state.branches[attempt.branch]
        const session=branch&&state.sessions[branch.story]
        if(session)session.lastOpened=Math.max(session.lastOpened,attempt.created)
      }
      for(const table of workspaceTables){
        const insert=db.prepare('INSERT INTO '+table+'(id,data) VALUES (?,?)')
        for(const [id,data] of Object.entries(state[table]))insert.run(id,encode(data))
      }
    }
    migratePresets(db)
    db.exec('PRAGMA user_version=5; COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
}
function load(db: DatabaseSync,previous=false) {
  const state = emptyState()
  for (const t of tables) {
    if(previous&&workspaceTables.has(t))continue
    const rows = db.prepare('SELECT id,data FROM '+t).all()
    Object.assign(state, { [t]: Object.fromEntries(rows.map(row => [row.id, JSON.parse(String(row.data))])) })
  }
  return state
}
function verify(db: DatabaseSync,allowPrevious=false) {
  const version=db.prepare('PRAGMA user_version').get()?.user_version
  ensure(version===5||(allowPrevious&&(version===1||version===2||version===3||version===4)),'unsupported-version')
  ensure(db.prepare('PRAGMA integrity_check').get()?.integrity_check === 'ok' && !db.prepare('PRAGMA foreign_key_check').get(), 'integrity')
  const narrative=load(db,Number(version)<4)
  validate(emptyState(),narrative)
  const presets=version===5?loadPresets(db):emptyPresets()
  validatePresets(emptyPresets(),presets)
  validatePresetBindings(narrative,id=>presets.presetRevisions[id])
  if(Number(version)>=2){
    const library=loadLibrary(db)
    validateLibrary(emptyLibrary(),library)
    for(const story of Object.values(narrative.stories))
      ensure(!story.characterRevision||Object.hasOwn(library.characterRevisions,story.characterRevision),'invalid-character-binding')
    for(const config of Object.values(narrative.sessionConfigurations))
      ensure(!config.characterRevision||Object.hasOwn(library.characterRevisions,config.characterRevision),'invalid-character-binding')
    for(const campaign of Object.values(narrative.campaigns))
      ensure((!campaign.character||Object.hasOwn(library.characters,campaign.character))&&(!campaign.defaultCharacterRevision||
        library.characterRevisions[campaign.defaultCharacterRevision]?.character===campaign.character),'invalid-campaign-character')
  }
  if(Number(version)>=3){
    const personas=loadPersonas(db)
    validatePersonas(emptyPersonas(),personas)
    for(const story of Object.values(narrative.stories))
      ensure(!story.persona||Object.hasOwn(personas.personaRevisions,story.persona.revision),'invalid-persona-binding')
    for(const config of Object.values(narrative.sessionConfigurations))
      ensure(!config.persona||Object.hasOwn(personas.personaRevisions,config.persona.revision),'invalid-persona-binding')
    for(const campaign of Object.values(narrative.campaigns))
      ensure(!campaign.defaultPersonaRevision||Object.hasOwn(personas.personaRevisions,campaign.defaultPersonaRevision),'invalid-campaign-persona')
  }
}
export class SqliteRepository implements Repository {
  private db: DatabaseSync
  constructor(file: string, private fault: Fault = noop, exclusive = false) {
    this.db = new DatabaseSync(file, { enableForeignKeyConstraints:true, timeout:2000 })
    try {
      this.db.exec('PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF')
      if (exclusive) this.db.exec('PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE; COMMIT')
      migrate(this.db)
      verify(this.db)
    } catch (error) { this.db.close(); throw error }
  }
  read() {
    this.db.exec('BEGIN')
    try { const state = load(this.db); this.db.exec('COMMIT'); return state }
    catch (error) { this.db.exec('ROLLBACK'); throw error }
  }
  write<T>(change: (s: State) => T): T {
    const db = this.db
    db.exec('BEGIN IMMEDIATE')
    let result: T
    try {
      const old = load(db)
      const state = structuredClone(old)
      result = change(state)
      ensure(!(result instanceof Promise), 'async-transaction')
      validate(old,state)
      const bindings=new Map<string,PresetRevision|undefined>()
      validatePresetBindings(state,id=>{
        if(!bindings.has(id)){
          const row=db.prepare('SELECT data FROM presetRevisions WHERE id=?').get(id)
          bindings.set(id,row?JSON.parse(String(row.data)) as PresetRevision:undefined)
        }
        return bindings.get(id)
      })
      for (const t of tables) {
        if (t === 'snapshots') this.fault('beforeSnapshot')
        for (const [id,value] of Object.entries(state[t])) {
          const before = old[t][id]
          const data = encode(value)
          if (!before) db.prepare('INSERT INTO '+t+'(id,data) VALUES (?,?)').run(id,data)
          else if (encode(before) !== data) {
            const update = db.prepare('UPDATE '+t+' SET data=? WHERE id=? AND data=?').run(data,id,encode(before))
            ensure(update.changes === 1, 'stale')
          }
        }
      }
      this.fault('beforeCommit')
      db.exec('COMMIT')
    } catch (error) { db.exec('ROLLBACK'); throw error }
    this.fault('afterCommit')
    return result
  }
  readLibrary(){return loadLibrary(this.db)}
  writeLibrary<T>(change:(draft:LibraryState)=>T):T {
    return this.writeAggregate(loadLibrary,writeLibrary,change)
  }
  readPersonas(){return loadPersonas(this.db)}
  writePersonas<T>(change:(draft:PersonaState)=>T):T {
    return this.writeAggregate(loadPersonas,writePersonas,change)
  }
  readPresets(){return loadPresets(this.db)}
  writePresets<T>(change:(draft:PresetState)=>T):T {
    return this.writeAggregate(loadPresets,writePresets,change)
  }
  private writeAggregate<S,T>(load:(db:DatabaseSync)=>S,save:(db:DatabaseSync,before:S,after:S)=>void,change:(draft:S)=>T):T {
    const db=this.db
    db.exec('BEGIN IMMEDIATE')
    try{
      const previous=load(db)
      const draft=structuredClone(previous)
      const result=change(draft)
      ensure(!(result instanceof Promise),'async-transaction')
      save(db,previous,draft)
      db.exec('COMMIT')
      return result
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  backup(destination: string) {
    ensure(!existsSync(destination), 'destination-exists')
    this.db.prepare('VACUUM INTO ?').run(destination)
    inspectBackup(destination)
  }
  close() { this.db.close() }
}
function inspectBackup(file: string) {
  const db = new DatabaseSync(file,{readOnly:true})
  try { db.exec('PRAGMA trusted_schema=OFF'); verify(db,true) } finally { db.close() }
}
export function restore(source: string, destination: string) {
  inspectBackup(source)
  copyFileSync(source, destination, constants.COPYFILE_EXCL)
  inspectBackup(destination)
}

export function recover(repo: Repository) {
  repo.write(s => {
    for (const a of Object.values(s.attempts)) {
      if (a.status === 'running') { a.status = 'interrupted'; a.reason = 'restart'; a.prefix = '' }
    }
  })
}
