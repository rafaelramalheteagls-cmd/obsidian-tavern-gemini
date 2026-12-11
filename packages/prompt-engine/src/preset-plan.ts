import {bindingMatches,ensure,presetTrigger,validatePreset,type Mode,type ModuleRevision,type NarrativePreferenceProfile,
  type PresetBinding,type PresetDecision,type PresetRevision} from '@tavern/core'

/** Resolve activation without evaluating templates or creating provider messages. */
export function resolvePresetPlan(revision:PresetRevision,binding:PresetBinding,mode:Mode,group=false){
  validatePreset(revision)
  ensure(bindingMatches(binding,revision),'invalid-preset-binding')
  const order=revision.orders.find(entry=>entry.id===binding.order)!
  const trigger=presetTrigger(mode,group)
  const modules=new Map(revision.modules.map(module=>[module.id,module]))
  const active=new Map<string,ModuleRevision>()
  const trace=new Map<string,PresetDecision>()
  const outputStage=new Map(revision.outputs.map(output=>[output.module,output.stage]))
  const deniedOutput=(module:ModuleRevision)=>{
    const stage=outputStage.get(module.id)
    return trigger==='impersonate'?!!(stage||module.tracker||module.diegetic):
      trigger==='continue'?stage==='fresh':stage==='continuation'
  }
  for(const [index,entry] of order.entries.entries()){
    const module=modules.get(entry.module)!
    const reason=module.kind==='separator'?'separator':!entry.enabled?'disabled':
      module.triggers?.length&&!module.triggers.includes(trigger)?'mode':
      binding.strategy==='native'&&deniedOutput(module)?'output-mode':'included'
    trace.set(module.id,{module:module.id,revision:module.revision,index,reason})
    if(reason==='included')active.set(module.id,module)
  }
  function suppress(id:string,reason:'conflict'|'dependency',rule:string){
    if(!active.delete(id))return false
    trace.set(id,{...trace.get(id)!,reason,rule})
    return true
  }
  // Required prerequisites cascade. A dependency never silently activates a disabled module.
  function prune(){
    let changed:boolean
    do{
      changed=false
      if(binding.strategy==='native')for(const rule of revision.conflicts){
        if(rule.kind==='requires-active'&&!active.has(rule.required))
          for(const id of rule.suppress)changed=suppress(id,'conflict',rule.id)||changed
      }
      for(const module of active.values()){
        const missing=module.dependencies.find(edge=>edge.kind==='requires'&&!active.has(edge.module))
        if(missing){suppress(module.id,'dependency',missing.module);changed=true}
      }
    }while(changed)
  }
  prune()
  if(binding.strategy==='native'){
    for(const rule of revision.conflicts){
      if(rule.kind==='rank'){
        const candidates=rule.shortestFirst.filter(id=>active.has(id))
        for(const id of candidates.slice(1))suppress(id,'conflict',rule.id)
      }else if(rule.kind==='prefer'&&active.has(rule.winner)){
        for(const id of rule.suppress)suppress(id,'conflict',rule.id)
      }
    }
    prune()
  }
  const ordered=[...active.values()]
  const preferences:NarrativePreferenceProfile={
    activeModules:ordered.filter(module=>['style','length','genre','creativity','special-mode','mature'].includes(module.category)).map(module=>module.id),
    reviewGroups:binding.strategy==='compatibility'?[]:[
      ...(ordered.filter(module=>module.category==='style').length>1?['style-fit']:[]),
      ...(['obs-P05','obs-P07','obs-P08'].filter(id=>active.has(id)).length>1?['creativity-fit']:[]),
      ...(active.has('obs-G02')?['numeric-combat-applicability']:[])
    ]
  }
  return {binding,trigger,ordered,trace:[...trace.values()],preferences,
    outputs:revision.outputs.filter(output=>active.has(output.module))}
}
