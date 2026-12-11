export const characterKinds=['character','world','ensemble','narrator'] as const
export type CharacterKind=(typeof characterKinds)[number]
export const characterTextFields=[
  'name','description','personality','scenario','firstMessage','exampleDialogue',
  'systemPrompt','postHistoryInstructions','creatorNotes','privateNotes','creator','characterVersion'
] as const
export type CharacterTextField=(typeof characterTextFields)[number]
export type Json=null|boolean|number|string|Json[]|{[key:string]:Json}
export type CharacterFields=Record<CharacterTextField,string> & {
  kind:CharacterKind
  alternateGreetings:string[]
  lorebook:Record<string,Json>|null
  extensions:Record<string,Json>
  avatar:string|null
  cover:string|null
}
export type Character={
  id:string
  revision:string
  created:number
  archived:boolean
  favorite:boolean
  tags:string[]
  collections:string[]
}
export type CharacterRevision={
  id:string
  character:string
  prior:string|null
  number:number
  created:number
  fields:CharacterFields
  source?:CardSource
}
export type Collection={id:string;name:string}
export type LibraryState={
  characters:Record<string,Character>
  characterRevisions:Record<string,CharacterRevision>
  collections:Record<string,Collection>
}
export interface CharacterRepository {
  readLibrary():LibraryState
  writeLibrary<T>(change:(state:LibraryState)=>T):T
}
export const emptyLibrary=():LibraryState=>({characters:{},characterRevisions:{},collections:{}})


/** Preserved inert card metadata, versioned with the character revision. */
export type CardSource={
  digest:string
  format:'native'|'v2'|'v3'
  container:'json'|'png'
  origin:'v2'|'v3'|null
  outer:Record<string,Json>
  extra:Record<string,Json>
  warnings:string[]
}
