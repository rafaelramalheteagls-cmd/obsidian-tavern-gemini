import { expect,test,vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { defaults } from '@tavern/contracts'
import { Profiles,reference } from './src/profiles.ts'
import { preflight, validateOnce } from './src/nim-validation.ts'

const mock=vi.hoisted(()=>({lookup:vi.fn(),request:vi.fn(),unlock:vi.fn()}))
vi.mock('node:dns/promises',()=>({lookup:mock.lookup}))
vi.mock('node:https',()=>({request:mock.request}))
vi.mock('./src/vault.ts',()=>({unlock:mock.unlock}))

function fixture() {
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'runner-'))
  const db=new Profiles(root),id=randomUUID()
  const profile={...defaults(id),name:'NVIDIA NIM supervised',base:'https://integrate.api.nvidia.com/v1',
    model:'z-ai/glm-5.3-flash',streaming:false,maxOutput:128,inline:'think',fields:['reasoning','reasoning_content','reasoning_details','thinking']}
  const provision=()=>writeFileSync(join(root,reference({...defaults(id),base:profile.base})+'.dpapi'),'mock')
  db.save(profile)
  db.select(id)
  return {root,id,db,profile,provision}
}
test('offline preflight blocks missing key, unverified price and changed profile before dispatch',async()=>{
  const {root,id,db,profile,provision}=fixture()
  expect(preflight(root,id)).toMatchObject({estimatedInput:17,provisioned:false,consumed:false})
  await expect(validateOnce(root,id,true)).rejects.toThrow('preflight-blocked')
  provision()
  await expect(validateOnce(root,id,false)).rejects.toThrow('preflight-blocked')
  for(const change of [{streaming:true},{maxOutput:129},{discovery:true},{model:'other'},{supported:['temperature']}]) {
    db.save({...profile,...change})
    await expect(validateOnce(root,id,true)).rejects.toThrow('profile-mismatch')
  }
  expect(mock.lookup).not.toHaveBeenCalled()
  expect(mock.unlock).not.toHaveBeenCalled()
})
test.each(['ok','length','reasoning-only','echo','quota'])('mock NIM %s reserves once and emits safe evidence',async scenario=>{
  const {root,id,provision}=fixture()
  provision()
  const key='synthetic-'+randomUUID()
  mock.unlock.mockReturnValue(key)
  mock.lookup.mockResolvedValue([{address:'8.8.8.8'}])
  const sent:unknown[]=[]
  const content=scenario==='reasoning-only'?'':scenario==='echo'?key:'TAVERN_OK'
  const response=scenario==='quota'?{error:{type:'insufficient_quota',message:key}}:{
    choices:[{index:0,message:{content,reasoning_content:key},finish_reason:scenario==='length'?'length':'stop'}],
    usage:{prompt_tokens:20,completion_tokens:8,total_tokens:28,completion_tokens_details:{reasoning_tokens:3}}}
  mock.request.mockImplementation((opts,reply)=>({
    once(){},on(){},end(body:string){
      sent.push([opts.servername,opts.method,opts.path,JSON.parse(body)])
      reply(Object.assign(Readable.from([Buffer.from(JSON.stringify(response))]),{statusCode:scenario==='quota'?429:200,headers:{}}))
    }
  }))
  const evidence=await validateOnce(root,id,true)
  expect(evidence.ok).toBe(scenario==='ok')
  expect(evidence.attempts).toBe(1)
  expect(evidence.httpStatus).toBe(scenario==='quota'?429:200)
  expect(JSON.stringify(evidence).includes(key)).toBe(false)
  if(scenario==='ok') expect(evidence).toMatchObject({content:'TAVERN_OK',reasoning:true,finish:'stop',usage:{input:20,output:8,reasoning:3}})
  if(scenario==='reasoning-only'||scenario==='quota') expect(evidence.error).toBe(scenario)
  if(scenario==='reasoning-only') expect(evidence).toMatchObject({content:null,finish:'stop',reasoning:true,usage:{output:8,reasoning:3}})
  if(scenario==='echo') expect(evidence.error).toBe('unsafe-response')
  await expect(validateOnce(root,id,true)).rejects.toThrow('preflight-blocked')
  expect(sent).toEqual([['integrate.api.nvidia.com','POST','/v1/chat/completions',{
    model:'z-ai/glm-5.3-flash',messages:[{role:'user',content:'Reply with exactly TAVERN_OK.'}],stream:false,max_tokens:128}]])
})

test('deadline before headers is a timeout with no response evidence and no retry',async()=>{
  const {root,id,provision}=fixture()
  provision()
  mock.unlock.mockReturnValue('synthetic-'+randomUUID())
  mock.lookup.mockResolvedValue([{address:'8.8.8.8'}])
  const timer=new AbortController()
  const deadline=vi.spyOn(AbortSignal,'timeout').mockReturnValue(timer.signal)
  let calls=0
  mock.request.mockImplementation(opts=>({
    once(){},
    on(_:string,fail:()=>void){opts.signal.addEventListener('abort',()=>fail(),{once:true})},
    end(){calls++;timer.abort(new DOMException('deadline','TimeoutError'))}
  }))
  try {
    const result=await validateOnce(root,id,true)
    expect(result).toMatchObject({attempts:1,ok:false,error:'timeout',httpStatus:null,usage:null,reasoning:null,content:null,finish:null})
    expect(deadline).toHaveBeenCalledExactlyOnceWith(30000)
    expect(calls).toBe(1)
    expect(preflight(root,id).consumed).toBe(true)
  } finally {deadline.mockRestore()}
})
