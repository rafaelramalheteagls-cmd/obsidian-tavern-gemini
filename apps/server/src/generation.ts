import { ensure, fallback, matches } from '@tavern/core'
import type { Finish, Gateway, TokenEstimator, Usage } from '@tavern/core'
import type { Narrative } from './index.ts'
import { isBoundPlan,plan, type PromptPlan } from './planner.ts'
import {requireDispatchable} from './prepare-generation.ts'
import {completionFor} from './inspection-artifact.ts'

// Only narrative crosses the preview port. Opted-in signals have an independent transient channel.
export async function generate(app:Narrative,gateway:Gateway,owner:string,id:string,signal:AbortSignal,
  preview:(text:string)=>Promise<void>, autoSelect=false,
  live?:{digest:string;exposed?:(text:string)=>Promise<void>;phase:(phase:'waiting'|'reasoning')=>Promise<void>},prepared?:PromptPlan,
  estimator?:TokenEstimator,observe?:(plan:PromptPlan,context:ReturnType<Narrative['context']>)=>void) {
  const draft = app.context(owner,id)
  let compiled:PromptPlan
  try {
    compiled=prepared??plan(draft,gateway.capabilities.contextLimit,gateway.responseTokens??512,gateway.estimator??fallback)
    requireDispatchable(compiled)
    const model='modelPlan' in compiled?compiled.modelPlan:undefined
    if(model)ensure(prepared&&draft.modelPlan?.digest===compiled.digest&&draft.configuration?.id===model.configuration&&
      gateway.capabilities.model===model.effective.settings.model&&compiled.budget.contextLimit<=gateway.capabilities.contextLimit&&
      compiled.budget.output<=gateway.capabilities.maxOutput&&(!model.effective.settings.stream||gateway.capabilities.streaming),'stale')
    if(draft.configuration?.preset){
      const provenance=prepared&&isBoundPlan(prepared)?prepared.provenance:undefined
      ensure(provenance?.context?.configuration===draft.configuration.id&&draft.compilation?.planDigest===compiled.digest&&
        matches(provenance.context,draft.guard)&&(model||compiled.budget.contextLimit===gateway.capabilities.contextLimit&&
        compiled.budget.output===(gateway.responseTokens??512)&&compiled.budget.counter===(gateway.estimator??fallback).id&&
        provenance.effectiveSettings.model===gateway.capabilities.model&&
        provenance.effectiveSettings.stream===gateway.capabilities.streaming),'stale')
    }
  }
  catch (e) { app.finish(owner,id,'','failed'); throw e }
  if(live && compiled.digest!==live.digest) {
    app.finish(owner,id,'','failed')
    throw Error('stale')
  }
  const separator=isBoundPlan(compiled)?compiled.continueSeparator:''
  const model='effectiveModel' in compiled?compiled.effectiveModel:undefined
  let signalled=false
  let visible = '', reason:Finish|null=null, error = '', completed=false, cancelled=false
  let usage:Usage|null=null
  observe?.(compiled,draft)
  for await(const event of gateway.generate(completionFor(id,draft.mode,compiled,gateway.capabilities.model,
    model?model.settings.stream===true:gateway.capabilities.streaming),signal)) {
    if(signal.aborted || event.type==='cancelled') {
      cancelled=true
      break
    }
    if(event.type==='started') await live?.phase('waiting')
    if(event.type==='reasoningDelta' && event.exposed) await live?.exposed?.(event.exposed)
    if(event.type==='reasoningDelta' && !signalled) {signalled=true;await live?.phase('reasoning')}
    if(event.type==='textDelta' && event.choice===0) {
      const added=visible.length||!event.text?'':separator
      visible+=event.text
      await preview(added+event.text)
    }
    if(event.type==='choiceEnd' && event.choice===0) reason=event.reason
    if(event.type==='failed') error=event.code
    if(event.type==='usage') usage=event.usage
    if(event.type==='completed') completed=true
  }
  const accounting={estimatedInput:compiled.budget.input,estimatedOutput:(estimator??gateway.estimator??fallback).output(visible),
    reportedInput:usage?.input??null,reportedOutput:usage?.output??null,reportedReasoning:usage?.reasoning??null}
  const evidence={compiled,usage,accounting,visible,finishReason:reason,completed}
  if(signal.aborted||cancelled)return {status:app.cancel(owner,id),error:'',...evidence}
  const end = completed && (reason==='stop'||reason==='length') ? reason :
    ['interrupted','timeout','limit'].includes(error) ? 'interrupted' : 'failed'
  const status=app.finish(owner,id,visible?separator+visible:visible,end)
  if(status==='ready' && autoSelect && !draft.resumed) {
    app.execute(owner,{op:'accept',attempt:id,key:'publish-'+id.slice(3,65)})
    return {status:'accepted' as const,error:'',...evidence}
  }
  return {status,error:error||(draft.trackerRepair&&end==='stop'&&status==='failed'?'tracker-completion-invalid':
    reason==='length'?'length':reason==='filtered'?'content-filter':reason==='tool'?'unexpected-tool':
    reason==='unknown'?'unknown-finish':''),...evidence}
}
