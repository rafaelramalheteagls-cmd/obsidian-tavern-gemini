import { expect, test, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { defaults } from '@tavern/contracts'
import { ProductionGateway } from '@tavern/provider-gateway'
import { Profiles } from './src/profiles.ts'
import { production } from './src/production.ts'

const io=vi.hoisted(()=>({lookup:vi.fn(),request:vi.fn()}))
vi.mock('node:dns/promises',()=>({lookup:io.lookup}))
vi.mock('node:https',()=>({request:io.request}))
const profile={...defaults(randomUUID()),base:'https://api.example.invalid/v1',name:'Fixture',model:'sample',discovery:true}
const grant=()=>({profileId:profile.id,base:profile.base,model:profile.model,expires:Date.now()+30000,operation:'models' as const})
const signal=new AbortController().signal

test('host rejects changed selection before decryption',async()=>{
  const root=process.env.TAVERN_TEST_ROOT!
  const profiles=new Profiles(root)
  profiles.save(profile)
  expect(()=>production(root,grant())).toThrow('authorization-required')
  profiles.select(profile.id)
  const gateway=production(root,grant())
  profiles.save({...profile,timeoutMs:10000})
  await expect(gateway.discoverModels(signal)).rejects.toThrow('authorization-required')
  expect(io.lookup).not.toHaveBeenCalled()
})
test('mock DNS and HTTPS pin a single vetted address and never follow redirects or retry',async()=>{
  const key='synthetic-'+randomUUID()
  const make=()=>new ProductionGateway(profile,()=>key,grant())
  io.lookup.mockResolvedValueOnce([{address:'127.0.0.1'}]).mockResolvedValue([{address:'8.8.8.8'}])
  await expect(make().discoverModels(signal)).rejects.toThrow('destination')
  expect(io.request).not.toHaveBeenCalled()
  let status=302
  io.request.mockImplementation((_opts,reply)=>({
    on(){},end(){reply(Object.assign(Readable.from([Buffer.from(JSON.stringify({data:[{id:'sample'}]}))]),
      {statusCode:status,headers:{location:'https://elsewhere.invalid/'}}))}
  }))
  const gateway=make()
  await expect(gateway.discoverModels(signal)).rejects.toThrow('redirect')
  await expect(gateway.discoverModels(signal)).rejects.toThrow('authorization-required')
  expect(io.request).toHaveBeenCalledTimes(1)
  const opts=io.request.mock.calls[0]![0]
  expect(opts).toMatchObject({hostname:'8.8.8.8',servername:'api.example.invalid',port:443,method:'GET',
    path:'/v1/models',agent:false,rejectUnauthorized:true,headers:{host:'api.example.invalid'}})
  expect(opts.headers.Authorization==='Bearer '+key).toBe(true)
  status=200
  expect(await make().discoverModels(signal)).toEqual(['sample'])
  expect(io.request).toHaveBeenCalledTimes(2)
  expect(io.lookup).toHaveBeenCalledTimes(3)
})

test.each(['required','optional','keyless'] as const)('authentication %s never emits an empty bearer',async auth=>{
  const calls:Record<string,string>[]=[]
  io.lookup.mockResolvedValue([{address:'8.8.8.8'}])
  io.request.mockImplementation((opts,reply)=>({on(){},end(){
    calls.push(opts.headers)
    reply(Object.assign(Readable.from([Buffer.from('{"data":[{"id":"public"}]}')]),{statusCode:200,headers:{}}))
  }}))
  const resolve=vi.fn(()=>null)
  const gateway=new ProductionGateway({...profile,auth},resolve,grant())
  if(auth==='required'){
    await expect(gateway.discoverModels(signal)).rejects.toThrow('credential-unavailable')
    expect(calls).toHaveLength(0)
  } else {
    expect(await gateway.discoverModels(signal)).toEqual(['public'])
    expect(calls[0]).not.toHaveProperty('Authorization')
    expect(resolve).toHaveBeenCalledTimes(auth==='optional'?1:0)
  }
})

test('authorized inventory projects bounded metadata and omits unsafe rows and upstream text',async()=>{
  const key='synthetic-'+randomUUID()
  const data=[{id:'router/model',unstable:false,allow_anonymous:false,limits:{context_length:64000,max_tokens:null},
    anonymous:{max_tokens:512},rate_limits:{per_minute:4,per_hour:'untrusted',unknown:32},note:'PRIVATE_UPSTREAM_TEXT'},
    {id:'router/display name',limits:{context_length:-1},unstable:'untrusted'},null,{id:key},{id:'provider/bn-test'}]
  io.lookup.mockResolvedValue([{address:'8.8.8.8'}])
  io.request.mockImplementation((_opts,reply)=>({on(){},end(){
    reply(Object.assign(Readable.from([Buffer.from(JSON.stringify({data}))]),{statusCode:200,headers:{}}))
  }}))
  const gateway=new ProductionGateway(profile,()=>key,grant())
  const result=await gateway.discoverInventory(signal)
  expect(result).toMatchObject({rowsReceived:5,rowsOmitted:3,models:[
    {id:'router/model',compatibleId:true,unstable:false,allowAnonymous:false,context:64000,maxOutput:null,
      anonymousMaxOutput:512,rateLimits:{per_minute:4}},
    {id:'router/display name',compatibleId:false,rateLimits:{}}]})
  expect(JSON.stringify(result)).not.toMatch(new RegExp(`${key}|PRIVATE_UPSTREAM_TEXT|unknown|per_hour`))
  await expect(gateway.discoverInventory(signal)).rejects.toThrow('authorization-required')
  expect(io.request).toHaveBeenCalledTimes(1)
})
