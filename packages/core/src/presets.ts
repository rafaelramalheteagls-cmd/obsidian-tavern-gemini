import {ensure,type Message,type Mode} from './index.ts'
import type {Json} from './characters.ts'
import type {OmpContract} from './omp.ts'

export const moduleCategories=['context','foundation','style','length','character','world','genre','mature',
  'gameplay','special-mode','protocol','reasoning','compatibility','creativity','tracker','diegetic','generation-mode','uncategorized'] as const
export type ModuleCategory=(typeof moduleCategories)[number]
export const presetTriggers=['normal','continue','swipe','regenerate','group_chat','impersonate'] as const
export type PresetTrigger=(typeof presetTriggers)[number]
export type PresetStrategy='compatibility'|'native'
export type JsonRecord={readonly [key:string]:Json}
export type ContextMarker={readonly slot:string}
export type ModuleDependency={readonly module:string;readonly kind:'requires'|'after'}
export type SchemaReference={readonly id:string;readonly tag:string;readonly version:1}
export type OutputContract={readonly stage:'fresh'|'continuation'|'routing'|'integrity';readonly module:string}
export type ModuleRevision={
  readonly id:string;readonly revision:string;readonly name:string;readonly category:ModuleCategory
  readonly kind:'separator'|'marker'|'template';readonly marker?:ContextMarker
  readonly role?:Message['role'];readonly template?:string;readonly triggers?:readonly PresetTrigger[]
  readonly placement?:{readonly position:'relative'|'depth';readonly depth:number;readonly order:number}
  readonly forbidOverrides?:boolean;readonly dependencies:readonly ModuleDependency[]
  readonly budgetOptional?:boolean
  readonly tracker?:SchemaReference;readonly diegetic?:SchemaReference;readonly source:JsonRecord
}
export type ModuleOrder={
  readonly id:string;readonly entries:readonly {readonly module:string;readonly enabled:boolean;readonly source:JsonRecord}[]
  readonly source:JsonRecord
}
export type ConflictRule=
  | {readonly id:string;readonly kind:'prefer';readonly winner:string;readonly suppress:readonly string[]}
  | {readonly id:string;readonly kind:'rank';readonly shortestFirst:readonly string[]}
  | {readonly id:string;readonly kind:'requires-active';readonly required:string;readonly suppress:readonly string[]}
export type NarrativePreferenceProfile={readonly activeModules:readonly string[];readonly reviewGroups:readonly string[]}
export type ModelProfileReference={readonly id:string;readonly fingerprint:string;readonly revision?:string}
export type PresetBinding={readonly preset:string;readonly revision:string;readonly order:string;readonly strategy:PresetStrategy}
export type CompilationProvenance={
  readonly binding:PresetBinding;readonly policy:string;readonly trigger:PresetTrigger
  readonly effectiveSettings:JsonRecord;readonly model?:ModelProfileReference;readonly planDigest:string
  readonly omp?:OmpContract
  readonly context?:{readonly story:string;readonly base:string;readonly branch:string;readonly head:string;readonly epoch:number;
    readonly operation:Mode;readonly configuration:string;readonly character:string|null;readonly persona:string|null}
}
export type PresetDecision={
  readonly module:string;readonly revision:string;readonly index:number
  readonly reason:'included'|'disabled'|'separator'|'mode'|'output-mode'|'conflict'|'dependency';readonly rule?:string
}
export type ImportProvenance={
  readonly dialect:'obsidian-st';readonly version:string;readonly sha256:string;readonly warnings:readonly string[]
}
export type Preset={readonly id:string;readonly name:string;readonly revision:string;readonly archived?:boolean}
export type PresetRevision={
  readonly id:string;readonly preset:string;readonly prior:string|null;readonly number:number;readonly name?:string
  readonly modules:readonly ModuleRevision[];readonly orders:readonly ModuleOrder[];readonly conflicts:readonly ConflictRule[]
  readonly outputs:readonly OutputContract[];readonly provenance?:ImportProvenance;readonly source:JsonRecord
}
export type PresetState={presets:Record<string,Preset>;presetRevisions:Record<string,PresetRevision>}
export interface PresetRepository {
  readPresets():PresetState
  writePresets<T>(change:(draft:PresetState)=>T):T
}
export const emptyPresets=():PresetState=>({presets:{},presetRevisions:{}})

export function selectPresetBinding(session:PresetBinding|null|undefined,campaign:PresetBinding|null,global:PresetBinding|null){
  return session===undefined?campaign??global:session
}

export function presetTrigger(mode:Mode,group=false):PresetTrigger {
  if(mode==='continue'||mode==='impersonate')return mode
  return group?'group_chat':mode==='alternative'?'swipe':mode
}

export function bindingMatches(binding:PresetBinding,revision:PresetRevision|undefined){
  return revision?.id===binding.revision&&revision.preset===binding.preset&&
    revision.orders.some(order=>order.id===binding.order)&&['compatibility','native'].includes(binding.strategy)
}

export function budgetOptionalModule(revision:PresetRevision,module:ModuleRevision){
  return module.kind==='template'&&!module.tracker&&!module.diegetic&&!module.forbidOverrides&&
    ['style','length','genre','creativity','uncategorized'].includes(module.category)&&
    !module.template?.includes('{{')&&!module.dependencies.length&&
    !revision.outputs.some(output=>output.module===module.id)&&
    !revision.modules.some(other=>other.dependencies.some(edge=>edge.module===module.id))
}

export function validatePreset(revision:PresetRevision){
  ensure(revision.modules.length>0&&revision.modules.length<=512&&revision.orders.length>0&&revision.orders.length<=32,'preset-limit')
  const definitions=new Map(revision.modules.map(module=>[module.id,module]))
  ensure(definitions.size===revision.modules.length,'duplicate-module')
  for(const module of revision.modules){
    ensure(module.id&&module.revision===revision.id&&moduleCategories.includes(module.category),'invalid-module')
    ensure(['separator','marker','template'].includes(module.kind)&&(module.kind==='marker')===!!module.marker,'invalid-marker')
    ensure(!module.marker||!!module.marker.slot,'invalid-marker')
    ensure(!module.role||['system','assistant','user'].includes(module.role),'invalid-role')
    ensure(!module.budgetOptional||budgetOptionalModule(revision,module),'invalid-optional-module')
    ensure(!module.triggers||(new Set(module.triggers).size===module.triggers.length&&
      module.triggers.every(trigger=>presetTriggers.includes(trigger))),'invalid-trigger')
    if(module.placement){
      const {position,depth,order}=module.placement
      ensure(['relative','depth'].includes(position)&&Number.isSafeInteger(depth)&&depth>=0&&
        Number.isSafeInteger(order)&&order>=0,'invalid-placement')
    }
    ensure(new Set(module.dependencies.map(edge=>edge.module)).size===module.dependencies.length,'duplicate-dependency')
    for(const edge of module.dependencies)ensure(definitions.has(edge.module)&&['requires','after'].includes(edge.kind),'invalid-dependency')
  }
  const visiting=new Set<string>(),visited=new Set<string>()
  function visit(id:string){
    ensure(!visiting.has(id),'dependency-cycle')
    if(visited.has(id))return
    visiting.add(id)
    for(const edge of definitions.get(id)!.dependencies)visit(edge.module)
    visiting.delete(id);visited.add(id)
  }
  for(const id of definitions.keys())visit(id)
  ensure(new Set(revision.orders.map(order=>order.id)).size===revision.orders.length,'duplicate-order')
  for(const order of revision.orders){
    const positions=new Map(order.entries.map((item,index)=>[item.module,index]))
    ensure(order.id&&positions.size===order.entries.length&&positions.size===definitions.size&&
      order.entries.every(item=>definitions.has(item.module)&&typeof item.enabled==='boolean'),'invalid-order')
    for(const module of revision.modules)
      for(const edge of module.dependencies)
        ensure(edge.kind!=='after'||positions.get(edge.module)!<positions.get(module.id)!,'invalid-dependency-order')
  }
  ensure(new Set(revision.conflicts.map(rule=>rule.id)).size===revision.conflicts.length,'duplicate-rule')
  for(const rule of revision.conflicts){
    const targets=rule.kind==='rank'?rule.shortestFirst:[rule.kind==='prefer'?rule.winner:rule.required,...rule.suppress]
    ensure(rule.id&&targets.length>=2&&new Set(targets).size===targets.length&&targets.every(id=>definitions.has(id)),'invalid-conflict')
  }
  ensure(new Set(revision.outputs.map(output=>output.stage)).size===revision.outputs.length&&
    revision.outputs.every(output=>['fresh','continuation','routing','integrity'].includes(output.stage)&&
      definitions.get(output.module)?.kind==='template'),'invalid-output-contract')
}
