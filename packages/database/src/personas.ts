import type {DatabaseSync} from 'node:sqlite'
import {emptyPersonas,ensure,type PersonaState} from '@tavern/core'
import {readRecords,saveRecords,validateRecords} from './library.ts'

export function migratePersonas(db:DatabaseSync){
  for(const table of Object.keys(emptyPersonas()))
    db.exec('CREATE TABLE '+table+'(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))) STRICT')
}
export function loadPersonas(db:DatabaseSync):PersonaState {
  return {personas:readRecords(db,'personas'),personaRevisions:readRecords(db,'personaRevisions'),
    personaDefaults:readRecords(db,'personaDefaults')}
}
export function validatePersonas(before:PersonaState,after:PersonaState){
  validateRecords(before.personas,after.personas)
  validateRecords(before.personaRevisions,after.personaRevisions,true)
  validateRecords(before.personaDefaults,after.personaDefaults)
  for(const persona of Object.values(after.personas)){
    const head=after.personaRevisions[persona.revision]
    ensure(head?.persona===persona.id,'invalid-persona-head')
    const previous=before.personas[persona.id]
    if(previous&&previous.revision!==persona.revision)ensure(head.prior===previous.revision,'stale')
  }
  for(const revision of Object.values(after.personaRevisions)){
    ensure(Object.hasOwn(after.personas,revision.persona),'orphan-persona-revision')
    const prior=revision.prior&&after.personaRevisions[revision.prior]
    ensure(revision.prior===null?revision.number===1:
      !!prior&&prior.persona===revision.persona&&revision.number===prior.number+1,'invalid-persona-lineage')
  }
  for(const value of Object.values(after.personaDefaults)){
    const target=value.persona
    ensure(value.id==='global'&&(!target||(Object.hasOwn(after.personas,target)&&!after.personas[target]!.archived)),'invalid-persona-default')
  }
}
export function writePersonas(db:DatabaseSync,before:PersonaState,after:PersonaState){
  validatePersonas(before,after)
  saveRecords(db,'personas',before.personas,after.personas)
  saveRecords(db,'personaRevisions',before.personaRevisions,after.personaRevisions)
  saveRecords(db,'personaDefaults',before.personaDefaults,after.personaDefaults)
}
