import {randomUUID} from 'node:crypto'
import {campaignArchive,campaignSave,sessionCreate,sessionResume,sessionUpdate,type Chronicles,type SessionSummary,type SessionVersion} from '@tavern/contracts'
import {emptyPersonas,ensure,resolvePersona,type CharacterRevision,type Opening,type PersonaBinding,type Repository,type Revision,type SessionConfiguration,type State} from '@tavern/core'
import {Narrative,hash} from './index.ts'
import {ompSource} from './omp-history.ts'

export function sessionVersion(config:SessionConfiguration):SessionVersion {
  return {id:config.id,number:config.number,created:config.created,characterRevision:config.characterRevision,
    personaRevision:config.persona?.revision??null,personaMode:config.persona===undefined?'legacy':config.persona?'pinned':'none',
    opening:config.opening.kind,...(config.preset===undefined?{}:{preset:config.preset})}
}
export function summarizeSession(state:State,branchId:string):SessionSummary|undefined {
  const branch=state.branches[branchId]
  const session=branch&&state.sessions[branch.story]
  if(!session)return undefined
  const campaign=state.campaigns[session.campaign]!
  const config=state.sessionConfigurations[session.configuration]!
  const attempt=ompSource(state,state.revisions[branch.head])
  const historical=attempt?state.sessionConfigurations[attempt.configuration??session.id]:undefined
  return {id:session.id,campaign:campaign.id,campaignTitle:campaign.title,archived:campaign.archived,provider:session.provider,
    configuration:sessionVersion(config),...(historical?{generationConfiguration:sessionVersion(historical)}:{}),
    openingText:'text' in config.opening?config.opening.text:null}
}

function sourceAttempt(state:State,message:Revision){
  let revision:Revision|undefined=message
  const visited=new Set<string>()
  while(revision&&!visited.has(revision.id)){
    if(revision.attempt)return state.attempts[revision.attempt]
    if(revision.kind==='send')return state.attempts[revision.id.slice(2)]
    if((revision.kind!=='edit'&&revision.kind!=='repair-nexus')||!revision.derived)return undefined
    visited.add(revision.id)
    revision=state.revisions[revision.derived]
  }
  return undefined
}

export function historicalSpeakers(repo:Repository,state:State,history:Revision[],summary?:SessionSummary){
  // Only public display fields are projected, from the historical binding rather than the active configuration.
  const characters=repo.readLibrary?.().characterRevisions,personas=repo.readPersonas?.().personaRevisions
  const messages=history.map(message=>{
    const {id,role,text}=message
    const attempt=sourceAttempt(state,message)
    const config=attempt?.configuration?state.sessionConfigurations[attempt.configuration]:undefined
    const legacy=state.stories[message.story]
    const character=config?config.characterRevision:legacy?.characterRevision
    const persona=config?config.persona:legacy?.persona
    const fields=role==='assistant'&&character?characters?.[character]?.fields:
      role==='user'&&persona?personas?.[persona.revision]?.fields:undefined
    return {id,role,text,...(fields?{speaker:{name:fields.name,avatar:fields.avatar}}:{})}
  })
  const original=summary&&state.sessionConfigurations[summary.id]?.characterRevision
  const fields=original?characters?.[original]?.fields:undefined
  const openingSpeaker=fields&&summary?.openingText?{name:fields.name,avatar:fields.avatar}:undefined
  return {messages,openingSpeaker}
}

export class ChronicleService {
  constructor(private app:Narrative,private coverExists:(id:string)=>boolean,private providerExists:(id:string)=>boolean,
    private now=Date.now,private nextId=randomUUID){}
  private get repo():Repository {return this.app.repo}
  list():Chronicles {
    const state=this.repo.read(),library=this.repo.readLibrary?.(),people=this.repo.readPersonas?.()
    const sessions=Object.values(state.sessions).map(session=>({...session,
      configuration:sessionVersion(state.sessionConfigurations[session.configuration]!),
      configurations:Object.values(state.sessionConfigurations).filter(config=>config.session===session.id)
        .sort((a,b)=>b.number-a.number).map(sessionVersion),
      branches:Object.values(state.branches).filter(branch=>branch.story===session.id).map(branch=>({id:branch.branch,name:branch.name}))
    }))
    return {
      campaigns:Object.values(state.campaigns).map(campaign=>{
        const members=sessions.filter(session=>session.campaign===campaign.id)
        return {...campaign,sessionCount:members.length,recent:members.reduce((last,s)=>Math.max(last,s.lastOpened),campaign.created)}
      }),
      sessions,
      characters:Object.values(library?.characters??{}).map(character=>{
        const revisions=Object.values(library?.characterRevisions??{}).filter(revision=>revision.character===character.id)
          .sort((a,b)=>b.number-a.number).map(({id,number,fields})=>({id,number,name:fields.name,
            firstMessage:fields.firstMessage,alternateGreetings:fields.alternateGreetings}))
        return {id:character.id,name:revisions[0]!.name,archived:character.archived,revisions}
      }),
      personas:Object.values(people?.personas??{}).map(persona=>{
        const revisions=Object.values(people?.personaRevisions??{}).filter(revision=>revision.persona===persona.id)
          .sort((a,b)=>b.number-a.number).map(({id,number,fields})=>({id,number,name:fields.name}))
        return {id:persona.id,name:revisions[0]!.name,archived:persona.archived,revisions}
      })
    }
  }
  campaign(input:unknown){
    const {id,...values}=campaignSave.parse(input)
    if(values.cover)ensure(this.coverExists(values.cover),'unknown-asset')
    const library=this.repo.readLibrary?.()
    if(values.character)ensure(library?.characters[values.character],'invalid-campaign-character')
    if(values.defaultCharacterRevision)ensure(values.character&&
      library?.characterRevisions[values.defaultCharacterRevision]?.character===values.character,'invalid-campaign-character')
    if(values.defaultPersonaRevision)ensure(this.repo.readPersonas?.().personaRevisions[values.defaultPersonaRevision],'invalid-persona-binding')
    return this.repo.write(state=>{
      const previous=id?state.campaigns[id]:undefined
      if(id)ensure(previous&&!previous.archived,'campaign-unavailable')
      const key=id??this.nextId()
      const now=this.now()
      state.campaigns[key]={...values,id:key,created:previous?.created??now,updated:now,archived:false,
        ...(previous?.defaultPreset!==undefined?{defaultPreset:previous.defaultPreset}:{}),
        ...(previous?.defaultModel!==undefined?{defaultModel:previous.defaultModel}:{})}
      return {id:key}
    })
  }
  archive(input:unknown){
    const {id,archived}=campaignArchive.parse(input)
    return this.repo.write(state=>{
      const campaign=state.campaigns[id]
      ensure(campaign,'campaign-unavailable')
      if(archived)for(const session of Object.values(state.sessions)){
        if(session.campaign===id)this.requireIdle(state,session.id)
      }
      campaign.archived=archived
      return {id}
    })
  }
  private requireIdle(state:State,story:string){
    ensure(!Object.values(state.attempts).some(attempt=>attempt.status==='running'&&
      state.branches[attempt.branch]?.story===story),'session-busy')
  }
  private character(revision:string|null){
    if(!revision)return undefined
    const card=this.repo.readLibrary?.().characterRevisions[revision]
    ensure(card,'invalid-character-binding')
    return card
  }
  private persona(revision:string|null,source:PersonaBinding['source']):PersonaBinding|null{
    if(!revision)return null
    ensure(this.repo.readPersonas?.().personaRevisions[revision],'invalid-persona-binding')
    return {source,revision}
  }
  private opening(choice:ReturnType<typeof sessionCreate.parse>['opening'],card?:CharacterRevision):Opening {
    if(choice.kind==='empty')return choice
    const index=choice.kind==='first'?0:choice.index
    const text=choice.kind==='first'?card?.fields.firstMessage:card?.fields.alternateGreetings[index]
    ensure(text&&text.trim(),'invalid-opening')
    return {kind:choice.kind,index,text}
  }
  create(owner:string,input:unknown){
    const request=sessionCreate.parse(input)
    const state=this.repo.read()
    const intent=hash(request)
    const receipt=state.receipts['op-'+request.key]
    // Replay only the original, same-owner intent. Changed defaults do not alter a completed request.
    if(receipt){
      ensure(state.sessions[receipt.result]&&receipt.digest===hash([owner,'managed-session',intent]),'key-conflict')
      return {branch:receipt.result}
    }
    const campaign=state.campaigns[request.campaign]
    ensure(campaign&&!campaign.archived,'campaign-unavailable')
    if(request.provider)ensure(this.providerExists(request.provider),'unknown-profile')
    const characterRevision=request.characterRevision===undefined?campaign.defaultCharacterRevision:request.characterRevision
    const card=this.character(characterRevision)
    let persona:PersonaBinding|null
    if(request.personaRevision!==undefined)persona=this.persona(request.personaRevision,'session')
    else if(campaign.defaultPersonaRevision)persona=this.persona(campaign.defaultPersonaRevision,'campaign')
    else {
      const resolved=resolvePersona(this.repo.readPersonas?.()??emptyPersonas())
      persona=resolved.source==='none'?null:resolved
    }
    const branch=this.app.execute(owner,{op:'create',key:request.key,title:request.title,
      ...(characterRevision?{characterRevision}:{}),persona,...(request.presetFree?{presetFree:true}:{}),
      workspace:{campaign:campaign.id,provider:request.provider,opening:this.opening(request.opening,card),intent}})
    return {branch}
  }
  update(input:unknown){
    const request=sessionUpdate.parse(input)
    this.character(request.characterRevision)
    if(request.provider)ensure(this.providerExists(request.provider),'unknown-profile')
    const persona=request.personaRevision===undefined?undefined:this.persona(request.personaRevision,'session')
    return this.repo.write(state=>{
      const session=state.sessions[request.id],target=state.campaigns[request.campaign]
      ensure(session&&target&&!target.archived&&!state.campaigns[session.campaign]!.archived,'campaign-unavailable')
      ensure(session.configuration===request.expectedConfiguration,'stale')
      this.requireIdle(state,session.id)
      const current=state.sessionConfigurations[session.configuration]!
      const personaChanged=persona!==undefined&&(current.persona===undefined||(current.persona?.revision??null)!==(persona?.revision??null))
      if(current.characterRevision!==request.characterRevision||personaChanged){
        const id=this.nextId()
        const priorGreeting=current.opening.kind==='original'?this.character(current.characterRevision)?.fields.firstMessage:undefined
        const opening:Opening=current.opening.kind!=='original'?current.opening:priorGreeting?.trim()?
          {kind:'first',index:0,text:priorGreeting}:{kind:'empty'}
        state.sessionConfigurations[id]={...current,id,prior:current.id,number:current.number+1,created:this.now(),opening,
          characterRevision:request.characterRevision,...(personaChanged?{persona}:{})}
        session.configuration=id
      }
      session.title=request.title
      session.provider=request.provider
      session.campaign=target.id
      return {id:session.id,configuration:session.configuration}
    })
  }
  resume(input:unknown){
    const {id,branch}=sessionResume.parse(input)
    return this.repo.write(state=>{
      const session=state.sessions[id]
      ensure(session&&state.branches[branch]?.story===id,'invalid-session')
      // Archived campaigns may be inspected. Opening one does not promote it in recents.
      if(!state.campaigns[session.campaign]!.archived)session.lastOpened=this.now()
      return {branch}
    })
  }
}
