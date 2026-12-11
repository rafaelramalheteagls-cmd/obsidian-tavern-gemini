import { ensure } from '@tavern/core'

export const cast = {
  guide:{name:'Mira', description:'A ferrymaster who knows the hidden crossings.', revision:'guide-1'},
  traveler:{name:'Rowan', description:'A traveler mapping the river towns.', revision:'traveler-1'}
} as const

export function project(actor:string) {
  ensure(actor === 'guide' || actor === 'traveler','unknown-actor')
  return {speaker:cast[actor].name, char:cast.guide.name, user:cast.traveler.name,
    character:cast.guide.description, persona:cast.traveler.description,
    version:cast.guide.revision + '/' + cast.traveler.revision}
}
