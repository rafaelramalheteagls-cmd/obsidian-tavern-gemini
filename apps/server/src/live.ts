import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { existsSync,readFileSync,writeFileSync } from 'node:fs'
import type { OwnerAccess } from './access.ts'
import { directRequest,approval, reviewRequest, type Catalog, type Start, type Review } from '@tavern/contracts'
import { ensure,type Gateway } from '@tavern/core'
import { LoopbackGateway, ProductionGateway, type Permit } from '@tavern/provider-gateway'
import { type Narrative, hash } from './index.ts'
import {profileSettings} from './bound-planner.ts'
import {prepareGeneration,requireDispatchable} from './prepare-generation.ts'
import { production } from './production.ts'
import type { Profiles } from './profiles.ts'
import {modelSettings,type LocalTokenizer,type ModelLibrary} from './models.ts'
import {completionFor,inspectArtifact,projectedBody} from './inspection-artifact.ts'

type Saved=Catalog['profiles'][number]
type Pending={key:string;revision:string;expires:number;binding:string;owner:string;profile:Saved;operation:Permit['operation'];
  chat?:{command:Start;digest:string;bodyHash:string;resume?:string}}

// A preview carries no dispatch authority. Only an authenticated, explicit confirmation
// creates the short-lived adapter, synchronously consuming the latest review first.
export class LiveReviews {
  private pending:Pending|undefined
  // Optional owner-only scope in an isolated data root. It can only restrict access.
  private readonly scope?:{profileHash:string;bodyHash:string}
  constructor(private root:string,private profiles:Profiles,private app:Narrative,
    private local:Gateway,private now=Date.now,private modelsLibrary?:ModelLibrary,private tokenizers:readonly LocalTokenizer[]=[]) {
    const path=join(root,'owner-validation.json')
    if(existsSync(path))this.scope=JSON.parse(readFileSync(path,'utf8'))
  }
  clear(){this.pending=undefined}
  dismiss(owner:string,input:unknown){
    const {key,revision}=approval.parse(input)
    if(this.pending?.owner===owner && this.pending.key===key && this.pending.revision===revision)this.clear()
  }
  private selected(id:string) {
    const catalog=this.profiles.catalog()
    const p=catalog.profiles.find(p=>p.id===catalog.selected)
    ensure(p && p.id===id,'stale')
    if(p.base.startsWith('http:')) ensure(this.local instanceof LoopbackGateway && this.local.matches(p.base) &&
      p.model===this.local.capabilities.model && p.streaming && p.maxOutput<=this.local.capabilities.maxOutput &&
      p.contextLimit<=this.local.capabilities.contextLimit && !p.supported.length,'destination')
    return p
  }
  private binding(p:Saved) {
    const cipher=p.provisioned && p.auth!=='keyless'?readFileSync(join(this.root,p.credentialRef+'.dpapi')).toString('base64'):null
    return hash([p,cipher])
  }
  private compile(owner:string,command:Start,p:Saved,resume?:string) {
    ensure(p.model,'model-required')
    ensure(command.mode==='normal' && !resume ? command.text.trim()||command.retryTurn : !command.text,'invalid-request')
    const prepared=prepareGeneration(this.app,owner,command,modelSettings(profileSettings(p),this.modelsLibrary,p,this.tokenizers),p.id,resume)
    const target={gateway:this.local,connection:p}
    const inspection=inspectArtifact(prepared.inspection,prepared.context,prepared.settings,target,'op-'+command.key,'review')
    requireDispatchable(inspection,command.inspectionDigest)
    const attempt='op-'+command.key
    ensure(inspection.budget.input<=(p.inputCeiling??p.contextLimit),'context-overflow')
    const effective=prepared.settings
    const request=completionFor(attempt,inspection.mode,inspection,p.model,effective.generation.stream===true)
    const body=projectedBody(request,effective,target)!
    return {inspection,body,prepared:{...prepared,inspection}}
  }
  private stage(owner:string,profile:Saved,key:string,operation:Pending['operation'],chat?:Pending['chat']) {
    const expires=this.now()+120000
    const binding=this.binding(profile)
    const revision=hash([randomUUID(),key,profile,operation,chat,expires])
    this.pending={owner,profile,key,expires,revision,binding,operation,...(chat?{chat}:{})}
    return {profile,key,expires,revision}
  }
  review(owner:string,input:unknown):Review {
    this.clear()
    const {profileId,command}=reviewRequest.parse(input)
    ensure(command.mode==='normal','invalid-request')
    const p=this.selected(profileId)
    const {inspection,body}=this.compile(owner,command,p)
    const {messages,...parameters}=body
    if(this.scope) ensure(!existsSync(join(this.root,'owner-validation.lock')) &&
      this.scope.bodyHash===hash(body) && this.scope.profileHash===hash({...p,provisioned:false}),'authorization-required')
    return {...this.stage(owner,p,command.key,'chat',{command,digest:inspection.digest,bodyHash:hash(body)}),
      inspection,parameters,messagesHash:hash(messages),bodyHash:hash(body)}
  }
  direct(owner:string,input:unknown,access:OwnerAccess){
    ensure(!this.scope,'forbidden')
    const {version,profileId,command,resume,exposedReasoning}=directRequest.parse(input)
    const scope=access.status(owner)
    ensure(scope && scope.version===version && scope.profileId===profileId,'authorization-required')
    ensure(scope.operations.includes(resume?'resume':command.mode),'operation-not-authorized')
    const p=this.selected(profileId)
    const {inspection,body}=this.compile(owner,command,p,resume)
    const {key,revision}=this.stage(owner,p,command.key,'chat',{command,digest:inspection.digest,bodyHash:hash(body),...(resume?{resume}:{})})
    if(scope.expires!==null)this.pending!.expires=Math.min(this.pending!.expires,scope.expires)
    const authorized=this.consume(owner,{key,revision},'chat',!command.completeTrackers&&(exposedReasoning??scope.transient??false))
    const reservedTokens=inspection.budget.input+inspection.budget.output+('ledger' in inspection?inspection.ledger.reasoning:0)
    access.reserve(owner,p.id,resume?'resume':command.mode,reservedTokens)
    return {...authorized,reservedTokens}
  }
  models(owner:string,id:string) {
    this.clear()
    const p=this.selected(id)
    ensure(!this.scope && p.discovery,'authorization-required')
    return this.stage(owner,p,randomUUID(),'models')
  }
  test(owner:string,id:string){
    this.clear()
    ensure(!this.scope,'authorization-required')
    return this.stage(owner,this.selected(id),randomUUID(),'test')
  }
  consume(owner:string,input:unknown,operation:Pending['operation'],transient=false){
    const {key,revision}=approval.parse(input)
    const pending=this.pending
    this.clear()
    ensure(pending && pending.owner===owner && pending.key===key && pending.revision===revision &&
      pending.expires>this.now() && pending.operation===operation,'authorization-required')
    const p=this.selected(pending.profile.id)
    ensure(this.binding(p)===pending.binding,'stale')
    const chat=pending.chat
    const checked=chat?this.compile(owner,chat.command,p,chat.resume):undefined
    if(chat)ensure(checked?.inspection.digest===chat.digest && hash(checked.body)===chat.bodyHash,'stale')
    const local=p.base.startsWith('http:')
    ensure(local || p.auth!=='required'||p.provisioned,'credential-unavailable')
    const gateway=local?this.local:production(this.root,{profileId:p.id,base:p.base,model:p.model,
      operation,transient,expires:pending.expires,...(chat?{bodyHash:chat.bodyHash}:{})},snapshot=>{
      ensure(hash(snapshot)===hash(p) && this.binding(p)===pending.binding,'stale')
    },checked?.prepared.settings.wireProfile,checked?.prepared.settings.estimator)
    // The existing strict loopback mock is only injectable by the local test host.
    const scoped:Gateway=local?{capabilities:{...gateway.capabilities,contextLimit:p.contextLimit},
      responseTokens:p.maxOutput,get delivery(){return gateway.delivery},generate:gateway.generate.bind(gateway),
      discoverModels:gateway.discoverModels.bind(gateway)}:gateway
    if(this.scope) {
      ensure(chat && operation==='chat' && this.scope.bodyHash===chat.bodyHash &&
        this.scope.profileHash===hash({...p,provisioned:false}),'authorization-required')
      writeFileSync(join(this.root,'owner-validation.lock'),'reserved',{flag:'wx',flush:true,mode:0o600})
    }
    const testConnection=gateway instanceof ProductionGateway||gateway instanceof LoopbackGateway?gateway.testConnection.bind(gateway):undefined
    return {gateway:scoped,chat,profile:p.id,limited:!!this.scope,prepared:checked?.prepared,testConnection}
  }
}
