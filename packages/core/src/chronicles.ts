import type {State,Story} from './index.ts'
import type {PersonaBinding} from './personas.ts'
import type {PresetBinding} from './presets.ts'
import type {SessionModel} from './models.ts'

export const unfiledCampaign='unfiled'
export type Campaign={
  id:string;title:string;description:string;cover:string|null;created:number;updated:number;archived:boolean
  character:string|null;defaultCharacterRevision:string|null;defaultPersonaRevision:string|null
  defaultPreset?:PresetBinding|null
  defaultModel?:SessionModel|null
}
export type Session={
  id:string;campaign:string;title:string;configuration:string;provider:string|null;lastOpened:number
}
export type Opening={kind:'original'|'empty'}|{kind:'first'|'alternate';text:string;index:number}
export type SessionConfiguration={
  id:string;session:string;number:number;prior:string|null;created:number
  characterRevision:string|null;persona?:PersonaBinding|null;opening:Opening;preset?:PresetBinding|null;model?:SessionModel|null
}


export function ensureUnfiled(state:State,at:number){
  return state.campaigns[unfiledCampaign]??={
    id:unfiledCampaign,title:'Unfiled chronicles',description:'',cover:null,created:at,
    updated:at,archived:false,character:null,defaultCharacterRevision:null,defaultPersonaRevision:null
  }
}

/** Wrap a legacy conversation without touching its revisions, branches, or attempts. */
export function adoptChronicle(state:State,story:Story){
  if(Object.hasOwn(state.sessions,story.id))return
  ensureUnfiled(state,story.created)
  state.sessions[story.id]={id:story.id,campaign:unfiledCampaign,title:story.title,
    configuration:story.id,provider:null,lastOpened:story.created}
  state.sessionConfigurations[story.id]={id:story.id,session:story.id,number:1,prior:null,
    created:story.created,characterRevision:story.characterRevision??null,
    ...(story.persona!==undefined?{persona:story.persona}:{}),opening:{kind:'original'}}
}
