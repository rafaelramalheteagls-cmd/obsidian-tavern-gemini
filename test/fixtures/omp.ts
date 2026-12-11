import {ompDiegetic,ompTrackers,type OmpContract} from '../../packages/core/src/omp.ts'
import type {ModuleRevision,PresetRevision,SchemaReference} from '../../packages/core/src/presets.ts'
import {protocolFixture} from './protocols.ts'

export const loomContract:OmpContract={
  version:1,revision:'loom-v1',mode:'fresh',trackers:ompTrackers.map(schema=>schema.id),
  diegetic:ompDiegetic.map(schema=>schema.id),sequence:true,integrity:true,routing:true,opening:'required',worldEnd:'required'
}
export type FieldRows=readonly (readonly [string,string])[]
export function ompBlock(tag:string,fields:FieldRows=[]){
  return ['<'+tag+'>',...fields.map(([key,value])=>key+': '+value),'</'+tag+'>'].join('\n')
}

const values:Record<string,readonly string[]>={
  obs_world:['Rainwane 18','Twilight','The lantern quay','Cold rain','Expectant','Mira, Rowan'],
  obs_mind:['Mira','Quietly alert','The warning bell sounded early','Keep the crossing clear','The west mooring is slack'],
  obs_relation:['Mira','Rowan','62','71','+2','0','Working trust','Mira values a steady hand','Rowan returned the quay key'],
  obs_status:['Rowan','Player · traveler','Unknown','Unknown','Dry cloak, tired hands','12/16','Unknown','5/8','Unknown'],
  obs_inventory:['Rowan','Copper lantern','1','Serviceable','Category: Miscellaneous; Rarity: Uncommon; Borrowed from the inn'],
  obs_quest:['Raise the West Lantern','Available','Restore the marker before fog sets in','Replacement wick located','12 ferry marks'],
  obs_combat:['1','Mira holds the stairs','Loose cargo hook','Under the awning','The hook still swings'],
  obs_skills:['Mira — River Signals','Experienced','Can relay in rain','Reads colored lamps across the quay'],
  obs_reputation:['Lantern Guild','Recognized visitor','0','Unchanged'],
  obs_economy:['Ferry marks','24','0','Unchanged'],
  obs_time:['Last ferry','At the third bell','Scheduled','Boarding closes once the bell stops'],
  obs_party:['Rowan','Traveler','Ready to cross','Lantern quay'],
  obs_memory:['The west mooring needs a second knot','Mira’s warning at the inn','Keep the western steps clear'],
  obs_faction:['Lantern Guild','Neutral','Maintains river markers','Controls the quay lanterns','Unchanged'],
  obs_npc:['Ferryman Ivo','East platform','Checking cargo lashings','Unhurt','Between crossings'],
  obs_event:['Twilight','Quay safety','Warning bell','The west mooring swung free','Unresolved'],
  obs_notice:['Lantern Guild','Raise the West Lantern','Apprentice','Bring a dry wick to the west steps','12 ferry marks','Before the third bell'],
  obs_letter:['Ivo','Mira','Tonight’s crossing','Fog should thin by twilight; Keep the western steps clear','Ivo'],
  obs_message:['Mira','Rowan','Twilight','Bring the copper lantern to the awning.'],
  obs_terminal:['Quay weather console','VIEW TIDE','WEST GAUGE — rising; sensor delay 2 min','Read-only'],
  obs_newspaper:['The Lantern Ledger','Rainwane 18','Ferries Resume at Twilight','A second lamp now marks the safe crossing.'],
  obs_poster:['Lantern Festival','Quay council','Two lanterns show the way. Bring a raincoat.','East pier'],
  obs_shop:['The Wick Box','Beeswax wick','3 marks','6','Keeps its flame in drizzle'],
  obs_journal:['Mira','Rainwane 18','Third Bell','The light carried farther than I expected.'],
  obs_report:['Quay watch','Harbor master','West Mooring Inspection','The lower ring needs a second knot','Open'],
  obs_broadcast:['Quay channel','Twilight','Harbor watch','Last ferry boards at the third bell.'],
  obs_book:['A Guide to River Lamps','Lena Voss','Blue Lanterns','Blue marks a crossing after dusk.'],
  obs_system:['Dock registry','Boarding roster','The eastern gate is open.','Read manifest; Close window'],
  obs_identity:['Lantern Guild','Mira','Quay keeper','Steward','Unknown','Current'],
  obs_schedule:['Ferry office','Evening Crossings','Rainwane 18','Dusk — east landing; Third bell — last crossing','Weather permitting'],
  obs_notification:['Quay registry','Fog watch','Visibility is falling near the west steps.','Twilight'],
  obs_contract:['Lantern Guild','Mira; Quay council','Winter Lamp Service','Keep the markers lit through first frost','Six ferry marks per shift','Signed'],
  obs_groupchat:['Quay watch','Mira; Ivo','Mira: west rope loose; Ivo: approaching east pier']
}
export function fixtureRecord(tag:string,label?:string){
  const schema=tag==='obs_mind'?{fields:['Name','Emotion','Thought','Intention','Concern']}:
    [...ompTrackers,...ompDiegetic].find(item=>item.tag===tag)!
  return ompBlock(tag,schema.fields.map((field,index)=>[field,index===0&&label?label:values[tag]![index]!]))
}
export const opening=fixtureRecord('obs_world')
export const closing=opening.replaceAll('obs_world','obs_world_end').replace('Twilight','Third bell')
export const minds=['<obs_internal>',fixtureRecord('obs_mind'),fixtureRecord('obs_mind','Ferryman Ivo'),'</obs_internal>'].join('\n')
export const footerRecords=ompTrackers.slice(1).map(schema=>schema.tag==='obs_internal'?minds:fixtureRecord(schema.tag))
export const fullNexus=['<obs_nexus>',...footerRecords,'</obs_nexus>'].join('\n')
export const prose='Rain threaded down the quay’s copper rails. Mira held up the blue lantern. “Wait for the third bell.”'
const notice=fixtureRecord('obs_notice')+'\n\n'+fixtureRecord('obs_notice').replace('Raise the West Lantern','Find the Lost Mooring Ring')
export const interfaceGroups=[[
  notice,...ompDiegetic.slice(1,5).map(schema=>fixtureRecord(schema.tag))
],...Array.from({length:3},(_,index)=>ompDiegetic.slice(5+index*4,9+index*4).map(schema=>fixtureRecord(schema.tag)))]
export const allInterfaces=interfaceGroups.flat().join('\n\n')
export const completeOmp=[opening,prose,allInterfaces,fullNexus,closing].join('\n\n')

export function ompPreset():PresetRevision{
  const preset=protocolFixture()
  const schemaModule=(ref:SchemaReference,category:'tracker'|'diegetic'):ModuleRevision=>({
    id:ref.id,revision:preset.id,name:ref.tag,category,kind:'template',template:'Use the reviewed '+ref.tag+' fields.',
    role:'system',dependencies:[],source:{},[category]:{id:ref.id,tag:ref.tag,version:ref.version},
    triggers:['normal','continue','swipe','regenerate','group_chat']
  })
  const modules=[...preset.modules.filter(module=>module.id!=='tracker'),...ompTrackers.map(ref=>schemaModule(ref,'tracker')),
    ...ompDiegetic.map(ref=>schemaModule(ref,'diegetic')),{...preset.modules[0]!,id:'obs-W-both',template:'End with World State.'}]
  return {...preset,modules,provenance:{dialect:'obsidian-st',version:'0.9.9.7',sha256:'a'.repeat(64),warnings:[]},
    orders:preset.orders.map(order=>({...order,entries:modules.map(module=>({module:module.id,enabled:true,source:{}}))}))}
}
