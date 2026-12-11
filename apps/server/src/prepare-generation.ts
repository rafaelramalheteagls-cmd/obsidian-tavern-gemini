import type {Start} from '@tavern/contracts'
import {ensure,matches,type CompilationProvenance,type ModelPlanProvenance} from '@tavern/core'
import {Narrative,type Command} from './index.ts'
import {plan,type PromptPlan} from './planner.ts'
import type {PlanSettings} from './bound-planner.ts'

export class CompilationBlocked extends Error {
  constructor(readonly inspection:PromptPlan){super('compilation-blocked')}
}
export function requireDispatchable(inspection:PromptPlan,expected?:string){
  if('dispatchEligible' in inspection&&!inspection.dispatchEligible)throw new CompilationBlocked(inspection)
  ensure(!expected||expected===inspection.digest,'stale')
}

export function prepareGeneration(app:Narrative,owner:string,command:Start,settings:PlanSettings,
  profile?:string,resume?:string){
  const repo=app.repo
  const snapshot=repo.read()
  ensure(!Object.hasOwn(snapshot.receipts,'op-'+command.key),'stale')
  const draft=new Narrative({
    read:()=>snapshot,write:mutate=>mutate(snapshot),
    ...(repo.readLibrary?{readLibrary:()=>repo.readLibrary!()}:{}),
    ...(repo.readPersonas?{readPersonas:()=>repo.readPersonas!()}:{}),
    ...(repo.readPresets?{readPresets:()=>repo.readPresets!()}:{}),close(){}
  },()=>0)
  const branch=snapshot.branches[command.guard.branch]
  const configuration=branch&&snapshot.sessions[branch.story]?.configuration
  ensure(branch&&matches(branch,command.guard)&&(!command.configuration||command.configuration===configuration),'stale')
  if(resume){
    const attempt=snapshot.attempts[resume]
    ensure(attempt&&attempt.profile===profile&&attempt.mode!=='impersonate'&&matches(attempt,command.guard)&&
      command.mode==='continue'&&!command.completeTrackers,'stale')
  }
  // Explicitly capture the current configuration even if a legacy client omitted it.
  const create=(compilation?:CompilationProvenance,modelPlan?:ModelPlanProvenance):Command=>resume?{op:'resume',key:command.key,attempt:resume,guard:command.guard,
    ...(configuration?{configuration}:{}),...(compilation?{compilation}:{}),...(modelPlan?{modelPlan}:{})}:{
    op:'begin',key:command.key,guard:command.guard,mode:command.mode,text:command.text,...(command.retryTurn?{retryTurn:command.retryTurn}:{}),
    ...(command.completeTrackers?{completeTrackers:true}:{}),
    ...(profile?{profile}:{}),...(configuration?{configuration}:{}),...(compilation?{compilation}:{}),...(modelPlan?{modelPlan}:{})
  }
  const attempt=draft.execute(owner,create())
  const context=draft.context(owner,attempt)
  const effective=settings.resolve?.(context)??settings
  const inspection=plan(context,effective.contextLimit,effective.output,effective.estimator,effective)
  if('provenance' in inspection||inspection.modelPlan)for(const message of inspection.messages)Object.freeze(message)
  Object.freeze(inspection.messages)
  Object.freeze(inspection.budget)
  Object.freeze(inspection)
  return {inspection,settings:effective,context,command:create('provenance' in inspection?inspection.provenance:undefined,
    'modelPlan' in inspection?inspection.modelPlan:undefined)}
}
