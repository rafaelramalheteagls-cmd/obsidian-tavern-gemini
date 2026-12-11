import {z} from 'zod'

const key=z.string().regex(/^[A-Za-z0-9_.-]{1,100}$/)
const ref=z.strictObject({id:key,tag:z.string().regex(/^[a-z][a-z0-9_]{0,79}$/),version:z.literal(1)})
export const engineCategories=['context','foundation','style','length','character','world','genre','mature','gameplay',
  'special-mode','protocol','reasoning','compatibility','creativity','tracker','diegetic','generation-mode','uncategorized'] as const
export const engineTriggers=['normal','continue','swipe','regenerate','group_chat','impersonate'] as const
export const engineModes=['normal','continue','regenerate','alternative','impersonate'] as const
export const engineStrategies=['native','compatibility'] as const
const strategy=z.enum(engineStrategies)
export const engineModule=z.strictObject({
  id:key,name:z.string().trim().min(1).max(150),category:z.enum(engineCategories),kind:z.enum(['separator','marker','template']),
  marker:z.strictObject({slot:key}).optional(),role:z.enum(['system','user','assistant']).optional(),template:z.string().max(32768).optional(),
  triggers:z.array(z.enum(engineTriggers)).max(6).optional(),
  placement:z.strictObject({position:z.enum(['relative','depth']),depth:z.int().min(0).max(8192),order:z.int().min(0).max(65535)}).optional(),
  forbidOverrides:z.boolean().optional(),dependencies:z.array(z.strictObject({module:key,kind:z.enum(['requires','after'])})).max(64),
  tracker:ref.optional(),diegetic:ref.optional(),budgetOptional:z.boolean().optional()
})
export const engineConflicts=z.array(z.discriminatedUnion('kind',[
  z.strictObject({id:key,kind:z.literal('prefer'),winner:key,suppress:z.array(key).min(1).max(64)}),
  z.strictObject({id:key,kind:z.literal('rank'),shortestFirst:z.array(key).min(2).max(64)}),
  z.strictObject({id:key,kind:z.literal('requires-active'),required:key,suppress:z.array(key).min(1).max(64)})
])).max(128)
const order=z.strictObject({id:key,entries:z.array(z.strictObject({module:key,enabled:z.boolean()})).max(512)})
const name=z.string().trim().min(1).max(120)
export const engineDraft=z.strictObject({name,modules:z.array(engineModule).min(1).max(512),
  orders:z.array(order).min(1).max(32),conflicts:engineConflicts})
export const engineRevision=z.strictObject({preset:key,revision:key})
export const engineSave=z.strictObject({base:engineRevision,draft:engineDraft})
export const engineCreate=z.strictObject({name})
export const engineConfirm=z.strictObject({name,ticket:z.uuid()})
export const engineArchive=z.strictObject({base:engineRevision,archived:z.boolean()})
export const engineRestore=z.strictObject({base:engineRevision,source:key})
export const engineBinding=engineRevision.extend({order:key,strategy})
export const engineBind=z.strictObject({kind:z.enum(['campaign','session']),target:key,expected:key,binding:engineBinding.nullable()})
export const enginePlan=z.strictObject({base:engineRevision,draft:engineDraft.optional(),order:key,strategy,mode:z.enum(engineModes),group:z.boolean()})

export type EngineModule=z.infer<typeof engineModule>
export type EngineDraft=z.infer<typeof engineDraft>
export type EngineRevision=z.infer<typeof engineRevision>
export type EngineBinding=z.infer<typeof engineBinding>
export type EngineLibraryItem={id:string;name:string;revision:string;number:number;archived:boolean;format?:string}
export type EngineEditor={base:EngineRevision;draft:EngineDraft;number:number;head:string;archived:boolean;source?:string;
  verified:Record<string,EngineModule['category']>;history:{id:string;number:number;name:string}[]}
export type EngineTarget={id:string;name:string;expected:string;campaign?:string;archived:boolean;binding:EngineBinding|null;presetName?:string;revisionNumber?:number}
export type EngineBindings={campaigns:EngineTarget[];sessions:EngineTarget[]}
export type EngineImport={ticket:string;format:string;hash:string;modules:number;separators:number;categories:{name:string;count:number}[];
  orders:{id:string;enabled:number;total:number}[];settings:Record<string,string|number|boolean>;macros:string[];
  trackers:{id:string;name:string;tag:string}[];diegetic:{id:string;name:string;tag:string}[];scripts:number;warnings:readonly string[]}
export type EnginePreview={status:'activation-only';dispatchEligible:false;trigger:string;ordered:string[];trace:{module:string;index:number;reason:string;rule?:string}[];review:readonly string[]}
