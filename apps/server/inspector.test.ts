import {expect,test} from 'vitest'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {defaults,modelDefaults,type Inspection} from '@tavern/contracts'
import {MemoryRepository} from '@tavern/database'
import {projectRequest} from '@tavern/provider-gateway'
import {projectRoles} from '@tavern/core'
import {Narrative,hash} from './src/index.ts'
import {PresetLibrary} from './src/presets.ts'
import {ModelLibrary,modelSettings} from './src/models.ts'
import {prepareGeneration,requireDispatchable} from './src/prepare-generation.ts'
import {gatewaySettings,profileSettings} from './src/bound-planner.ts'
import {activationInspection,compareCompilation,InspectorHistory} from './src/inspector.ts'
import {completionFor,inspectArtifact} from './src/inspection-artifact.ts'
import {generate} from './src/generation.ts'
import {captureGateway,literalPreset} from '../../test/fixtures/compilation.ts'
import {completeOmp,ompPreset} from '../../test/fixtures/omp.ts'
import {redactCopiedText,safeInspectorExport} from '../../apps/web/src/inspector-export.ts'

const key='0d79ee0e-99a4-4614-a91e-a1e4f675f43b'
const modelId='8dcfec7a-28a7-46e7-8a87-a2f47f92eb24'
const connection='161678ae-cf88-4113-87b9-079536ba9eec'
function fixture(root:string,preset=literalPreset()){
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>42),library=new PresetLibrary(repo),models=new ModelLibrary(root,app)
  const branch=app.execute('owner',{op:'create',key:'story',title:'Synthetic inspector'})
  library.save('Inspector fixture',preset)
  const bind=(revision=preset.id)=>library.bindSession(branch,app.view(branch).configuration!.id,
    {preset:preset.preset,revision,strategy:'native',order:preset.orders[0]!.id})
  bind()
  const calls:{content:readonly import('@tavern/core').Message[]}[]=[]
  const gateway=captureGateway(calls,128000)
  const command=()=>({guard:app.view(branch).guard,configuration:app.view(branch).configuration!.id,key,mode:'normal' as const,
    text:'Where is the copper lantern?'})
  return {repo,app,library,models,branch,command,calls,gateway,preset,bind}
}
function withFixture(run:(h:ReturnType<typeof fixture>)=>void|Promise<void>,preset?:ReturnType<typeof literalPreset>){
  const root=mkdtempSync(join(tmpdir(),'tavern-inspector-test-'))
  return Promise.resolve().then(()=>run(fixture(root,preset))).finally(()=>rmSync(root,{recursive:true,force:true}))
}

test('shows source-linked canonical and exact projected request using the gateway body projection',()=>withFixture(h=>{
  const saved=h.models.save({id:modelId,expected:null,fields:{...modelDefaults('Mistral'),name:'Inspector model',model:'synthetic-model',
    scope:connection,maxOutput:256,streaming:true,roles:['developer','assistant','user'],normalization:'system-as-developer',
    consecutive:'merge',supported:['temperature']}})
  const p={...defaults(connection),name:'Synthetic review',model:'synthetic-model',base:'https://fiction.invalid/v1',contextLimit:8192,
    supported:['temperature' as const],modelProfile:{id:saved.id,revision:saved.revision}}
  const settings=modelSettings(profileSettings(p),h.models,p),prepared=prepareGeneration(h.app,'owner',h.command(),settings,p.id)
  requireDispatchable(prepared.inspection)
  const plan=inspectArtifact(prepared.inspection,prepared.context,prepared.settings,{gateway:h.gateway,connection:p},'op-'+key)
  const request=completionFor('op-'+key,'normal',plan,p.model,true)
  const projected=projectRequest(prepared.settings.wireProfile!,request)
  expect(plan.pro.request).toMatchObject({bodyHash:hash(projected),messagesHash:hash(projected.messages),
    parameters:{temperature:0.7,max_tokens:256}})
  expect(plan.pro.request?.roles).toEqual(projected.messages.map(item=>item.role))
  expect(plan.pro.canonical?.length).toBeGreaterThan(projected.messages.length)
  expect(plan.pro.projectedSources?.find(rows=>rows.length>1)?.map(row=>row.trace)).toContain('voice')
  expect(plan.trace.find(row=>row.id==='voice')).toMatchObject({name:'voice',category:'foundation',enabled:true,selected:true})
  expect(plan.effectiveModel?.sources.temperature).toBe('connection')
  expect(plan.pro.request?.parameters).not.toHaveProperty('base')
  expect(h.calls).toEqual([])
}))

test('compares strategy, budget, models and revisions from a shared scratch state without mutating provenance or dispatching',()=>withFixture(h=>{
  const first=h.models.save({id:modelId,expected:null,fields:{...modelDefaults(),name:'First',model:'synthetic-model',scope:'offline',defaultOutput:128}})
  const second=h.models.save({id:modelId,expected:first.revision,fields:{...first.fields,defaultOutput:64,overhead:'conservative'}})
  const revised={...h.preset,id:'literal-v2',number:2,prior:h.preset.id,modules:h.preset.modules.map(module=>
    ({...module,revision:'literal-v2',...(module.id==='voice'?{template:'Speak as the quay watcher.'}:{})}))}
  h.library.save('Inspector fixture',revised)
  const before=h.repo.read(),target={gateway:h.gateway}
  const base={...h.command().guard,configuration:h.command().configuration,text:h.command().text}
  const settings=modelSettings(gatewaySettings(h.gateway),h.models)
  const result=compareCompilation(h.app,'owner',{...base,
    left:{strategy:'compatibility',model:{id:first.id,revision:first.revision}},
    right:{strategy:'native',model:{id:second.id,revision:second.revision},preset:{id:revised.preset,revision:revised.id},budget:'adaptive'}},settings,target)
  expect(result.left.status).toBe('compiled')
  expect(result.right.status).toBe('compiled')
  expect(result.activation).toContainEqual({id:'wide',left:'included',right:'conflict'})
  expect(result.messages).toEqual(expect.arrayContaining([expect.objectContaining({state:'modified',identity:'voice #1',
    next:{role:'system',content:'Speak as the quay watcher.'}})]))
  expect(result.parameters).toContainEqual({id:'max_tokens',left:'128',right:'64'})
  expect(h.repo.read()).toEqual(before)
  expect(h.calls).toEqual([])
  expect(()=>compareCompilation(h.app,'owner',{...base,epoch:99,left:{},right:{}},settings,target)).toThrow('stale')
  const blocked=compareCompilation(h.app,'owner',{...base,left:{},right:{mode:'continue'}},settings,target)
  expect(blocked.right.diagnostics).toContainEqual({code:'assistant-required',severity:'blocked'})
  expect(blocked.messages).toEqual([])
}))

test('activation-only metadata carries names and conflicts without producing a compilation or mutating state',()=>withFixture(h=>{
  const initial=h.repo.read()
  const activation=activationInspection(h.app,h.command(),gatewaySettings(h.gateway),{gateway:h.gateway})
  expect(activation.pro).toMatchObject({kind:'activation-only'})
  expect(activation.pro?.request).toBeUndefined()
  expect(activation.messages).toEqual([])
  expect(activation.dispatchEligible).toBe(false)
  expect(activation.trace).toContainEqual(expect.objectContaining({id:'wide',reason:'conflict',selected:false,enabled:true,name:'wide'}))
  expect(h.repo.read()).toEqual(initial)
}))

test('actual mock dispatch uses the inspected messages and rejects a stale digest before dispatch',()=>withFixture(async h=>{
  const plan=prepareGeneration(h.app,'owner',h.command(),gatewaySettings(h.gateway))
  const inspection=inspectArtifact(plan.inspection,plan.context,plan.settings,{gateway:h.gateway},'op-'+key)
  expect(()=>requireDispatchable(inspection,'0'.repeat(64))).toThrow('stale')
  expect(h.repo.read().attempts).toEqual({})
  const id=h.app.execute('owner',plan.command)
  const run=await generate(h.app,h.gateway,'owner',id,new AbortController().signal,async()=>{},true,undefined,inspection)
  expect(run.status).toBe('accepted')
  expect(h.calls.map(call=>projectRoles(call.content))).toEqual([inspection.messages])
  expect(h.repo.read().attempts[id]?.compilation?.planDigest).toBe(inspection.digest)
}))

test('historical response metadata follows pinned revisions and distinguishes retained versus unavailable evidence',()=>withFixture(h=>{
  const prepared=prepareGeneration(h.app,'owner',h.command(),gatewaySettings(h.gateway))
  const inspection=inspectArtifact(prepared.inspection,prepared.context,prepared.settings,{gateway:h.gateway},'op-'+key,'retained')
  const attempt=h.app.execute('owner',prepared.command)
  h.app.finish('owner',attempt,completeOmp,'stop')
  h.app.execute('owner',{op:'accept',attempt,key:'accept-original'})
  const newest={...h.preset,id:'new-omp',number:2,prior:h.preset.id,modules:h.preset.modules.map(module=>({...module,revision:'new-omp'}))}
  h.library.save('Renamed inspector fixture',newest)
  h.bind(newest.id)
  const cancelled=h.app.execute('owner',{op:'begin',key:'cancelled',guard:h.app.view(h.branch).guard,mode:'regenerate',text:''})
  h.app.cancel('owner',cancelled)
  const history=new InspectorHistory()
  history.record(attempt,{owner:'owner',inspection,transport:{gateway:true,attempts:1,httpStatus:200,elapsedMs:42,status:'accepted'}})
  const original=history.detail(h.app,h.branch,'owner',attempt)
  expect(original.binding?.revision).toBe(h.preset.id)
  expect(original.context.presetName).toBe('Inspector fixture')
  expect(original.structure?.structure).toBe('valid')
  expect(original.inspection?.messages).toEqual(inspection.messages)
  expect(history.choices(h.app,h.branch).map(item=>item.status).sort()).toEqual(['accepted','cancelled'])
  for(const missing of [new InspectorHistory().detail(h.app,h.branch,'owner',attempt),history.detail(h.app,h.branch,'new-owner',attempt)]){
    expect(missing.inspection).toBeUndefined()
    expect(missing.transport).toBeUndefined()
    expect(missing.binding?.revision).toBe(h.preset.id)
    expect(missing.structure?.structure).toBe('valid')
  }
},ompPreset()))

test('safe export includes only bounded metadata and excludes known secrets, grants, and prompt or reasoning data',()=>withFixture(h=>{
  const prepared=prepareGeneration(h.app,'owner',h.command(),gatewaySettings(h.gateway))
  const inspection=inspectArtifact(prepared.inspection,prepared.context,prepared.settings,{gateway:h.gateway},'op-'+key)
  const seeded={...inspection,messages:[{role:'user',content:'SYNTHETIC_PRIVATE_PROMPT'}],authorization:'SYNTHETIC_BEARER',
    reasoning:'SYNTHETIC_REASONING',grant:'SYNTHETIC_PERMIT',
    trace:[{id:'pair-credential',name:'SYNTHETIC_NOTES',source:'SYNTHETIC_BODY',reason:'included',cost:4,position:0,depth:null}],
    macroEvents:[{module:'declaration',sequence:1,offset:0,effect:'replace',type:'setvar',variable:'weather',value:'SECRET_VALUE'}]}
  const exported=safeInspectorExport(seeded as Inspection)
  expect(JSON.parse(exported)).toMatchObject({schemaVersion:1,fingerprint:inspection.digest,macros:[{variable:'weather',effect:'replace'}]})
  expect(exported).not.toMatch(/SYNTHETIC_|SECRET_VALUE|pair-credential|credential|authorization|grant/)
  expect(Buffer.byteLength(exported)).toBeLessThanOrEqual(256*1024)
  const oversized={...inspection,trace:Array.from({length:512},(_,index)=>({
    id:'module-'+index+'a'.repeat(140),category:'shape'.repeat(30),reason:'limited'.repeat(22),
    rule:'policy'.repeat(25),cost:1,position:null,depth:null
  }))}
  expect(()=>safeInspectorExport(oversized)).toThrow('inspector-export-limit')
}))

test('explicit message copies redact recognizable tokens without changing the inspected artifact',()=>{
  const original='Read the tide. #pair='+'9'.repeat(48)+' Bearer DEMO_SECRET_TOKEN API key: "arbitrary-secret" nvapi-fake27tokens.'
  expect(redactCopiedText(original)).toBe('Read the tide. #pair=[redacted] Bearer [redacted] API key: "[redacted]" [redacted].')
  expect(original).toContain('DEMO_SECRET_TOKEN')
  expect(redactCopiedText('Lower quay — a pair of lanterns.')).toBe('Lower quay — a pair of lanterns.')
})
