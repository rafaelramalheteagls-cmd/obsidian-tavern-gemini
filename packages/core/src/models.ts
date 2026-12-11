import type {Message} from './index.ts'
import type {JsonRecord} from './presets.ts'

export type WireRole=Message['role']|'developer'
export type ModelRef={id:string;revision:string}
export type BudgetCategory='history'|'lorebook'|'examples'|'optional-modules'
export type BudgetPolicy={kind:'strict'|'history-priority'|'adaptive';protect:number;priorities:BudgetCategory[]}
export type SessionModel={profile?:ModelRef|undefined;output?:number|undefined;budget?:BudgetPolicy|undefined;
  usePreset?:boolean|undefined;temperature?:number|undefined}
export type ProjectionPolicy={
  roles:WireRole[];system:'allow'|'leading-only';consecutive:'allow'|'block'|'merge';
  normalization:'exact'|'system-as-developer';continuation:'allow'|'block'
}
export type BudgetConfig={
  policy:BudgetPolicy;projection:ProjectionPolicy;reasoning:number;uncertainty:string
}
export type BudgetCost='protocol'|'modules'|'character'|'persona'|'lorebook'|'state'|'history'|'overhead'
export type BudgetLedger={
  policy:BudgetPolicy['kind'];contextLimit:number;output:number;margin:number;reasoning:number;
  input:number;remaining:number;inputLimit:number;compiled:number;projected:number;
  counter:string;uncertainty:string;costs:Record<BudgetCost,number>;
  removed:{id:string;reason:string;cost:number;policy:BudgetPolicy['kind'];category?:BudgetCategory;group?:string}[];
  excluded:{id:string;reason:string;cost:number}[];
  transformations:{kind:string;positions:number[]}[];
  overflow:boolean;outputReserved:boolean
}
export type EffectiveModel={
  profile:ModelRef;label:string;evidence:'configured'|'verified-local';evidenceNote:string;settings:JsonRecord;
  sources:Record<string,string>;warnings:string[];projection:ProjectionPolicy;budget:BudgetPolicy;
}
export type ModelPlanProvenance={
  profile:ModelRef;configuration:string;digest:string;effective:EffectiveModel;budget:BudgetLedger
}

export const projectRoles=(messages:readonly Message[],normalization?:ProjectionPolicy['normalization'])=>
  messages.map(({role,content})=>({role:normalization==='system-as-developer'&&role==='system'?'developer' as const:role,content}))
