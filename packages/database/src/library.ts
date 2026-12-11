import type {DatabaseSync} from 'node:sqlite'
import {emptyLibrary,ensure,type LibraryState} from '@tavern/core'

const tables=Object.keys(emptyLibrary()) as (keyof LibraryState)[]
export function migrateLibrary(db:DatabaseSync){
  for(const table of tables){
    db.exec('CREATE TABLE '+table+'(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))) STRICT')
  }
}
export function readRecords<T>(db:DatabaseSync,table:string):Record<string,T>{
  return Object.fromEntries(db.prepare('SELECT id,data FROM '+table).all()
    .map(row=>[row.id,JSON.parse(String(row.data)) as T]))
}
export function saveRecords<T>(db:DatabaseSync,table:string,before:Record<string,T>,after:Record<string,T>){
  for(const [id,value] of Object.entries(after)){
    const data=JSON.stringify(value)
    const prior=before[id]
    if(!prior)db.prepare('INSERT INTO '+table+'(id,data) VALUES (?,?)').run(id,data)
    else if(data!==JSON.stringify(prior))db.prepare('UPDATE '+table+' SET data=? WHERE id=?').run(data,id)
  }
}
export function validateRecords<T extends {id:string}>(before:Record<string,T>,after:Record<string,T>,immutable=false){
  for(const [id,record] of Object.entries(before)){
    ensure(Object.hasOwn(after,id),'record-removed')
    if(immutable)ensure(JSON.stringify(after[id])===JSON.stringify(record),'immutable')
  }
  for(const [id,record] of Object.entries(after))ensure(record.id===id,'invalid-library-id')
}

export function loadLibrary(db:DatabaseSync):LibraryState {
  const state=emptyLibrary()
  for(const table of tables){
    Object.assign(state,{[table]:readRecords(db,table)})
  }
  return state
}
export function validateLibrary(old:LibraryState,state:LibraryState){
  validateRecords(old.characters,state.characters)
  validateRecords(old.characterRevisions,state.characterRevisions,true)
  validateRecords(old.collections,state.collections)
  for(const character of Object.values(state.characters)){
    ensure(state.characterRevisions[character.revision]?.character===character.id,'invalid-character-head')
    ensure(character.collections.every(id=>Object.hasOwn(state.collections,id)),'invalid-collection')
    const previous=old.characters[character.id]
    if(previous&&previous.revision!==character.revision)
      ensure(state.characterRevisions[character.revision]!.prior===previous.revision,'stale')
  }
  for(const revision of Object.values(state.characterRevisions)){
    ensure(Object.hasOwn(state.characters,revision.character),'orphan-character-revision')
    const prior=revision.prior?state.characterRevisions[revision.prior]:null
    ensure(revision.prior===null?revision.number===1:
      prior?.character===revision.character&&revision.number===prior.number+1,'invalid-character-lineage')
  }
}
export function writeLibrary(db:DatabaseSync,old:LibraryState,state:LibraryState){
  validateLibrary(old,state)
  saveRecords(db,'characters',old.characters,state.characters)
  saveRecords(db,'characterRevisions',old.characterRevisions,state.characterRevisions)
  saveRecords(db,'collections',old.collections,state.collections)
}
