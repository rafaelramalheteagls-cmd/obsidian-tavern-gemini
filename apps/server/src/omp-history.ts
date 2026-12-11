import {bindingMatches,type Attempt,type OmpContract,type PresetState,type Revision,type State} from '@tavern/core'
import {ompContract,resolvePresetPlan} from '@tavern/prompt-engine'

export function ompSource(state:State,revision:Revision|undefined):Attempt|undefined {
  const origin=revision?.kind==='repair-nexus'&&revision.derived?state.revisions[revision.derived]:revision
  return origin?.attempt?state.attempts[origin.attempt]:undefined
}

export function historicalOmp(attempt:Attempt|undefined,presets:PresetState|undefined):OmpContract|undefined {
  const plan=attempt?.compilation
  if(!plan||attempt?.mode==='impersonate')return
  if(plan.omp)return plan.omp.version===1&&plan.omp.revision===plan.binding.revision?plan.omp:undefined
  // Older fresh responses can be interpreted from the exact immutable revision.
  // Phase 3.4 did not preserve enough evidence to reconstruct every resumed boundary.
  if(plan.policy!=='preset-3.4'||attempt?.mode==='continue'||attempt?.resumedFrom)return
  const revision=presets?.presetRevisions[plan.binding.revision]
  if(!revision||!bindingMatches(plan.binding,revision))return
  const mode=attempt!.mode
  return ompContract(revision,resolvePresetPlan(revision,plan.binding,mode,plan.trigger==='group_chat'),mode)
}
