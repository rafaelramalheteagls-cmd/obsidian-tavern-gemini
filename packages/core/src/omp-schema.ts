import type {SchemaReference} from './presets.ts'

export type OmpSchema = SchemaReference & {
  readonly kind: 'tracker' | 'diegetic'
  readonly fields: readonly string[]
  readonly optional?: Readonly<Record<string, readonly string[]>>
  readonly identity?: readonly string[]
  readonly placement: 'opening' | 'nexus' | 'internal' | 'inline' | 'closing'
}

function tracker(id: string, tag: string, fields: string, identity?: string): OmpSchema {
  return {id:'obs-'+id,tag:'obs_'+tag,version:1,kind:'tracker',fields:fields.split(' '),
    placement:'nexus', ...(identity ? {identity:identity.split(' ')} : {})}
}
function diegetic(id: string, tag: string, fields: string): OmpSchema {
  return {id:'obs-'+id,tag:'obs_'+tag,version:1,kind:'diegetic',fields:fields.split(' '),placement:'inline'}
}

const world = {...tracker('T01','world','Date Time Location Weather Atmosphere Present'),placement:'opening'} as const
const internal = {...tracker('T02','internal',''),fields:[]} as const
export const ompTrackers = [
  world, internal, tracker('T03','relation','From To Affinity Trust AffinityChange TrustChange Bond Dynamic Reason','From To'),
  tracker('T04','status','Name Role Rank Level Condition HP MP Stamina XP','Name'),
  {...tracker('T05','inventory','Owner Item Quantity Condition Notes','Owner Item'),optional:{
    Category:['Weapons','Armor','Consumables','Artifacts','Quest Items','Miscellaneous'],
    Rarity:['Common','Uncommon','Rare','Epic','Legendary','Unique']
  }},
  tracker('T06','quest','Title State Objective Progress Reward','Title'),
  tracker('T07','combat','Round Initiative Threat Position Outcome'),
  tracker('T08','skills','Name Rank Progress Effect','Name'),
  tracker('T09','reputation','Faction Standing Change Reason','Faction'),
  tracker('T10','economy','Currency Balance Change Reason','Currency'),
  tracker('T11','time','Event When State Consequence','Event'),
  tracker('T12','party','Name Role Condition Location','Name'),
  tracker('T13','memory','Fact Source Relevance'),
  tracker('T14','faction','Name Standing Role Influence Development','Name'),
  tracker('T15','npc','Name Location Activity Condition Availability','Name'),
  tracker('T16','event','Time Type Title Description Status','Title')
] satisfies readonly OmpSchema[]
export const ompDiegetic = [
  diegetic('D01','notice','Issuer Title Rank Objective Reward Notes'),
  diegetic('D02','letter','From To Subject Body Signature'),
  diegetic('D03','message','From To Time Body'),
  diegetic('D04','terminal','Device Command Output Status'),
  diegetic('D05','newspaper','Publication Date Headline Body'),
  diegetic('D06','poster','Title Issuer Body Location'),
  diegetic('D07','shop','Shop Item Price Stock Notes'),
  diegetic('D08','journal','Author Date Title Entry'),
  diegetic('D09','report','Issuer Recipient Title Findings Status'),
  diegetic('D10','broadcast','Channel Time Speaker Message'),
  diegetic('D11','book','Title Author Section Excerpt'),
  diegetic('D12','system','Source Title Message Options'),
  diegetic('D13','identity','Issuer Name Role Rank Level Status'),
  diegetic('D14','schedule','Issuer Title Date Entries Notes'),
  diegetic('D15','notification','Source Title Message Time'),
  diegetic('D16','contract','Issuer Parties Title Terms Compensation Status'),
  diegetic('D17','groupchat','Channel Participants Messages')
] satisfies readonly OmpSchema[]

export const ompSchemas: readonly OmpSchema[] = [
  ...ompTrackers,...ompDiegetic,
  {...world,tag:'obs_world_end',placement:'closing'},
  {...tracker('T02','mind','Name Emotion Thought Intention Concern','Name'),placement:'internal'}
]
const byTag = new Map(ompSchemas.map(schema => [schema.tag,schema]))
export const ompSchema = (tag: string) => byTag.get(tag)

/** The source display rules recognize optional labels at the start of Inventory Notes. */
export function inventoryNotes(value:string){
  const metadata:{name:string;value:string}[]=[]
  let notes=value
  for(const name of ['Category','Rarity']){
    if(!notes.startsWith(name+': '))continue
    const separator=notes.search(/[;.]/)
    metadata.push({name,value:notes.slice(name.length+2,separator<0?undefined:separator).trim()})
    notes=separator<0?'':notes.slice(separator+1).trimStart()
  }
  return {metadata,notes}
}

export function ompValueAllowed(schema: OmpSchema, name: string, value: string) {
  if (!value || value === '[value]') return false
  if (schema.optional?.[name]) return schema.optional[name].includes(value)
  if (value === 'Unknown') return true
  if (schema.id === 'obs-T03') {
    if (name === 'Affinity' || name === 'Trust') return /^\d{1,3}$/.test(value) && Number(value) <= 100
    if (name === 'AffinityChange' || name === 'TrustChange') return /^[+-]?\d{1,3}$/.test(value) && Math.abs(Number(value)) <= 100
  }
  if (schema.id === 'obs-T04' && ['HP','MP','Stamina','XP'].includes(name)) {
    const [current,max] = value.split('/')
    return /^\d+\/\d+$/.test(value) && Number.isSafeInteger(Number(current)) &&
      Number.isSafeInteger(Number(max)) && Number(max)>0
  }
  return true
}
