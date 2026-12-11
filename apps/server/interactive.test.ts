import { expect,test,vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { mkdtempSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { approval, defaults, type Review, type View } from '@tavern/contracts'
import { MemoryRepository } from '@tavern/database'
import { openLocal } from './src/http.ts'
import { Profiles } from './src/profiles.ts'
import { LiveReviews } from './src/live.ts'
import { Narrative,hash } from './src/index.ts'
import { FakeGateway } from '@tavern/provider-gateway'

const io=vi.hoisted(()=>({request:vi.fn(),unlock:vi.fn()}))
vi.mock('node:dns/promises',()=>({lookup:async()=>[{address:'8.8.8.8'}]}))
vi.mock('node:https',()=>({request:io.request}))
vi.mock('./src/vault.ts',()=>({unlock:io.unlock}))
const root=()=>mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'chat-'))
const profile=()=>({...defaults(randomUUID()),name:'Synthetic',base:'https://mock.example.invalid/v1',
  model:'sample',discovery:true,timeoutMs:1000,maxOutput:256,temperature:0,supported:['temperature' as const]})
test('review refuses changed branch, profile, session, expired or mismatched approval before dispatch',()=>{
  const dir=root(),profiles=new Profiles(dir),p=profile(),app=new Narrative(new MemoryRepository(),Date.now)
  profiles.save(p);profiles.select(p.id)
  const branch=app.execute('a',{op:'create',title:'Offline',key:'new'})
  let time=10
  const live=new LiveReviews(dir,profiles,app,new FakeGateway(),()=>time)
  const review=()=>{const {key,revision}=live.review('a',{profileId:p.id,command:{
    key:randomUUID(),mode:'normal',text:'Test',guard:app.view(branch).guard}})
    return approval.parse({key,revision})}
  let item=review()
  live.dismiss('a',item)
  expect(()=>live.consume('a',item,'chat')).toThrow()
  item=review()
  expect(()=>live.consume('b',item,'chat')).toThrow()
  item=review();time+=120001
  expect(()=>live.consume('a',item,'chat')).toThrow()
  item=review()
  expect(()=>live.consume('a',{...item,revision:'a'.repeat(64)},'chat')).toThrow()
  item=review();profiles.save({...p,base:'https://changed.example.invalid/v1'})
  expect(()=>live.consume('a',item,'chat')).toThrow('stale')
  item=review();profiles.save({...p,temperature:1})
  expect(()=>live.consume('a',item,'chat')).toThrow('stale')
  item=review()
  app.execute('a',{op:'begin',key:'another',mode:'normal',text:'Different',guard:app.view(branch).guard})
  expect(()=>live.consume('a',item,'chat')).toThrow('stale')
  expect(io.request).not.toHaveBeenCalled()
})
test.each(['stop','cancel-before','cancel-during','timeout','length','interrupted','echo','discover'])(
  'paired interactive production flow with simulated HTTPS %s',async scenario=>{
    const dir=root(),repo=new MemoryRepository(),host=await openLocal(repo,undefined,false,dir)
    const p=profile(),secret='synthetic-'+randomUUID()
    const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
    const api=(route:string,body?:unknown)=>fetch(host.origin+'/api/'+route,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})})
    const calls:unknown[]=[]
    io.unlock.mockReturnValue(secret)
    io.request.mockImplementation((opts,reply)=>{
      const frame=(content:string,finish_reason:string|null)=>'data: '+JSON.stringify({choices:[{index:0,delta:{content,reasoning_content:secret},finish_reason}]})+'\n\n'
      let failure=()=>{}
      return {once(){},on(_:string,fn:()=>void){failure=fn},end(body:string){
        calls.push(body?JSON.parse(body):opts.path)
        if(scenario==='cancel-before'||scenario==='timeout'){
          opts.signal.addEventListener('abort',()=>failure());return
        }
        const stream=new Readable({read(){}})
        opts.signal.addEventListener('abort',()=>stream.destroy())
        reply(Object.assign(stream,{headers:{},statusCode:200}))
        if(!body)stream.push('{"data":[{"id":"sample"}]}')
        else {
          stream.push(frame(scenario==='echo'?secret:'Across the river.',null))
          if(scenario==='cancel-during')return
          stream.push(frame('',scenario==='length'?'length':'stop'))
          if(scenario!=='interrupted')stream.push('data: [DONE]\n\n')
        }
        stream.push(null)
      }}
    })
    try {
      headers.cookie=(await api('pair',{code:host.link.split('=')[1]})).headers.get('set-cookie')!.split(';')[0]!
      headers['x-csrf']=(await (await api('session')).json() as {csrf:string}).csrf
      const {branch}=await (await api('chats',{key:'new',title:'Synthetic'})).json() as {branch:string}
      const view=async()=>await (await api('chats/'+branch)).json() as View
      await api('connections',p);await api('connections/select',p.id)
      const saved=new Profiles(dir).catalog().profiles[0]!
      writeFileSync(join(dir,saved.credentialRef+'.dpapi'),'fixture')
      if(scenario==='discover'){
        const {key,revision}=await (await api('live/models/review',p.id)).json() as Review
        expect(await (await api('live/models/confirm',{key,revision})).json()).toEqual(['sample'])
        expect((await api('live/models/confirm',{key,revision})).ok).toBe(false)
        expect(calls).toEqual(['/v1/models']);return
      }
      const command={guard:(await view()).guard,key:randomUUID(),mode:'normal',text:'When is the ferry?'}
      const reviewed=await (await api('live/review',{profileId:p.id,command})).json() as Review
      expect(reviewed.inspection.messages.at(-1)?.content).toBe(command.text)
      expect((await view()).history).toHaveLength(0)
      expect(calls).toHaveLength(0)
      const confirm={key:command.key,revision:reviewed.revision}
      expect((await api('live/send',{...confirm,base:p.base})).ok).toBe(false)
      const response=await api('live/send',confirm)
      await expect.poll(()=>calls.length).toBe(1)
      expect(calls[0]).toEqual({...reviewed.parameters,messages:reviewed.inspection.messages})
      expect((await api('live/send',confirm)).ok).toBe(false)
      if(scenario.startsWith('cancel')) await api('cancel',{attempt:'op-'+command.key})
      const wire=await response.text()
      expect(wire).toContain(scenario.startsWith('cancel')?'cancelled':scenario==='stop'?'accepted':scenario==='echo'?'unsafe-response':scenario)
      if(scenario==='stop')expect(wire).toContain('reasoning')
      expect((await view()).history.map(m=>m.text)).toEqual(scenario==='stop'?[command.text,'Across the river.']:[command.text])
      expect(JSON.stringify([reviewed,wire,repo.read()]).includes(secret)).toBe(false)
      expect(calls).toHaveLength(1)
    } finally {await host.close()}
  })

test('owner-only scope pins a single body and blocks discovery and another approval after restart',()=>{
  const dir=root(),profiles=new Profiles(dir),p={...profile(),auth:'keyless' as const}
  profiles.save(p)
  const saved=profiles.select(p.id).profiles[0]!
  const app=new Narrative(new MemoryRepository(),Date.now)
  const branch=app.execute('owner',{op:'create',title:'Fixture',key:'create'})
  const request={profileId:p.id,command:{guard:app.view(branch).guard,key:randomUUID(),mode:'normal',text:'Test'}}
  const create=()=>new LiveReviews(dir,profiles,app,new FakeGateway())
  const {bodyHash}=create().review('owner',request)
  writeFileSync(join(dir,'owner-validation.json'),JSON.stringify({profileHash:hash(saved),bodyHash}))
  const live=create()
  expect(()=>live.models('owner',p.id)).toThrow('authorization-required')
  expect(()=>live.review('owner',{...request,command:{...request.command,text:'Changed'}})).toThrow('authorization-required')
  const {key,revision}=live.review('owner',request)
  expect(live.consume('owner',{key,revision},'chat').limited).toBe(true)
  expect(()=>create().review('owner',request)).toThrow('authorization-required')
})

test('connection tests and model listings require separate approvals and honor authentication on a setup profile',async()=>{
  const dir=root(),host=await openLocal(new MemoryRepository(),undefined,false,dir)
  const p={...profile(),model:''}
  const vaultKey='synthetic-'+randomUUID()
  const calls:{path:string;authorized:boolean;body:boolean}[]=[]
  io.unlock.mockClear()
  io.unlock.mockReturnValue(vaultKey)
  io.request.mockImplementation((opts,reply)=>({once(){},on(){},end(body?:string){
    calls.push({path:opts.path,authorized:opts.headers.Authorization==='Bearer '+vaultKey,body:!!body})
    const stream=new Readable({read(){}})
    reply(Object.assign(stream,{headers:{},statusCode:200}))
    if(!opts.signal.aborted){stream.push('{"data":[{"id":"sample-model"}]}');stream.push(null)}
  }}))
  const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
  const api=(route:string,body?:unknown)=>fetch(host.origin+'/api/'+route,{headers,...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})})
  const review=async(route:string)=>{
    const {key,revision}=await (await api(route+'/review',p.id)).json()
    return {key,revision}
  }
  const connect='connections/test',discovery='live/models'
  try{
    headers.cookie=(await api('pair',{code:host.link.split('=')[1]})).headers.get('set-cookie')!.split(';')[0]!
    headers['x-csrf']=(await (await api('session')).json()).csrf
    expect((await api('connections',p)).ok).toBe(true)
    expect((await api('connections/select',p.id)).ok).toBe(true)
    const branch=(await (await api('chats',{key:'missing-model',title:'Offline probe'})).json()).branch
    const {guard}=await (await api('chats/'+branch)).json()
    expect(await (await api('live/review',{profileId:p.id,command:{key:randomUUID(),mode:'normal',text:'Synthetic',guard}})).json())
      .toEqual({code:'model-required'})
    expect(await (await api(connect+'/confirm',await review(connect))).json()).toEqual({code:'credential-unavailable'})
    expect(calls).toHaveLength(0)
    expect(io.unlock).not.toHaveBeenCalled()

    expect((await api('connections',{...p,auth:'optional',discovery:false})).ok).toBe(true)
    expect(await (await api(discovery+'/review',p.id)).json()).toEqual({code:'authorization-required'})
    const test=await review(connect)
    expect(calls).toHaveLength(0)
    expect(await (await api(discovery+'/confirm',test)).json()).toEqual({code:'authorization-required'})
    expect(await (await api(connect+'/confirm',test)).json()).toEqual({code:'authorization-required'})
    expect(await (await api(connect+'/confirm',await review(connect))).json()).toEqual({status:200})
    expect(io.unlock).not.toHaveBeenCalled()

    const stored=new Profiles(dir).catalog().profiles[0]!
    writeFileSync(join(dir,stored.credentialRef+'.dpapi'),'mock-encrypted-record')
    expect((await api('connections',{...p,auth:'optional'})).ok).toBe(true)
    expect(await (await api(discovery+'/confirm',await review(discovery))).json()).toEqual(['sample-model'])
    expect((await api('connections',p)).ok).toBe(true)
    expect(await (await api(connect+'/confirm',await review(connect))).json()).toEqual({status:200})
    expect((await api('connections',{...p,auth:'keyless'})).ok).toBe(true)
    expect(await (await api(connect+'/confirm',await review(connect))).json()).toEqual({status:200})
    expect(calls).toEqual([false,true,true,false].map(authorized=>({path:'/v1/models',authorized,body:false})))
    expect(io.unlock).toHaveBeenCalledTimes(2)
  }finally{await host.close()}
})

test('unlimited connection keeps per-request context checks and reasoning opt-in transient',async()=>{
  const dir=root(),repo=new MemoryRepository(),host=await openLocal(repo,undefined,false,dir)
  const p={...profile(),auth:'keyless',contextLimit:1024}
  const marker='private fixture thought'
  let dispatches=0
  io.request.mockImplementation((_opts,reply)=>({once(){},on(){},end(){
    dispatches++
    const stream=new Readable({read(){}})
    reply(Object.assign(stream,{headers:{},statusCode:200}))
    stream.push('data: '+JSON.stringify({choices:[{index:0,delta:{reasoning_content:marker,content:'Across the quay.'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n')
    stream.push(null)
  }}))
  const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
  const api=(route:string,body?:unknown)=>fetch(host.origin+'/api/'+route,{headers,...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})})
  try{
    headers.cookie=(await api('pair',{code:host.link.split('=')[1]})).headers.get('set-cookie')!.split(';')[0]!
    headers['x-csrf']=(await (await api('session')).json()).csrf
    expect((await api('connections',p)).ok).toBe(true)
    expect((await api('connections/select',p.id)).ok).toBe(true)
    const access=await (await api('access',{profile:p,provisioned:false,consent:'approve-charges',
      settings:{operations:['normal'],requests:null,tokens:null,minutes:null,billing:'paid',remember:false}})).json()
    expect(access).toMatchObject({remaining:null,available:null,expires:null})
    expect(dispatches).toBe(0)
    const {branch}=await (await api('chats',{key:'unlimited',title:'Offline access'})).json()
    const send=async(text:string,exposedReasoning:boolean)=>{
      const {guard}=await (await api('chats/'+branch)).json()
      return api('live/direct',{version:access.version,profileId:p.id,exposedReasoning,
        command:{key:randomUUID(),mode:'normal',text,guard}})
    }
    const oversized=await send('A'.repeat(7500),false)
    expect(oversized.ok).toBe(false)
    expect((await oversized.json()).code).toBe('context-overflow')
    expect(dispatches).toBe(0)
    const first=await (await send('Where is the boat?',false)).text()
    expect(first).toContain('Across the quay.')
    expect(first).not.toContain(marker)
    const second=await (await send('And the rope?',true)).text()
    expect(second).toContain('"type":"exposed"')
    expect(second).toContain(marker)
    expect(JSON.stringify(repo.read())).not.toContain(marker)
    expect((await (await api('access')).json()).available).toBeNull()
    expect(dispatches).toBe(2)
  }finally{await host.close()}
})
