import type {Connection,Inspection,InspectorArtifact,InspectorContext,InspectorProjection,InspectorRequest} from '@tavern/contracts'
import {projectRoles,type Completion,type Gateway} from '@tavern/core'
import {LoopbackGateway,projectRequest} from '@tavern/provider-gateway'
import type {PlanSettings} from './bound-planner.ts'
import type {PromptPlan} from './planner.ts'
import {hash,type Narrative} from './index.ts'

type Input=ReturnType<Narrative['context']>
export type InspectorPlan=PromptPlan&{pro:InspectorArtifact}
export type InspectionTarget={gateway:Gateway;connection?:Connection}
export function completionFor(id:string,mode:Completion['mode'],plan:PromptPlan,model:string,stream:boolean):Completion{
  return {id,mode,model,messages:plan.messages,output:plan.budget.output,stream,reasoning:'disabled',
    ...(plan.effectiveModel?{normalization:plan.effectiveModel.projection.normalization}:{})}
}
export function projectedBody(request:Completion,settings:PlanSettings,target:InspectionTarget){
  const profile=target.connection
  if(profile?.base.startsWith('http:')&&target.gateway instanceof LoopbackGateway)return target.gateway.wire(request)
  if(profile)return projectRequest(settings.wireProfile??profile,request)
  if(target.gateway instanceof LoopbackGateway)return target.gateway.wire(request)
  return undefined
}
export function inspectionContext(context:Input,target:InspectionTarget,settings:PlanSettings):InspectorContext{
  return {session:context.story,branch:context.guard.branch,configuration:context.configuration?.id??null,
    character:context.character?.id??null,persona:context.persona?.revision.id??null,
    ...(context.preset?.name?{presetName:context.preset.name}:{}),
    provider:target.connection?.name??'offline',...(target.connection?{providerId:target.connection.id}:{}),
    model:typeof settings.generation.model==='string'?settings.generation.model:target.gateway.capabilities.model}
}
function legacyProjection(plan:Inspection):InspectorProjection{
  const rows=new Map(plan.trace.flatMap(row=>row.position===null?[]:[[row.position,row] as const]))
  const sources=plan.messages.map((_,index)=>{
    const row=rows.get(index),id=row?.id
    if(!id)return []
    const category=id.startsWith('turn/')||id==='locked-prefix'?'history':id.startsWith('lore/')?'lorebook':
      id.startsWith('card/')||id==='identity'?'character':id.startsWith('persona/')?'persona':
        id.startsWith('memory/')||id==='world'?'state':id==='continue'||id==='draft'?'protocol':'modules'
    return [{id,trace:id,category}]
  })
  const costs=plan.messages.map((_,index)=>rows.get(index)?.cost??0)
  return {canonicalSources:sources,projectedSources:sources,canonicalCosts:costs,projectedCosts:costs}
}
const safeParameters=['model','stream','max_tokens','temperature','top_p','top_k','min_p','frequency_penalty',
  'presence_penalty','reasoning_effort','repetition_penalty','n','seed']
export function wireArtifact(body:ReturnType<typeof projectedBody>,request:Completion):InspectorRequest{
  if(!body)return {kind:'local-completion',parameters:{model:request.model,stream:request.stream,max_tokens:request.output},
    roles:projectRoles(request.messages,request.normalization).map(message=>message.role)}
  const parameters:InspectorRequest['parameters']={}
  for(const [key,value] of Object.entries(body)){
    if(safeParameters.includes(key)&&(typeof value==='string'||typeof value==='boolean'||typeof value==='number'))parameters[key]=value
  }
  return {kind:'http-body',parameters,roles:body.messages.map(message=>message.role),bodyHash:hash(body),messagesHash:hash(body.messages)}
}
export function inspectArtifact(plan:PromptPlan,context:Input,settings:PlanSettings,target:InspectionTarget,id:string,
  kind:InspectorArtifact['kind']='preview'):InspectorPlan{
  const meta=inspectionContext(context,target,settings)
  const dispatchable=!('dispatchEligible' in plan)||plan.dispatchEligible
  const request=completionFor(id,plan.mode,plan,meta.model,settings.generation.stream===true)
  const projection='projection' in plan&&plan.projection?plan.projection:legacyProjection(plan)
  return {...plan,pro:{context:meta,kind,...projection,
    ...(dispatchable?{request:wireArtifact(projectedBody(request,settings,target),request)}:{}),
    ...('omp' in plan&&plan.omp?{omp:plan.omp}:{}),...('ompContinuation' in plan&&plan.ompContinuation?{continuation:plan.ompContinuation}:{})}}
}
