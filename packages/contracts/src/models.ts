import {z} from 'zod'
import type {BudgetLedger,EffectiveModel,ModelPlanProvenance} from '@tavern/core/models'
export type {BudgetLedger,EffectiveModel,ModelPlanProvenance}
export const parameters=['temperature','top_p','top_k','frequency_penalty','presence_penalty',
  'reasoning_effort','min_p','repetition_penalty'] as const
export const modelFamilies=['generic','DeepSeek','GLM','MiniMax','Mistral','Qwen'] as const
export const budgetCategories=['history','lorebook','examples','optional-modules'] as const
export const modelReference=z.strictObject({id:z.uuid(),revision:z.uuid()})
const probability=z.number().min(0).max(1),penalty=z.number().min(-2).max(2)
const unique=<T>(values:T[])=>new Set(values).size===values.length
export const modelSampling=z.strictObject({
  temperature:z.number().min(0).max(2).optional(),top_p:probability.optional(),top_k:z.int().min(1).max(1000).optional(),
  frequency_penalty:penalty.optional(),presence_penalty:penalty.optional(),min_p:probability.optional(),
  repetition_penalty:z.number().min(.1).max(3).optional(),reasoning_effort:z.enum(['low','medium','high']).optional()
})
export const contextBudget=z.strictObject({
  kind:z.enum(['strict','history-priority','adaptive']),protect:z.int().min(1).max(50),
  priorities:z.array(z.enum(budgetCategories)).max(4).refine(unique)
})
export const modelFields=z.strictObject({
  name:z.string().trim().min(1).max(120),model:z.string().regex(/^[a-zA-Z0-9_.:/-]{1,128}$/),family:z.enum(modelFamilies).optional(),
  scope:z.union([z.literal('compatible'),z.literal('offline'),z.uuid()]),
  evidence:z.enum(['configured','verified-local']),evidenceNote:z.string().trim().max(240),
  context:z.int().min(512).max(2000000),maxOutput:z.int().min(1).max(131072),defaultOutput:z.int().min(1).max(131072).optional(),
  estimator:z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),overhead:z.enum(['standard','conservative']),
  margin:z.int().min(128).max(8192),supported:z.array(z.enum(parameters)).max(parameters.length).refine(unique),
  sampling:modelSampling,overrides:modelSampling,streaming:z.boolean(),
  reasoning:z.enum(['unknown','none','available']),reasoningMapping:z.enum(['none','reasoning_effort']),
  reasoningAccounting:z.enum(['unknown','included','separate']),reasoningReserve:z.int().min(0).max(131072),
  roles:z.array(z.enum(['system','assistant','user','developer'])).min(1).max(4).refine(unique),
  system:z.enum(['allow','leading-only']),consecutive:z.enum(['allow','block','merge']),
  normalization:z.enum(['exact','system-as-developer']),continuation:z.enum(['allow','block']),prefill:z.boolean(),
  budget:contextBudget
}).refine(m=>m.maxOutput+m.margin<m.context&&(m.defaultOutput===undefined||m.defaultOutput<=m.maxOutput)&&
  (m.evidence==='configured'||m.scope==='offline'&&!!m.evidenceNote)&&
  (m.reasoningMapping==='none'||m.reasoning==='available'&&m.supported.includes('reasoning_effort'))&&
  (m.reasoning!=='available'||m.reasoningAccounting==='included'||m.reasoningReserve>0)&&
  (m.normalization==='exact'||m.roles.includes('developer')))
export const saveModel=z.strictObject({id:z.uuid(),expected:z.uuid().nullable(),fields:modelFields})
export const sessionModel=z.strictObject({
  profile:modelReference.optional(),output:z.int().min(1).max(131072).optional(),budget:contextBudget.optional(),
  usePreset:z.boolean().optional(),temperature:z.number().min(0).max(2).optional()
})
export const bindSessionModel=z.strictObject({branch:z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  configuration:z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),model:sessionModel.nullable()})
export type ModelFields=z.infer<typeof modelFields>
export type ModelRevision={id:string;revision:string;prior:string|null;number:number;fields:ModelFields}
export type Models={heads:ModelRevision[];revisions:ModelRevision[]}
export type ModelSession=z.infer<typeof sessionModel>
export const modelDefaults=(family:NonNullable<ModelFields['family']>='generic'):ModelFields=>({
  name:'',model:'',family,scope:'compatible',evidence:'configured',evidenceNote:'',context:4096,maxOutput:512,
  estimator:'utf8-estimate-v1',overhead:'standard',margin:128,supported:[],sampling:{},overrides:{},streaming:false,
  reasoning:'unknown',reasoningMapping:'none',reasoningAccounting:'unknown',reasoningReserve:0,
  roles:['system','assistant','user'],system:'allow',consecutive:'allow',normalization:'exact',continuation:'allow',prefill:false,
  budget:{kind:'strict',protect:2,priorities:['history','lorebook','examples','optional-modules']}
})
