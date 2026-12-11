import {expect,test} from 'vitest'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {modelDefaults,defaults} from '@tavern/contracts'
import {MemoryRepository} from '@tavern/database'
import {projectRequest} from '@tavern/provider-gateway'
import type {Completion,ProviderEvent} from '@tavern/core'
import {Narrative} from './src/index.ts'
import {ModelLibrary,modelEstimator,modelSettings} from './src/models.ts'
import {profileSettings,gatewaySettings} from './src/bound-planner.ts'
import {prepareGeneration,requireDispatchable} from './src/prepare-generation.ts'
import {generate} from './src/generation.ts'
import {PresetLibrary} from './src/presets.ts'
import {protocolFixture} from '../../test/fixtures/protocols.ts'
import {captureGateway} from '../../test/fixtures/compilation.ts'
import {compileBound,strictBudget} from '@tavern/prompt-engine'

const modelId='34db7d26-f761-4fe2-8aa9-95087083817f'
const connectionId='4b9bb579-f025-4d10-84fd-d1db247ecd4d'
function harness(work:(input:ReturnType<typeof context>)=>Promise<void>|void){
  const root=mkdtempSync(join(tmpdir(),'tavern-models-'))
  return Promise.resolve().then(()=>work(context(root))).finally(()=>rmSync(root,{recursive:true,force:true}))
}
function context(root:string){
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>10),models=new ModelLibrary(root,app)
  const branch=app.execute('owner',{op:'create',key:'model-test',title:'Model budget train'})
  const active=()=>app.view(branch).configuration!
  const bind=(model:unknown)=>models.bind({branch,configuration:active().id,model})
  const gateway=captureGateway([])
  const prepare=(settings:ReturnType<typeof gatewaySettings>,mode:'normal'|'continue'|'regenerate'|'alternative'|'impersonate'='normal',
    key='preview-model')=>prepareGeneration(app,'owner',{guard:app.view(branch).guard,mode,key,text:mode==='normal'?'Where is the signal?':''},settings)
  return {repo,app,models,branch,active,bind,gateway,prepare}
}

test('immutable model revisions pin both session settings and accepted attempts across editing and reload',()=>harness(async h=>{
  const first=h.models.save({id:modelId,expected:null,fields:{...modelDefaults('GLM'),name:'Synthetic model',model:'synthetic-model',
    scope:'offline',streaming:false,maxOutput:256}})
  h.bind({profile:{id:first.id,revision:first.revision},output:192})
  const captured=h.prepare(modelSettings(gatewaySettings(h.gateway),h.models))
  requireDispatchable(captured.inspection)
  const next=h.models.save({id:modelId,expected:first.revision,fields:{...first.fields,name:'Another revision',defaultOutput:72}})
  expect(next).toMatchObject({prior:first.revision,number:2})
  expect(h.models.find(first)?.fields).toEqual(first.fields)
  expect(()=>h.models.save({id:modelId,expected:first.revision,fields:first.fields})).toThrow('stale')
  expect(h.prepare(modelSettings(gatewaySettings(h.gateway),h.models)).inspection.digest).toBe(captured.inspection.digest)
  const id=h.app.execute('owner',captured.command)
  const result=await generate(h.app,h.gateway,'owner',id,new AbortController().signal,async()=>{},true,undefined,captured.inspection)
  expect(result.status).toBe('accepted')
  expect(h.repo.read().attempts[id]?.modelPlan).toMatchObject({profile:{id:first.id,revision:first.revision},digest:captured.inspection.digest})
  expect(()=>h.repo.write(state=>{state.attempts[id]!.modelPlan!.profile.revision=next.revision})).toThrow('immutable-attempt-configuration')
}))
test('applies session then explicit connection settings, clamps safety limits, omits parameters and keeps import opt-in',()=>harness(h=>{
  const first=h.models.save({id:modelId,expected:null,fields:{...modelDefaults('DeepSeek'),name:'Scoped synthetic',model:'test-model',
    scope:connectionId,context:16384,maxOutput:512,streaming:true,supported:['temperature','top_k','reasoning_effort'],
    overrides:{top_k:4},reasoning:'available',reasoningAccounting:'included',reasoningMapping:'reasoning_effort',sampling:{reasoning_effort:'high'}}})
  const profile={...defaults(connectionId),name:'Temporary',base:'https://fixture.invalid/v1',model:'test-model',temperature:0.2,
    maxOutput:1024,contextLimit:8192,supported:['temperature','top_k','min_p'] as const,custom:{min_p:0.2},
    modelProfile:{id:first.id,revision:first.revision}}
  const p={...profile,supported:[...profile.supported]}
  const imported=protocolFixture()
  const library=new PresetLibrary(h.repo)
  library.save('Preset',{...imported,source:{...imported.source,temperature:1.9,top_k:7,openai_max_tokens:4000}})
  library.bindSession(h.branch,h.active().id,{preset:imported.preset,revision:imported.id,order:'fixture',strategy:'native'})
  const fmt=modelSettings(profileSettings(p),h.models,p)
  const before=h.prepare(fmt).settings
  expect(before.generation).toMatchObject({temperature:.2,top_k:4,contextLimit:8192,output:512,reasoningReservation:0})
  expect(before.generation).not.toHaveProperty('min_p')
  expect(before.generation).not.toHaveProperty('reasoning_effort')
  h.bind({temperature:0.6,output:700,usePreset:true})
  const after=h.prepare(fmt)
  expect(after.settings.generation).toMatchObject({temperature:.6,top_k:4,output:512})
  expect(after.settings.effective?.sources).toMatchObject({temperature:'session',top_k:'provider-profile-default',output:'capability-clamp'})
  expect(after.inspection.digest).not.toBe(h.prepare(fmt,'normal','different-key').inspection.digest)
  expect(()=>requireDispatchable(after.inspection,before.model?.fingerprint)).toThrow('stale')
  const other={...p,model:'different-model'}
  expect(h.prepare(modelSettings(profileSettings(other),h.models,other)).inspection).toMatchObject({
    dispatchEligible:false,diagnostics:expect.arrayContaining([{code:'model-scope',severity:'blocked'}])})
}))
test('uses a matching local tokenizer only, with deterministic labeled overhead and fallback',()=>{
  const profile={...modelDefaults('Qwen'),name:'Local',model:'qwen-synthetic',estimator:'reviewed-local',overhead:'conservative' as const}
  const registry=[{id:'reviewed-local',models:['qwen-synthetic'],count:(text:string)=>text.length}]
  const exact=modelEstimator(profile,registry)
  expect(exact.estimator.input([{role:'user',content:'é!'}])).toBe(16)
  expect(exact.uncertainty).toBe('local-tokenizer-estimated-framing')
  const fallback=modelEstimator({...profile,model:'different'},registry)
  expect(fallback).toMatchObject({uncertainty:'utf8-estimate',unavailable:true})
  expect(fallback.estimator.input([{role:'user',content:'é!'}])).toBe(15)
})
test('reviews the same normalized wire request used by the mock dispatch and preserves reported reasoning totals',()=>harness(async h=>{
  const first=h.models.save({id:modelId,expected:null,fields:{...modelDefaults(),name:'Wire fixture',model:'synthetic-model',
    scope:connectionId,roles:['developer','user','assistant'],normalization:'system-as-developer',consecutive:'merge',maxOutput:256}})
  const p={...defaults(connectionId),model:'synthetic-model',base:'https://fixture.invalid/v1',maxOutput:512,
    modelProfile:{id:first.id,revision:first.revision}}
  const compiled=h.prepare(modelSettings(profileSettings(p),h.models,p))
  requireDispatchable(compiled.inspection)
  const request:Completion={id:'fixture',mode:'normal',model:p.model,output:compiled.settings.output,stream:false,reasoning:'disabled',
    messages:compiled.inspection.messages,normalization:'system-as-developer'}
  const reviewed=projectRequest(compiled.settings.wireProfile!,request)
  const bodies:unknown[]=[]
  h.gateway.generate=async function*(received):AsyncGenerator<ProviderEvent>{
    bodies.push(projectRequest(compiled.settings.wireProfile!,received))
    yield {version:1,id:received.id,seq:1,type:'textDelta',choice:0,text:'A signal shines.'}
    yield {version:1,id:received.id,seq:2,type:'usage',usage:{source:'provider',input:60,output:10,reasoning:3,total:70}}
    yield {version:1,id:received.id,seq:3,type:'choiceEnd',choice:0,reason:'stop'}
    yield {version:1,id:received.id,seq:4,type:'completed'}
  }
  const id=h.app.execute('owner',compiled.command)
  const result=await generate(h.app,h.gateway,'owner',id,new AbortController().signal,async()=>{},true,undefined,compiled.inspection)
  expect(bodies).toEqual([reviewed])
  expect(reviewed.messages[0]?.role).toBe('developer')
  expect(result).toMatchObject({status:'accepted',accounting:{reportedInput:60,reportedOutput:10,reportedReasoning:3}})
  expect(JSON.stringify(reviewed)).not.toMatch(/bearer|credential|https:/i)
}))
test('uses the accepted pre-response lineage for alternative and regenerate and retains Continue and draft guards',()=>harness(h=>{
  const original=protocolFixture()
  const library=new PresetLibrary(h.repo)
  library.save('Protocol',original)
  library.bindSession(h.branch,h.active().id,{preset:original.preset,revision:original.id,order:'fixture',strategy:'native'})
  const profile=h.models.save({id:modelId,expected:null,fields:{...modelDefaults(),name:'Scoped',model:'synthetic-model',
    context:4096,maxOutput:256,scope:'offline',prefill:true}})
  h.bind({profile:{id:profile.id,revision:profile.revision}})
  const seen=h.app.execute('owner',{op:'begin',guard:h.app.view(h.branch).guard,key:'first',mode:'normal',text:'A CURRENT TURN'})
  h.app.finish('owner',seen,'SELECTED RESPONSE','stop')
  h.app.execute('owner',{op:'accept',key:'accept-final',attempt:seen})
  const fmt=modelSettings(gatewaySettings(h.gateway),h.models)
  for(const op of ['regenerate','alternative'] as const){
    const result=h.prepare(fmt,op)
    expect(result.inspection.messages.some(message=>message.content==='A CURRENT TURN')).toBe(true)
    expect(JSON.stringify(result.inspection.messages)).not.toContain('SELECTED RESPONSE')
  }
  const result=h.prepare(fmt,'continue').inspection
  expect(result.messages.filter(message=>message.content==='SELECTED RESPONSE ')).toHaveLength(1)
  const draft=h.prepare(fmt,'impersonate').inspection
  expect(draft).toMatchObject({contracts:['obs-X01','protocol/impersonation_prompt']})
  expect(JSON.stringify(draft.messages)).not.toMatch(/<tide>|NPC_PRIVATE/)
  const newer={...original,id:'prefill-v2',number:2,prior:original.id,source:{...original.source,continue_prefill:true},
    modules:original.modules.map(module=>({...module,revision:'prefill-v2'}))}
  library.save('Protocol',newer)
  library.bindSession(h.branch,h.active().id,{preset:newer.preset,revision:newer.id,order:'fixture',strategy:'native'})
  expect(h.prepare(fmt,'continue').inspection).toMatchObject({dispatchEligible:false,diagnostics:expect.arrayContaining([
    {code:'unsupported-provider-prefill',severity:'blocked'}])})
}))

test('allows Adaptive omission only for explicitly authored, non-structural optional modules',()=>{
  const preset=protocolFixture()
  const optional={...preset.modules.find(module=>module.id==='obs-O02')!,id:'soft-style',category:'style' as const,
    template:'Favor the sound of water. '.repeat(24),source:{budgetOptional:true}}
  const revision={...preset,modules:[...preset.modules,optional],orders:preset.orders.map(order=>({...order,
    entries:[...order.entries,{module:optional.id,enabled:true,source:{}}]}))}
  const empty={state:'empty',messages:[]} as const
  const request={binding:{preset:preset.preset,revision:preset.id,order:preset.orders[0]!.id,strategy:'native' as const},
    mode:'normal' as const,markers:{charDescription:empty,charPersonality:empty,chatHistory:empty,dialogueExamples:empty,
      personaDescription:empty,scenario:empty,worldInfoAfter:empty,worldInfoBefore:empty},
    prefix:'',identity:{user:'Rowan',char:'Mira'},contextLimit:8192,output:128,margin:128,budgetConfig:{...strictBudget,
      policy:{kind:'adaptive' as const,protect:2,priorities:['optional-modules' as const]}}}
  const full=compileBound({...request,revision})
  expect(full.status,JSON.stringify(full.diagnostics)).toBe('compiled')
  request.contextLimit=full.budget.input+request.output+request.margin-90
  const inert=compileBound({...request,revision})
  expect(inert.status).toBe('blocked')
  expect(inert.ledger.removed).toEqual([])
  const authored={...revision,modules:revision.modules.map(module=>module.id===optional.id?{...module,budgetOptional:true}:module)}
  const reduced=compileBound({...request,revision:authored})
  expect(reduced.status).toBe('compiled')
  expect(reduced.ledger.removed).toMatchObject([{id:'soft-style',reason:'optional-module'}])
  expect(reduced.contracts).toContain('obs-O01')
  const unsafe={...authored,modules:authored.modules.map(module=>module.id==='obs-O01'?{...module,budgetOptional:true}:module)}
  expect(()=>compileBound({...request,revision:unsafe})).toThrow('invalid-optional-module')
})
