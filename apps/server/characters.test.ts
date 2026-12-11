import {describe,expect,test} from 'vitest'
import {mkdtempSync,existsSync,linkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import sharp from 'sharp'
import {MemoryRepository,SqliteRepository,restore} from '@tavern/database'
import {characterFields,type CharacterFields} from '@tavern/contracts'
import {CharacterLibraryService} from './src/characters.ts'
import {CharacterAssets,assetLimit} from './src/character-assets.ts'
import {Narrative} from './src/index.ts'
import {plan} from './src/planner.ts'
import {openLocal} from './src/http.ts'

const root=()=>mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'characters-'))
const fields=(name='Sera Lantern'):CharacterFields=>({
  name,kind:'character',description:'Knows the salt roads.',personality:'Observant.',
  scenario:'A watch at the harbor.',firstMessage:'The west beacon is lit.',
  alternateGreetings:['Take the night watch with me.'],exampleDialogue:'Traveler: Is the crossing safe?',
  systemPrompt:'Narrate in the present tense.',postHistoryInstructions:'Leave the choice with the traveler.',
  creatorNotes:'CREATOR_LOCAL',privateNotes:'PRIVATE_LOCAL',creator:'AUTHOR_LOCAL',characterVersion:'1.0',
  lorebook:{entries:[{key:'beacon',value:'LORE_LOCAL'}]},extensions:{unknown:{enabled:true,id:'EXTENSION_LOCAL'}},
  avatar:null,cover:null
})
const image=()=>sharp({create:{width:12,height:8,channels:3,background:'#a96047'}})
function fixture(repo:MemoryRepository|SqliteRepository){
  let time=10
  const clock=()=>time++
  return {app:new Narrative(repo,clock),library:new CharacterLibraryService(repo,()=>true,clock),clock}
}
describe('character library',()=>{
  test('validates input, preserves imported metadata and creates immutable revisions with stale-save refusal',()=>{
    const repo=new MemoryRepository()
    const {library}=fixture(repo)
    expect(()=>characterFields.parse({...fields(),name:'   '})).toThrow()
    expect(()=>characterFields.parse({...fields(),extensions:[]})).toThrow()
    const one=library.save({fields:fields(),tags:['Beacon','beacon'],collections:[]})
    const two=library.save({id:one.character.id,expectedRevision:one.revision.id,
      fields:{...one.revision.fields,description:'Edited definition'},tags:[],collections:[]})
    expect(two.revision).toMatchObject({number:2,prior:one.revision.id,fields:{description:'Edited definition'}})
    expect(two.revision.fields.lorebook).toEqual(fields().lorebook)
    expect(two.revision.fields.extensions).toEqual(fields().extensions)
    expect(library.editor(one.character.id,one.revision.id).revision).toEqual(one.revision)
    expect(one.character.tags).toEqual(['beacon'])
    expect(()=>library.save({id:one.character.id,expectedRevision:one.revision.id,fields:fields(),tags:[],collections:[]})).toThrow('stale')
    expect(()=>repo.writeLibrary(s=>{s.characterRevisions[one.revision.id]!.fields.name='mutation'})).toThrow('immutable')
  })
  test('supports many-to-many membership and atomic safe operations',()=>{
    const {library}=fixture(new MemoryRepository())
    const group=library.collection({name:'On the coast'})
    const other=library.collection({name:'Campaign two'})
    expect(()=>library.collection({name:'ON THE COAST'})).toThrow('collection-name-taken')
    const one=library.save({fields:fields(),tags:[],collections:[group.id,other.id]})
    const two=library.save({fields:{...fields('Night Watch'),kind:'ensemble'},tags:[],collections:[group.id]})
    const ids=[one.character.id,two.character.id]
    library.select({ids,operation:'favorite'})
    expect(library.list().characters.every(c=>c.favorite)).toBe(true)
    expect(()=>library.select({ids:[one.character.id,other.id],operation:'archive'})).toThrow('unknown-character')
    expect(library.list().characters.some(c=>c.archived)).toBe(false)
    const [copy]=library.select({ids:[two.character.id],operation:'duplicate'})
    expect(library.editor(copy!).revision).toMatchObject({number:1,fields:{name:'Night Watch (copy)',kind:'ensemble'}})
    library.select({ids,operation:'archive'})
    expect(()=>library.forPlay(one.character.id)).toThrow('archived-character')
    library.select({ids,operation:'restore'})
    library.select({ids:[one.character.id],operation:'uncollect',collection:other.id})
    expect(library.editor(one.character.id).character.collections).toEqual([group.id])
  })
  test('pins started chronicles and excludes private metadata for every organizational kind',()=>{
    const repo=new MemoryRepository(),{app,library}=fixture(repo)
    for(const kind of ['character','world','ensemble','narrator'] as const){
      const card=library.save({fields:{...fields(),kind},tags:[],collections:[]})
      const branch=app.execute('owner',{op:'create',key:kind,title:card.character.name,characterRevision:card.revision.id})
      const raw=app.execute('owner',{op:'begin',key:kind+'-turn',mode:'normal',guard:app.view(branch).guard,text:'Look toward the sea.'})
      const before=plan(app.context('owner',raw))
      const prompts=JSON.stringify(before.messages)
      expect(prompts).toContain('The west beacon is lit.')
      expect(prompts).toContain('Leave the choice with the traveler.')
      expect(prompts).not.toMatch(/PRIVATE_LOCAL|CREATOR_LOCAL|AUTHOR_LOCAL|LORE_LOCAL|EXTENSION_LOCAL/)
      library.save({id:card.character.id,expectedRevision:card.revision.id,
        fields:{...card.revision.fields,name:'Later',systemPrompt:'Different'},tags:[],collections:[]})
      expect(plan(app.context('owner',raw))).toEqual(before)
      expect(app.view(branch).character?.fields.name).toBe('Sera Lantern')
      expect(library.list().characters.find(c=>c.id===card.character.id)?.lastPlayed).not.toBeNull()
    }
  })
  test('reopens SQLite revisions, collections and pinned story and preserves backup data',()=>{
    const dir=root(),file=join(dir,'tavern.sqlite')
    let repo=new SqliteRepository(file)
    const {app,library}=fixture(repo)
    const collection=library.collection({name:'Pinned library'})
    const card=library.save({fields:fields(),tags:['beacon'],collections:[collection.id]})
    const branch=app.execute('owner',{op:'create',key:'new-card',title:card.character.name,characterRevision:card.revision.id})
    const snapshot=repo.readLibrary()
    const backup=join(dir,'backup.sqlite')
    repo.backup(backup)
    repo.close()
    const restored=join(dir,'restored.sqlite')
    restore(backup,restored)
    repo=new SqliteRepository(restored)
    try{
      expect(repo.readLibrary()).toEqual(snapshot)
      expect(repo.read().stories[branch]?.characterRevision).toBe(card.revision.id)
      expect(()=>repo.writeLibrary(s=>{delete s.characterRevisions[card.revision.id]})).toThrow('record-removed')
    }finally{repo.close()}
  })
  test('migrates a version 1 conversation in place and also restores a version 1 backup',()=>{
    const dir=root(),file=join(dir,'v1.sqlite'),db=new DatabaseSync(file)
    // Frozen v1 table definitions for the migration fixture. No character tables exist in this file.
    const refs={stories:{root:'revisions'},branches:{head:'revisions',story:'stories',fork:'revisions'},
      revisions:{story:'stories',parent:'revisions',derived:'revisions',attempt:'attempts'},snapshots:{revision:'revisions'},
      attempts:{branch:'branches',base:'revisions',head:'revisions'},candidates:{attempt:'attempts',revision:'revisions'},
      jobs:{source:'revisions',branch:'branches'},receipts:{},memories:{}}
    for(const [table,links] of Object.entries(refs)){
      db.exec('CREATE TABLE '+table+'(id TEXT PRIMARY KEY,data TEXT NOT NULL CHECK(json_valid(data))'+
        Object.entries(links).map(([field,reference])=>', '+field+" TEXT GENERATED ALWAYS AS (json_extract(data, '$."+field+
          "')) STORED REFERENCES "+reference+'(id) DEFERRABLE INITIALLY DEFERRED').join('')+') STRICT')
    }
    db.exec('CREATE INDEX ancestry ON revisions(story,parent);CREATE UNIQUE INDEX once_per_attempt ON revisions(attempt);PRAGMA user_version=1')
    const model=new MemoryRepository(),{app}=fixture(model)
    const branch=app.execute('owner',{op:'create',title:'Before migration',key:'legacy'})
    const run=app.execute('owner',{op:'begin',mode:'normal',key:'legacy-turn',guard:app.view(branch).guard,text:'A lantern.'})
    app.finish('owner',run,'A message before migration.','stop')
    app.execute('owner',{op:'accept',attempt:run,key:'legacy-accept'})
    const state=model.read()
    for(const attempt of Object.values(state.attempts))delete attempt.configuration
    db.exec('BEGIN')
    for(const table of Object.keys(refs) as (keyof typeof refs)[])for(const [id,data] of Object.entries(state[table])){
      db.prepare('INSERT INTO '+table+'(id,data) VALUES (?,?)').run(id,JSON.stringify(data))
    }
    db.exec('COMMIT')
    db.close()
    const copy=join(dir,'restored.sqlite')
    restore(file,copy)
    for(const path of [file,copy]){
      const repo=new SqliteRepository(path)
      try{
        expect(repo.read()).toEqual(state)
        expect(repo.readLibrary()).toEqual({characters:{},characterRevisions:{},collections:{}})
        fixture(repo).library.save({fields:fields(),tags:[],collections:[]})
        expect(repo.read()).toEqual(state)
      }finally{repo.close()}
    }
  })
})

test('normalizes local PNG, JPEG and WebP and honors old asset references',async()=>{
  const dir=root(),repo=new MemoryRepository()
  const assets=new CharacterAssets(dir)
  const library=new CharacterLibraryService(repo,id=>assets.has(id))
  for(const format of ['png','jpeg','webp'] as const){
    const data=await image().toFormat(format).toBuffer()
    const {id}=await assets.upload(data)
    const meta=await sharp(assets.read(id)).metadata()
    expect(meta).toMatchObject({format:'webp',width:12,height:8})
    expect(meta.exif).toBeUndefined()
  }
  const input=await image().png().toBuffer()
  const one=await assets.upload(input)
  expect(await assets.upload(input)).toEqual(one)
  const card=library.save({fields:{...fields(),avatar:one.id},tags:[],collections:[]})
  library.save({id:card.character.id,expectedRevision:card.revision.id,fields:fields(),tags:[],collections:[]})
  expect(()=>assets.remove(one.id,id=>library.usesAsset(id))).toThrow('asset-in-use')
  expect(assets.has(one.id)).toBe(true)
  expect(()=>assets.read('../test')).toThrow()
  await expect(assets.upload(input.subarray(0,35))).rejects.toThrow('invalid-image')
  await expect(assets.upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).rejects.toThrow('invalid-image')
  await expect(assets.upload(Buffer.alloc(assetLimit+1))).rejects.toThrow('asset-size')
  const oversized=await sharp({create:{width:8193,height:1,channels:3,background:'#334455'}}).png().toBuffer()
  await expect(assets.upload(oversized)).rejects.toThrow('asset-dimensions')
  const orphan=await assets.upload(await sharp({create:{width:3,height:3,channels:3,background:'#eefaff'}}).png().toBuffer())
  assets.remove(orphan.id,id=>library.usesAsset(id))
  expect(existsSync(join(dir,'character-assets',orphan.id+'.webp'))).toBe(false)
  const unrelated=join(dir,'outside-image.txt')
  writeFileSync(unrelated,'not a managed asset')
  const forgedId='a'.repeat(64)
  const forgedPath=join(dir,'character-assets',forgedId+'.webp')
  writeFileSync(forgedPath,'not a normalized image')
  expect(()=>assets.read(forgedId)).toThrow('unsafe-asset-path')
  const linkedId='b'.repeat(64)
  linkSync(unrelated,join(dir,'character-assets',linkedId+'.webp'))
  expect(()=>assets.remove(linkedId,()=>false)).toThrow('unsafe-asset-path')
})
test('requires paired CSRF-protected library and image writes and withholds private fields from chronicles',async()=>{
  const dir=root(),host=await openLocal(new MemoryRepository(),undefined,false,dir)
  const request=(path:string,init?:RequestInit)=>fetch(host.origin+'/api/'+path,init)
  try{
    expect((await request('characters')).status).toBe(401)
    const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
    const pair=await request('pair',{method:'POST',headers,body:JSON.stringify({code:new URL(host.link).hash.slice(6)})})
    headers.cookie=pair.headers.get('set-cookie')!.split(';')[0]!
    const csrf=(await (await request('session',{headers})).json() as {csrf:string}).csrf
    const binary=new Uint8Array(await image().png().toBuffer())
    expect((await request('character-assets',{method:'POST',headers:{...headers,'content-type':'application/octet-stream'},body:binary})).status).toBe(403)
    headers['x-csrf']=csrf
    const uploaded=await request('character-assets',{method:'POST',headers:{...headers,'content-type':'application/octet-stream'},body:binary})
    expect(uploaded.status).toBe(200)
    const {id}=await uploaded.json() as {id:string}
    expect((await request('character-assets/'+id)).status).toBe(401)
    const content=await request('character-assets/'+id,{headers})
    expect(content.headers.get('content-type')).toBe('image/webp')
    const card=await (await request('characters',{method:'POST',headers,body:JSON.stringify({fields:{...fields(),avatar:id},tags:[],collections:[]})})).json() as {character:{id:string}}
    const play=await (await request('characters/play',{method:'POST',headers,body:JSON.stringify({id:card.character.id,key:'test-play'})})).json() as {branch:string}
    const view=await (await request('chats/'+play.branch,{headers})).text()
    expect(view).toContain('The west beacon is lit.')
    expect(view).not.toMatch(/PRIVATE_LOCAL|CREATOR_LOCAL|LORE_LOCAL|EXTENSION_LOCAL/)
    const inspection=await (await request('inspect/'+play.branch,{headers})).text()
    expect(inspection).toContain('Knows the salt roads.')
    expect(inspection).not.toMatch(/PRIVATE_LOCAL|CREATOR_LOCAL|LORE_LOCAL|EXTENSION_LOCAL/)
    const deletion=await request('character-assets/remove',{method:'POST',headers,body:JSON.stringify(id)})
    expect(await deletion.json()).toEqual({code:'asset-in-use'})
  }finally{await host.close()}
})
