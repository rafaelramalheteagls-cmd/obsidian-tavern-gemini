import {randomUUID} from 'node:crypto'
import {engineArchive,engineBind,engineConfirm,engineCreate,enginePlan,engineRestore,engineRevision,engineSave,
  type EngineBindings,type EngineDraft,type EngineEditor,type EngineImport,type EnginePreview} from '@tavern/contracts'
import {bindingMatches,ensure,type ModuleRevision,type Preset,type PresetRevision,type Repository} from '@tavern/core'
import {obsidianSourceCategories} from '@tavern/compatibility'
import {resolvePresetPlan} from '@tavern/prompt-engine'
import {PresetLibrary} from './presets.ts'

export const presetFileLimit=1024*1024
export const engineBodyLimit=2*1024*1024
const importLifetime=5*60*1000
const shapeCodes=['preset-limit','duplicate-module','invalid-module','invalid-marker','invalid-role','invalid-trigger',
  'invalid-placement','duplicate-dependency','invalid-dependency','dependency-cycle','duplicate-order','invalid-order',
  'invalid-dependency-order','duplicate-rule','invalid-conflict','invalid-output-contract','invalid-optional-module']
export const engineErrors=[...shapeCodes,'unknown-preset','archived-preset','preset-stage-expired','preset-stage-full',
  'preset-source-shape','invalid-preset-binding','module-removal','scope-change','invalid-schema-reference']

function snapshot(revision:PresetRevision,name:string):EngineDraft{
  return {name,modules:revision.modules.map(({revision:_revision,source:_source,...module})=>({
    ...module,dependencies:[...module.dependencies],...(module.triggers?{triggers:[...module.triggers]}:{})
  } as EngineDraft['modules'][number])),
  orders:revision.orders.map(order=>({id:order.id,entries:order.entries.map(({module,enabled})=>({module,enabled}))})),
  conflicts:revision.conflicts.map(rule=>rule.kind==='rank'?{...rule,shortestFirst:[...rule.shortestFirst]}:{...rule,suppress:[...rule.suppress]})}
}

function applyDraft(before:PresetRevision,draft:EngineDraft):PresetRevision{
  ensure(before.orders.length===draft.orders.length&&before.orders.every((scope,index)=>scope.id===draft.orders[index]?.id),'scope-change')
  const edited=new Map(draft.modules.map(module=>[module.id,module]))
  ensure(before.modules.every(module=>edited.has(module.id)),'module-removal')
  const originals=new Map(before.modules.map(module=>[module.id,module]))
  const verified=new Map(before.modules.flatMap(module=>[module.tracker,module.diegetic].flatMap(ref=>ref?[[ref.id,ref.tag] as const]:[])))
  const assigned=new Set<string>()
  const modules=draft.modules.map(module=>{
    for(const [prefix,ref] of [['obs-T',module.tracker],['obs-D',module.diegetic]] as const){
      if(!ref)continue
      ensure(ref.id.startsWith(prefix)&&verified.get(ref.id)===ref.tag&&!assigned.has(ref.id),'invalid-schema-reference')
      assigned.add(ref.id)
    }
    return {...module,revision:before.id,source:originals.get(module.id)?.source??{}} as ModuleRevision
  })
  return {...before,modules,conflicts:draft.conflicts,orders:draft.orders.map((order,index)=>{
    const original=before.orders[index]!
    const rows=new Map(original.entries.map(entry=>[entry.module,entry.source]))
    return {...original,entries:order.entries.map(entry=>({...entry,source:rows.get(entry.module)??{}}))}
  })}
}

export class EngineManager {
  private readonly library:PresetLibrary
  private pending=new Map<string,{ticket:string;expires:number;revision:PresetRevision}>()
  constructor(private repo:Repository,private now=Date.now){this.library=new PresetLibrary(repo,randomUUID,now)}
  private state(){return this.repo.readPresets!()}
  private find(input:unknown){
    const {preset,revision}=engineRevision.parse(input)
    const state=this.state()
    const head=Object.hasOwn(state.presets,preset)?state.presets[preset]:undefined
    const item=Object.hasOwn(state.presetRevisions,revision)?state.presetRevisions[revision]:undefined
    ensure(head&&item?.preset===preset,'unknown-preset')
    return {head,item,state}
  }
  private current(input:unknown,allowArchived=false){
    const {head,item}=this.find(input)
    ensure(head.revision===item.id,'stale')
    ensure(allowArchived||!head.archived,'archived-preset')
    return {head,item}
  }
  list(){
    const state=this.state()
    return Object.values(state.presets).map(p=>{
      const revision=state.presetRevisions[p.revision]!
      return {...p,archived:!!p.archived,number:revision.number,...(revision.provenance?{format:revision.provenance.dialect}:{})}
    })
  }
  read(input:unknown):EngineEditor{
    const {head,item,state}=this.find(input)
    return {base:{preset:head.id,revision:item.id},draft:snapshot(item,item.name??head.name),number:item.number,
      head:head.revision,archived:!!head.archived,...(item.provenance?{source:item.provenance.dialect}:{}),
      verified:item.provenance?obsidianSourceCategories(item.modules):{},
      history:Object.values(state.presetRevisions).filter(revision=>revision.preset===head.id)
        .sort((a,b)=>b.number-a.number).map(revision=>({id:revision.id,number:revision.number,name:revision.name??head.name}))}
  }
  private publish(name:string,revision:PresetRevision,head?:Preset,prior?:PresetRevision,archived?:boolean){
    const id=randomUUID(),preset=head?.id??randomUUID()
    const saved=this.library.save(name,{...revision,id,preset,prior:prior?.id??null,number:prior?prior.number+1:1,
      modules:revision.modules.map(module=>({...module,revision:id}))},archived)
    return this.read({preset:saved.id,revision:id})
  }
  create(input:unknown){
    const {name}=engineCreate.parse(input)
    const id=randomUUID()
    return this.publish(name,{id:'draft',preset:'draft',number:1,prior:null,conflicts:[],outputs:[],source:{},
      modules:[{id,name,category:'foundation',kind:'template',role:'system',revision:'draft',dependencies:[],source:{}}],
      orders:[{id:'default',entries:[{module:id,enabled:false,source:{}}],source:{}}]})
  }
  save(input:unknown){
    const {base,draft}=engineSave.parse(input)
    const {head,item}=this.current(base)
    return this.publish(draft.name,applyDraft(item,draft),head,item)
  }
  duplicate(input:unknown){
    const {head,item}=this.find(input)
    return this.publish((item.name??head.name).slice(0,115)+' (2)',item)
  }
  archive(input:unknown){
    const {base,archived}=engineArchive.parse(input)
    const {head,item}=this.current(base,true)
    return (!!head.archived===archived)?this.read(base):this.publish(head.name,item,head,item,archived)
  }
  restore(input:unknown){
    const {base,source}=engineRestore.parse(input)
    const {head,item}=this.current(base)
    const historical=this.find({preset:head.id,revision:source}).item
    return this.publish(historical.name??head.name,historical,head,item)
  }
  stage(owner:string,bytes:Buffer):EngineImport{
    for(const [key,value] of this.pending)if(value.expires<=this.now())this.pending.delete(key)
    this.pending.delete(owner)
    ensure(this.pending.size<8,'preset-stage-full')
    const revision=this.library.stage(bytes)
    const ticket=randomUUID()
    const names=new Map<string,number>()
    let category='—'
    for(const module of revision.modules){
      if(module.kind==='separator'){category=module.name;names.set(category,0)}
      else names.set(category,(names.get(category)??0)+1)
    }
    const settings:EngineImport['settings']={}
    for(const key of ['temperature','top_p','top_k','min_p','frequency_penalty','presence_penalty','openai_max_context','openai_max_tokens','stream_openai','continue_prefill']){
      const value=revision.source[key]
      if(typeof value==='number'||typeof value==='boolean')settings[key]=value
    }
    const text=revision.modules.map(module=>module.template??'').join('\n')
    const macros=[...new Set([...text.matchAll(/\{\{\s*([a-z_]+)(?=\s*(?:::|\}\}))/gi)].map(match=>match[1]!.toLowerCase()))].sort()
    const extension=revision.source.extensions
    const scripts=extension&&typeof extension==='object'&&!Array.isArray(extension)&&Array.isArray(extension.regex_scripts)?extension.regex_scripts.length:0
    this.pending.set(owner,{ticket,expires:this.now()+importLifetime,revision})
    const provenance=revision.provenance!
    return {ticket,format:'Obsidian ST '+provenance.version,hash:provenance.sha256,modules:revision.modules.length,
      separators:revision.modules.filter(module=>module.kind==='separator').length,
      categories:[...names].map(([name,count])=>({name,count})),settings,macros,scripts,warnings:provenance.warnings,
      orders:revision.orders.map(order=>({id:order.id,enabled:order.entries.filter(entry=>entry.enabled).length,total:order.entries.length})),
      trackers:revision.modules.flatMap(module=>module.tracker?[{id:module.id,name:module.name,tag:module.tracker.tag}]:[]),
      diegetic:revision.modules.flatMap(module=>module.diegetic?[{id:module.id,name:module.name,tag:module.diegetic.tag}]:[])}
  }
  confirm(owner:string,input:unknown){
    const {ticket,name}=engineConfirm.parse(input)
    const stage=this.pending.get(owner)
    ensure(stage?.ticket===ticket&&stage.expires>this.now(),'preset-stage-expired')
    const saved=this.library.save(name,stage.revision)
    this.pending.delete(owner)
    return this.read({preset:saved.id,revision:saved.revision})
  }
  bindings():EngineBindings{
    const state=this.repo.read(),presets=this.state()
    const label=(binding:EngineBindings['sessions'][number]['binding'])=>{
      const revision=binding&&presets.presetRevisions[binding.revision]
      const name=revision&&(revision.name??presets.presets[revision.preset]?.name)
      return revision&&name?{presetName:name,revisionNumber:revision.number}:{}
    }
    return {
      campaigns:Object.values(state.campaigns).map(c=>({id:c.id,name:c.title,expected:String(c.updated),archived:c.archived,binding:c.defaultPreset??null,...label(c.defaultPreset??null)})),
      sessions:Object.values(state.sessions).map(s=>({id:s.id,name:s.title,campaign:state.campaigns[s.campaign]?.title??'',
        expected:s.configuration,archived:!!state.campaigns[s.campaign]?.archived,binding:state.sessionConfigurations[s.configuration]?.preset??null,...label(state.sessionConfigurations[s.configuration]?.preset??null)}))
    }
  }
  bind(input:unknown){
    const {binding,expected,kind,target}=engineBind.parse(input)
    if(binding){
      const {head,item}=this.find({preset:binding.preset,revision:binding.revision})
      ensure(!head.archived,'archived-preset')
      ensure(bindingMatches(binding,item),'invalid-preset-binding')
    }
    if(kind==='session')this.library.bindSession(target,expected,binding)
    else this.repo.write(state=>{
      const campaign=state.campaigns[target]
      ensure(campaign&&!campaign.archived,'campaign-unavailable')
      ensure(String(campaign.updated)===expected,'stale')
      campaign.defaultPreset=binding
      campaign.updated=Math.max(campaign.updated+1,this.now())
    })
    return this.bindings()
  }
  preview(input:unknown):EnginePreview{
    const {base,draft,order,strategy,mode,group}=enginePlan.parse(input)
    const {head,item}=this.find(base)
    if(draft)ensure(head.revision===item.id&&!head.archived,'stale')
    const result=resolvePresetPlan(draft?applyDraft(item,draft):item,{...base,order,strategy},mode,group)
    return {status:'activation-only',dispatchEligible:false,trigger:result.trigger,ordered:result.ordered.map(module=>module.id),trace:result.trace.map(({revision:_rev,...decision})=>decision),
      review:result.preferences.reviewGroups}
  }
}
