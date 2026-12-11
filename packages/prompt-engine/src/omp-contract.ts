import {ompSchema,type Mode,type OmpContract,type PresetRevision} from '@tavern/core'
import type {resolvePresetPlan} from './preset-plan.ts'

/** Only the recognized source dialect and v1 schema declarations opt in. */
export function ompContract(revision:PresetRevision, activation:ReturnType<typeof resolvePresetPlan>, mode:Mode,
  prefix='', historical?:OmpContract):OmpContract|undefined {
  if(revision.provenance?.dialect!=='obsidian-st'||revision.provenance.version!=='0.9.9.7'||mode==='impersonate')return
  const stages=new Set(activation.outputs.map(value=>value.stage))
  const active=new Set(activation.ordered.map(module=>module.id))
  const refs=activation.ordered.flatMap(module=>[module.tracker,module.diegetic].flatMap(ref=>{
    if(!ref||!module.template?.trim())return []
    const schema=ompSchema(ref.tag)
    return schema?.id===ref.id&&schema.version===ref.version?[schema]:[]
  }))
  const trackers=[...new Set(refs.filter(schema=>schema.kind==='tracker').map(schema=>schema.id))].sort()
  const diegetic=[...new Set(refs.filter(schema=>schema.kind==='diegetic').map(schema=>schema.id))].sort()
  const continuing=mode==='continue'
  if(!stages.size&&!refs.length)return
  return {version:1,revision:revision.id,mode:continuing?'continue':'fresh',trackers,diegetic,
    sequence:stages.has(continuing?'continuation':'fresh'),integrity:stages.has('integrity'),routing:stages.has('routing'),
    opening:continuing?historical?.opening??(trackers.includes('obs-T01')?'allowed':'off'):
      trackers.includes('obs-T01')?(stages.has('fresh')?'required':'allowed'):'off',
    worldEnd:!trackers.includes('obs-T01')?'off':active.has('obs-W-both')?'required':active.has('obs-W-opening')?'off':'adaptive',
    ...(continuing?{prefixLength:prefix.length}:{})}
}

export function sameOmpShape(a:OmpContract,b:OmpContract){
  return a.version===b.version&&a.worldEnd===b.worldEnd&&a.sequence===b.sequence&&
    a.trackers.join()===b.trackers.join()&&a.diegetic.join()===b.diegetic.join()
}
