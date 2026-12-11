import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync,readFileSync,renameSync,unlinkSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { accessScope,activation,type Access,type AccessReason,type AccessState,type Catalog } from '@tavern/contracts'
import { ensure } from '@tavern/core'
import { hash } from './index.ts'
import type { Profiles } from './profiles.ts'
import { localSeal, localUnseal, powershell } from './vault.ts'

type Saved=Catalog['profiles'][number]
type Stored={scope:Access;binding:string;profileHash?:string}
function protect(root:string,bytes:Buffer,action:'Protect'|'Unprotect'){
  if(process.platform!=='win32'){
    const aad=Buffer.from('Tavern live authorization v1')
    return action==='Protect'?localSeal(root,bytes,aad):localUnseal(root,bytes,aad)
  }
  const script=`$ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Security
    $data=[Convert]::FromBase64String([Console]::In.ReadToEnd())
    $out=[Security.Cryptography.ProtectedData]::${action}($data,[Text.Encoding]::UTF8.GetBytes('Tavern live authorization v1'),'CurrentUser')
    [Console]::OpenStandardOutput().Write($out,0,$out.Length)`
  return execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,timeout:5000,input:bytes.toString('base64'),stdio:['pipe','pipe','ignore']})
}
export class OwnerAccess {
  private current:Stored|undefined
  private owner=''
  private reason:AccessReason='not-enabled'
  private file:string
  private restricted:boolean
  constructor(private root:string,private profiles:Profiles,private now=Date.now) {
    // Earlier grants did not cover the campaign/session workflow. Preserve their files and require fresh consent.
    this.file=join(root,'live-access.v4.dpapi')
    this.restricted=['owner-validation.json','owner-validation.lock','first-nim-attempt.lock','second-nim-streaming.lock']
      .some(name=>existsSync(join(root,name)))
  }
  private selected(){
    const c=this.profiles.catalog()
    return c.profiles.find(p=>p.id===c.selected)
  }
  private binding(p:Saved){
    const cipher=p.provisioned?readFileSync(join(this.root,p.credentialRef+'.dpapi')).toString('base64'):null
    return hash([this.root,p,cipher])
  }
  // Called only on a fresh successful pairing. Never adopt a running session's grant.
  pair(owner:string){
    ensure(!this.owner,'forbidden')
    this.owner=owner
    if(this.restricted||!existsSync(this.file))return
    try {
      const saved=JSON.parse(protect(this.root,readFileSync(this.file),'Unprotect').toString())
      const scope=accessScope.parse(saved.scope)
      ensure(scope.remember===true,'forbidden')
      this.current={...saved,scope}
      this.status(owner)
    }catch{this.revoke()}
  }
  revoke(reason:AccessReason='revoked'){
    this.current=undefined
    this.reason=reason
    if(existsSync(this.file))unlinkSync(this.file)
  }
  private save(next:Stored){
    if(next.scope.remember) {
      const tmp=this.file+'.'+randomUUID()
      writeFileSync(tmp,protect(this.root,Buffer.from(JSON.stringify(next)),'Protect'),{flag:'wx',flush:true,mode:0o600})
      renameSync(tmp,this.file)
    }
    this.current=next
  }
  status(owner:string):Access|null {
    ensure(owner===this.owner && !!owner,'forbidden')
    const record=this.current
    if(!record)return null
    const p=this.selected()
    if(record.scope.expires!==null&&record.scope.expires<=this.now()) this.revoke('expired')
    else if(!p || p.id!==record.scope.profileId || (record.profileHash && record.profileHash!==this.profileHash(p))) this.revoke('profile-changed')
    else {
      try {
        if(record.binding!==this.binding(p)) this.revoke('credential-changed')
      } catch { this.revoke('credential-changed') }
    }
    if(!this.current)return null
    return structuredClone(record.scope)
  }
  private profileHash({credentialRef,provisioned,...profile}:Saved){return hash(profile)}
  describe(owner:string):AccessState {
    const scope=this.status(owner)
    return {scope,reason:scope?null:this.restricted?'restricted':this.reason}
  }
  activate(owner:string,input:unknown){
    ensure(!this.restricted && this.owner===owner && !!owner,'forbidden')
    const {profile,settings,consent,provisioned}=activation.parse(input)
    const p=this.selected()
    ensure(p && p.provisioned===provisioned,'stale')
    ensure(p.model,'model-required')
    const {credentialRef,provisioned:present,...stored}=p
    ensure(hash(stored)===hash(profile),'stale')
    ensure(p.auth!=='required'||present,'credential-unavailable')
    ensure(consent===(settings.billing==='paid'?'approve-charges':'confirmed-free'),'forbidden')
    ensure(settings.tokens===null||settings.tokens>p.maxOutput,'context-overflow')
    this.revoke()
    const scope={...settings,consent,version:randomUUID(),profileId:p.id,expires:settings.minutes===null?null:this.now()+settings.minutes*60000,
      remaining:settings.requests,available:settings.tokens}
    this.save({scope,binding:this.binding(p),profileHash:this.profileHash(p)})
    return scope
  }
  reserve(owner:string,id:string,op:Access['operations'][number],tokens:number) {
    const s=this.status(owner)
    ensure(s && s.profileId===id && s.operations.includes(op),'authorization-required')
    ensure(Number.isSafeInteger(tokens)&&tokens>0&&(s.available===null||s.available>=tokens),'budget-exhausted')
    const remaining=s.remaining===null?null:s.remaining-1
    const available=s.available===null?null:s.available-tokens
    if(remaining===0)this.revoke('requests-exhausted')
    else if(available===0)this.revoke('tokens-exhausted')
    else if(remaining!==null||available!==null)this.save({...this.current!,scope:{...s,remaining,available}})
    return s
  }
}
