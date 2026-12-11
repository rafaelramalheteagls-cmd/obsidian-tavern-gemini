import {expect,test} from 'vitest'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {MemoryRepository,SqliteRepository,restore} from '@tavern/database'
import {unfiledCampaign,type Completion,type Gateway,type ProviderEvent} from '@tavern/core'
import {modelDefaults} from '@tavern/contracts'
import {FakeGateway} from '@tavern/provider-gateway'
import {Narrative} from './src/index.ts'
import {ChronicleService,summarizeSession} from './src/chronicles.ts'
import {CharacterLibraryService} from './src/characters.ts'
import {PersonaService} from './src/personas.ts'
import {generate} from './src/generation.ts'
import {plan} from './src/planner.ts'
import {PresetLibrary} from './src/presets.ts'
import {ModelLibrary,modelSettings} from './src/models.ts'
import {prepareGeneration} from './src/prepare-generation.ts'
import {gatewaySettings} from './src/bound-planner.ts'
import {protocolFixture} from '../../test/fixtures/protocols.ts'

const root=()=>mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'chronicles-'))

test('new sessions pin the chosen RP default for all modes, with an explicit preset-free choice',()=>{
  const storage=root()
  const repo=new SqliteRepository(join(storage,'stories.sqlite'),undefined,true)
  try{
    const app=new Narrative(repo,Date.now)
    const library=new PresetLibrary(repo),preset=protocolFixture()
    library.save('Synthetic roleplay',preset)
    const older=app.createSession('owner',{key:'before',title:'Before default'})
    const binding={preset:preset.preset,revision:preset.id,order:'second',strategy:'compatibility'} as const
    const gateway=new FakeGateway(),models=new ModelLibrary(storage,app)
    const saved=models.save({id:randomUUID(),expected:null,fields:{...modelDefaults(),model:'river-demo',name:'Synthetic model',
      scope:'offline',context:8192,maxOutput:1024,streaming:true}})
    const model={profile:{id:saved.id,revision:saved.revision},output:256}
    repo.write(state=>Object.assign(state.campaigns[unfiledCampaign]!,{defaultPreset:binding,defaultModel:model}))
    const inherited=app.createSession('owner',{key:'inherits',title:'Pinned default'})
    const {branch:managed}=new ChronicleService(app,()=>false,()=>false).create('owner',{
      key:'managed',campaign:unfiledCampaign,title:'Managed default',provider:null,opening:{kind:'empty'}})
    const clean=app.createSession('owner',{key:'preset-free',title:'Preset free',presetFree:true})
    expect(app.view(clean).configuration).toMatchObject({preset:null})
    expect(app.view(older).configuration?.preset).toBeUndefined()
    expect(app.view(managed).configuration).toMatchObject({preset:binding,model})
    const prepare=(mode:'normal'|'continue'|'regenerate'|'alternative'|'impersonate',text='')=>prepareGeneration(app,'owner',
      {key:randomUUID(),guard:app.view(inherited).guard,mode,text},modelSettings(gatewaySettings(gateway),models))
    const normal=prepare('normal','Tell me about the ferry.')
    const attempt=app.execute('owner',normal.command)
    app.finish('owner',attempt,'The bell starts to sound.', 'stop')
    app.execute('owner',{op:'accept',key:'accept-first',attempt})
    repo.write(state=>{state.campaigns[unfiledCampaign]!.defaultPreset={...binding,order:'fixture',strategy:'native'}})
    for(const result of [normal,prepare('continue'),prepare('regenerate'),prepare('alternative'),prepare('impersonate')]){
      expect(result.inspection).toMatchObject({binding,budget:{output:256}})
      expect(result.context.configuration).toMatchObject({preset:binding,model})
    }
    library.save('Archived roleplay',{...preset,id:'archived-v2',prior:preset.id,number:2,
      modules:preset.modules.map(module=>({...module,revision:'archived-v2'}))},true)
    expect(()=>app.createSession('owner',{key:'after-archive',title:'Unavailable default'})).toThrow('invalid-preset-binding')
    expect(prepare('regenerate').inspection).toMatchObject({binding})
  }finally{repo.close()}
})
function fixture(repo=new MemoryRepository()){
  let clock=10
  const now=()=>++clock
  const app=new Narrative(repo,now,true)
  const service=new ChronicleService(app,()=>true,()=>true,now)
  const characters=new CharacterLibraryService(repo,()=>true,now)
  const personas=new PersonaService(repo,()=>true,now)
  const card=characters.save({fields:{
    name:'Iona Vale',kind:'character',description:'Harbor keeper, original card.',personality:'',scenario:'',
    firstMessage:'The copper lamp is lit.',alternateGreetings:['Follow the bell to the quay.'],exampleDialogue:'',
    systemPrompt:'',postHistoryInstructions:'',creatorNotes:'',privateNotes:'CHARACTER PRIVATE',
    creator:'',characterVersion:'',lorebook:null,extensions:{},avatar:null,cover:null
  },tags:[],collections:[]})
  const persona=personas.save({fields:{name:'Lark Reed',description:'A winter courier.',avatar:null,background:'',
    appearance:'',personality:'',privateNotes:'PERSONA PRIVATE'},tags:['LOCAL TAG']})
  const newCampaign=(title:string)=>service.campaign({title,description:'Fictional ferry towns',cover:null,
    character:card.character.id,defaultCharacterRevision:card.revision.id,defaultPersonaRevision:persona.revision.id})
  const startSession=(campaign:string,title:string,opening:unknown={kind:'empty'})=>service.create('owner',{
    key:randomUUID(),campaign,title,provider:null,opening
  }).branch
  return {app,repo,service,characters,personas,card,persona,newCampaign,startSession}
}
function mock(calls:Completion[],text:string,reason:'stop'|'length'='stop'):Gateway{
  return {capabilities:{model:'fixture',contextLimit:4096,maxOutput:128,streaming:true,maxChoices:1},responseTokens:128,
    async discoverModels(){return ['fixture']},
    async *generate(request:Completion,signal:AbortSignal):AsyncGenerator<ProviderEvent>{
      calls.push(request)
      if(signal.aborted){yield {version:1,id:request.id,seq:1,type:'cancelled'};return}
      yield {version:1,id:request.id,seq:1,type:'textDelta',choice:0,text}
      yield {version:1,id:request.id,seq:2,type:'choiceEnd',choice:0,reason}
      yield {version:1,id:request.id,seq:3,type:'completed'}
    }}
}
test('managed sessions pin independent openings, persona and character defaults with safe replay and isolation',async()=>{
  const {app,repo,service,newCampaign,startSession,card,persona}=fixture()
  const a=newCampaign('Harbor bells'),b=newCampaign('Mountain roads')
  const request={key:randomUUID(),campaign:a.id,title:'Second watch',provider:randomUUID(),opening:{kind:'alternate',index:0}}
  const one=service.create('owner',request).branch
  const two=startSession(a.id,'First watch',{kind:'empty'})
  const three=startSession(b.id,'Another campaign',{kind:'first'})
  expect(service.create('owner',request).branch).toBe(one)
  expect(()=>service.create('other',request)).toThrow('key-conflict')
  expect(()=>service.create('owner',{...request,title:'Changed'})).toThrow('key-conflict')
  expect(()=>startSession(a.id,'Bad opening',{kind:'alternate',index:15})).toThrow('invalid-opening')
  const before=repo.read()
  expect(before.sessions[one]?.provider).toBe(request.provider)
  expect(before.sessionConfigurations[one]).toMatchObject({characterRevision:card.revision.id,
    persona:{revision:persona.revision.id,source:'campaign'},opening:{kind:'alternate',text:'Follow the bell to the quay.'}})
  expect(app.view(one).history).toHaveLength(0)
  const start=(branch:string,text:string)=>app.execute('owner',{op:'begin',mode:'normal',key:randomUUID(),guard:app.view(branch).guard,text})
  const attempt=start(one,'Private to the second watch.')
  const calls:Completion[]=[]
  expect((await generate(app,mock(calls,'A bell sounds. [spend 2]'),'owner',attempt,new AbortController().signal,async()=>{},true)).status).toBe('accepted')
  expect(app.view(one).coins).toBe(8)
  expect(app.view(two).coins).toBe(10)
  expect(app.view(three).coins).toBe(10)
  expect(JSON.stringify(calls[0]?.messages)).toContain('Follow the bell to the quay.')
  expect(JSON.stringify(calls[0]?.messages)).not.toMatch(/The copper lamp is lit|CHARACTER PRIVATE|PERSONA PRIVATE|LOCAL TAG/)
  const emptyPrompt=JSON.stringify(plan(app.context('owner',start(two,'Ask for news.'))).messages)
  expect(emptyPrompt).not.toMatch(/Follow the bell|The copper lamp|Private to the second watch/)
  const otherPrompt=JSON.stringify(plan(app.context('owner',start(three,'Take the higher road.'))).messages)
  expect(otherPrompt).toContain('The copper lamp is lit.')
  expect(otherPrompt).not.toContain('Private to the second watch.')
})

test('changes only future configurations and keeps exact provenance through narrative operations',async()=>{
  const {app,repo,service,characters,personas,newCampaign,startSession,card,persona}=fixture()
  const campaign=newCampaign('Tide maps')
  const story=startSession(campaign.id,'Evening rounds',{kind:'first'})
  const calls:Completion[]=[]
  function begin(mode:'normal'|'continue'|'regenerate'|'alternative'|'impersonate',text='',branch=story){
    return app.execute('owner',{op:'begin',key:randomUUID(),mode,guard:app.view(branch).guard,text})
  }
  const run=(attempt:string,text:string,select=true,reason:'stop'|'length'='stop')=>
    generate(app,mock(calls,text,reason),'owner',attempt,new AbortController().signal,async()=>{},select)
  const first=begin('normal','When does the bell sound?')
  await run(first,'At dusk. [spend 2]')
  const firstHead=app.view(story).guard.head
  const newCard=characters.save({id:card.character.id,expectedRevision:card.revision.id,
    fields:{...card.revision.fields,description:'Harbor keeper, revised card.',firstMessage:'A changed first message.'},tags:[],collections:[]})
  const newPersona=personas.save({id:persona.persona.id,expectedRevision:persona.revision.id,
    fields:{...persona.revision.fields,description:'A cartographer.'},tags:[]})
  expect(app.view(story).character?.id).toBe(card.revision.id)
  expect(app.view(story).persona?.revision.id).toBe(persona.revision.id)
  const partial=begin('continue')
  await run(partial,' The bell echoes.',true,'length')
  const request={id:story,expectedConfiguration:story,title:'Rounds renamed',campaign:campaign.id,
    provider:null,characterRevision:newCard.revision.id,personaRevision:newPersona.revision.id}
  const updated=service.update(request)
  expect(()=>service.update(request)).toThrow('stale')
  expect(()=>app.execute('owner',{op:'begin',key:randomUUID(),mode:'continue',guard:app.view(story).guard,
    configuration:story,text:''})).toThrow('stale')
  const continuation=app.execute('owner',{op:'resume',attempt:partial,key:randomUUID()})
  await run(continuation,' The ferry waits.',false)
  expect(JSON.stringify(calls.at(-1)?.messages)).toContain('Harbor keeper, original card.')
  app.execute('owner',{op:'accept',attempt:continuation,key:randomUUID()})
  expect(app.view(story).coins).toBe(8)
  expect(repo.read().attempts[continuation]?.configuration).toBe(story)
  app.execute('owner',{op:'select',target:firstHead,guard:app.view(story).guard,key:randomUUID()})
  const alternate=begin('alternative')
  await run(alternate,'Try the upper quay. [spend 1]',false)
  expect(app.view(story).guard.head).toBe(firstHead)
  const changed=JSON.stringify(calls.at(-1)?.messages)
  expect(changed).toContain('Harbor keeper, revised card.')
  expect(changed).toContain('A cartographer.')
  expect(changed).toContain('The copper lamp is lit.')
  expect(changed).not.toContain('A changed first message.')
  app.execute('owner',{op:'accept',attempt:alternate,key:randomUUID()})
  expect(app.view(story).coins).toBe(9)
  expect(summarizeSession(repo.read(),story)?.generationConfiguration?.id).toBe(updated.configuration)
  const regen=begin('regenerate')
  await run(regen,'The final bell sounds.')
  const head=app.view(story).guard.head
  await run(begin('impersonate'),'I wait near the quay.')
  expect(app.view(story).guard.head).toBe(head)
  const fork=app.execute('owner',{op:'fork',key:randomUUID(),guard:app.view(story).guard,target:head})
  const edit=app.execute('owner',{op:'edit',key:randomUUID(),guard:app.view(fork).guard,target:app.view(fork).history[0]!.id,text:'A new question'})
  const cancelled=begin('normal','Cancel here',edit)
  const controller=new AbortController();controller.abort()
  expect((await generate(app,mock(calls,'Never published'),'owner',cancelled,controller.signal,async()=>{},true)).status).toBe('cancelled')
  expect(app.view(edit).history.at(-1)?.role).toBe('user')
  expect(app.view(story).guard.head).toBe(head)
  expect(repo.read().attempts[first]?.configuration).toBe(story)
  expect(repo.read().sessionConfigurations[story]?.characterRevision).toBe(card.revision.id)
})

test('archive is reversible, prohibits writes, and cannot interrupt an active generation',async()=>{
  const {app,repo,service,newCampaign,startSession}=fixture()
  const campaign=newCampaign('Archive me')
  const branch=startSession(campaign.id,'Kept session')
  const attempt=app.execute('owner',{op:'begin',key:randomUUID(),mode:'normal',guard:app.view(branch).guard,text:'In progress'})
  expect(()=>service.archive({id:campaign.id,archived:true})).toThrow('session-busy')
  app.cancel('owner',attempt)
  service.archive({id:campaign.id,archived:true})
  expect(()=>startSession(campaign.id,'Blocked')).toThrow('campaign-unavailable')
  expect(()=>app.execute('owner',{op:'begin',key:randomUUID(),mode:'normal',guard:app.view(branch).guard,text:'Blocked'})).toThrow('campaign-archived')
  expect(service.resume({id:branch,branch})).toEqual({branch})
  expect(app.view(branch).history.map(m=>m.text)).toEqual(['In progress'])
  expect(repo.read().sessions[branch]?.configuration).toBe(branch)
  service.archive({id:campaign.id,archived:false})
  expect(()=>startSession(campaign.id,'Open again')).not.toThrow()
})

test('v3 migration wraps old stories in sessions without changing branches, attempts or owner authorization files',()=>{
  const dir=root(),path=join(dir,'tavern.sqlite')
  let repo=new SqliteRepository(path)
  const app=new Narrative(repo,()=>4)
  const story=app.execute('owner',{op:'create',key:'legacy-case',title:'Legacy conversation'})
  const toSend=app.execute('owner',{op:'begin',key:'legacy-turn',mode:'normal',guard:app.view(story).guard,text:'Where is the ferry?'})
  app.finish('owner',toSend,'At the harbor.','stop')
  app.execute('owner',{op:'accept',key:'legacy-close',attempt:toSend})
  app.execute('owner',{op:'fork',key:'legacy-fork',guard:app.view(story).guard,target:app.view(story).guard.head})
  const before=repo.read()
  for(const attempt of Object.values(before.attempts))delete attempt.configuration
  repo.close()
  const old=new DatabaseSync(path)
  old.exec("DROP TABLE presets; DROP TABLE presetRevisions; DROP TABLE campaigns; DROP TABLE sessions; DROP TABLE sessionConfigurations; UPDATE attempts SET data=json_remove(data,'$.configuration'); PRAGMA user_version=3")
  old.close()
  const disabled=join(dir,'owner-validation.lock')
  writeFileSync(disabled,'historical lock')
  const recovered=join(dir,'restored.sqlite')
  restore(path,recovered)
  for(const file of [path,recovered]){
    repo=new SqliteRepository(file)
    try{
      const after=repo.read()
      expect(after).toEqual(before)
      expect(after.sessions[story]?.campaign).toBe('unfiled')
      expect(after.sessions[story]?.configuration).toBe(story)
      expect(after.sessionConfigurations[story]?.opening).toEqual({kind:'original'})
      const historical=new Narrative(repo,Date.now).view(story)
      expect(historical.history.at(-1)?.text).toBe('At the harbor.')
      expect(summarizeSession(after,story)?.generationConfiguration?.number).toBe(1)
      expect(readFileSync(disabled,'utf8')).toBe('historical lock')
      const migrated=new Narrative(repo,Date.now)
      const manager=new ChronicleService(migrated,()=>true,()=>true)
      expect(manager.update({id:story,expectedConfiguration:story,title:'Legacy renamed',campaign:'unfiled',
        provider:null,characterRevision:null}).configuration).toBe(story)
      expect(migrated.view(story).persona).toBeUndefined()
    }finally{repo.close()}
  }
})
