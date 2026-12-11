import { createHash } from 'node:crypto'
import type {CompilationProvenance,ModelPlanProvenance} from '@tavern/core'
import { adoptChronicle,bindingMatches,recoverMissingNexus,missingNexusPlan,unfiledCampaign,type Opening,type SessionConfiguration,emptyPersonas,resolvePersona,type PersonaBinding,type PersonaSelection,ensure, guardOf, pathTo,rewrapNexusContinuity,type Guard, type Mode, type Repository, type State } from '@tavern/core'
import * as chat from '@tavern/chat-engine'
import { reduceTurn } from '@tavern/world-engine'
import { publishEvidence, retrieve } from '@tavern/memory-engine'
import {historicalOmp,ompSource} from './omp-history.ts'

export type Command = { key:string } & (
  | { op:'create'; title:string; characterRevision?:string; persona?:PersonaBinding|null;presetFree?:true|undefined;
      workspace?:{campaign:string;provider:string|null;opening:Opening;intent:string} }
  | { op:'begin'; guard:Guard; mode:Mode; text:string; retryTurn?:string|undefined;profile?:string; configuration?:string|undefined; compilation?:CompilationProvenance;modelPlan?:ModelPlanProvenance;completeTrackers?:true|undefined }
  | { op:'accept'|'acceptPartial'|'discard'; attempt:string }
  | { op:'resume'; attempt:string; guard?:Guard; configuration?:string; compilation?:CompilationProvenance;modelPlan?:ModelPlanProvenance }
  | { op:'editPartial'; attempt:string; text:string }
  | { op:'fork'|'rollback'|'select'|'repair-nexus'; guard:Guard; target:string }
  | { op:'edit'; guard:Guard; target:string; text:string }
)
export const hash = (value:unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

export class Narrative {
  constructor(readonly repo:Repository, private clock:()=>number, private retainPartials=false,private autoRepair=()=>false) {}
  createSession(owner:string,request:{key:string;title:string;characterRevision?:string;sample?:true|undefined;presetFree?:true|undefined},selection:PersonaSelection={}){
    const state=this.repo.read()
    const receipt=state.receipts['op-'+request.key]
    const stored=receipt&&state.stories[receipt.result]
    const resolution=resolvePersona(this.repo.readPersonas?.()??emptyPersonas(),selection)
    // A retry must use the original binding even if the global head has changed meanwhile.
    const persona=stored?stored.persona:resolution.source!=='none'?resolution:request.sample?undefined:null
    const {sample,...command}=request
    return this.execute(owner,{op:'create',...command,...(sample?{presetFree:true}:{}),...(persona!==undefined?{persona}:{})})
  }
  execute(owner:string,c:Command) {
    ensure(/^[a-zA-Z0-9-]{1,80}$/.test(c.key),'invalid-key')
    const id = 'op-'+c.key
    const digest = c.op==='create'&&c.workspace?hash([owner,'managed-session',c.workspace.intent]):hash([owner,c])
    const at = this.clock()
    return this.repo.write(s => {
      const receipt = s.receipts[id]
      if (receipt) {
        ensure(receipt.digest === digest,'key-conflict')
        return receipt.result
      }
      const result = this.apply(s,owner,c,id,at)
      s.receipts[id] = {digest,result}
      return result
    })
  }
  private writable(s:State,branch:string){
    const story=s.branches[branch]?.story
    const session=story?s.sessions[story]:undefined
    ensure(!session||!s.campaigns[session.campaign]?.archived,'campaign-archived')
    return session
  }
  private apply(s:State, owner:string,c:Command,id:string,at:number) {
    switch (c.op) {
      case 'create': {
        const branch=chat.create(s,id,c.title,at)
        if(c.characterRevision){
          ensure(this.repo.readLibrary?.().characterRevisions[c.characterRevision],'invalid-character-binding')
          s.stories[branch]!.characterRevision=c.characterRevision
        }
        if(c.persona!==undefined){
          ensure(c.persona===null||this.repo.readPersonas?.().personaRevisions[c.persona.revision],'invalid-persona-binding')
          s.stories[branch]!.persona=c.persona
        }
        const story=s.stories[branch]!
        if(c.workspace){
          const campaign=s.campaigns[c.workspace.campaign]
          ensure(campaign&&!campaign.archived,'campaign-unavailable')
          s.sessions[story.id]={id:story.id,campaign:campaign.id,title:story.title,
            configuration:story.id,provider:c.workspace.provider,lastOpened:at}
          s.sessionConfigurations[story.id]={id:story.id,session:story.id,number:1,prior:null,created:at,
            characterRevision:story.characterRevision??null,persona:story.persona??null,opening:c.workspace.opening}
        }else {
          ensure(!s.campaigns[unfiledCampaign]?.archived,'campaign-unavailable')
          adoptChronicle(s,story)
        }
        const config=s.sessionConfigurations[story.id]!
        const defaults=s.campaigns[unfiledCampaign]
        const campaign=s.campaigns[s.sessions[story.id]!.campaign]
        const campaignPreset=campaign?.id===unfiledCampaign?null:campaign?.defaultPreset
        const preset=c.presetFree?null:campaignPreset??defaults?.defaultPreset
        if(preset){
          const library=this.repo.readPresets?.()
          ensure(library?.presets[preset.preset]&&!library.presets[preset.preset]!.archived&&
            bindingMatches(preset,library.presetRevisions[preset.revision]),'invalid-preset-binding')
          config.preset=preset
          if(!campaignPreset&&defaults?.defaultModel)config.model=defaults.defaultModel
        }else if(c.presetFree)config.preset=null
        return branch
      }
      case 'begin': {
        const session=this.writable(s,c.guard.branch)
        ensure(!c.configuration||session?.configuration===c.configuration,'stale')
        const result=chat.begin(s,c.guard,c.mode,id,owner,at,c.text,reduceTurn,c.retryTurn)
        if(c.completeTrackers){
          const original=s.revisions[c.guard.head]
          const source=ompSource(s,original)
          const contract=historicalOmp(source,this.repo.readPresets?.())
          const configuration=session&&s.sessionConfigurations[session.configuration]
          ensure(c.mode==='continue'&&configuration?.preset?.strategy==='native'&&original?.role==='assistant'&&source?.status==='accepted'&&contract&&
            missingNexusPlan(original.text,contract),'repair-unavailable')
          s.attempts[id]!.completeTrackers=true
        }
        if(c.profile) s.attempts[id]!.profile=c.profile
        if(c.compilation)s.attempts[id]!.compilation=c.compilation
        if(c.modelPlan)s.attempts[id]!.modelPlan=c.modelPlan
        if(session){s.attempts[id]!.configuration=session.configuration;session.lastOpened=at}
        return result
      }
      case 'accept': case 'acceptPartial': {
        const attempt=chat.owned(s,c.attempt,owner)
        this.writable(s,attempt.branch)
        const partial=c.op==='acceptPartial',candidate=s.candidates[attempt.id]
        const contract=!partial&&attempt.status==='ready'&&!attempt.completeTrackers&&attempt.compilation?.binding.strategy==='native'&&
          candidate&&this.autoRepair()?historicalOmp(attempt,this.repo.readPresets?.()):undefined
        const repaired=contract&&candidate?rewrapNexusContinuity(candidate.text,contract):undefined
        return chat.accept(s,c.attempt,owner,partial,at,this.presentationReducer(attempt),repaired)
      }
      case 'resume': {
        const source=chat.owned(s,c.attempt,owner)
        const session=this.writable(s,source.branch)
        if(c.guard)chat.active(s,c.guard)
        ensure(!c.configuration||session?.configuration===c.configuration,'stale')
        const result=chat.resume(s,c.attempt,owner,id,at)
        if(c.compilation)s.attempts[id]!.compilation=c.compilation
        if(c.modelPlan)s.attempts[id]!.modelPlan=c.modelPlan
        return result
      }
      case 'discard': return chat.discard(s,c.attempt,owner)
      case 'editPartial': return chat.revisePartial(s,c.attempt,owner,c.text)
      case 'select': this.writable(s,c.guard.branch);return chat.select(s,c.guard,c.target)
      case 'repair-nexus': {
        this.writable(s,c.guard.branch)
        const branch=chat.active(s,c.guard)
        const original=s.revisions[branch.head]!
        ensure(c.target===original.id&&original.role==='assistant'&&original.attempt,'repair-unavailable')
        const attempt=s.attempts[original.attempt]
        const contract=historicalOmp(attempt,this.repo.readPresets?.())
        const repaired=attempt?.status==='accepted'&&contract?rewrapNexusContinuity(original.text,contract):undefined
        ensure(repaired,'repair-unavailable')
        return chat.repairNexus(s,c.guard,id,repaired,at)
      }
      case 'edit': {
        this.writable(s,c.guard.branch)
        let source=s.revisions[c.target]
        while(source?.kind==='edit'&&source.derived)source=s.revisions[source.derived]
        return chat.edit(s,c.guard,c.target,id,c.text,at,this.presentationReducer(ompSource(s,source)))
      }
      case 'fork': this.writable(s,c.guard.branch);return chat.fork(s,c.guard,c.target,id,'Branch').branch
      case 'rollback': this.writable(s,c.guard.branch);return chat.rollback(s,c.guard,c.target,id)
    }
  }
  private presentationReducer(attempt?:import('@tavern/core').Attempt):chat.Reduce {
    const presentation=attempt?.compilation&&historicalOmp(attempt,attempt.compilation.omp?undefined:this.repo.readPresets?.())
    return presentation?(base,id,role,text)=>reduceTurn(base,id,role,text,false):reduceTurn
  }
  finish(owner:string,id:string,text:string,end:chat.End) {
    return this.repo.write(s=>{
      const attempt=chat.owned(s,id,owner)
      if(!attempt.completeTrackers)return chat.finish(s,id,owner,text,end,this.retainPartials)
      const source=attempt.target?ompSource(s,s.revisions[attempt.target]):undefined
      const contract=historicalOmp(source,this.repo.readPresets?.())
      const repaired=end==='stop'&&contract?recoverMissingNexus(attempt.prefix,text,contract):undefined
      const status=chat.finish(s,id,owner,text,repaired?'stop':'failed',false,repaired?.text)
      if(status==='ready'&&repaired?.rewrapped)attempt.trackerRecoveryRewrapped=true
      return status
    })
  }
  cancel(owner:string,id:string) {
    return this.repo.write(s=>chat.cancel(s,id,owner))
  }
  context(owner:string,id:string) {
    const s = this.repo.read()
    const attempt = chat.owned(s,id,owner)
    const input = chat.inputs(s,attempt)
    const story=s.stories[s.branches[attempt.branch]!.story]!
    const configuration=attempt.configuration?s.sessionConfigurations[attempt.configuration]:undefined
    const source=attempt.resumedFrom?s.attempts[attempt.resumedFrom]:attempt.target?ompSource(s,s.revisions[attempt.target]):undefined
    const prefixContract=input.prefix&&source?historicalOmp(source,this.repo.readPresets?.()):undefined
    const trackerRepair=attempt.completeTrackers&&prefixContract?missingNexusPlan(input.prefix,prefixContract):undefined
    return {...input, ...(prefixContract?{prefixContract}:{}),...(trackerRepair?{trackerRepair}:{}),...(attempt.modelPlan?{modelPlan:attempt.modelPlan}:{}),configuration,story:story.id,operation:attempt.mode,compilation:attempt.compilation,preset:this.presetFor(configuration), character:this.characterForStory(story.id,s,configuration),
      persona:this.personaForStory(configuration?configuration.persona:story.persona), resumed:!!attempt.resumedFrom, guard:guardOf(attempt), coins:s.snapshots[input.base]!.coins,
      memories:retrieve(s,input.base,input.actor)}
  }
  evidence(job:string, text:string, audience:string, sources:string[]) {
    return this.repo.write(s=>publishEvidence(s,job,{text,audience,sources}))
  }
  private presetFor(configuration?:SessionConfiguration){
    const binding=configuration?.preset
    return binding?this.repo.readPresets?.().presetRevisions[binding.revision]:undefined
  }
  characterForStory(story:string,state?:State,configuration?:SessionConfiguration){
    const revision=configuration?configuration.characterRevision:(state??this.repo.read()).stories[story]?.characterRevision
    return revision?this.repo.readLibrary?.().characterRevisions[revision]:undefined
  }
  private personaForStory(binding:PersonaBinding|null|undefined){
    if(binding===undefined||binding===null)return binding
    const revision=this.repo.readPersonas?.().personaRevisions[binding.revision]
    ensure(revision,'invalid-persona-binding')
    return {revision,source:binding.source}
  }
  view(branch:string) {
    const s = this.repo.read()
    const b = s.branches[branch]
    ensure(b && Object.hasOwn(s.branches,branch),'unknown-branch')
    const current = s.revisions[b.head]!
    const history = pathTo(s,b.head).slice(1)
    const alternatives = Object.values(s.revisions).filter(r=>r.role==='assistant' &&
      r.story === b.story && r.slot === current.slot && r.parent === current.parent)
    const session=s.sessions[b.story]
    const configuration=session?s.sessionConfigurations[session.configuration]:undefined
    return {configuration,story:b.story,preset:this.presetFor(configuration),character:this.characterForStory(b.story,s,configuration),
      persona:this.personaForStory(configuration?configuration.persona:s.stories[b.story]!.persona),guard:guardOf(b),coins:s.snapshots[b.head]!.coins,history,alternatives}
  }
}
