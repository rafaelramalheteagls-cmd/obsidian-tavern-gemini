import type {Campaign,Session,SessionConfiguration} from './chronicles.ts'
export {adoptChronicle,ensureUnfiled,unfiledCampaign} from './chronicles.ts'
export type {Campaign,Session,SessionConfiguration,Opening} from './chronicles.ts'
import type {CharacterRepository} from './characters.ts'
import type {CompilationProvenance,PresetRepository} from './presets.ts'
export * from './presets.ts'
export * from './omp.ts'
import type {PersonaBinding,PersonaRepository} from './personas.ts'
import type {ModelPlanProvenance,ProjectionPolicy} from './models.ts'
export * from './models.ts'
export {emptyPersonas,resolvePersona} from './personas.ts'
export type {Persona,PersonaFields,PersonaRevision,PersonaState,PersonaRepository,PersonaBinding,PersonaSelection} from './personas.ts'
export {characterKinds,characterTextFields,emptyLibrary} from './characters.ts'
export type {CardSource,Character,CharacterKind,CharacterFields,CharacterRevision,CharacterRepository,LibraryState,Json} from './characters.ts'

export type Guard = Readonly<{ branch: string; head: string; epoch: number }>
export type Mode = 'normal' | 'alternative' | 'regenerate' | 'continue' | 'impersonate'
export type ReasoningPolicy = 'disabled' | 'transient' | 'debug' | 'persisted' | 'provider-required'

export function ensure(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(code)
}
export function matches(a: Guard, b: Guard) {
  return a.branch === b.branch && a.head === b.head && a.epoch === b.epoch
}

export type Story = { id: string; title: string; root: string; created: number; version: 1; characterRevision?: string; persona?: PersonaBinding|null }
export type Branch = Guard & { story: string; name: string; fork: string; source: string | null }
export type Revision = Readonly<{
  id: string; story: string; parent: string | null; derived: string | null; slot: string
  role: 'system' | 'user' | 'assistant'; actor: string; text: string
  kind: Mode | 'root' | 'edit' | 'send' | 'repair-nexus'; at: number; attempt: string | null
  automaticRepair?:true
}>
export type Snapshot = Readonly<{ revision: string; coins: number; reducer: 1; digest: string }>
export type Attempt = Guard & {
  id: string; owner: string; mode: Mode; base: string; target: string | null
  status: 'running' | 'ready' | 'partial' | 'draft' | 'cancelled' | 'accepted' | 'failed' | 'discarded' | 'stale' | 'interrupted'
  resumedFrom?: string; configuration?:string; compilation?:CompilationProvenance; modelPlan?:ModelPlanProvenance; prefix: string; reason: string; profile: string; created: number
  completeTrackers?:true; trackerRecoveryRaw?:string; trackerRecoveryRewrapped?:true
}
export type Candidate = { attempt: string; text: string; revision: string | null }
export type Job = Guard & { id: string; source: string; status: 'pending' | 'published' | 'stale' }
export type Memory = { id: string; sources: string[]; audience: string; text: string; version: 1 }
export type Receipt = { digest: string; result: string }
export type State = {
  stories: Record<string, Story>; branches: Record<string, Branch>
  revisions: Record<string, Revision>; snapshots: Record<string, Snapshot>
  attempts: Record<string, Attempt>; candidates: Record<string, Candidate>
  receipts: Record<string, Receipt>; jobs: Record<string, Job>; memories: Record<string, Memory>
  campaigns:Record<string,Campaign>;sessions:Record<string,Session>;sessionConfigurations:Record<string,SessionConfiguration>
}
export interface Repository extends Partial<CharacterRepository>, Partial<PersonaRepository>, Partial<PresetRepository> {
  read(): State
  write<T>(change: (draft: State) => T): T
  close(): void
}
export const emptyState = (): State => ({
  stories: {}, branches: {}, revisions: {}, snapshots: {}, attempts: {}, candidates: {},
  receipts: {}, jobs: {}, memories: {}, campaigns:{},sessions:{},sessionConfigurations:{}
})
export function pathTo(state: State, tip: string) {
  const steps: Revision[] = []
  let id: string | null = tip
  const seen = new Set<string>()
  while (id !== null) {
    const item: Revision | undefined = state.revisions[id]
    ensure(item && !seen.has(id), 'invalid-lineage')
    seen.add(id)
    steps.push(item)
    id = item.parent
  }
  return steps.reverse()
}
export function guardOf(b: Guard): Guard {
  return { branch: b.branch, head: b.head, epoch: b.epoch }
}
export function snapshot(revision: string, coins: number): Snapshot {
  ensure(Number.isSafeInteger(coins) && coins >= 0 && coins <= 1000000, 'invalid-balance')
  return { revision, coins, reducer: 1, digest: JSON.stringify([1, revision, coins]) }
}
export function move(s: State, expected: Guard, head: string) {
  const b = s.branches[expected.branch]
  ensure(b && matches(b, expected), 'stale')
  ensure(s.revisions[head]?.story === b.story, 'invalid-head')
  const next = { ...b, head, epoch: b.epoch + 1 }
  s.branches[b.branch] = next
  const id = b.branch + ':' + next.epoch
  s.jobs[id] = { id, ...guardOf(next), source: head, status: 'pending' }
  return next
}

export type Message = { role: 'system' | 'assistant' | 'user'; content: string }
export const messageCost = (m: Message) => 4 + Math.ceil(new TextEncoder().encode(m.content).length / 3)
export const inputCost = (messages: readonly Message[]) => 3 + messages.reduce((sum,m)=>sum+messageCost(m),0)

export interface TokenEstimator {
  readonly id:string
  readonly additive?:boolean
  message(m:Message):number
  input(messages:readonly Message[]):number
  output(text:string):number
}
export const fallback:TokenEstimator = {
  id:'utf8-estimate-v1',additive:true,message:messageCost,input:inputCost,
  output:text=>Math.ceil(new TextEncoder().encode(text).length/3)
}

export type Completion = {
  id:string; model:string; mode:Mode; messages:readonly Message[]; stream:boolean
  output:number; reasoning:ReasoningPolicy; choices?:number; temperature?:number; seed?:number
  normalization?:ProjectionPolicy['normalization']
}
export type Usage = {source:'provider'; input:number|null; output:number|null; reasoning:number|null; total:number|null}
export type Finish = 'stop' | 'length' | 'filtered' | 'tool' | 'unknown'
export type Progress =
  | {type:'started'; estimate:number}
  | {type:'textDelta'; choice:number; text:string}
  | {type:'reasoningDelta'; choice:number; exposed?:string}
  | {type:'usage'; usage:Usage}
  | {type:'choiceEnd'; choice:number; reason:Finish}
  | {type:'completed'|'cancelled'}
  | {type:'failed'; code:string; retryAt:number|null}
export type ProviderEvent = Progress & { version:1; id:string; seq:number }
export type ProviderDelivery={
  returnedModel?:string
  retryAt?:number
  wireVisibleSha256?:string
  responseLimit?:'body-bytes'|'sse-frame'|'sse-events'|'content-length'
  streaming:boolean;attempts:number;httpStatus:number|null
  stage:'preflight'|'dns'|'connect'|'headers'|'body'
  termination:'json'|'done'|'eof'|null
}
export interface Gateway {
  readonly estimator?:TokenEstimator
  readonly responseTokens?:number
  readonly delivery?:Readonly<ProviderDelivery>|undefined
  discoverModels(signal:AbortSignal):Promise<string[]>
  capabilities:Readonly<{model:string; contextLimit:number; maxOutput:number; streaming:boolean; maxChoices:number}>
  generate(request:Completion, signal:AbortSignal):AsyncIterable<ProviderEvent>
}
