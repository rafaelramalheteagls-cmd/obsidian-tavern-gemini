import { expect,test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { defaults } from '@tavern/contracts'
import { publicAddress } from '@tavern/provider-gateway'
import { approved, Profiles,reference } from './src/profiles.ts'
import { powershell,unlock } from './src/vault.ts'

const profile={...defaults(randomUUID()),name:'Fixture',base:'https://api.example.invalid/v1',model:'manual'}
test('strict profile rejects unsafe destinations and parameter overrides',()=>{
  for(const base of ['http://api.example.invalid','https://user@host.example','https://host.example:444',
    'https://host.example/v1?token=x','https://host.example/#x','https://127.0.0.1','https://host.example/../v1',
    'http://localhost:3000/v1','http://127.0.0.1:80/v1','https://host.example/%2e']) {
    expect(()=>approved({...profile,base})).toThrow()
  }
  for(const field of ['messages','url','headers','token','authorization','model','max_tokens','stream','__proto__']) {
    expect(()=>approved({...profile,custom:{[field]:42}})).toThrow()
  }
  expect(()=>approved({...profile,apiKey:'forbidden'})).toThrow()
  expect(()=>approved({...profile,custom:{min_p:0.1}})).toThrow()
  expect(approved({...profile,supported:['min_p'],custom:{min_p:0.1}}).custom.min_p).toBe(0.1)
})
test('mixed public and non-public DNS answers fail closed',()=>{
  for(const ip of ['::1','127.0.0.1','10.1.1.1','192.168.0.1','169.254.169.254','100.64.1.1','0.0.0.0','168.63.129.16'])
    expect(()=>publicAddress(['8.8.8.8',ip])).toThrow()
  expect(publicAddress(['8.8.8.8'])).toBe('8.8.8.8')
})
test('Windows DPAPI creation, replacement, binding and deletion with a synthetic secret',()=>{
  const root=process.env.TAVERN_TEST_ROOT!, catalog=new Profiles(root)
  catalog.save(profile)
  catalog.select(profile.id)
  const provision=(action:string,key:string)=>{
    const code=`$ErrorActionPreference='Stop'
      function Read-Host([string]$Prompt,[switch]$AsSecureString) {
        if($AsSecureString){$s=[Security.SecureString]::new(); foreach($c in [Console]::In.ReadToEnd().ToCharArray()){$s.AppendChar($c)}; return $s}
        return '${action}'
      }
      & .\\scripts\\credential.ps1 -Action ${action} -ProfileId ${profile.id}`
    execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',code],{
      env:{...process.env,TAVERN_DATA_ROOT:root},windowsHide:true,input:key,timeout:8000})
  }
  for (let i=0;i<2;i++) {
    const key='synthetic-'+randomUUID()
    provision('set',key)
    expect(unlock(root,profile)===key).toBe(true)
    expect(JSON.stringify(catalog.catalog()).includes(key)).toBe(false)
    expect(readFileSync(join(root,reference(profile)+'.dpapi')).includes(Buffer.from(key,'utf16le'))).toBe(false)
    expect(()=>catalog.save({...profile,base:'https://changed.example/v1'})).toThrow('delete-credential-first')
  }
  provision('delete','')
  expect(()=>unlock(root,profile)).toThrow('credential-unavailable')
  expect(catalog.catalog().profiles[0]?.provisioned).toBe(false)
})

import { ProductionGateway, projectRequest } from '@tavern/provider-gateway'
import { compile } from '@tavern/prompt-engine'
import { fallback, type Completion } from '@tavern/core'
import { generate } from './src/generation.ts'
import { Narrative } from './src/index.ts'
import { MemoryRepository } from '@tavern/database'

test('profile projection preserves zero and excludes unsupported or protected keys',()=>{
  const p=approved({...profile,temperature:0,top_k:10,reasoning_effort:'medium',supported:['temperature','reasoning_effort','min_p'],custom:{min_p:0.2}})
  const r:Completion={id:'a',mode:'normal',messages:[{role:'user',content:'x'}],model:p.model,stream:true,output:123,reasoning:'disabled'}
  expect(projectRequest(p,r)).toEqual({model:p.model,messages:r.messages,stream:true,max_tokens:123,
    temperature:0,reasoning_effort:'medium',min_p:0.2})
})
test('remote generation and discovery deny missing, expired and mismatched permits before resolving credentials',async()=>{
  const p=approved({...profile,discovery:true,maxOutput:173,contextLimit:2100,streaming:false})
  let reads=0
  const grant={profileId:p.id,base:p.base,model:p.model,expires:Date.now()+10000,operation:'chat' as const}
  for(const permit of [undefined,{...grant,expires:0},{...grant,base:'https://other.invalid'}]) {
    const g=new ProductionGateway(p,()=>{reads++;throw Error()},permit)
    const app=new Narrative(new MemoryRepository(),()=>1)
    const branch=app.execute('me',{op:'create',key:'x',title:'test'})
    const id=app.execute('me',{op:'begin',key:'a',guard:app.view(branch).guard,mode:'normal',text:'test'})
    const signal=new AbortController().signal
    const result=await generate(app,g,'me',id,signal,async()=>{})
    expect(result.error).toBe('authorization-required')
    expect(result.compiled?.budget).toMatchObject({output:173,contextLimit:2100})
    await expect(g.discoverModels(signal)).rejects.toThrow('authorization-required')
  }
  expect(reads).toBe(0)
})
test('replaceable token estimator admits exact fit and refuses one-token overflow',()=>{
  const estimator={...fallback,id:'fixture',message:()=>17,input:(m:readonly unknown[])=>3+17*m.length}
  const request={estimator,modules:[],order:[],values:{},history:[],mode:'continue' as const,prefix:'one',output:300,margin:128,contextLimit:448}
  expect(compile(request).budget).toMatchObject({counter:'fixture',input:20,output:300})
  expect(()=>compile({...request,contextLimit:447})).toThrow('context-overflow')
})
