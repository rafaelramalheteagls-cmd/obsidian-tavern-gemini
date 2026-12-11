import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify'
import staticFiles from '@fastify/static'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { OwnerAccess } from './access.ts'
import { credentialChange,directRequest,resolveCandidate,action,createChat,id,pair,start,stop,workspaceDefaults,workspacePreferences,inspectComparison,
  type AttemptInspection,type ChatItem,type StreamItem,type View,type WorkspacePreferences } from '@tavern/contracts'
import { adoptChronicle,bindingMatches,ensureUnfiled,unfiledCampaign,ensure,matches,guardOf,type Gateway,type Repository } from '@tavern/core'
import {retryableTurn} from '@tavern/chat-engine'
import { retrieve } from '@tavern/memory-engine'
import { existsSync,readFileSync,renameSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { FakeGateway, ProductionGateway } from '@tavern/provider-gateway'
import { recover } from '@tavern/database'
import { Narrative,hash } from './index.ts'
import { generate } from './generation.ts'
import { plan } from './planner.ts'
import {gatewaySettings,profileSettings} from './bound-planner.ts'
import {CompilationBlocked,prepareGeneration,requireDispatchable} from './prepare-generation.ts'

import { LiveReviews } from './live.ts'
import {ChronicleService,historicalSpeakers,summarizeSession} from './chronicles.ts'
import {historicalOmp,ompSource} from './omp-history.ts'
import {classifyOmpContinuation,missingNexusPlan,nexusEvidence,parseOmp,rewrapNexusContinuity} from '@tavern/core'
import {ompContract,resolvePresetPlan,sameOmpShape} from '@tavern/prompt-engine'
import {CardTransfer} from './card-transfer.ts'
import {EngineManager,engineErrors,engineBodyLimit,presetFileLimit} from './engine.ts'
import {PersonaService} from './personas.ts'
import {CharacterLibraryService} from './characters.ts'
import {CharacterAssets,assetLimit} from './character-assets.ts'
import {characterAssetId,playCharacter} from '@tavern/contracts'
import { Profiles } from './profiles.ts'
import { deleteCredential,storeCredential } from './vault.ts'
import {ModelLibrary,modelSettings,type LocalTokenizer} from './models.ts'
import {inspectArtifact,type InspectorPlan,type InspectionTarget} from './inspection-artifact.ts'
import {activationInspection,compareCompilation,comparisonOptions,InspectorHistory} from './inspector.ts'
const secret = ()=>randomBytes(24).toString('hex')
type Session = { owner:string; csrf:string; expires:number }
export async function openLocal(repo:Repository, gateway:Gateway = new FakeGateway(), serveAssets=true, dataRoot?:string, onPaired?:()=>void,
  tokenizers:readonly LocalTokenizer[]=[], hosted?:{host?:string;port?:number;autoPair?:boolean}) {
  const profiles=dataRoot ? new Profiles(dataRoot) : undefined
  const assets=dataRoot?new CharacterAssets(dataRoot):undefined
  const library=assets?CharacterLibraryService.open(repo,id=>assets.has(id)):null
  const personas=assets?PersonaService.open(repo,id=>assets.has(id)):null
  const usedAsset=(id:string)=>!!(library?.usesAsset(id)||personas?.usesAsset(id)||
    Object.values(repo.read().campaigns).some(campaign=>campaign.cover===id))
  const cards=assets&&library?new CardTransfer(library,assets,usedAsset):null
  const engine=repo.readPresets&&repo.writePresets?new EngineManager(repo):null
  recover(repo)
  const initial=repo.read()
  const workspacePath=dataRoot?join(dataRoot,'workspace-preferences.json'):undefined
  function loadWorkspace(){
    try{return workspacePath?workspacePreferences.parse(JSON.parse(readFileSync(workspacePath,'utf8'))):null}
    catch{return null}
  }
  let workspace=loadWorkspace()
  function saveWorkspace(path:string,value:WorkspacePreferences){
    const temporary=path+'.'+secret()
    writeFileSync(temporary,JSON.stringify(value),{flag:'wx',mode:0o600})
    renameSync(temporary,path)
    workspace=value
    return value
  }
  if(workspacePath&&dataRoot&&!existsSync(workspacePath)&&!existsSync(join(dataRoot,'connections.json'))&&
    !Object.keys(initial.stories).length&&!Object.keys(initial.campaigns).length&&
    !Object.keys(repo.readPresets?.().presets??{}).length&&!Object.keys(repo.readLibrary?.().characters??{}).length&&
    !Object.keys(repo.readPersonas?.().personas??{}).length)
    saveWorkspace(workspacePath,{...workspaceDefaults,autoRepairNexus:true})
  const autoRepair=()=>workspace?.autoRepairNexus===true
  const app = new Narrative(repo, Date.now,false,autoRepair)
  const models=dataRoot?new ModelLibrary(dataRoot,app):undefined
  const chronicles=new ChronicleService(app,id=>!!assets?.has(id),id=>!!profiles?.catalog().profiles.some(p=>p.id===id))
  if(Object.values(initial.stories).some(story=>!initial.sessions[story.id]))
    repo.write(state=>{for(const story of Object.values(state.stories))adoptChronicle(state,story)})
  const live=profiles && dataRoot ? new LiveReviews(dataRoot,profiles,app,gateway,Date.now,models,tokenizers) : undefined
  const access=dataRoot && profiles?new OwnerAccess(dataRoot,profiles):undefined
  const server = Fastify({logger:false,bodyLimit:48*1024,requestTimeout:15000})
  server.addContentTypeParser('application/octet-stream',{parseAs:'buffer'},(_req,body,done)=>done(null,body))
  let code = secret()
  const pairUntil = Date.now()+10*60*1000
  const sessions = new Map<string,Session>()
  const lastPlans = new Map<string, {branch:string;epoch:number;attempt:string;plan:InspectorPlan&{usage?:NonNullable<AttemptInspection['usage']>}}>()
  const inspectorHistory=new InspectorHistory()
  const diagnostics: Record<string,unknown>[]=[]
  function record(event:Record<string,unknown>) {
    if(!dataRoot)return
    diagnostics.push(event)
    if(diagnostics.length>32) diagnostics.shift()
    try {
      writeFileSync(join(dataRoot,'live-diagnostics.json'),JSON.stringify(diagnostics,null,2),{mode:0o600})
    } catch { /* Local diagnostics must not affect generation. */ }
  }
  const active = new Map<string,{controller:AbortController;owner:string}>()
  let hostedOwner:string|undefined
  const session = (req:FastifyRequest) => {
    const headerToken=hosted?typeof req.headers['x-tavern-session']==='string'?req.headers['x-tavern-session']:undefined:undefined
    const token=req.headers.cookie?.match(/(?:^|;\s*)ot=([a-f0-9]{48})(?:;|$)/)?.[1]??headerToken
    const s=token && sessions.get(token)
    ensure(s && s.expires > Date.now(),'unauthorized')
    return s
  }
  const cookieAttrs=(req:FastifyRequest)=>{
    if(!hosted)return 'Path=/; HttpOnly; SameSite=Strict; Max-Age=43200'
    const proto=String(req.headers['x-forwarded-proto']??req.protocol??'').split(',')[0]?.trim()
    return proto==='https'?'Path=/; HttpOnly; SameSite=None; Secure; Max-Age=43200':'Path=/; HttpOnly; SameSite=Lax; Max-Age=43200'
  }
  server.setErrorHandler((err,_req,res)=>{
    const message=err instanceof Error ? err.message : ''
    const code=['compilation-blocked',...engineErrors,'card-json','card-json-size','card-json-complexity','card-json-key','card-json-duplicate','card-shape','card-lorebook','card-format','card-version','card-file-size','card-png','card-png-crc','card-png-metadata','card-png-duplicate','card-png-missing','card-v2-recovery','card-base64','card-animation','card-stage-full','card-stage-expired','card-target-mismatch','stale','key-conflict','unauthorized','forbidden','unknown-branch','context-overflow','invalid-balance','invalid-text','destination','delete-credential-first','authorization-required','credential-unavailable','credential-storage','model-required','budget-exhausted','operation-not-authorized','timeout','rate-limit','quota','permission','upstream','network','tls','dns','redirect','empty','protocol','unknown-character','unknown-character-revision','character-too-large','archived-character','unknown-collection','collection-name-taken','too-many-collections','asset-size','asset-dimensions','asset-in-use','asset-busy','unknown-asset','unsafe-asset-path','animated-image','invalid-image','unknown-persona','unknown-persona-revision','archived-persona','campaign-unavailable','campaign-archived','session-busy','invalid-session','invalid-opening','invalid-character-binding','invalid-persona-binding','unknown-profile','invalid-campaign-character'].includes(message)?message:'invalid-request'
    res.code(typeof err==='object'&&err!==null&&'statusCode' in err&&err.statusCode===413?413:code==='unauthorized'?401:code==='forbidden'?403:['stale','key-conflict'].includes(code)?409:400).send({code,...(err instanceof CompilationBlocked?{inspection:err.inspection}:{})})
  })
  server.addHook('onRequest',async(req,res)=>{
    res.headers({
      'content-security-policy':hosted
        ?"default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; base-uri 'none'; object-src 'none'; form-action 'none'"
        :"default-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'",
      'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
      'cross-origin-resource-policy':hosted?'cross-origin':'same-origin'
    })
    if(!hosted){
      const host = '127.0.0.1:'+req.raw.socket.localPort
      const origin = 'http://'+host
      ensure(req.headers.host===host && (!req.headers.origin || req.headers.origin===origin),'forbidden')
      if (req.method==='POST'){
        const type=req.headers['content-type']?.split(';')[0]
        const upload=['/api/character-assets','/api/cards/import/preview','/api/cards/import/recover-v2','/api/engine/import'].includes(req.url)&&type==='application/octet-stream'
        ensure(req.headers.origin===origin&&(type==='application/json'||upload),'forbidden')
      }
    }else{
      const reqHost=String(req.headers['x-forwarded-host']??req.headers.host??'').split(',')[0]?.trim()??''
      if(req.headers.origin){
        let originHost=''
        try{originHost=new URL(req.headers.origin).host}catch{originHost=''}
        const localTarget=/^(?:127\.0\.0\.1|localhost|0\.0\.0\.0)(?::\d+)?$/.test(reqHost)
        ensure(!!originHost && (originHost===reqHost || localTarget),'forbidden')
      }
      if (req.method==='POST'){
        const type=req.headers['content-type']?.split(';')[0]
        const upload=['/api/character-assets','/api/cards/import/preview','/api/cards/import/recover-v2','/api/engine/import'].includes(req.url)&&type==='application/octet-stream'
        ensure(type==='application/json'||upload,'forbidden')
      }
    }
  })
  server.post('/api/pair',async(req,res)=>{
    const parsed=pair.parse(req.body)
    ensure(Date.now()<pairUntil && code && code===parsed.code,'unauthorized')
    code=''
    const token=secret()
    if(!hostedOwner){hostedOwner=hash(token);access?.pair(hostedOwner);onPaired?.()}
    sessions.set(token,{owner:hostedOwner,csrf:secret(),expires:Date.now()+12*3600000})
    res.header('set-cookie','ot='+token+'; '+cookieAttrs(req))
    return {paired:true}
  })
  await server.register(async api=>{
    api.addHook('onRequest',async req=>{
      if(hosted?.autoPair && req.method==='GET' && req.url==='/api/session')return
      const s=session(req)
      if(req.method==='POST') ensure(req.headers['x-csrf']===s.csrf,'forbidden')
    })
    api.get('/session',async(req,res)=>{
      const headerToken=hosted?typeof req.headers['x-tavern-session']==='string'?req.headers['x-tavern-session']:undefined:undefined
      const existingToken=req.headers.cookie?.match(/(?:^|;\s*)ot=([a-f0-9]{48})(?:;|$)/)?.[1]??headerToken
      const existing=existingToken && sessions.get(existingToken)
      if(existing && existing.expires > Date.now()){
        return {csrf:existing.csrf,...(hosted?.autoPair&&existingToken?{token:existingToken}:{})}
      }
      if(hosted?.autoPair){
        const token=secret(),csrf=secret()
        if(!hostedOwner){hostedOwner=hash(token);access?.pair(hostedOwner);onPaired?.()}
        sessions.set(token,{owner:hostedOwner,csrf,expires:Date.now()+12*3600000})
        res.header('set-cookie','ot='+token+'; '+cookieAttrs(req))
        return {csrf,token}
      }
      return {csrf:session(req).csrf}
    })
    if(engine){
      api.get('/engine',async()=>engine.list())
      api.get('/engine/editor',async req=>engine.read(req.query))
      api.get('/engine/bindings',async()=>engine.bindings())
      api.post('/engine/create',async req=>engine.create(req.body))
      api.post('/engine/save',{bodyLimit:engineBodyLimit},async req=>engine.save(req.body))
      api.post('/engine/duplicate',async req=>engine.duplicate(req.body))
      api.post('/engine/archive',async req=>engine.archive(req.body))
      api.post('/engine/restore',async req=>engine.restore(req.body))
      api.post('/engine/import',{bodyLimit:presetFileLimit},async req=>engine.stage(session(req).owner,req.body as Buffer))
      api.post('/engine/confirm',async req=>engine.confirm(session(req).owner,req.body))
      api.post('/engine/bind',async req=>engine.bind(req.body))
      api.post('/engine/preview',{bodyLimit:engineBodyLimit},async req=>engine.preview(req.body))
    }
    if(workspacePath){
      api.get('/workspace/preferences',async()=>workspace)
      api.post('/workspace/preferences',async req=>saveWorkspace(workspacePath,workspacePreferences.parse(req.body)))
    }
    api.post('/renew',async(req,res)=>{
      live?.clear()
      const old=session(req)
      const token=secret(), csrf=secret()
      for(const [k,v] of sessions) if(v===old) sessions.delete(k)
      sessions.set(token,{owner:old.owner,csrf,expires:Date.now()+12*3600000})
      res.header('set-cookie','ot='+token+'; '+cookieAttrs(req))
      return {csrf,...(hosted?.autoPair?{token}:{})}
    })
    if(profiles && live && access && dataRoot) {
      api.get('/access/status',async req=>access.describe(session(req).owner))
      api.get('/access',async req=>access.status(session(req).owner))
      api.post('/access',async req=>{
        ensure(!active.size,'authorization-required')
        live.clear()
        return access.activate(session(req).owner,req.body)
      })
      api.post('/access/revoke',async req=>{
        const owner=session(req).owner
        access.revoke();live.clear()
        for(const [id,task] of active)if(task.owner===owner){task.controller.abort();app.cancel(owner,id)}
        return {revoked:true}
      })
      api.get('/connections',async()=>profiles.catalog())
      api.post('/connections',async req=>{live.clear();lastPlans.clear();access.revoke('profile-changed');return profiles.save(req.body)})
      api.post('/connections/select',async req=>{live.clear();lastPlans.clear();access.revoke('profile-changed');return profiles.select(id.parse(req.body))})
      api.post('/connections/credential',{bodyLimit:8*1024},async req=>{
        const change=credentialChange.parse(req.body)
        const catalog=profiles.catalog()
        const profile=catalog.profiles.find(item=>item.id===change.profileId)
        ensure(profile&&profile.base===change.base&&profile.provisioned===change.provisioned,'stale')
        ensure(profile.base.startsWith('https:')&&(change.operation==='delete'||profile.auth!=='keyless'),'forbidden')
        if(catalog.selected===profile.id){
          ensure(!active.size,'authorization-required')
          live.clear();lastPlans.clear();access.revoke('credential-changed')
        }
        if(change.operation==='save')storeCredential(dataRoot,profile,change.key)
        else deleteCredential(dataRoot,profile)
        return profiles.catalog()
      })
      api.post('/live/dismiss',async req=>{live.dismiss(session(req).owner,req.body);return {closed:true}})
      api.post('/live/review',async req=>live.review(session(req).owner,req.body))
      api.post('/live/models/review',async req=>live.models(session(req).owner,id.parse(req.body)))
      api.post('/live/models/confirm',async req=>{
        const {gateway}=live.consume(session(req).owner,req.body,'models')
        return gateway.discoverModels(new AbortController().signal)
      })
      api.post('/connections/test/review',async req=>live.test(session(req).owner,id.parse(req.body)))
      api.post('/connections/test/confirm',async req=>{
        const {testConnection}=live.consume(session(req).owner,req.body,'test')
        ensure(testConnection,'authorization-required')
        return testConnection(new AbortController().signal)
      })
      api.post('/connections/models',async req=>{
        ensure(req.body==='demo' && gateway instanceof FakeGateway,'authorization-required')
        return gateway.discoverModels(AbortSignal.timeout(1000))
      })
    }
    if(models){
      api.get('/model-profiles',async()=>models.list())
      api.post('/model-profiles',async req=>models.save(req.body))
      api.post('/model-profiles/bind',async req=>{
        const result=models.bind(req.body)
        live?.clear()
        lastPlans.clear()
        access?.revoke('profile-changed')
        return {configuration:result}
      })
    }
    if(library&&assets){
      api.get('/characters',async()=>library.list())
      api.get<{Params:{id:string};Querystring:{revision?:string}}>('/characters/:id',async req=>
        library.editor(id.parse(req.params.id),req.query.revision===undefined?undefined:id.parse(req.query.revision)))
      api.post('/characters',{bodyLimit:512*1024},async req=>library.save(req.body))
      api.post('/characters/selection',async req=>library.select(req.body))
      api.post('/characters/collections',async req=>library.collection(req.body))
      api.post('/characters/play',async req=>{
        const command=playCharacter.parse(req.body)
        const revision=library.forPlay(command.id)
        return {branch:app.createSession(session(req).owner,{key:command.key,
          title:revision.fields.name,characterRevision:revision.id})}
      })
    }
    if(personas){
      api.get('/personas',async()=>personas.list())
      api.get<{Params:{id:string};Querystring:{revision?:string}}>('/personas/:id',async req=>
        personas.editor(id.parse(req.params.id),req.query.revision===undefined?undefined:id.parse(req.query.revision)))
      api.post('/personas',{bodyLimit:256*1024},async req=>personas.save(req.body))
      api.post('/personas/action',async req=>personas.act(req.body))
      api.post('/personas/default',async req=>personas.setDefault(req.body))
    }
    if(assets&&(library||personas)){
      api.post('/character-assets',{bodyLimit:assetLimit},async req=>assets.upload(req.body as Buffer))
      api.get<{Params:{id:string}}>('/character-assets/:id',async(req,res)=>
        res.type('image/webp').send(assets.read(characterAssetId.parse(req.params.id))))
      api.post('/character-assets/remove',async req=>{
        assets.remove(characterAssetId.parse(req.body),usedAsset)
        return {removed:true}
      })
    }
    if(cards){
      api.post('/cards/import/preview',{bodyLimit:assetLimit},async req=>cards.preview(session(req).owner,req.body as Buffer))
      api.post('/cards/import/recover-v2',{bodyLimit:assetLimit},async req=>cards.preview(session(req).owner,req.body as Buffer,true))
      api.get<{Params:{ticket:string}}>('/cards/import/image/:ticket',async(req,res)=>
        res.type('image/webp').send(cards.image(session(req).owner,req.params.ticket)))
      api.post('/cards/import/confirm',async req=>cards.confirm(session(req).owner,req.body))
      api.post('/cards/cancel',async req=>cards.cancel(session(req).owner,req.body))
      api.post('/cards/export/preview',async req=>cards.reviewExport(session(req).owner,req.body))
      api.post('/cards/export/download',async(req,res)=>{
        const ready=cards.download(session(req).owner,req.body)
        return res.type(ready.type).header('content-disposition','attachment; filename="'+ready.preview.filename+'"').send(ready.body)
      })
    }
    api.get('/chronicles',async()=>chronicles.list())
    api.post('/campaigns',async req=>chronicles.campaign(req.body))
    api.post('/campaigns/archive',async req=>chronicles.archive(req.body))
    api.post('/sessions',async req=>chronicles.create(session(req).owner,req.body))
    api.post('/sessions/update',async req=>{
      const result=chronicles.update(req.body)
      lastPlans.clear()
      return result
    })
    api.post('/sessions/resume',async req=>chronicles.resume(req.body))
    api.get('/chats',async()=>{
      const s=repo.read()
      return Object.values(s.branches).map((b):ChatItem=>({
        branch:b.branch, title:s.sessions[b.story]?.title??s.stories[b.story]!.title, branchName:b.name,created:s.stories[b.story]!.created
      })).reverse().sort((a,b)=>b.created-a.created)
    })
    api.post('/chats',async req=>({branch:app.createSession(session(req).owner,createChat.parse(req.body))}))
    api.get('/roleplay/default',async()=>{
      const binding=repo.read().campaigns[unfiledCampaign]?.defaultPreset
      return binding?{binding,name:repo.readPresets?.().presetRevisions[binding.revision]?.name??binding.preset}:null
    })
    api.post('/roleplay/default',async req=>{
      const branch=typeof req.body==='object'&&req.body!==null&&Object.keys(req.body).length===1&&
        'clear' in req.body&&req.body.clear===true?null:id.parse(req.body)
      return repo.write(state=>{
        const story=branch?state.branches[branch]?.story:undefined
        const selected=story?state.sessions[story]?.configuration:undefined
        const config=selected?state.sessionConfigurations[selected]:undefined
        const binding=config?.preset
        if(branch){
          const presets=repo.readPresets?.()
          ensure(binding&&presets?.presets[binding.preset]&&!presets.presets[binding.preset]!.archived&&
            bindingMatches(binding,presets.presetRevisions[binding.revision]),'invalid-preset-binding')
        }
        const defaults=branch?ensureUnfiled(state,Date.now()):state.campaigns[unfiledCampaign]
        if(!defaults)return {saved:true}
        defaults.defaultPreset=binding??null
        defaults.defaultModel=config?.model??null
        return {saved:true}
      })
    })
    api.get<{Params:{branch:string}}>('/chats/:branch',async(req):Promise<View>=>{
      const v=app.view(id.parse(req.params.branch))
      const state=repo.read()
      const a=Object.values(state.attempts).filter(a=>a.owner===session(req).owner && matches(a,v.guard) &&
        (a.status==='partial'||a.status==='ready') && a.mode!=='impersonate').sort((a,b)=>b.created-a.created)[0]
      const presets=repo.readPresets?.()
      const candidateOmp=historicalOmp(a,presets)
      const candidate=a?{attempt:a.id,text:state.candidates[a.id]!.text,partial:a.status==='partial',profile:a.profile,
        ...(candidateOmp?{omp:candidateOmp}:{})}:undefined
      const version=v.character
      const character=version?{name:version.fields.name,firstMessage:version.fields.firstMessage,
        avatar:version.fields.avatar,revision:version.number}:undefined
      const persona=v.persona?{name:v.persona.revision.fields.name,avatar:v.persona.revision.fields.avatar,
        revision:v.persona.revision.number,source:v.persona.source}:v.persona
      const info=summarizeSession(state,req.params.branch)
      const {messages,openingSpeaker}=historicalSpeakers(repo,state,v.history,info)
      const history=messages.map((message,index)=>{
        const revision=v.history[index]
        const source=ompSource(state,revision)
        const omp=source&&historicalOmp(source,presets)
        const original=revision?.derived&&revision.kind==='repair-nexus'?state.revisions[revision.derived]:undefined
        const repair=original?{automatic:revision?.automaticRepair===true,originalText:original.text}:undefined
        return {...message,...(omp?{omp}:{}),...(repair?{repair}:{})}
      })
      const tail=history.at(-1)
      const binding=v.configuration?.preset
      const current=tail?.role==='assistant'&&binding?.strategy==='native'&&v.preset?
        ompContract(v.preset,resolvePresetPlan(v.preset,binding,'continue'),'continue',tail.text,'omp' in tail?tail.omp:undefined):
        undefined
      const prior=tail&&'omp' in tail?tail.omp:undefined
      const retryTurn=a?undefined:retryableTurn(state,v.guard)
      const lastAttempt=tail&&v.history.at(-1)?.attempt
      const canRepair=prior&&tail&&lastAttempt&&state.attempts[lastAttempt]?.status==='accepted'&&rewrapNexusContinuity(tail.text,prior)
      const canComplete=prior&&tail&&lastAttempt&&current?.sequence&&sameOmpShape(prior,current)&&
        state.attempts[lastAttempt]?.status==='accepted'&&missingNexusPlan(tail.text,prior)
      const ompContinue=tail&&current?.sequence?(prior&&!sameOmpShape(prior,current)?'ambiguous':
        classifyOmpContinuation(tail.text,current)):undefined
      return {...(info?{session:{...info,...(openingSpeaker?{openingSpeaker}:{})}}:{}),
        ...(persona!==undefined?{persona}:{}),...(character?{character}:{}),...(candidate?{candidate}:{}),
        ...(ompContinue?{ompContinue}:{}),...(canRepair?{repairNexus:'continuity-wrappers' as const}:
          canComplete?{repairNexus:'missing-nexus' as const,...(canComplete.category?{repairCategory:canComplete.category}:{})}:{}),
        ...(v.configuration?.model!==undefined?{model:v.configuration.model}:{}),
        ...(retryTurn?{retryTurn}:{}),...(binding?{presetStatus:{name:v.preset?.name??binding.preset,
          strategy:binding.strategy,available:bindingMatches(binding,v.preset)}}:{}),
        guard:v.guard,coins:v.coins,history,alternatives:v.alternatives.map(r=>r.id)}
    })
    function inspectionSettings(){
      const catalog=profiles?.catalog()
      const connection=catalog?.profiles.find(item=>item.id===catalog.selected)
      const target:InspectionTarget={gateway,...(connection?{connection}:{})}
      const settings=modelSettings(connection?profileSettings(connection):gatewaySettings(gateway),models,connection,tokenizers)
      return {target,settings}
    }
    function localInspection(b:string,owner:string){
      const v=app.view(b)
      const recent=lastPlans.get(owner)
      if(recent?.branch===b && recent.epoch===v.guard.epoch) return {...recent.plan,last:true,attempt:recent.attempt}
      const {target,settings}=inspectionSettings()
      const context={guard:guardOf(v.guard),story:v.story,coins:v.coins,actor:'guide',history:v.history,character:v.character,persona:v.persona,
        preset:v.preset,configuration:v.configuration,operation:'normal' as const,mode:'normal' as const,compilation:undefined,
        memories:retrieve(repo.read(),v.guard.head,'guide'),base:v.guard.head,prefix:'',resumed:false}
      const resolved=settings.resolve?.(context)??settings
      const result=plan(context,resolved.contextLimit,resolved.output,resolved.estimator,resolved)
      return {...inspectArtifact(result,context,resolved,target,'preview'),last:false}
    }
    api.get<{Params:{branch:string}}>('/inspect/:branch',async req=>localInspection(id.parse(req.params.branch),session(req).owner))
    api.post('/inspect/preview',async req=>{
      const command=start.parse(req.body)
      const {target,settings}=inspectionSettings()
      const prepared=prepareGeneration(app,session(req).owner,command,settings,target.connection?.id)
      return inspectArtifact(prepared.inspection,prepared.context,prepared.settings,target,'op-'+command.key)
    })
    api.post('/inspect/activation',async req=>{
      const {target,settings}=inspectionSettings()
      return activationInspection(app,start.parse(req.body),settings,target)
    })
    api.get<{Params:{branch:string}}>('/inspect/options/:branch',async req=>comparisonOptions(app,models,id.parse(req.params.branch)))
    api.post('/inspect/compare',async req=>{
      const {target,settings}=inspectionSettings()
      return compareCompilation(app,session(req).owner,inspectComparison.parse(req.body),settings,target)
    })
    api.get<{Params:{branch:string}}>('/inspect/history/:branch',async req=>inspectorHistory.choices(app,id.parse(req.params.branch)))
    api.get<{Params:{branch:string;attempt:string}}>('/inspect/history/:branch/:attempt',async req=>
      inspectorHistory.detail(app,id.parse(req.params.branch),session(req).owner,id.parse(req.params.attempt)))
    api.get<{Params:{branch:string}}>('/inspect/quick/:branch',async req=>{
      const result=localInspection(id.parse(req.params.branch),session(req).owner)
      return {budget:result.budget,last:result.last,status:'status' in result?result.status:'compiled',
        messages:result.messages.length,diagnostics:'diagnostics' in result?result.diagnostics.length:0,
        ...('ledger' in result?{remaining:result.ledger.remaining,reasoning:result.ledger.reasoning}:{})}
    })
    api.get<{Params:{branch:string}}>('/budget/:branch',async req=>{
      const v=app.view(id.parse(req.params.branch))
      const recent=lastPlans.get(session(req).owner)
      if(recent?.branch===v.guard.branch&&recent.epoch===v.guard.epoch)return recent.plan.budget
      const catalog=profiles?.catalog()
      const selected=catalog?.profiles.find(p=>p.id===catalog.selected)
      if(!v.configuration?.model&&!v.configuration?.preset&&!selected?.modelProfile)return null
      const settings=modelSettings(selected?profileSettings(selected):gatewaySettings(gateway),models,selected,tokenizers)
      return plan({guard:guardOf(v.guard),story:v.story,coins:v.coins,actor:'guide',history:v.history,character:v.character,persona:v.persona,
        preset:v.preset,configuration:v.configuration,operation:'normal',mode:'normal',compilation:undefined,
        memories:retrieve(repo.read(),v.guard.head,'guide'),base:v.guard.head,prefix:'',resumed:false},
        settings.contextLimit,settings.output,settings.estimator,settings).budget
    })
    api.post('/candidate',async req=>{
      const {key,attempt,decision}=resolveCandidate.parse(req.body)
      const item=repo.read().attempts[attempt]
      ensure(item && item.mode!=='impersonate' && !active.size,'invalid-request')
      const op=decision==='discard'?'discard':item.status==='partial'?'acceptPartial':'accept'
      app.execute(session(req).owner,{op,key,attempt})
      return {branch:item.branch}
    })
    api.post('/action',async req=>{
      const cmd=action.parse(req.body)
      if(cmd.op==='repair-nexus')ensure(!active.size&&!cmd.text,'invalid-request')
      const result=app.execute(session(req).owner,cmd.op==='edit'?{...cmd,op:'edit'}:{...cmd,op:cmd.op})
      return {branch:cmd.op==='edit'||cmd.op==='fork'||cmd.op==='repair-nexus'?result:cmd.guard.branch}
    })
    api.post('/cancel',async req=>{
      const {attempt}=stop.parse(req.body)
      const owner=session(req).owner
      const status=app.cancel(owner,attempt)
      const running=active.get(attempt)
      if (running?.owner===owner) running.controller.abort()
      return {status}
    })
    api.post('/generate',(req,res)=>dispatch(req,res,false))
    if(live) api.post('/live/send',(req,res)=>dispatch(req,res,true))
    if(live && access)api.post('/live/direct',(req,res)=>dispatch(req,res,true,true))
    async function dispatch(req:FastifyRequest,res:FastifyReply,supervised:boolean,direct=false) {
      const owner=session(req).owner
      ensure(supervised || !profiles || profiles.catalog().selected==='demo','authorization-required')
      const requested=direct?directRequest.parse(req.body):null
      const operation=requested?.resume?'resume':requested?.command.mode
      const started=performance.now()
      const runId=operation?secret():undefined
      const trace=(event:string,details:Record<string,unknown>={})=>{
        if(runId)record({runId,operation,event,elapsedMs:Math.round(performance.now()-started),...details})
      }
      trace('requested')
      const approved=(()=>{
        try {
          if(supervised) ensure(!active.size && (direct || !access?.status(owner)),'authorization-required')
          if(!direct)return supervised?live!.consume(owner,req.body,'chat'):undefined
          const permit=live!.direct(owner,req.body,access!)
          trace('reserved',{estimatedTokens:permit.reservedTokens})
          return permit
        } catch(error) {
          if(direct){
            const code=error instanceof Error?error.message:''
            const classification=['authorization-required','operation-not-authorized','budget-exhausted','credential-unavailable','forbidden','stale','context-overflow','compilation-blocked'].includes(code)?code:'request-refused'
            trace('refused',{classification,reason:access!.describe(owner).reason})
          }
          throw error
        }
      })()
      const command=approved?.chat?.command??start.parse(req.body)
      const attempt='op-'+command.key
      const state=repo.read()
      const prior=state.receipts[attempt]
      const resume=approved?.chat?.resume
      const story=state.branches[command.guard.branch]?.story
      const configuration=story?state.sessions[story]?.configuration:undefined
      if(prior&&(state.attempts[attempt]?.compilation||state.attempts[attempt]?.modelPlan)){
        ensure(state.attempts[attempt]?.owner===owner,'key-conflict')
        return res.code(409).send({code:'duplicate'})
      }
      if(!prior)ensure(![...active.values()].some(run=>run.owner===owner),'session-busy')
      const sessionConfiguration=configuration?state.sessionConfigurations[configuration]:undefined
      const prepared=approved?.prepared??(()=>{
        if(prior||!command.inspectionDigest&&!sessionConfiguration?.preset&&!sessionConfiguration?.model)return undefined
        const staged=prepareGeneration(app,owner,command,modelSettings(gatewaySettings(gateway),models,undefined,tokenizers))
        return {...staged,inspection:inspectArtifact(staged.inspection,staged.context,staged.settings,{gateway},attempt)}
      })()
      if(prepared)requireDispatchable(prepared.inspection,command.inspectionDigest)
      const acceptedId=app.execute(owner,prepared?.command??{...command,op:'begin',...(approved?{profile:approved.profile}:{})})
      ensure(acceptedId===attempt,'invalid-request')
      if(prior) return res.code(409).send({code:'duplicate'})
      const controller=new AbortController()
      active.set(attempt,{controller,owner})
      const disconnect=()=>{
        if(!res.raw.writableEnded) {
          controller.abort()
          app.cancel(owner,attempt)
        }
      }
      res.raw.once('close',disconnect)
      res.hijack()
      res.raw.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.raw.flushHeaders()
      let reasoning=false,visibleChunks=0,status='disconnected'
      let observed:InspectorPlan|undefined
      let usage:AttemptInspection['usage']
      let outcome:Awaited<ReturnType<typeof generate>>|undefined
      let deliverySummary:NonNullable<AttemptInspection['transport']>|undefined
      let structure:AttemptInspection['structure']
      const attemptGateway=approved?.gateway??gateway
      function summarize(terminal:string):NonNullable<AttemptInspection['transport']>{
        const delivery=observed?attemptGateway.delivery:undefined
        const artifact=observed?.pro.request
        const contract=observed?.pro.omp
        const visible=outcome?.visible
        const raw=command.completeTrackers?repo.read().candidates[attempt]?.text:visible!==undefined&&contract?.mode==='continue'?
          (repo.read().attempts[attempt]?.prefix??'')+visible:visible
        const parsed=contract&&visible?.trim()&&raw!==undefined?parseOmp(raw,contract):undefined
        if(parsed)structure={structure:parsed.structure,diagnostics:parsed.diagnostics.slice(0,64),uncertainty:parsed.uncertainty}
        return {gateway:!!observed,elapsedMs:Math.round(performance.now()-started),status:terminal,
          ...(delivery?{attempts:delivery.attempts,httpStatus:delivery.httpStatus,termination:delivery.termination,
            timeoutStage:terminal==='timeout'?delivery.stage:null}:{}),
          ...(delivery?.returnedModel?{returnedModel:delivery.returnedModel}:{}),
          ...(delivery?.retryAt!==undefined?{retryAt:delivery.retryAt}:{}),
          ...(delivery?.wireVisibleSha256?{wireVisibleSha256:delivery.wireVisibleSha256}:{}),
          ...(delivery?.responseLimit?{responseLimit:delivery.responseLimit}:{}),
          ...(typeof artifact?.parameters.stream==='boolean'?{streaming:artifact.parameters.stream}:{}),
          ...(delivery?.attempts&&artifact?.bodyHash?{requestFingerprint:artifact.bodyHash,settings:artifact.parameters}:{}),
          ...(observed?{compilationFingerprint:observed.digest,canonicalFingerprint:hash(observed.pro.canonical??observed.messages)}:{}),
          ...(outcome?{finishReason:outcome.finishReason,visible:!!visible?.trim(),partial:outcome.status==='partial',
            completed:outcome.completed,...(approved?{reasoning}:{})}:{}),
          ...(parsed&&contract&&raw!==undefined?{nexus:nexusEvidence(raw,contract,parsed,outcome!.completed&&outcome!.finishReason==='stop')}:{})}
      }
      const send=async(event:StreamItem)=>{
        if(event.type==='phase' && event.phase==='reasoning')reasoning=true
        if(event.type==='text' && event.text.trim())visibleChunks++
        if(event.type==='end')status=event.status
        if(res.raw.destroyed) return
        if(!res.raw.write(JSON.stringify(event)+'\n')) await once(res.raw,'drain',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])})
      }
      try {
        if(approved) await send({type:'phase',phase:'connecting'})
        const inspection=prepared?.inspection
        if(!command.completeTrackers&&inspection&&'omp' in inspection&&inspection.omp)
          await send({type:'omp',contract:inspection.omp,prefix:repo.read().attempts[attempt]!.prefix})
        const retain=direct && command.mode!=='impersonate'
        const result=outcome=await generate(retain?new Narrative(repo,Date.now,true,autoRepair):app,attemptGateway,owner,attempt,controller.signal,
          text=>send({type:'text',text}),!(direct && command.mode==='alternative'),
          approved?.chat?{digest:approved.chat.digest,exposed:text=>send({type:'exposed',text}),phase:phase=>send({type:'phase',phase})}:undefined,
          prepared?.inspection,prepared?.settings.estimator,(compiled,context)=>{
            observed=prepared?.inspection??inspectArtifact(compiled,context,gatewaySettings(gateway),{gateway},attempt)
          })
        if('accounting' in result)usage=result.accounting
        if(resume && (result.status==='ready'||result.status==='partial')) app.execute(owner,{op:'discard',attempt:resume,key:'drop-'+command.key})
        const compiled='compiled' in result ? result.compiled : undefined
        if(compiled && observed && result.status==='accepted') {
          const epoch=app.view(command.guard.branch).guard.epoch
          lastPlans.delete(owner)
          if(JSON.stringify(observed).length<=512*1024){
            lastPlans.set(owner,{branch:command.guard.branch,epoch,attempt,plan:{...observed,pro:{...observed.pro,kind:'retained'},...(usage?{usage}:{})}})
            if(lastPlans.size>12)lastPlans.delete(lastPlans.keys().next().value!)
          }
        }
        const terminal=approved && 'error' in result && result.error?result.error:result.status
        deliverySummary=summarize(terminal)
        await send({type:'end',status:terminal,hasInspection:!!compiled,...(approved?{transport:deliverySummary}:{})})
      } catch (err) {
        app.cancel(owner,attempt)
        status=err instanceof Error && err.message==='context-overflow'?'context-overflow':'failed'
        deliverySummary=summarize(status)
        if(!res.raw.destroyed) res.raw.write(JSON.stringify({type:'end',status,...(approved?{transport:deliverySummary}:{})})+'\n')
      } finally {
        active.delete(attempt)
        res.raw.removeListener('close',disconnect)
        res.raw.end()
        const transport=approved?.gateway instanceof ProductionGateway?approved.gateway.transport:null
        deliverySummary??=summarize(status)
        inspectorHistory.record(attempt,{owner,transport:deliverySummary,
          ...(outcome?.visible!==undefined?{visibleResponse:outcome.visible}:{}),
          ...(usage?{usage}:{}),...(structure?{structure}:{}),...(observed?{inspection:{...observed,pro:{...observed.pro,kind:'retained'}}}:{})})
        if(transport?.attempts)trace('provider-dispatch-observed',{attempts:transport.attempts,httpStatus:transport.httpStatus})
        const {settings:_settings,returnedModel:_returnedModel,...metadata}=deliverySummary
        trace('terminal',{status,reasoning,transport:approved?metadata:transport,...(usage?{usage}:{})})
        if(approved?.limited && dataRoot && profiles) {
          profiles.select('demo')
          writeFileSync(join(dataRoot,'owner-validation-result.json'),JSON.stringify({
            transport,reasoning,visibleChunks,status,durationMs:Math.round(performance.now()-started)
          }),{flag:'wx',mode:0o600})
        }
      }
    }
  },{prefix:'/api'})
  if(serveAssets) await server.register(staticFiles,{root:fileURLToPath(new URL('../../web/dist/',import.meta.url)),dotfiles:'deny'})
  const origin=await server.listen({host:hosted?.host??'127.0.0.1',port:hosted?.port??0})
  return {origin,link:origin+'/#pair='+code,async close(){
    for(const {controller} of active.values()) controller.abort()
    await server.close()
    lastPlans.clear()
    sessions.clear()
    repo.close()
  }}
}
