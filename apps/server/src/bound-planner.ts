import type {Connection} from '@tavern/contracts'
import {ensure,fallback,type BudgetConfig,type BudgetLedger,type EffectiveModel,type Gateway,type JsonRecord,type Message,type ModelPlanProvenance,type ModelProfileReference,type TokenEstimator} from '@tavern/core'
import {project} from '@tavern/character-engine'
import {activate} from '@tavern/lore-engine'
import {compileBound,type ContextProjection} from '@tavern/prompt-engine'
import {projectRequest} from '@tavern/provider-gateway'
import {hash,type Narrative} from './index.ts'

export type PlanSettings={
  readonly contextLimit:number;readonly output:number;readonly estimator:TokenEstimator
  readonly generation:JsonRecord;readonly model?:ModelProfileReference;readonly inputCeiling?:number;readonly maxOutput?:number
  readonly margin?:number;readonly budgetConfig?:BudgetConfig;readonly effective?:EffectiveModel;readonly wireProfile?:Connection
  readonly problems?:readonly string[];readonly resolve?:(context:Inputs)=>PlanSettings
}
export function modelArtifact(settings:PlanSettings,ledger:BudgetLedger,digest:string,configuration:string){
  const result:{effectiveModel?:EffectiveModel;modelPlan?:ModelPlanProvenance}={}
  if(settings.effective){
    result.effectiveModel=settings.effective
    result.modelPlan={profile:settings.effective.profile,configuration,digest,effective:settings.effective,budget:ledger}
  }
  return result
}
export function gatewaySettings(gateway:Gateway):PlanSettings {
  const {model,contextLimit,maxOutput,streaming}=gateway.capabilities
  const output=gateway.responseTokens??512
  const generation={model,contextLimit,output,stream:streaming,reasoning:'disabled'}
  return {contextLimit,maxOutput,output,estimator:gateway.estimator??fallback,generation,
    model:{id:model,fingerprint:hash(generation)}}
}
export function profileSettings(profile:Connection):PlanSettings {
  const {messages:_messages,...settings}=projectRequest(profile,{id:'settings',mode:'normal',model:profile.model,
    messages:[],stream:profile.streaming,output:profile.maxOutput,reasoning:'disabled'})
  const generation={...settings,contextLimit:profile.contextLimit,reasoning:'disabled',
    ...(profile.inputCeiling===undefined?{}:{inputCeiling:profile.inputCeiling})}
  return {contextLimit:profile.contextLimit,maxOutput:profile.maxOutput,output:profile.maxOutput,estimator:fallback,
    ...(profile.inputCeiling===undefined?{}:{inputCeiling:profile.inputCeiling}),generation,
    model:{id:profile.id,fingerprint:hash([profile.id,profile.base,generation,profile.terminal,profile.inline,profile.fields,profile.timeoutMs])}}
}
function source(messages:readonly Message[],unavailable=false):ContextProjection {
  return {state:messages.length?'available':unavailable?'unavailable':'empty',messages}
}
function text(value:string|undefined):Message[]{
  return value?.trim()?[{role:'system',content:value}]:[]
}
type Inputs=ReturnType<Narrative['context']>

/** Project only model-visible fields from the immutable records already selected by Narrative. */
export function boundPlan(context:Inputs,settings:PlanSettings){
  const {configuration,preset,character,persona,history,prefix,mode,actor}=context
  const binding=configuration?.preset
  ensure(binding&&preset&&configuration,'invalid-preset-binding')
  const cast=project(actor)
  const knownPersona=persona?.revision.fields
  const personaText=knownPersona?[knownPersona.name,knownPersona.description,knownPersona.background,
    knownPersona.appearance,knownPersona.personality].filter(value=>value.trim()).join('\n'):
    persona===undefined?cast.user+': '+cast.persona:undefined
  const fields=character?.fields
  const opening=configuration.opening
  const greeting='text' in opening?opening.text:opening.kind==='original'?fields?.firstMessage:undefined
  const accepted:Message[]=history.map(item=>({role:item.role,content:item.text}))
  if(mode!=='impersonate'&&greeting?.trim())accepted.unshift({role:'assistant',content:greeting})
  // The existing built-in lore provider is eligible only for the demo cast on this lineage.
  const lore=fields||mode==='impersonate'?[]:activate(history.map(item=>item.text))
  const markers={
    worldInfoBefore:source(lore.filter(item=>item.reason==='included').flatMap(item=>text(item.text)),!!fields),
    personaDescription:source(text(personaText)),
    charDescription:source(text(fields?fields.name+(fields.description.trim()?': '+fields.description:''):cast.char+': '+cast.character)),
    charPersonality:source(text(fields?.personality),!fields),scenario:source(text(fields?.scenario),!fields),
    worldInfoAfter:source([],true),dialogueExamples:source(text(fields?.exampleDialogue),!fields),
    chatHistory:source(accepted)
  }
  const result=compileBound({revision:preset,binding,mode,markers,prefix,identity:{user:knownPersona?.name??(persona===undefined?cast.user:'the user'),
    char:fields?.name??cast.char},estimator:settings.estimator,contextLimit:settings.contextLimit,
    output:settings.output,margin:settings.margin??128,...(settings.maxOutput===undefined?{}:{maxOutput:settings.maxOutput}),
    ...(settings.inputCeiling===undefined?{}:{inputCeiling:settings.inputCeiling}),
    ...(settings.budgetConfig?{budgetConfig:settings.budgetConfig}:{}),
    historyIds:[...(mode!=='impersonate'&&greeting?.trim()?['opening/'+configuration.id]:[]),...history.map(item=>item.id)],
    ...(context.prefixContract?{prefixContract:context.prefixContract}:{}),
    ...(context.trackerRepair?{trackerRepair:context.trackerRepair}:{})})
  const pinned={story:context.story,base:context.base,...context.guard,operation:context.operation,
    configuration:configuration.id,character:character?.id??null,persona:persona?.revision.id??null}
  const effectiveSettings:JsonRecord={...settings.generation,contextLimit:settings.contextLimit,output:settings.output,counter:settings.estimator.id,
    ...(settings.inputCeiling===undefined?{}:{inputCeiling:settings.inputCeiling})}
  for(const code of settings.problems??[])result.diagnostics.push({code,severity:'blocked'})
  const eligible=result.status==='compiled'&&!settings.problems?.length
  const messages=eligible?result.messages:[]
  const policy='preset-3.7'
  const digest=hash([policy,pinned,binding,context.coins,mode,result.trigger,effectiveSettings,settings.model??null,
    messages,result.diagnostics,result.trace,result.macroEvents,result.contracts,result.continueSeparator,result.omp??null,
    result.ompContinuation??null,history.map(item=>item.id),hash(prefix),result.ledger,result.projectedRoles,settings.effective??null])
  return {...result,messages,status:eligible?'compiled' as const:'blocked' as const,dispatchEligible:eligible,digest,policy,binding,
    ...modelArtifact(settings,result.ledger,digest,configuration.id),
    lore:lore.map(({id,reason})=>({id,reason})),assets:cast.version,
    provenance:{binding,policy,trigger:result.trigger,effectiveSettings,...(settings.model?{model:settings.model}:{}),planDigest:digest,context:pinned,
      ...(result.omp?{omp:result.omp}:{})}}
}
