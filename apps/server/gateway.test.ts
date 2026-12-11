import { afterEach, expect, test } from 'vitest'
import { createServer, type ServerResponse, type IncomingMessage } from 'node:http'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import type { Completion, Gateway, ProviderEvent } from '@tavern/core'
import { FakeGateway, LoopbackGateway } from '@tavern/provider-gateway'
import { generate } from './src/generation.ts'
import { Narrative } from './src/index.ts'
import { MemoryRepository } from '@tavern/database'
import {fixtureRecord,footerRecords,opening,prose} from '../../test/fixtures/omp.ts'

const key='synthetic-'+randomUUID()
const clean:(()=>void)[]=[]
afterEach(()=>{for(const f of clean.splice(0))f()})
async function mock(reply:(res:ServerResponse,req:IncomingMessage,body:string)=>void) {
  const requests:string[]=[]
  const server = createServer(async(req,res)=>{
    requests.push(req.url!)
    let body=''
    for await(const part of req) body+=part
    reply(res,req,body)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  clean.push(()=>{server.closeAllConnections();server.close()})
  const addr=server.address()
  if (!addr || typeof addr==='string') throw Error('mock')
  const profile={base:'http://127.0.0.1:'+addr.port+'/v1',approvedPort:addr.port,syntheticKey:key}
  return {profile,requests,gateway:new LoopbackGateway(profile)}
}
const signal=()=>new AbortController().signal
const request:Completion={id:'test',model:'mock-chat',mode:'normal',messages:[{role:'user',content:'Hello'}],
  output:200,stream:true,reasoning:'disabled',temperature:0}
async function collect(g:Gateway,overrides:Partial<Completion>={},abort=signal()){
  const events:ProviderEvent[]=[]
  for await(const e of g.generate({...request,model:g.capabilities.model,...overrides},abort)) events.push(e)
  expect(events.map(e=>e.seq)).toEqual(events.map((_,i)=>i+1))
  expect(events.filter(e=>['completed','cancelled','failed'].includes(e.type))).toHaveLength(1)
  expect(JSON.stringify(events)).not.toContain(key)
  return events
}
const frame=(content:string|undefined,finish_reason:string|null=null,index=0)=>'data: '+JSON.stringify({
  choices:[{index,delta:{content,reasoning_content:'HIDDEN'},finish_reason}]})+'\r\n\r\n'
const done='data: [DONE]\n\n'
const enveloped=(padding:number)=>'data: '+JSON.stringify({object:'chat.completion.chunk',model:'mock-chat',
  system_fingerprint:'x'.repeat(padding),choices:[{index:0,delta:{reasoning_content:'HIDDEN'},finish_reason:null}]})+'\n\n'

test('ordinary token-frame overhead can exceed the JSON byte cap without losing short visible prose',async()=>{
  const stream=enveloped(220).repeat(4000)+frame(prose,'stop')+done
  expect(Buffer.byteLength(stream)).toBeGreaterThan(1024*1024)
  const {gateway}=await mock(res=>res.end(stream))
  const events=await collect(gateway)
  expect(events.at(-1)?.type).toBe('completed')
  expect(events.filter(event=>event.type==='textDelta').map(event=>event.text).join('')).toBe(prose)
  expect(JSON.stringify(events)).not.toContain('HIDDEN')
})

test.each([
  ['body-bytes',enveloped(60000).repeat(71)],
  ['sse-events',': heartbeat\n\n'.repeat(8192)],
  ['content-length',frame('z'.repeat(32000))]
] as const)('bounds %s and preserves only already-read visible content as a private partial',async(limit,tail)=>{
  const {gateway}=await mock(res=>res.end(frame(prose)+tail))
  const app=new Narrative(new MemoryRepository(),()=>1,true)
  const branch=app.execute('owner',{op:'create',key:'limit-story',title:'Copper Reach'})
  const guard=app.view(branch).guard
  const id=app.execute('owner',{op:'begin',key:'limited-attempt',guard,mode:'normal',text:''})
  const result=await generate(app,gateway,'owner',id,signal(),async()=>{},true)
  expect(result).toMatchObject({status:'partial',error:'limit',completed:false})
  expect(gateway.delivery?.responseLimit).toBe(limit)
  expect(app.repo.read().candidates[id]).toEqual({attempt:id,text:prose,revision:null})
  expect(app.view(branch).guard).toEqual(guard)
})

test('nonstream JSON retains its separate byte ceiling',async()=>{
  const {gateway}=await mock(res=>res.end(JSON.stringify({padding:'x'.repeat(1024*1024),choices:[]})))
  expect((await collect(gateway,{stream:false})).at(-1)).toMatchObject({type:'failed',code:'limit'})
  expect(gateway.delivery?.responseLimit).toBe('body-bytes')
})
test('authenticated inventory retains bounded model capabilities without copying arbitrary fields',async()=>{
  const {gateway,requests}=await mock(res=>res.end(JSON.stringify({data:[
    {id:'glm-5.3-flash',context_window:1000000,max_output_tokens:131072,
      reasoning:{supported_efforts:['none','low','high','max',key],private:key},
      pricing:{input:0.04,output:0.15,private:key},rate_limits:{rpm:12},private:key},
    {id:key,context_window:2048}
  ]})))
  const inventory=await gateway.discoverInventory(signal())
  expect(inventory).toMatchObject({rowsReceived:2,rowsOmitted:1,models:[{id:'glm-5.3-flash',context:1000000,
    maxOutput:131072,reasoningEfforts:['none','low','high','max'],pricing:{input:0.04,output:0.15},rateLimits:{rpm:12}}]})
  expect(JSON.stringify(inventory)).not.toContain(key)
  expect(requests).toEqual(['/v1/models'])
})
test.each([true,false])('complete OMP is preserved byte for byte with streaming=%s',async stream=>{
  const text=[opening,prose,fixtureRecord('obs_letter'),'<obs_nexus>',footerRecords[0],'</obs_nexus>'].join('\n')
  const usage={prompt_tokens:123,completion_tokens:55,completion_tokens_details:{reasoning_tokens:3}}
  const {gateway,requests}=await mock(res=>{
    if(!stream){res.end(JSON.stringify({choices:[{index:0,message:{content:text},finish_reason:'stop'}],usage}));return}
    res.write(frame(text.slice(0,129)))
    res.write(frame(text.slice(129)))
    res.end('data: '+JSON.stringify({choices:[{index:0,finish_reason:'stop'}],usage})+'\n\n'+done)
  })
  const events=await collect(gateway,{stream})
  expect(events.flatMap(event=>event.type==='textDelta'?[event.text]:[]).join('')).toBe(text)
  expect(events.find(event=>event.type==='choiceEnd')).toMatchObject({reason:'stop'})
  expect(events.find(event=>event.type==='usage')).toMatchObject({usage:{input:123,output:55,reasoning:3}})
  expect(events.at(-1)).toMatchObject({type:'completed'})
  expect(gateway.delivery).toMatchObject({streaming:stream,httpStatus:200,attempts:1,termination:stream?'done':'json'})
  expect(gateway.delivery?.wireVisibleSha256).toBe(createHash('sha256').update(text).digest('hex'))
  expect(requests).toEqual(['/v1/chat/completions'])
})
test.each([[400,'invalid-request'],[422,'unprocessable'],[429,'rate-limit'],[500,'upstream']] as const)(
  'HTTP %s yields a sanitized category and records the status',async(status,code)=>{
    const {gateway,requests}=await mock(res=>res.writeHead(status).end(JSON.stringify({error:{message:key+' HIDDEN_PRIVATE'}})))
    const events=await collect(gateway)
    expect(events.at(-1)).toMatchObject({type:'failed',code})
    expect(gateway.delivery).toMatchObject({httpStatus:status,attempts:1,termination:null})
    expect(JSON.stringify([events,gateway.delivery])).not.toContain('HIDDEN_PRIVATE')
    expect(requests).toHaveLength(1)
  })
test('records finish separately from stream EOF, length and missing visible content',async()=>{
  for(const [body,last,finish] of [
    [frame('Visible','stop'),'failed','stop'],
    [frame('Visible','length')+done,'completed','length'],
    [frame('   ','stop')+done,'failed','stop']
  ] as const){
    const {gateway}=await mock(res=>res.end(body))
    const events=await collect(gateway)
    expect(events.at(-1)?.type).toBe(last)
    expect(events.find(event=>event.type==='choiceEnd')).toMatchObject({reason:finish})
    expect(gateway.delivery?.termination).toBe(finish==='length'?'done':body.endsWith(done)?null:'eof')
  }
})
test('T06 T07 discovery, exact request, split UTF-8 and SSE, per-choice reasoning and usage',async()=>{
  let sent:unknown,auth=''
  const {gateway,requests}=await mock((res,req,body)=>{
    auth=req.headers.authorization!
    if(req.method==='GET') return res.end(JSON.stringify({data:[{id:'mock-chat'},{id:'mock-chat'}]}))
    sent=JSON.parse(body)
    const bytes=Buffer.from(': ping\r\n\r\n'+frame('café','stop')+frame('other','length',1)+
      'data: {"choices":[],\ndata: "usage":{"prompt_tokens":4,"total_tokens":10}}\n\n'+done)
    const split=bytes.indexOf(0xc3)+1
    res.write(bytes.subarray(0,split))
    setTimeout(()=>res.end(bytes.subarray(split)),10)
  })
  expect(await gateway.discoverModels(signal())).toEqual(['mock-chat'])
  const events=await collect(gateway,{choices:2,seed:0})
  expect(auth).toBe('Bearer '+key)
  expect(requests).toEqual(['/v1/models','/v1/chat/completions'])
  expect(sent).toEqual({model:'mock-chat',messages:request.messages,temperature:0,max_tokens:200,stream:true,n:2,seed:0})
  expect(events.filter(e=>e.type==='textDelta').map(e=>e.text)).toEqual(['café','other'])
  expect(events.filter(e=>e.type==='choiceEnd').map(e=>e.reason)).toEqual(['stop','length'])
  expect(events.find(e=>e.type==='usage')?.usage).toEqual({source:'provider',input:4,output:null,total:10,reasoning:null})
  expect(events.at(-1)?.type).toBe('completed')
  expect(JSON.stringify(events)).not.toContain('HIDDEN')
})
test('T06 equivalent fake and nonstream contracts, unavailable discovery, capability failures',async()=>{
  const {gateway,requests}=await mock((res,req)=>{
    if(req.method==='GET'){res.writeHead(404);res.end();return}
    res.end(JSON.stringify({choices:[{index:0,message:{content:'visible',reasoning:key},finish_reason:'stop'}]}))
  })
  await expect(gateway.discoverModels(signal())).rejects.toThrow('upstream')
  for(const g of [gateway,new FakeGateway(0)]) {
    const events=await collect(g,{stream:false})
    expect(events.filter(e=>e.type==='textDelta')).toHaveLength(1)
    expect(events.at(-1)?.type).toBe('completed')
    expect(events.some(e=>e.type==='usage')).toBe(false)
    for (const x of [{reasoning:'debug' as const},{model:'unapproved'},{temperature:3},{headers:{}},{messages:[{role:'user' as const,content:'x'.repeat(30000)}]}]) {
      expect((await collect(g,x as Partial<Completion>)).at(-1)?.type).toBe('failed')
    }
  }
  expect(requests).toHaveLength(2)
})
test.each([[401,'permission'],[403,'permission'],[500,'upstream'],[302,'redirect'],[429,'quota']] as const)('T06 safe HTTP %i',async(status,code)=>{
  const {gateway,requests}=await mock(res=>{
    res.writeHead(status,{Location:'http://127.0.0.1:1/'})
    res.end(JSON.stringify({error:{type:'insufficient_quota',message:key}}))
  })
  expect((await collect(gateway)).at(-1)).toMatchObject({type:'failed',code})
  expect(requests).toHaveLength(1)
})
test.each(['5','Thu, 01 Jan 1970 00:00:06 GMT'])('T06 shared cooldown %s and no retry',async header=>{
  let now=1000
  const {profile,requests}=await mock(res=>{res.writeHead(429,{'Retry-After':header});res.end('{}')})
  const g=new LoopbackGateway({...profile,now:()=>now})
  expect((await collect(g)).at(-1)).toMatchObject({code:'rate-limit',retryAt:6000})
  expect(g.delivery?.retryAt).toBe(6000)
  now=5999
  await expect(g.discoverModels(signal())).rejects.toThrow('rate-limit')
  await collect(g)
  expect(requests).toHaveLength(1)
  now=6000
  await collect(g)
  expect(requests).toHaveLength(2)
})
test.each([['','empty'],['data: bad\n\n','protocol'],[frame('cut'),'interrupted'],
  [frame(undefined,'stop')+done,'reasoning-only'],[frame('ok','stop'),'interrupted'],
  [frame(key.slice(0,9))+frame(key.slice(9),'stop')+done,'unsafe-response'],
  ['x'.repeat(70000),'limit']])('T06 malformed or unsafe transport %#',async(body,code)=>{
    const {gateway}=await mock(res=>res.end(body))
    expect((await collect(gateway)).at(-1)).toMatchObject({code})
  if(code!=='interrupted')expect(gateway.delivery?.wireVisibleSha256).toBeUndefined()
  if(code==='limit')expect(gateway.delivery?.responseLimit).toBe('sse-frame')
})
test('T06 T07 reject URL changes, redirects, deadline and explicit abort',async()=>{
  const {profile,requests}=await mock(()=>{})
  for (const base of ['https://example.invalid/v1','http://localhost:1234/v1',profile.base+'?secret',profile.base.replace('127.0.0.1','[::1]')]) {
    expect(()=>new LoopbackGateway({...profile,base})).toThrow('unapproved-destination')
  }
  const g=new LoopbackGateway({...profile,timeoutMs:100})
  expect((await collect(g)).at(-1)).toMatchObject({code:'timeout'})
  const c=new AbortController()
  c.abort()
  expect((await collect(g,{},c.signal)).at(-1)?.type).toBe('cancelled')
  expect(requests).toHaveLength(1)
})
test.each([frame('part','length')+done,frame('part')])('T06 partial results remain private %#',async body=>{
  const {gateway}=await mock(res=>res.end(body))
  const app=new Narrative(new MemoryRepository(),()=>1,true)
  const branch=app.execute('me',{op:'create',key:'x',title:'test'})
  const id=app.execute('me',{op:'begin',key:'y',mode:'normal',text:'',guard:app.view(branch).guard})
  const result=await generate(app,gateway,'me',id,signal(),async()=>{},true)
  expect(result.status).toBe('partial')
  expect(app.view(branch).history).toEqual([])
  expect(JSON.stringify(app.repo.read())).not.toMatch(/HIDDEN|synthetic-/)
})

test('T04 T06 active abort closes the upstream and prevents late publication',async()=>{
  let closed=false
  const {gateway,requests}=await mock(res=>{
    res.on('close',()=>{closed=true})
    res.write(frame('partial'))
  })
  const c=new AbortController()
  const events:ProviderEvent[]=[]
  for await (const e of gateway.generate(request,c.signal)) {
    events.push(e)
    if(e.type==='textDelta') c.abort()
  }
  expect(events.at(-1)?.type).toBe('cancelled')
  await expect.poll(()=>closed).toBe(true)
  expect(requests).toHaveLength(1)
})
test('T05 unsatisfiable mandatory input makes zero HTTP calls',async()=>{
  const {gateway,requests}=await mock(res=>res.end(done))
  const app=new Narrative(new MemoryRepository(),()=>1)
  const branch=app.execute('me',{op:'create',key:'story',title:'test'})
  const id=app.execute('me',{op:'begin',key:'begin',mode:'normal',text:'a'.repeat(30000),guard:app.view(branch).guard})
  await expect(generate(app,gateway,'me',id,signal(),async()=>{})).rejects.toThrow('context-overflow')
  expect(requests).toEqual([])
  expect(app.repo.read().attempts[id]?.status).toBe('failed')
})

test('explicit EOF policy requires a terminal reason and complete frame',async()=>{
  const {profile}=await mock(res=>res.end(frame('visible','stop')))
  const policy={terminal:'finish-eof',inline:'none',fields:[]} as const
  expect((await collect(new LoopbackGateway({...profile,policy}))).at(-1)?.type).toBe('completed')
  for (const body of [frame('visible'),frame('visible','invented'),frame('visible','stop')+'data: {']) {
    const bad=await mock(res=>res.end(body))
    expect((await collect(new LoopbackGateway({...bad.profile,policy}))).at(-1)).toMatchObject({code:'interrupted'})
  }
})
test('opt-in split inline reasoning never reaches private candidates or prose',async()=>{
  const chunks=['before<th','ink>SECRET [spend 4] lantern</th','ink>after<fiction>text</fiction>']
  const {profile}=await mock(res=>res.end(chunks.map((s,i)=>frame(s,i===2?'stop':null)).join('')+done))
  const policy={terminal:'done',inline:'think',fields:['reasoning_content']} as const
  const g=new LoopbackGateway({...profile,policy})
  const app=new Narrative(new MemoryRepository(),()=>1,true)
  const branch=app.execute('me',{op:'create',key:'z',title:'test'})
  const id=app.execute('me',{op:'begin',key:'q',mode:'normal',text:'',guard:app.view(branch).guard})
  let visible=''
  const result=await generate(app,g,'me',id,signal(),async t=>{visible+=t},true)
  expect(visible).toBe('beforeafter<fiction>text</fiction>')
  expect(app.view(branch).coins).toBe(10)
  expect(JSON.stringify(app.repo.read())).not.toMatch(/SECRET|lantern|HIDDEN/)
  expect(result.accounting).toMatchObject({estimatedOutput:Math.ceil(visible.length/3),reportedInput:null,reportedReasoning:null})
  const literal=await collect(new LoopbackGateway(profile))
  expect(literal.filter(e=>e.type==='textDelta').map(e=>e.text).join('')).toBe(chunks.join(''))
  const hidden=await mock(res=>res.end(frame('<think>private</think>','stop')+done))
  expect((await collect(new LoopbackGateway({...hidden.profile,policy}))).at(-1)).toMatchObject({code:'reasoning-only'})
})
