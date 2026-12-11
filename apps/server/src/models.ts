import {randomUUID} from 'node:crypto'
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {bindSessionModel,modelFields,modelReference,modelSampling,parameters,saveModel,type Connection,type ModelFields,type Models,type ModelRevision} from '@tavern/contracts'
import {ensure,fallback,type ModelRef,type TokenEstimator,type JsonRecord} from '@tavern/core'
import type {Narrative} from './index.ts'
import {hash} from './index.ts'
import type {PlanSettings} from './bound-planner.ts'

export class ModelLibrary {
  private path:string
  constructor(root:string,private app:Narrative,private next=randomUUID,private now=Date.now){this.path=join(root,'model-profiles.json')}
  list():Models{
    if(!existsSync(this.path))return {heads:[],revisions:[]}
    const items=JSON.parse(readFileSync(this.path,'utf8')) as ModelRevision[]
    const heads=new Map<string,ModelRevision>()
    for(const item of items){
      modelReference.parse({id:item.id,revision:item.revision})
      modelFields.parse(item.fields)
      const prior=heads.get(item.id)
      ensure(item.prior===(prior?.revision??null)&&item.number===(prior?.number??0)+1,'model-storage')
      heads.set(item.id,item)
    }
    return {heads:[...heads.values()],revisions:items}
  }
  save(input:unknown){
    const command=saveModel.parse(input)
    const {heads,revisions}=this.list()
    const prior=heads.find(item=>item.id===command.id)
    ensure(command.expected===(prior?.revision??null),'stale')
    ensure((prior||heads.length<64)&&revisions.length<4096,'model-limit')
    const item={id:command.id,revision:this.next(),prior:command.expected,number:(prior?.number??0)+1,fields:command.fields}
    const tmp=this.path+'.'+randomUUID()
    writeFileSync(tmp,JSON.stringify([...revisions,item]),{flag:'wx',mode:0o600})
    renameSync(tmp,this.path)
    return item
  }
  find(ref:ModelRef){
    return this.list().revisions.find(item=>item.id===ref.id&&item.revision===ref.revision)
  }
  bind(input:unknown){
    const {branch,configuration,model}=bindSessionModel.parse(input)
    if(model?.profile)ensure(this.find(model.profile),'unknown-model-profile')
    return this.app.repo.write(state=>{
      const b=state.branches[branch],session=b&&state.sessions[b.story]
      ensure(session?.configuration===configuration,'stale')
      ensure(!state.campaigns[session.campaign]?.archived,'campaign-archived')
      ensure(!Object.values(state.attempts).some(attempt=>attempt.status==='running'&&state.branches[attempt.branch]?.story===session.id),'session-busy')
      const previous=state.sessionConfigurations[configuration]!
      if(JSON.stringify(previous.model??null)===JSON.stringify(model))return previous.id
      const id=this.next()
      state.sessionConfigurations[id]={...previous,id,prior:previous.id,number:previous.number+1,created:this.now(),model}
      session.configuration=id
      return id
    })
  }
}

export type LocalTokenizer={models:readonly string[];id:string;count:(text:string)=>number}
export function modelEstimator(model:ModelFields,local:readonly LocalTokenizer[]=[]){
  const strategy=local.find(item=>item.id===model.estimator&&item.models.includes(model.model))
  const content=(value:string)=>{
    const count=strategy?.count(value)??fallback.output(value)
    ensure(Number.isSafeInteger(count)&&count>=0,'invalid-estimator')
    return count
  }
  const frame=model.overhead==='conservative'?8:4,start=model.overhead==='conservative'?6:3
  const forwards=({content:value}:{content:string})=>frame+content(value)
  const estimator:TokenEstimator={id:(strategy?.id??fallback.id)+(frame===8?'/conservative':''),additive:true,output:content,message:forwards,
    input:messages=>start+messages.reduce((sum,message)=>sum+forwards(message),0)}
  return {estimator,uncertainty:strategy?'local-tokenizer-estimated-framing':'utf8-estimate',
    unavailable:model.estimator!==fallback.id&&!strategy}
}

export function modelSettings(base:PlanSettings,library:Pick<ModelLibrary,'find'>|undefined,connection?:Connection,
  tokenizers:readonly LocalTokenizer[]=[]):PlanSettings{
  return {...base,resolve:context=>{
    const choice=context.configuration?.model
    const ref=choice?.profile??connection?.modelProfile
    if(!ref)return choice?{...base,problems:['model-profile-required']}:base
    const item=library?.find(ref)
    if(!item)return {...base,problems:['unknown-model-profile']}
    const {fields:m}=item
    const profileScope=connection?.id??'offline'
    const problems:string[]=[]
    const warnings:string[]=[]
    if(m.model!==base.generation.model||![profileScope,'compatible'].includes(m.scope))problems.push('model-scope')
    if(connection?.base.startsWith('http:')&&(m.streaming!==connection.streaming||m.normalization!=='exact'))
      problems.push('model-loopback-policy')
    const counter=modelEstimator(m,tokenizers)
    if(counter.unavailable)warnings.push('tokenizer-fallback')
    if(m.evidence==='configured')warnings.push('configured-capabilities')
    if(m.prefill)warnings.push('prefill-unimplemented')
    if(m.reasoningAccounting==='unknown'&&m.reasoning!=='none')warnings.push('reasoning-accounting-unknown')
    if(choice?.usePreset)warnings.push('preset-fill-only')
    const imported=choice?.usePreset?context.preset?.source:undefined
    const sources:Record<string,string>={model:'connection-or-local-gateway',profile:choice?.profile?'session':'connection',
      contextLimit:m.context<base.contextLimit?'model-capability':'provider-limit',
      maxOutput:m.maxOutput<(base.maxOutput??base.output)?'model-capability':'provider-limit',
      stream:m.streaming?'connection-or-local-gateway':'model-capability',
      counter:counter.unavailable?'fallback':'model-profile',margin:'model-profile',reasoning:'model-profile',
      budget:choice?.budget?'session':'model-profile'}
    const contextLimit=Math.min(base.contextLimit,m.context)
    const cap=Math.min(base.maxOutput??base.output,m.maxOutput)
    const presetOutput=imported?.openai_max_tokens
    const configured=choice?.output??(connection?base.output:undefined)??m.defaultOutput??
      (typeof presetOutput==='number'&&Number.isSafeInteger(presetOutput)&&presetOutput>0?presetOutput:base.output)
    const output=Math.min(cap,configured)
    sources.output=configured>cap?'capability-clamp':choice?.output!==undefined?'session':connection?'connection':
      m.defaultOutput!==undefined?'model-default':configured===presetOutput?'preset-opt-in':'local-gateway'
    const stream=base.generation.stream===true&&m.streaming
    const sampling:Record<string,string|number>={}
    const effectiveConnection=connection?structuredClone(connection):undefined
    const explicit=connection?{...connection,...connection.custom}:undefined
    const presets=modelSampling.safeParse(Object.fromEntries(parameters.flatMap(key=>imported?.[key]===undefined?[]:[[key,imported[key]]])))
    if(imported&&!presets.success)warnings.push('preset-invalid-sampling')
    const presetSampling=presets.success?presets.data:undefined
    for(const key of parameters){
      if(!connection?.supported.includes(key)||!m.supported.includes(key)||
        key==='reasoning_effort'&&m.reasoningMapping!=='reasoning_effort'){
        if(connection?.supported.includes(key))warnings.push('parameter-omitted:'+key)
        continue
      }
      const session=key==='temperature'?choice?.temperature:undefined
      const override=m.scope===connection.id?m.overrides[key]:undefined
      const configured=explicit?.[key]
      const value=session??configured??override??m.sampling[key]??presetSampling?.[key]
      if(value===undefined)continue
      sampling[key]=value
      sources[key]=session!==undefined?'session':configured!==undefined?'connection':override!==undefined?'provider-profile-default':
        m.sampling[key]!==undefined?'model-default':'preset-opt-in'
    }
    if(effectiveConnection){
      Object.assign(effectiveConnection,sampling,{contextLimit,maxOutput:cap,streaming:stream,supported:Object.keys(sampling)})
      effectiveConnection.custom={...(sampling.min_p===undefined?{}:{min_p:Number(sampling.min_p)}),
        ...(sampling.repetition_penalty===undefined?{}:{repetition_penalty:Number(sampling.repetition_penalty)})}
    }
    const projection={roles:m.roles,system:m.system,consecutive:m.consecutive,normalization:m.normalization,continuation:m.continuation}
    const budget=choice?.budget??m.budget
    const separate=m.reasoning!=='none'&&m.reasoningAccounting!=='included'?m.reasoningReserve:0
    const settings:JsonRecord={model:m.model,stream,contextLimit,configuredContext:m.context,providerContextLimit:base.contextLimit,
      output,maxOutput:cap,counter:counter.estimator.id,
      reasoningAccounting:m.reasoningAccounting,reasoningReservation:separate,margin:m.margin,...sampling}
    sources.configuredContext='model-profile'
    sources.providerContextLimit='provider-limit'
    if(base.inputCeiling!==undefined)sources.inputCeiling='provider-limit'
    const effective={profile:ref,label:m.name,evidence:m.evidence,evidenceNote:m.evidenceNote,settings,sources,warnings,projection,budget}
    return {...base,contextLimit,output,maxOutput:cap,estimator:counter.estimator,generation:settings,
      margin:m.margin,effective,budgetConfig:{policy:budget,projection,reasoning:separate,uncertainty:counter.uncertainty},problems,
      ...(effectiveConnection?{wireProfile:effectiveConnection}:{}),model:{id:ref.id,revision:ref.revision,fingerprint:hash(effective)}}
  }}
}
