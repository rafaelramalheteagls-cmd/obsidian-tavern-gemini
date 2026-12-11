import type {DatabaseSync} from 'node:sqlite'
import {bindingMatches,emptyPresets,ensure,validatePreset,type PresetRevision,type PresetState,type State} from '@tavern/core'
import {readRecords,saveRecords,validateRecords} from './library.ts'

export function migratePresets(db:DatabaseSync){
  for(const table of Object.keys(emptyPresets()))
    db.exec('CREATE TABLE '+table+'(id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data))) STRICT')
}
export function loadPresets(db:DatabaseSync):PresetState {
  return {presets:readRecords(db,'presets'),presetRevisions:readRecords(db,'presetRevisions')}
}
export function validatePresets(before:PresetState,after:PresetState){
  validateRecords(before.presets,after.presets)
  validateRecords(before.presetRevisions,after.presetRevisions,true)
  for(const preset of Object.values(after.presets)){
    const head=after.presetRevisions[preset.revision]
    ensure(head?.preset===preset.id&&!!preset.name.trim(),'invalid-preset-head')
    const previous=before.presets[preset.id]
    if(previous&&previous.revision!==preset.revision)ensure(head.prior===previous.revision,'stale')
  }
  for(const revision of Object.values(after.presetRevisions)){
    ensure(Object.hasOwn(after.presets,revision.preset),'orphan-preset-revision')
    const prior=revision.prior&&after.presetRevisions[revision.prior]
    ensure(revision.prior===null?revision.number===1:
      !!prior&&prior.preset===revision.preset&&revision.number===prior.number+1,'invalid-preset-lineage')
    if(!Object.hasOwn(before.presetRevisions,revision.id))validatePreset(revision)
  }
}
export function writePresets(db:DatabaseSync,before:PresetState,after:PresetState){
  validatePresets(before,after)
  saveRecords(db,'presets',before.presets,after.presets)
  saveRecords(db,'presetRevisions',before.presetRevisions,after.presetRevisions)
}
export function validatePresetBindings(state:State,lookup:(id:string)=>PresetRevision|undefined){
  const bindings=[...Object.values(state.campaigns).map(item=>item.defaultPreset),
    ...Object.values(state.sessionConfigurations).map(item=>item.preset)]
  for(const binding of bindings)
    if(binding)ensure(bindingMatches(binding,lookup(binding.revision)),'invalid-preset-binding')
  for(const attempt of Object.values(state.attempts)){
    const plan=attempt.compilation
    if(!plan)continue
    const binding=attempt.configuration&&state.sessionConfigurations[attempt.configuration]?.preset
    const used=plan.binding
    ensure(binding&&binding.preset===used.preset&&binding.revision===used.revision&&binding.order===used.order&&
      binding.strategy===used.strategy&&/^[a-f0-9]{64}$/.test(plan.planDigest),'invalid-compilation-provenance')
    const context=plan.context
    if(context)ensure(context.configuration===attempt.configuration&&context.story===state.branches[attempt.branch]?.story&&
      context.branch===attempt.branch&&context.head===attempt.head&&context.epoch===attempt.epoch&&
      context.base===attempt.base&&context.operation===attempt.mode,'invalid-compilation-provenance')
    const omp=plan.omp
    if(omp)ensure(omp.version===1&&omp.revision===used.revision&&attempt.mode!=='impersonate'&&
      omp.mode===(attempt.mode==='continue'||attempt.resumedFrom?'continue':'fresh'),'invalid-compilation-provenance')
  }
}
