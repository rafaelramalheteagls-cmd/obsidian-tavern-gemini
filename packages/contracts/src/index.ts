import { z } from 'zod'
import type {OmpContract,OmpContinuation} from './omp.ts'
import {modelReference,parameters} from './models.ts'
import type {BudgetLedger,EffectiveModel,ModelSession} from './models.ts'
import type {InspectorArtifact,InspectorProjection} from './inspector.ts'
export * from './models.ts'
export * from './inspector.ts'

export const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/)
export const guard = z.strictObject({ branch: id, head: id, epoch: z.int().nonnegative() })
export const policy = z.enum(['disabled', 'transient', 'debug', 'persisted', 'provider-required'])
export const locale = z.enum(['en', 'pt-BR'])

export const pair = z.strictObject({ code: z.string().length(48) })
export const createChat = z.strictObject({key:id,title:z.string().trim().min(1).max(120),sample:z.literal(true).optional(),presetFree:z.literal(true).optional()})
export const action = z.strictObject({
  key:id, guard, op:z.enum(['select','fork','rollback','edit','repair-nexus']), target:id, text:z.string().max(8000).default('')
})
export const start = z.strictObject({
  key:z.uuid(), guard, mode:z.enum(['normal','alternative','regenerate','continue','impersonate']),
  text:z.string().max(8000), retryTurn:id.optional(),configuration:id.optional(),inspectionDigest:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  completeTrackers:z.literal(true).optional()
}).refine(command=>(!command.retryTurn||(command.mode==='normal'&&command.text===''))&&
  (!command.completeTrackers||(command.mode==='continue'&&command.text==='')))
export const stop = z.strictObject({ attempt:id })
export type View = {session?:SessionSummary;character?:CharacterSpeaker;persona?:PersonaSpeaker|null;
  guard:z.infer<typeof guard>; coins:number
  history:{id:string; role:'system'|'assistant'|'user'; text:string; speaker?:{name:string;avatar:string|null};omp?:OmpContract;
    repair?:{automatic:boolean;originalText:string}}[]
  alternatives:string[]
  candidate?:{attempt:string;text:string;partial:boolean;profile:string;omp?:OmpContract}
  ompContinue?:OmpContinuation
  repairNexus?:'continuity-wrappers'|'missing-nexus'
  repairCategory?:string
  retryTurn?:string
  presetStatus?:{name:string;strategy:'native'|'compatibility';available:boolean}
  model?:ModelSession|null
}
export type ChatItem = {branch:string; title:string; branchName:string; created:number}
export type Inspection = {
  messages:{role:string;content:string}[]
  trace:{id:string;reason:string;cost:number;position:number|null;depth:number|null;module?:string;source?:string;
    sourceRole?:'user'|'system'|'assistant'|null;effectiveRole?:'user'|'system'|'assistant'|null;placement?:'relative'|'depth';
    injectionOrder?:number;boundary?:number;sourceIndex?:number;positions?:number[];rule?:string;forbidOverrides?:boolean;
    rawTokens?:number;expandedTokens?:number;evaluationIndex?:number;name?:string;category?:string;
    enabled?:boolean;selected?:boolean;definitionIndex?:number}[]
  status?:'compiled'|'blocked';dispatchEligible?:boolean;binding?:import('./engine.ts').EngineBinding;trigger?:string
  diagnostics?:{code:string;severity:'blocked'|'limited';module?:string}[]
  macroEvents?:{module:string;type:string;offset:number;sequence:number;effect:string;variable?:string}[]
  rawTemplateTokens?:number;expandedTemplateTokens?:number;contracts?:string[]
  ledger?:BudgetLedger;effectiveModel?:EffectiveModel|undefined;projectedRoles?:string[]
  projection?:InspectorProjection
  pro?:InspectorArtifact
  usage?:{estimatedInput:number;estimatedOutput:number;reportedInput:number|null;reportedOutput:number|null;reportedReasoning:number|null}
  digest:string; mode:string
  budget:{input:number;output:number;margin:number;contextLimit:number;counter:string}
}
export type StreamItem = {type:'exposed';text:string} | {type:'phase';phase:'connecting'|'waiting'|'reasoning'} |
  {type:'omp';contract:OmpContract;prefix:string} | {type:'text';text:string} | {type:'end';status:string;hasInspection?:boolean;
    transport?:import('./inspector.ts').AttemptTransport}
export type Start = z.infer<typeof start>

export const connection = z.strictObject({
  id:z.uuid(), name:z.string().trim().min(1).max(70).regex(/^[^\x00-\x1f]+$/),
  base:z.string().max(256), model:z.string().regex(/^[a-zA-Z0-9_.:/-]{0,128}$/),
  auth:z.enum(['required','optional','keyless']).default('required'),
  discovery:z.boolean(), contextLimit:z.int().min(512).max(2_000_000),
  modelProfile:modelReference.optional(),
  inputCeiling:z.int().min(1).max(2000000).optional(),
  maxOutput:z.int().min(1).max(131072), streaming:z.boolean(),
  timeoutMs:z.int().min(1000).max(180000),
  temperature:z.number().min(0).max(2), top_p:z.number().min(0).max(1),
  top_k:z.int().min(1).max(1000).optional(),
  frequency_penalty:z.number().min(-2).max(2), presence_penalty:z.number().min(-2).max(2),
  reasoning_effort:z.enum(['low','medium','high']).optional(),
  supported:z.array(z.enum(parameters)).max(parameters.length),
  custom:z.strictObject({min_p:z.number().min(0).max(1).optional(),
    repetition_penalty:z.number().min(0.1).max(3).optional()}),
  terminal:z.enum(['done','finish-eof']), inline:z.enum(['none','think','reasoning']),
  fields:z.array(z.enum(['reasoning','reasoning_content','reasoning_details','thinking'])).max(4)
}).refine(p=>p.maxOutput+128<p.contextLimit && new Set(p.supported).size===p.supported.length &&
  Object.keys(p.custom).every(k=>p.supported.some(v=>v===k)))
export type Connection = z.infer<typeof connection>
export type Catalog = {practice?:boolean;selected:string;profiles:(Connection & {credentialRef:string; provisioned:boolean})[]}
const credentialTarget={profileId:z.uuid(),base:z.string().max(256),provisioned:z.boolean()}
export const credentialChange=z.discriminatedUnion('operation',[
  z.strictObject({...credentialTarget,operation:z.literal('save'),key:z.string().regex(/^[!-~]{8,1024}$/)}),
  z.strictObject({...credentialTarget,operation:z.literal('delete')})
])
export type CredentialChange=z.infer<typeof credentialChange>
export function defaults(id:string):Connection {
  return {id,name:'',base:'',model:'',auth:'required',discovery:false,contextLimit:4096,maxOutput:512,streaming:true,
    timeoutMs:30000,temperature:0.7,top_p:1,frequency_penalty:0,presence_penalty:0,
    supported:[],custom:{},terminal:'done',inline:'none',fields:['reasoning','reasoning_content']}
}

export const reviewRequest=z.strictObject({profileId:z.uuid(),command:start})
export const approval=z.strictObject({key:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/)})
export type Approval=z.infer<typeof approval>
export type Review=Approval & {inspection:Inspection;profile:Catalog['profiles'][number];parameters:Record<string,unknown>;messagesHash:string;bodyHash:string;expires:number}

export const operations=['normal','continue','regenerate','alternative','impersonate','resume'] as const
export const accessSettings=z.strictObject({
  operations:z.array(z.enum(operations)).min(1).max(6),
  requests:z.int().min(1).max(1000).nullable(),tokens:z.int().min(1).max(100000000).nullable(),
  minutes:z.int().min(1).max(43200).nullable(),remember:z.boolean(),billing:z.enum(['free','paid']),
  transient:z.boolean().optional()
})
const billingConsent=z.enum(['confirmed-free','approve-charges'])
export const activation=z.strictObject({
  profile:connection,provisioned:z.boolean(),settings:accessSettings,
  consent:billingConsent
})
export const directRequest=z.strictObject({version:z.uuid(),profileId:z.uuid(),command:start,resume:id.optional(),exposedReasoning:z.boolean().optional()})
export const resolveCandidate=z.strictObject({key:z.uuid(),attempt:id,decision:z.enum(['accept','discard'])})
export const accessScope=accessSettings.extend({version:z.uuid(),profileId:z.uuid(),expires:z.int().nonnegative().nullable(),
  remaining:z.int().positive().nullable(),available:z.int().positive().nullable(),consent:billingConsent.optional()})
  .refine(s=>(s.minutes===null)===(s.expires===null)&&(s.requests===null?s.remaining===null:s.remaining!==null&&s.remaining<=s.requests)&&
    (s.tokens===null?s.available===null:s.available!==null&&s.available<=s.tokens)&&
    (s.consent===undefined||s.consent===(s.billing==='paid'?'approve-charges':'confirmed-free')))
export type Access=z.infer<typeof accessScope>
export type Direct=z.infer<typeof directRequest>


export type AccessReason = 'not-enabled'|'expired'|'revoked'|'requests-exhausted'|'tokens-exhausted'|'profile-changed'|'credential-changed'|'restricted'
export type AccessState = {scope:Access|null; reason:AccessReason|null}


export const narrativeFonts=['serif','sans','mono'] as const
export const narrativeSizes=['small','default','large','extra-large'] as const
export const narrativeSpacing=['compact','default','relaxed'] as const
export const workspacePreferences=z.strictObject({
  left:z.int().min(0).max(3),right:z.int().min(0).max(3),
  leftOpen:z.boolean(),rightOpen:z.boolean(),focus:z.boolean(),
  narrative:z.enum(['narrow','standard','wide']),accessExpanded:z.boolean(),language:locale,
  exposedReasoning:z.boolean().optional(),autoRepairNexus:z.boolean().optional(),
  narrativeFont:z.enum(narrativeFonts).default('serif'),narrativeSize:z.enum(narrativeSizes).default('default'),
  narrativeSpacing:z.enum(narrativeSpacing).default('default'),showAvatars:z.boolean().default(true),showCampaignCovers:z.boolean().default(true),
  ompRendering:z.boolean().default(true),ompRaw:z.boolean().default(false),ompNexusOpen:z.boolean().default(false),
  ompHidden:z.array(z.string().regex(/^obs-T(?:0[1-9]|1[0-6])$/)).max(16).default([]),
  ompDensity:z.enum(['compact','comfortable']).default('comfortable'),
  ompDiegetic:z.enum(['unified','immersive']).default('unified')
})
export type WorkspacePreferences=z.infer<typeof workspacePreferences>
export const workspaceLayoutDefaults={left:1,right:1,leftOpen:true,rightOpen:true,focus:false} as const
export const workspaceDefaults=workspacePreferences.parse({...workspaceLayoutDefaults,narrative:'standard',accessExpanded:true,language:'en'})


export const characterKind=z.enum(['character','world','ensemble','narrator'])
export const characterAssetId=z.string().regex(/^[a-f0-9]{64}$/)
const characterText=z.string().max(6000).refine(s=>!s.includes('\0'))
const localJson=z.record(z.string().max(180),z.json())
export const characterFields=z.strictObject({
  kind:characterKind,
  name:z.string().trim().min(1).max(100).refine(s=>!s.includes('\0')),
  description:characterText,personality:characterText,scenario:characterText,
  firstMessage:characterText,alternateGreetings:z.array(characterText).max(16),
  exampleDialogue:characterText,systemPrompt:characterText,postHistoryInstructions:characterText,
  creatorNotes:characterText,privateNotes:characterText,
  creator:z.string().trim().max(160),characterVersion:z.string().trim().max(80),
  lorebook:localJson.nullable(),extensions:localJson,
  avatar:characterAssetId.nullable(),cover:characterAssetId.nullable()
})
export type CharacterFields=z.infer<typeof characterFields>
export const characterTags=z.array(z.string().trim().min(1).max(48)).max(24)
export const saveCharacter=z.strictObject({
  id:z.uuid().optional(),expectedRevision:z.uuid().optional(),fields:characterFields,tags:characterTags,
  collections:z.array(z.uuid()).max(100)
})
export const characterSelection=z.strictObject({
  ids:z.array(z.uuid()).min(1).max(100),
  operation:z.enum(['favorite','unfavorite','archive','restore','duplicate','collect','uncollect']),
  collection:z.uuid().optional()
})
export const saveCollection=z.strictObject({id:z.uuid().optional(),name:z.string().trim().min(1).max(80)})
export const playCharacter=z.strictObject({id:z.uuid(),key:id})
export type CharacterRevision={
  id:string;character:string;prior:string|null;number:number;created:number;fields:CharacterFields
  source?:{format:'native'|'v2'|'v3';container:'json'|'png';warnings:string[]}
}
export type CharacterCard={
  id:string;revision:string;number:number;name:string;kind:z.infer<typeof characterKind>;description:string
  avatar:string|null;cover:string|null;created:number;updated:number;lastPlayed:number|null
  tags:string[];collections:string[];favorite:boolean;archived:boolean
}
export type CharacterLibrary={characters:CharacterCard[];collections:{id:string;name:string}[]}
export type CharacterEditor={character:CharacterCard;revision:CharacterRevision;history:{id:string;number:number;created:number}[]}
export type CharacterSpeaker={name:string;firstMessage:string;revision:number;avatar:string|null}


export const personaFields=z.strictObject({
  name:z.string().trim().min(1).max(100).refine(s=>!s.includes('\0')),
  avatar:characterAssetId.nullable(),
  description:characterText,background:characterText,appearance:characterText,
  personality:characterText,privateNotes:characterText
})
export const savePersona=z.strictObject({
  id:z.uuid().optional(),expectedRevision:z.uuid().optional(),fields:personaFields,tags:characterTags
})
export const personaAction=z.strictObject({id:z.uuid(),action:z.enum(['duplicate','archive','restore'])})
export const setPersonaDefault=z.strictObject({id:z.uuid().nullable()})
export type PersonaFields=z.infer<typeof personaFields>
export type PersonaRevision={
  id:string;persona:string;prior:string|null;number:number;created:number;fields:PersonaFields
}
export type PersonaCard={
  id:string;revision:string;number:number;name:string;description:string;avatar:string|null
  created:number;updated:number;archived:boolean;tags:string[]
}
export type PersonaLibrary={personas:PersonaCard[];defaultId:string|null}
export type PersonaEditor={persona:PersonaCard;revision:PersonaRevision;history:{id:string;number:number;created:number}[]}
export type PersonaSpeaker={name:string;avatar:string|null;revision:number;source:'session'|'campaign'|'global'}


export const campaignSave=z.strictObject({
  id:id.optional(),title:z.string().trim().min(1).max(120),description:z.string().max(4000),
  cover:characterAssetId.nullable(),character:z.uuid().nullable(),
  defaultCharacterRevision:z.uuid().nullable(),defaultPersonaRevision:z.uuid().nullable()
})
export const campaignArchive=z.strictObject({id,archived:z.boolean()})
const openingChoice=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('empty')}),z.strictObject({kind:z.literal('first')}),
  z.strictObject({kind:z.literal('alternate'),index:z.int().min(0).max(15)})
])
export const sessionCreate=z.strictObject({
  key:id,campaign:id,title:z.string().trim().min(1).max(120),
  characterRevision:z.uuid().nullable().optional(),personaRevision:z.uuid().nullable().optional(),
  provider:z.uuid().nullable(),opening:openingChoice,presetFree:z.literal(true).optional()
})
export const sessionUpdate=z.strictObject({
  id,expectedConfiguration:id,title:z.string().trim().min(1).max(120),campaign:id,
  provider:z.uuid().nullable(),characterRevision:z.uuid().nullable(),personaRevision:z.uuid().nullable().optional()
})
export const sessionResume=z.strictObject({id,branch:id})
export type CampaignCard=z.infer<typeof campaignSave> & {id:string;archived:boolean;recent:number;sessionCount:number}
export type SessionVersion={
  preset?:import('./engine.ts').EngineBinding|null;
  id:string;number:number;created:number;characterRevision:string|null;personaRevision:string|null;personaMode:'legacy'|'pinned'|'none'
  opening:'original'|'empty'|'first'|'alternate'
}
export type SessionCard={
  id:string;campaign:string;title:string;provider:string|null;lastOpened:number
  configuration:SessionVersion;configurations:SessionVersion[]
  branches:{id:string;name:string}[]
}
export type Chronicles={
  campaigns:CampaignCard[];sessions:SessionCard[]
  characters:{id:string;name:string;archived:boolean;revisions:{id:string;number:number;name:string;firstMessage:string;alternateGreetings:string[]}[]}[]
  personas:{id:string;name:string;archived:boolean;revisions:{id:string;number:number;name:string}[]}[]
}
export type SessionSummary={
  id:string;campaign:string;campaignTitle:string;archived:boolean;provider:string|null
  configuration:SessionVersion;generationConfiguration?:SessionVersion
  openingText:string|null;openingSpeaker?:{name:string;avatar:string|null}
}


export const cardTarget=z.enum(['native','v2-json','v2-png','v3-json','v3-png'])
export const cardTicket=z.strictObject({ticket:z.uuid()})
export const confirmCardImport=z.discriminatedUnion('mode',[
  z.strictObject({ticket:z.uuid(),mode:z.literal('new')}),
  z.strictObject({ticket:z.uuid(),mode:z.literal('revision'),id:z.uuid(),expectedRevision:z.uuid()})
])
export const reviewCardExport=z.strictObject({id:z.uuid(),revision:z.uuid(),target:cardTarget})
export type CardTarget=z.infer<typeof cardTarget>
export type CardImportPreview={
  ticket:string;format:'native'|'v2'|'v3';container:'json'|'png';name:string;description:string
  greetings:number;loreEntries:number;tags:string[];image:boolean;warnings:string[]
  duplicates:{id:string;revision:string;name:string;archived:boolean;match:'same-file'|'name'}[]
}
export type CardExportPreview={ticket:string;filename:string;character:string;warnings:string[]}


export * from './engine.ts'
