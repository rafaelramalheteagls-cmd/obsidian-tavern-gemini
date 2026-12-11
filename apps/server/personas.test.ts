import {expect,test} from 'vitest'
import {randomUUID} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import sharp from 'sharp'
import {MemoryRepository,SqliteRepository,restore} from '@tavern/database'
import {resolvePersona} from '@tavern/core'
import {defaults,personaFields,type PersonaFields,type View} from '@tavern/contracts'
import {PersonaService} from './src/personas.ts'
import {CharacterLibraryService} from './src/characters.ts'
import {CharacterAssets} from './src/character-assets.ts'
import {Narrative} from './src/index.ts'
import {openLocal} from './src/http.ts'
import {plan} from './src/planner.ts'

const root=()=>mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'personas-'))
const fields=(name='Lark Reed'):PersonaFields=>({
  name,avatar:null,description:'A courier who maps winter crossings.',
  background:'Learned navigation from the bell keepers.',appearance:'A green wool coat.',
  personality:'Patient with strangers.',privateNotes:'LOCAL ONLY rehearsal notes.'
})
const add=(service:PersonaService,name:string)=>service.save({fields:fields(name),tags:['ORGANIZATION ONLY']})

test('persona resolution prioritizes session, campaign, global and none deterministically',()=>{
  const repo=new MemoryRepository(),service=new PersonaService(repo,()=>true)
  const session=add(service,'Session choice'),campaign=add(service,'Campaign choice'),global=add(service,'Global choice')
  const choices={sessionOverride:session.persona.id,campaignDefault:campaign.persona.id}
  service.setDefault({id:global.persona.id})
  const resolve=()=>resolvePersona(repo.readPersonas(),choices)
  expect(resolve()).toEqual({source:'session',revision:session.revision.id})
  service.act({id:session.persona.id,action:'archive'})
  expect(resolve()).toEqual({source:'campaign',revision:campaign.revision.id})
  service.act({id:campaign.persona.id,action:'archive'})
  expect(resolve()).toEqual({source:'global',revision:global.revision.id})
  expect(resolvePersona(repo.readPersonas(),{sessionOverride:randomUUID(),campaignDefault:null})).toEqual(resolve())
  service.act({id:global.persona.id,action:'archive'})
  expect(resolve()).toEqual({source:'none',revision:null})
  expect(service.list().defaultId).toBeNull()
  expect(()=>service.setDefault({id:global.persona.id})).toThrow('archived-persona')
  service.act({id:global.persona.id,action:'restore'})
  expect(resolve()).toEqual({source:'none',revision:null})
})

test('preserves stable identities and immutable revisions through edits, duplication and archive',()=>{
  const repo=new MemoryRepository(),service=new PersonaService(repo,id=>id==='a'.repeat(64))
  expect(()=>personaFields.parse({...fields(),name:' '})).toThrow()
  expect(()=>service.save({fields:{...fields(),avatar:'b'.repeat(64)},tags:[]})).toThrow('unknown-asset')
  const first=service.save({fields:{...fields(),avatar:'a'.repeat(64)},tags:['Maps','maps']})
  const second=service.save({id:first.persona.id,expectedRevision:first.revision.id,
    fields:{...first.revision.fields,name:'Lark of the Quay',avatar:null},tags:['Harbor']})
  expect(second.persona.id).toBe(first.persona.id)
  expect(second.revision).toMatchObject({number:2,prior:first.revision.id})
  expect(service.editor(first.persona.id,first.revision.id).revision).toEqual(first.revision)
  expect(first.persona.tags).toEqual(['maps'])
  expect(()=>service.save({id:first.persona.id,expectedRevision:first.revision.id,fields:fields(),tags:[]})).toThrow('stale')
  expect(()=>repo.writePersonas(state=>{state.personaRevisions[first.revision.id]!.fields.name='Conflict'})).toThrow('immutable')
  const {id}=service.act({id:first.persona.id,action:'duplicate'})
  expect(id).not.toBe(first.persona.id)
  expect(service.editor(id).revision).toMatchObject({number:1,fields:{name:'Lark of the Quay (copy)'}})
  service.act({id:first.persona.id,action:'archive'})
  expect(service.usesAsset('a'.repeat(64))).toBe(true)
})

test('pins future sessions once across new defaults, edits, archiving and command replay',()=>{
  const repo=new MemoryRepository(),service=new PersonaService(repo,()=>true),app=new Narrative(repo,()=>12)
  const legacy=app.execute('owner',{key:'legacy',op:'create',title:'Legacy'})
  const none=app.createSession('owner',{key:'none',title:'No persona'})
  const first=add(service,'Lark Reed')
  service.setDefault({id:first.persona.id})
  const cid={key:'pinned',title:'Pinned'}
  const pinned=app.createSession('owner',cid)
  const req=app.execute('owner',{key:'pinned-turn',op:'begin',mode:'normal',guard:app.view(pinned).guard,text:'At the quay'})
  const original=plan(app.context('owner',req))
  expect(JSON.stringify(original.messages)).toContain('Lark Reed')
  for(const field of [first.revision.fields.description,first.revision.fields.background,first.revision.fields.appearance,first.revision.fields.personality])
    expect(JSON.stringify(original.messages)).toContain(field)
  expect(JSON.stringify(original)).not.toMatch(/LOCAL ONLY|ORGANIZATION ONLY/)
  expect(repo.read().stories[pinned]?.persona).toEqual({source:'global',revision:first.revision.id})
  service.save({id:first.persona.id,expectedRevision:first.revision.id,fields:fields('Lark the Navigator'),tags:['LOCAL TAG']})
  expect(app.createSession('owner',cid)).toBe(pinned)
  const later=app.createSession('owner',{key:'later',title:'Later'})
  expect(app.view(later).persona?.revision.fields.name).toBe('Lark the Navigator')
  service.act({id:first.persona.id,action:'archive'})
  expect(plan(app.context('owner',req))).toEqual(original)
  expect(app.view(none).persona).toBeNull()
  expect(app.view(legacy).persona).toBeUndefined()
  const generic=app.execute('owner',{key:'none-turn',op:'begin',mode:'normal',guard:app.view(none).guard,text:'At the quay'})
  expect(JSON.stringify(plan(app.context('owner',generic)).messages)).not.toContain('Rowan')
  const old=app.execute('owner',{key:'legacy-turn',op:'begin',mode:'normal',guard:app.view(legacy).guard,text:'At the quay'})
  expect(JSON.stringify(plan(app.context('owner',old)).messages)).toContain('Rowan')
  const campaign=add(service,'Campaign')
  const prepped=app.createSession('owner',{key:'campaign',title:'Campaign setup'},{campaignDefault:campaign.persona.id})
  expect(app.view(prepped).persona?.source).toBe('campaign')
})

test('migrates v2 without changing characters or chronicles and restores a v3 persona binding',()=>{
  const dir=root(),file=join(dir,'workspace.sqlite'),destination=join(dir,'restored.sqlite')
  let repo=new SqliteRepository(file)
  const library=new CharacterLibraryService(repo,()=>true)
  const character=library.save({fields:{
    name:'Lighthouse keeper',kind:'character',description:'',personality:'',scenario:'',firstMessage:'',alternateGreetings:[],
    exampleDialogue:'',systemPrompt:'',postHistoryInstructions:'',creatorNotes:'',privateNotes:'',creator:'',characterVersion:'',
    lorebook:null,extensions:{},avatar:null,cover:null
  },tags:['landmark'],collections:[]})
  new Narrative(repo,Date.now).execute('owner',{key:'old-session',op:'create',title:'Old session',characterRevision:character.revision.id})
  const before=repo.read(),cards=repo.readLibrary()
  repo.close()
  // The v2 layout has the original narrative and character tables only. This fixture contains no persona records.
  const v2=new DatabaseSync(file)
  v2.exec('DROP TABLE presets; DROP TABLE presetRevisions; DROP TABLE campaigns; DROP TABLE sessions; DROP TABLE sessionConfigurations; DROP TABLE personas; DROP TABLE personaRevisions; DROP TABLE personaDefaults; PRAGMA user_version=2')
  v2.close()
  repo=new SqliteRepository(file)
  expect(repo.read()).toEqual(before)
  expect(repo.readLibrary()).toEqual(cards)
  expect(repo.readPersonas().personas).toEqual({})
  const service=new PersonaService(repo,()=>true),persona=add(service,'Pinned persona')
  service.setDefault({id:persona.persona.id})
  const branch=new Narrative(repo,Date.now).createSession('owner',{key:'new-session',title:'New session'})
  const backup=join(dir,'backup.sqlite')
  repo.backup(backup);repo.close()
  restore(backup,destination)
  repo=new SqliteRepository(destination)
  try{
    expect(repo.readPersonas().personaDefaults.global?.persona).toBe(persona.persona.id)
    expect(new Narrative(repo,Date.now).view(branch).persona?.revision).toEqual(persona.revision)
    expect(repo.readLibrary()).toEqual(cards)
  }finally{repo.close()}
})

test('HTTP scopes persona data to paired editors and excludes local fields from supervised review',async()=>{
  const dir=root(),repo=new MemoryRepository(),host=await openLocal(repo,undefined,false,dir)
  const api=(path:string,init?:RequestInit)=>fetch(host.origin+'/api/'+path,init)
  const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
  const post=(path:string,body:unknown)=>api(path,{method:'POST',headers,body:JSON.stringify(body)})
  try{
    expect((await api('personas')).status).toBe(401)
    const pair=await post('pair',{code:new URL(host.link).hash.slice(6)})
    headers.cookie=pair.headers.get('set-cookie')!.split(';')[0]!
    expect((await post('personas',{fields:fields(),tags:[]})).status).toBe(403)
    headers['x-csrf']=(await (await api('session',{headers})).json() as {csrf:string}).csrf
    const assets=new CharacterAssets(dir)
    const input=await sharp({create:{width:8,height:8,channels:3,background:'#a56142'}}).png().toBuffer()
    const avatar=(await assets.upload(input)).id
    const persona=await (await post('personas',{fields:{...fields(),avatar},tags:['ORGANIZATION ONLY']})).json() as {persona:{id:string}}
    expect((await post('personas/default',{id:persona.persona.id})).ok).toBe(true)
    const result=await (await post('chats',{key:'http-persona',title:'HTTP persona'})).json() as {branch:string}
    const view=await (await api('chats/'+result.branch,{headers})).json() as View
    expect(view.persona).toEqual({name:'Lark Reed',avatar,revision:1,source:'global'})
    const profile={...defaults(randomUUID()),name:'Synthetic',base:'https://fixture.example.invalid/v1',model:'fixture',auth:'keyless'}
    await post('connections',profile)
    await post('connections/select',profile.id)
    const reviewed=await post('live/review',{profileId:profile.id,command:{mode:'normal',key:randomUUID(),guard:view.guard,text:'Where is the quay?'}})
    expect(reviewed.ok).toBe(true)
    const review=await reviewed.text()
    expect(review).toContain('A green wool coat.')
    expect(review).not.toMatch(/LOCAL ONLY|ORGANIZATION ONLY/)
    expect(review).not.toContain(avatar)
    await post('personas/action',{id:persona.persona.id,action:'archive'})
    expect(await (await post('character-assets/remove',avatar)).json()).toEqual({code:'asset-in-use'})
  }finally{await host.close()}
})
