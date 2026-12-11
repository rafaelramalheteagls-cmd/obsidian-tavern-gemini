import {randomUUID} from 'node:crypto'
import {personaAction,savePersona,setPersonaDefault,type PersonaCard,type PersonaEditor,type PersonaLibrary} from '@tavern/contracts'
import {ensure,type Persona,type PersonaFields,type PersonaRepository,type PersonaState,type Repository} from '@tavern/core'

export class PersonaService {
  constructor(private repo:PersonaRepository,private assetExists:(id:string)=>boolean,
    private now=Date.now,private nextId=randomUUID){}
  static open(repo:Repository,assetExists:(id:string)=>boolean){
    return repo.readPersonas&&repo.writePersonas?new PersonaService({
      readPersonas:repo.readPersonas.bind(repo),writePersonas:repo.writePersonas.bind(repo)
    },assetExists):null
  }
  private require(state:PersonaState,id:string){
    ensure(Object.hasOwn(state.personas,id),'unknown-persona')
    return state.personas[id]!
  }
  private card(state:PersonaState,persona:Persona):PersonaCard {
    const revision=state.personaRevisions[persona.revision]!
    const {name,description,avatar}=revision.fields
    return {...persona,name,avatar,description:description.slice(0,360),number:revision.number,updated:revision.created}
  }
  list():PersonaLibrary {
    const state=this.repo.readPersonas()
    return {personas:Object.values(state.personas).map(persona=>this.card(state,persona)),
      defaultId:state.personaDefaults.global?.persona??null}
  }
  editor(id:string,revisionId?:string):PersonaEditor {
    const state=this.repo.readPersonas()
    const persona=this.require(state,id)
    const revision=state.personaRevisions[revisionId??persona.revision]
    ensure(revision?.persona===id,'unknown-persona-revision')
    return {persona:this.card(state,persona),revision,
      history:Object.values(state.personaRevisions).filter(item=>item.persona===id)
        .sort((a,b)=>b.number-a.number).map(({id,number,created})=>({id,number,created}))}
  }
  private revise(state:PersonaState,persona:Persona,fields:PersonaFields){
    const prior=state.personaRevisions[persona.revision]
    const id=this.nextId()
    state.personaRevisions[id]={id,persona:persona.id,prior:prior?.id??null,
      number:(prior?.number??0)+1,created:this.now(),fields}
    persona.revision=id
  }
  save(input:unknown){
    const {id,expectedRevision,fields,tags}=savePersona.parse(input)
    ensure(!!id===!!expectedRevision,'stale')
    if(fields.avatar)ensure(this.assetExists(fields.avatar),'unknown-asset')
    const key=this.repo.writePersonas(state=>{
      const persona:Persona=id?this.require(state,id):
        {id:this.nextId(),revision:'',created:this.now(),archived:false,tags:[]}
      if(id)ensure(persona.revision===expectedRevision,'stale')
      const current=state.personaRevisions[persona.revision]
      persona.tags=[...new Map(tags.map(tag=>[tag.toLowerCase(),tag])).values()]
      if(!current||JSON.stringify(fields)!==JSON.stringify(current.fields))this.revise(state,persona,fields)
      state.personas[persona.id]=persona
      return persona.id
    })
    return this.editor(key)
  }
  act(input:unknown){
    const {id,action}=personaAction.parse(input)
    return this.repo.writePersonas(state=>{
      const persona=this.require(state,id)
      if(action==='duplicate'){
        const fields=state.personaRevisions[persona.revision]!.fields
        const duplicate={...persona,id:this.nextId(),revision:'',created:this.now(),archived:false}
        this.revise(state,duplicate,{...fields,name:fields.name.slice(0,93)+' (copy)'})
        state.personas[duplicate.id]=duplicate
        return {id:duplicate.id}
      }
      persona.archived=action==='archive'
      if(persona.archived&&state.personaDefaults.global?.persona===id)
        state.personaDefaults.global={id:'global',persona:null}
      return {id}
    })
  }
  setDefault(input:unknown){
    const {id}=setPersonaDefault.parse(input)
    this.repo.writePersonas(state=>{
      if(id)ensure(!this.require(state,id).archived,'archived-persona')
      state.personaDefaults.global={id:'global',persona:id}
    })
    return this.list()
  }
  usesAsset(id:string){
    return Object.values(this.repo.readPersonas().personaRevisions).some(revision=>revision.fields.avatar===id)
  }
}
