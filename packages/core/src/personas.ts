export type PersonaFields={
  name:string
  avatar:string|null
  description:string
  background:string
  appearance:string
  personality:string
  privateNotes:string
}
export type Persona={
  id:string
  revision:string
  created:number
  archived:boolean
  tags:string[]
}
export type PersonaRevision={
  id:string
  persona:string
  prior:string|null
  number:number
  created:number
  fields:PersonaFields
}
export type PersonaState={
  personas:Record<string,Persona>
  personaRevisions:Record<string,PersonaRevision>
  personaDefaults:Record<string,{id:'global';persona:string|null}>
}
export interface PersonaRepository {
  readPersonas():PersonaState
  writePersonas<T>(change:(state:PersonaState)=>T):T
}
export const emptyPersonas=():PersonaState=>({personas:{},personaRevisions:{},personaDefaults:{}})

export type PersonaSelection={sessionOverride?:string|null;campaignDefault?:string|null}
export type PersonaBinding={source:'session'|'campaign'|'global';revision:string}
export type PersonaResolution=PersonaBinding|{source:'none';revision:null}

/** Resolve eligible current heads for a new session. A saved binding is used directly thereafter. */
export function resolvePersona(state:PersonaState,selection:PersonaSelection={}):PersonaResolution {
  const candidates=[
    ['session',selection.sessionOverride],
    ['campaign',selection.campaignDefault],
    ['global',state.personaDefaults.global?.persona]
  ] as const
  for(const [source,id] of candidates){
    if(!id||!Object.hasOwn(state.personas,id))continue
    const persona=state.personas[id]!
    if(!persona.archived&&state.personaRevisions[persona.revision]?.persona===id)return {source,revision:persona.revision}
  }
  return {source:'none',revision:null}
}
