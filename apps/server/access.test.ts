import { test,expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { mkdtempSync,renameSync,existsSync,writeFileSync } from 'node:fs'
import { defaults,operations } from '@tavern/contracts'
import { OwnerAccess } from './src/access.ts'
import { Profiles,reference } from './src/profiles.ts'
import { hash } from './src/index.ts'
import { powershell } from './src/vault.ts'

function setup(){
  const dir=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'access-'))
  const profiles=new Profiles(dir)
  const profile={...defaults(randomUUID()),name:'Test',base:'https://mock.example.invalid/v1',model:'mock',auth:'optional' as const}
  profiles.save(profile);profiles.select(profile.id)
  let time=1
  const fresh=()=>new OwnerAccess(dir,profiles,()=>time)
  const access=fresh()
  access.pair('one')
  const input={profile,provisioned:false,settings:{operations:['normal'],requests:2,tokens:1200,minutes:1,remember:false,billing:'free',transient:false},consent:'confirmed-free'}
  return {access,dir,input,profile,profiles,fresh,expire:()=>{time+=60000}}
}
test.each(['model','auth','base','parameters','credential','revoke','expiry','selection'])('invalidate owner access on %s',change=>{
  const {access,dir,input,profile,profiles,expire}=setup()
  access.activate('one',input)
  if(change==='expiry')expire()
  if(change==='selection')profiles.select('demo')
  if(change==='model')profiles.save({...profile,model:'new'})
  if(change==='base')profiles.save({...profile,base:'https://other.example.invalid'})
  if(change==='auth')profiles.save({...profile,auth:'keyless'})
  if(change==='parameters')profiles.save({...profile,temperature:1.2})
  if(change==='credential')writeFileSync(join(dir,reference(profile)+'.dpapi'),'fixture')
  if(change==='revoke')access.revoke()
  expect(access.describe('one')).toEqual({scope:null,reason:change==='expiry'?'expired':change==='revoke'?'revoked':change==='credential'?'credential-changed':'profile-changed'})
  expect(access.status('one')).toBeNull()
  expect(()=>access.reserve('one',profile.id,'normal',1)).toThrow()
})
test('credential replacement, stale approval and invalid destinations fail closed',()=>{
  const {access,dir,input,profile,profiles}=setup()
  const path=join(dir,reference(profile)+'.dpapi')
  writeFileSync(path,'first')
  expect(()=>access.activate('one',input)).toThrow('stale')
  access.activate('one',{...input,provisioned:true})
  writeFileSync(path,'replacement')
  expect(access.status('one')).toBeNull()
  expect(()=>profiles.save({...profile,base:'http://localhost:9999'})).toThrow()
})
test('scope checks paid consent, session, operation and both remaining budgets',()=>{
  const {access,input,profile}=setup()
  const paid={...input,settings:{...input.settings,billing:'paid'}}
  expect(()=>access.activate('one',paid)).toThrow()
  access.activate('one',{...paid,consent:'approve-charges'})
  expect(()=>access.status('two')).toThrow()
  expect(()=>access.reserve('one',profile.id,'continue',50)).toThrow()
  access.reserve('one',profile.id,'normal',700)
  expect(()=>access.reserve('one',profile.id,'normal',501)).toThrow('budget-exhausted')
  expect(access.status('one')?.available).toBe(500)
  access.reserve('one',profile.id,'normal',100)
  expect(access.status('one')).toBeNull()
})
test('restart requires opt-in, new pairing and preserved counters. Revocation survives restart',()=>{
  const {access,input,profile,fresh}=setup()
  access.activate('one',input)
  const other=fresh();other.pair('other')
  expect(other.status('other')).toBeNull()
  access.activate('one',{...input,settings:{...input.settings,remember:true}})
  access.reserve('one',profile.id,'normal',600)
  const restored=fresh()
  expect(()=>restored.status('one')).toThrow()
  restored.pair('new')
  expect(restored.status('new')).toMatchObject({remaining:1,available:600})
  restored.revoke()
  const end=fresh();end.pair('last')
  expect(end.status('last')).toBeNull()
})
test('an isolated validation root cannot enable persistent access',()=>{
  const {dir,input,fresh}=setup()
  writeFileSync(join(dir,'owner-validation.lock'),'reserved')
  const isolated=fresh()
  isolated.pair('owner')
  expect(()=>isolated.activate('owner',input)).toThrow('forbidden')
})

test('persistent ordinary access has explicit unlimited limits and preserves exact billing consent',()=>{
  const {access,input,profile,profiles,fresh,expire}=setup()
  const ordinary={...input,settings:{operations:[...operations],requests:null,tokens:null,minutes:null,billing:'paid',remember:true}}
  expect(()=>access.activate('one',ordinary)).toThrow('forbidden')
  const scope=access.activate('one',{...ordinary,consent:'approve-charges'})
  expect(scope).toMatchObject({requests:null,tokens:null,minutes:null,remaining:null,available:null,expires:null,consent:'approve-charges'})
  expire()
  for(const operation of operations)access.reserve('one',profile.id,operation,24576)
  const restored=fresh();restored.pair('new')
  expect(restored.status('new')).toEqual(scope)
  profiles.save({...profile,model:'changed-model'})
  expect(restored.describe('new')).toEqual({scope:null,reason:'profile-changed'})
  const disconnected=fresh();disconnected.pair('later')
  expect(disconnected.status('later')).toBeNull()
})

test('restores the exact remaining limits and permissions from a pre-hotfix v4 record',()=>{
  const {dir,input,profile,profiles,fresh}=setup()
  const scope={...input.settings,remember:true,operations:['normal'],version:randomUUID(),profileId:profile.id,
    expires:60001,remaining:1,available:650}
  const body={scope,profileHash:hash(profile),binding:hash([dir,profiles.catalog().profiles[0],null])}
  const script=`$ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Security
    $data=[Convert]::FromBase64String([Console]::In.ReadToEnd())
    $out=[Security.Cryptography.ProtectedData]::Protect($data,[Text.Encoding]::UTF8.GetBytes('Tavern live authorization v1'),'CurrentUser')
    [Console]::OpenStandardOutput().Write($out,0,$out.Length)`
  writeFileSync(join(dir,'live-access.v4.dpapi'),execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',script],{
    windowsHide:true,timeout:5000,input:Buffer.from(JSON.stringify(body)).toString('base64')
  }))
  const restored=fresh();restored.pair('new')
  expect(restored.status('new')).toEqual(scope)
  expect(()=>restored.reserve('new',profile.id,'continue',50)).toThrow('authorization-required')
  expect(()=>restored.reserve('new',profile.id,'normal',651)).toThrow('budget-exhausted')
  restored.reserve('new',profile.id,'normal',600)
  expect(restored.describe('new')).toEqual({scope:null,reason:'requests-exhausted'})
})

test('phase 2.4 pairing ignores an otherwise valid remembered grant in the legacy file',()=>{
  const {access,dir,input,fresh}=setup()
  access.activate('one',{...input,settings:{...input.settings,remember:true}})
  const legacy=join(dir,'live-access.dpapi')
  renameSync(join(dir,'live-access.v4.dpapi'),legacy)
  const restored=fresh()
  restored.pair('new')
  expect(restored.status('new')).toBeNull()
  expect(existsSync(legacy)).toBe(true)
})
