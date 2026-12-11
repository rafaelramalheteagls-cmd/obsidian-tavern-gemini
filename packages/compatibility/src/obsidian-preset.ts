import {ensure,ompTrackers,ompDiegetic,type ConflictRule,type ImportProvenance,type Json,type ModuleCategory,type ModuleRevision,type OutputContract,
  type PresetRevision,type SchemaReference,presetTriggers,validatePreset} from '@tavern/core'
import {object,readJson,safeTree,type JsonObject} from './json.ts'

const headings:Record<string,ModuleCategory>={
  '01':'context','02':'foundation','03':'style','04':'length','05':'character','06':'world','07':'genre',
  '07A':'mature','08':'gameplay','09':'special-mode','10':'protocol','11':'reasoning','12':'compatibility',
  '13':'creativity','14':'tracker','15':'tracker','16':'diegetic','17':'generation-mode','18':'context','19':'protocol'
}
function sourceHeading(name:string){
  return /^━━ ([0-9]{2}[A-Z]?) · .+ ━━$/u.exec(name)
}
export function obsidianSourceCategories(modules:readonly ModuleRevision[]){
  let category:ModuleCategory='uncategorized'
  return Object.fromEntries(modules.flatMap(module=>{
    if(module.source.identifier!==module.id||typeof module.source.name!=='string')return []
    const heading=sourceHeading(module.source.name)
    if(heading)category=headings[heading[1]!]??'uncategorized'
    return [[module.id,category] as const]
  }))
}
const trackerTags=ompTrackers.map(value=>value.tag)
const diegeticTags=ompDiegetic.map(value=>value.tag)
export const obsidianOutputs:readonly OutputContract[]=[
  {stage:'fresh',module:'obs-O01'},{stage:'routing',module:'obs-O02'},
  {stage:'integrity',module:'obs-O04'},{stage:'continuation',module:'obs-S01'}
]
const conflicts:readonly ConflictRule[]=[
  {id:'adaptive-over-lean',kind:'prefer',winner:'obs-R01',suppress:['obs-R02']},
  {id:'shortest-length',kind:'rank',shortestFirst:['9b137ab9-2a64-5288-8448-78d0cfe9777b',
    '802632fd-e285-5a1a-b68d-1e49efe0be39','f21e1e05-0a38-5d70-81e5-410517bdaae4','ec2a6881-4970-5ba8-aa0d-ac3f5000858b']},
  ...['obs-P05','obs-P07','obs-P08'].map(winner=>({id:winner+'-over-balanced',kind:'prefer' as const,winner,suppress:['obs-P06']})),
  {id:'world-state-required',kind:'requires-active',required:'obs-T01',suppress:['obs-W-opening','obs-W-both']},
  {id:'opening-and-end-over-opening',kind:'prefer',winner:'obs-W-both',suppress:['obs-W-opening']}
]
function schema(id:string,prefix:'T'|'D',tags:readonly string[]):SchemaReference|undefined{
  if(!new RegExp('^obs-'+prefix+'[0-9]{2}$').test(id))return undefined
  const tag=tags[Number(id.slice(-2))-1]
  return tag?{id,tag,version:1}:undefined
}
function string(value:Json|undefined){
  ensure(typeof value==='string','preset-source-shape')
  return value
}
function array(value:Json|undefined){
  ensure(Array.isArray(value),'preset-source-shape')
  return value
}
function omitted(source:JsonObject,...keys:string[]){
  return Object.fromEntries(Object.entries(source).filter(([key])=>!keys.includes(key)))
}

/** Stage the verified Obsidian ST dialect. No prompt or extension is executed. */
export function decodeObsidianPreset(bytes:Uint8Array,binding:{preset:string;revision:string;sha256:string}):PresetRevision{
  ensure(/^[a-f0-9]{64}$/.test(binding.sha256),'invalid-source-digest')
  const safe=safeTree(readJson(bytes,1024*1024))
  const root=object(safe.value,'preset-source-shape')
  const {prompts,prompt_order}=root
  const modules:ModuleRevision[]=[]
  let category:ModuleCategory='uncategorized'
  for(const value of array(prompts)){
    const source=object(value,'preset-source-shape')
    const id=string(source.identifier),name=string(source.name)
    const header=sourceHeading(name)
    if(header)category=headings[header[1]!]??'uncategorized'
    const {role, marker, content, injection_trigger, injection_position, injection_depth, injection_order, forbid_overrides}=source
    ensure(role===undefined||role==='system'||role==='assistant'||role==='user','invalid-role')
    ensure(marker===undefined||typeof marker==='boolean','invalid-marker')
    ensure(forbid_overrides===undefined||typeof forbid_overrides==='boolean','preset-source-shape')
    const triggers=injection_trigger===undefined?undefined:array(injection_trigger).map(trigger=>{
      const found=presetTriggers.find(candidate=>candidate===trigger)
      ensure(found,'invalid-trigger');return found
    })
    const placed=injection_position!==undefined||injection_depth!==undefined||injection_order!==undefined
    if(placed)ensure((injection_position===0||injection_position===1)&&typeof injection_depth==='number'&&typeof injection_order==='number','invalid-placement')
    const tracker=schema(id,'T',trackerTags),diegetic=schema(id,'D',diegeticTags)
    modules.push({id,name,revision:binding.revision,category,
      kind:header?'separator':marker?'marker':'template',...(marker?{marker:{slot:id}}:{}),
      ...(role?{role}:{}),...(content===undefined?{}:{template:string(content)}),...(triggers?{triggers}:{}),
      ...(placed?{placement:{position:injection_position===1?'depth':'relative',depth:Number(injection_depth),order:Number(injection_order)}}:{}),
      ...(forbid_overrides===undefined?{}:{forbidOverrides:forbid_overrides}),dependencies:[],
      ...(tracker?{tracker}:{}),...(diegetic?{diegetic}:{}),source:omitted(source,'content')
    })
  }
  const orders=array(prompt_order).map(value=>{
    const source=object(value,'preset-source-shape')
    const {character_id}=source
    ensure(typeof character_id==='string'||Number.isSafeInteger(character_id),'invalid-order')
    return {id:String(character_id),source:omitted(source,'order'),entries:array(source.order).map(entry=>{
      const item=object(entry,'preset-source-shape')
      ensure(typeof item.enabled==='boolean','invalid-order')
      return {module:string(item.identifier),enabled:item.enabled,source:item}
    })}
  })
  const provenance:ImportProvenance={dialect:'obsidian-st',version:'0.9.9.7',sha256:binding.sha256,
    warnings:['inert-import',...(safe.redacted?['private-material-filtered']:[])]}
  const revision:PresetRevision={id:binding.revision,preset:binding.preset,prior:null,number:1,
    modules,orders,conflicts,outputs:obsidianOutputs,provenance,source:omitted(root,'prompts','prompt_order')}
  validatePreset(revision)
  return revision
}
