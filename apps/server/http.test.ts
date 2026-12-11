import { expect,test } from 'vitest'
import { createServer, request } from 'node:http'
import { once } from 'node:events'
import { defaults,workspaceDefaults } from '@tavern/contracts'
import { join } from 'node:path'
import { readFileSync,mkdirSync,writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { LoopbackGateway } from '@tavern/provider-gateway'
import { MemoryRepository,SqliteRepository } from '@tavern/database'
import {unfiledCampaign} from '@tavern/core'
import {ompPreset} from '../../test/fixtures/omp.ts'
import { openLocal } from './src/http.ts'
import {Narrative} from './src/index.ts'
import {ChronicleService} from './src/chronicles.ts'
import {PresetLibrary} from './src/presets.ts'

test('defaults fresh workspaces to local repair and preserves saved legacy and opt-out preferences',async()=>{
  const root=process.env.TAVERN_TEST_ROOT!
  for(const existing of [undefined,workspaceDefaults,{...workspaceDefaults,autoRepairNexus:false}]){
    const dir=join(root,randomUUID())
    mkdirSync(dir)
    const file=join(dir,'workspace-preferences.json')
    if(existing)writeFileSync(file,JSON.stringify(existing))
    const host=await openLocal(new MemoryRepository(),undefined,false,dir)
    try{
      const saved=JSON.parse(readFileSync(file,'utf8'))
      expect(saved).toEqual(existing??{...workspaceDefaults,autoRepairNexus:true})
    }finally{await host.close()}
  }
})

test('sets a pinned default from a managed campaign before any unfiled chat exists',async()=>{
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>100)
  const chronicles=new ChronicleService(app,()=>false,()=>false),library=new PresetLibrary(repo),preset=ompPreset()
  const campaign=chronicles.campaign({title:'Copper Reach',description:'',cover:null,character:null,
    defaultCharacterRevision:null,defaultPersonaRevision:null})
  const {branch}=chronicles.create('fixture',{key:'managed',title:'Only managed session',campaign:campaign.id,opening:{kind:'empty'},provider:null})
  library.save('Synthetic OMP',preset)
  const binding={preset:preset.preset,revision:preset.id,order:preset.orders[0]!.id,strategy:'native' as const}
  library.bindSession(branch,app.view(branch).configuration!.id,binding)
  expect(repo.read().campaigns[unfiledCampaign]).toBeUndefined()
  const host=await openLocal(repo,undefined,false)
  const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
  const local=(path:string,data?:unknown)=>fetch(host.origin+'/api/'+path,{headers,
    ...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})})
  try{
    const paired=await local('pair',{code:host.link.split('=')[1]})
    headers.cookie=paired.headers.get('set-cookie')!.split(';')[0]!
    headers['x-csrf']=(await (await local('session')).json()).csrf
    expect((await local('roleplay/default',{clear:true})).ok).toBe(true)
    expect(repo.read().campaigns[unfiledCampaign]).toBeUndefined()
    expect((await local('roleplay/default',branch)).ok).toBe(true)
    expect(repo.read().campaigns[unfiledCampaign]?.defaultPreset).toEqual(binding)
    const created=await local('chats',{key:'new',title:'Inherits default'})
    expect(created.ok).toBe(true)
    expect(app.view((await created.json()).branch).configuration?.preset).toEqual(binding)
    expect(app.view(branch).configuration?.preset).toEqual(binding)
  }finally{await host.close()}
})

test('T07 pairing, origins, host, CSRF, profile refusal, stored and browser canary isolation',async()=>{
  const canary='synthetic-'+randomUUID()
  let auth='', calls=0
  const mock=createServer((req,res)=>{
    auth=req.headers.authorization!
    calls++
    res.end('data: '+JSON.stringify({choices:[{index:0,delta:{content:'Safe',reasoning:canary},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n')
  })
  mock.listen(0,'127.0.0.1')
  await once(mock,'listening')
  const addr=mock.address()
  if (!addr || typeof addr==='string') throw Error('mock')
  const root=process.env.TAVERN_TEST_ROOT!
  const settings=join(root,randomUUID())
  mkdirSync(settings)
  const db=join(root,'server.sqlite')
  const repo=new SqliteRepository(db,undefined,true)
  const host=await openLocal(repo,new LoopbackGateway({base:'http://127.0.0.1:'+addr.port+'/v1',
    approvedPort:addr.port,syntheticKey:canary}),false,settings)
  const {origin}=host
  const headers:Record<string,string>={'content-type':'application/json',origin}
  const post=(route:string,body:unknown,extra={})=>fetch(origin+'/api/'+route,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)})
  try {
    expect((await fetch(origin+'/api/chats')).status).toBe(401)
    const badHost=await new Promise<number|undefined>((resolve,reject)=>{
      request(origin+'/api/chats',{headers:{Host:'attacker.invalid'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject).end()
    })
    expect(badHost).toBe(403)
    const body={code:host.link.split('=')[1]}
    expect((await post('pair',body,{origin:'http://example.invalid'})).status).toBe(403)
    const pair=await post('pair',body)
    expect(pair.status).toBe(200)
    headers.cookie=pair.headers.get('set-cookie')!.split(';')[0]!
    expect((await post('pair',body)).status).toBe(401)
    const create={key:'test',title:'<script>unsafe</script>'}
    expect((await post('chats',create)).status).toBe(403)
    headers['x-csrf']=(await (await fetch(origin+'/api/session',{headers})).json() as {csrf:string}).csrf
    const {branch}=await (await post('chats',create)).json() as {branch:string}
    const {guard}=await (await fetch(origin+'/api/chats/'+branch,{headers})).json() as {guard:unknown}
    const cmd={key:randomUUID(),mode:'normal',text:'Hello',guard}
    expect((await post('generate',{...cmd,base:'https://example.invalid'})).status).toBe(400)
    expect((await post('generate',cmd,{origin:'null'})).status).toBe(403)
    expect(calls).toBe(0)
    const wire=await (await post('generate',cmd)).text()
    expect(wire).toContain('accepted')
    expect(wire).not.toContain('messages')
    const inspection=await (await fetch(origin+'/api/inspect/'+branch,{headers})).text()
    expect(inspection).not.toContain(canary)
    expect(inspection).toContain('messages')
    expect((await post('generate',cmd)).status).toBe(409)
    expect(calls).toBe(1)
    expect(auth).toBe('Bearer '+canary)
    expect(wire).not.toContain(canary)
    expect(JSON.stringify(repo.read())).not.toContain(canary)
    const profile={...defaults(randomUUID()),name:'Remote',model:'manual',base:'https://api.example.invalid/v1'}
    for(const route of ['connections','generate']) {
      const denied=await post(route,{...(route==='connections'?profile:cmd),apiKey:canary})
      expect(denied.status).toBe(400)
      expect(await denied.text()).not.toContain(canary)
    }
    expect((await post('connections',profile)).status).toBe(200)
    expect((await post('connections/select',profile.id)).status).toBe(200)
    expect(await (await fetch(origin+'/api/connections',{headers})).text()).not.toContain(canary)
    const before=repo.read()
    for(const [route,data] of [['connections/models',profile.id],['generate',{...cmd,key:randomUUID()}]] as const) {
      expect(await (await post(route,data)).json()).toEqual({code:'authorization-required'})
    }
    expect(repo.read()).toEqual(before)
    expect(calls).toBe(1)
    const renewal=await post('renew',{})
    expect(renewal.status).toBe(200)
    expect((await fetch(origin+'/api/session',{headers})).status).toBe(401)
    headers.cookie=renewal.headers.get('set-cookie')!.split(';')[0]!
    expect((await post('connections/select','demo')).status).toBe(403)
    headers['x-csrf']=(await renewal.json() as {csrf:string}).csrf
    expect((await post('connections/select','demo')).status).toBe(200)
    const backup=join(root,'backup.sqlite')
    repo.backup(backup)
    for(const f of [db,backup]) expect(readFileSync(f).includes(canary)).toBe(false)
  } finally {await host.close();mock.closeAllConnections();mock.close()}
})
