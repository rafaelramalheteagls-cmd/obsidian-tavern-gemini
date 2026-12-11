import { ensure, guardOf, matches, move, pathTo, snapshot, type Attempt, type Branch,
  type Guard, type Mode, type Revision, type Snapshot, type State } from '@tavern/core'

export type Reduce = (base: Snapshot, id: string, role: string, text: string) => Snapshot
export function active(s: State, g: Guard) {
  const b = s.branches[g.branch]
  ensure(b && matches(b,g), 'stale')
  return b
}
export function create(s: State, id: string, title: string, at: number) {
  ensure(title.trim() && title.length <= 120 && !s.stories[id], 'invalid-title')
  const root = 'r-'+id
  s.stories[id] = {id,root,title,created:at,version:1}
  s.branches[id] = {story:id,branch:id,name:'Main',fork:root,source:null,head:root,epoch:0}
  s.revisions[root] = {id:root,story:id,slot:root,kind:'root',role:'system',actor:'system',text:'',at,
    parent:null,derived:null,attempt:null}
  s.snapshots[root] = snapshot(root,10)
  return id
}
function storeTurn(s:State,revision:Revision,reduce:Reduce) {
  ensure(revision.parent && !s.revisions[revision.id], 'invalid-turn')
  const base = s.snapshots[revision.parent]
  ensure(base,'invalid-base')
  s.snapshots[revision.id] = reduce(base,revision.id,revision.role,revision.text)
  s.revisions[revision.id] = revision
}
function writeTurn(s:State, b:Branch, revision:Revision, reduce:Reduce) {
  storeTurn(s,revision,reduce)
  return move(s,b,revision.id)
}
export function retryableTurn(s:State,g:Guard){
  const turn=s.revisions[g.head]
  if(turn?.kind!=='send'||turn.role!=='user')return undefined
  const attempts=Object.values(s.attempts).filter(attempt=>attempt.branch===g.branch&&attempt.base===turn.id&&attempt.mode==='normal')
  return attempts.some(a=>['running','ready','partial'].includes(a.status))?undefined:
    attempts.some(a=>['failed','cancelled','interrupted','discarded'].includes(a.status))?turn.id:undefined
}
export function begin(s:State, g:Guard, mode:Mode, id:string, owner:string, at:number, text:string, reduce:Reduce,retryTurn?:string) {
  let b = active(s,g)
  ensure(!s.attempts[id], 'duplicate-attempt')
  if(retryTurn)ensure(mode==='normal'&&!text&&retryableTurn(s,g)===retryTurn,'stale')
  if (mode === 'normal' && text.length) {
    const user = 'u-'+id
    b = writeTurn(s,b,{id:user,story:b.story,parent:b.head,slot:user,derived:null,kind:'send',
      role:'user',actor:'traveler',text,at,attempt:null},reduce)
  } else ensure(!text, 'unexpected-input')
  const replace = mode !== 'normal' && mode !== 'impersonate'
  const target = replace ? s.revisions[b.head] : null
  ensure(!replace || (target?.role === 'assistant' && target.parent), 'assistant-required')
  s.attempts[id] = { ...guardOf(b), id,mode,owner,created:at,base:target?.parent ?? b.head,
    target:target?.id ?? null, prefix:mode === 'continue' ? target!.text : '',
    status:'running',reason:'',profile:'offline-v1' }
  return id
}
export function owned(s:State, id:string, owner:string) {
  const a = s.attempts[id]
  ensure(a && a.owner === owner,'unknown-attempt')
  return a
}
function clear(s:State, a:Attempt) {
  a.prefix = ''
  if (s.candidates[a.id]) s.candidates[a.id]!.text = ''
}
export function cancel(s:State, id:string, owner:string) {
  const a = owned(s,id,owner)
  if (a.status === 'running' || a.status === 'ready') {
    a.status = 'cancelled'
    clear(s,a)
  }
  return a.status
}
export type End = 'stop' | 'length' | 'interrupted' | 'failed'
export function finish(s:State, id:string, owner:string, suffix:string, end:End, retain:boolean,assembled?:string) {
  const a = owned(s,id,owner)
  if (a.status !== 'running') return a.status
  if (!matches(s.branches[a.branch]!,a)) { clear(s,a); return a.status = 'stale' }
  const text = assembled??a.prefix + suffix
  a.reason = end
  if (!suffix.trim() || text.includes('\0') || text.length > 32000 || end === 'failed' ||
    (end !== 'stop' && !retain)) {
    clear(s,a)
    return a.status = end === 'interrupted' ? 'interrupted' : 'failed'
  }
  if(a.completeTrackers&&assembled)a.trackerRecoveryRaw=suffix
  s.candidates[id] = {attempt:id,text,revision:null}
  return a.status = a.mode === 'impersonate' ? 'draft' : end === 'stop' ? 'ready' : 'partial'
}
export function revisePartial(s:State, id:string, owner:string, text:string) {
  const a = owned(s,id,owner)
  active(s,a)
  ensure(a.status === 'partial' && text.startsWith(a.prefix) && text.trim() && text.length <= 32000 && !text.includes('\0'),'invalid-partial')
  s.candidates[id]!.text = text
  return id
}
export function resume(s:State, id:string, owner:string, next:string, at:number) {
  const a = owned(s,id,owner)
  active(s,a)
  ensure(a.status === 'partial' && !s.attempts[next], 'invalid-partial')
  const {compilation:_previousCompilation,modelPlan:_previousModelPlan,...source}=a
  s.attempts[next] = {...source,id:next,resumedFrom:id,created:at,prefix:s.candidates[id]!.text,status:'running',reason:''}
  return next
}
export function discard(s:State, id:string, owner:string) {
  const a = owned(s,id,owner)
  ensure(['partial','ready','draft'].includes(a.status),'invalid-discard')
  clear(s,a)
  return a.status = 'discarded'
}
export function accept(s:State, id:string, owner:string, partial:boolean, at:number, reduce:Reduce,repaired?:string) {
  const a = owned(s,id,owner)
  const b = active(s,a)
  const candidate = s.candidates[id]
  ensure(candidate && a.status === (partial ? 'partial' : 'ready'), 'invalid-accept')
  const target = a.target ? s.revisions[a.target] : undefined
  const revision = 'a-'+id
  const accepted:Revision={id:revision,story:b.story,parent:a.base,derived:a.target,slot:target?.slot ?? revision,
    role:'assistant',actor:'guide',kind:a.mode,attempt:id,text:candidate.text,at}
  storeTurn(s,accepted,reduce)
  a.status = 'accepted'
  candidate.revision = revision
  if(repaired!==undefined){
    const fix={...accepted,id:'n-'+id,derived:revision,kind:'repair-nexus' as const,attempt:null,text:repaired,automaticRepair:true as const}
    writeTurn(s,b,fix,(_base,key)=>snapshot(key,s.snapshots[revision]!.coins))
    return fix.id
  }
  move(s,b,revision)
  return revision
}
export function select(s:State, g:Guard, id:string) {
  const b = active(s,g)
  const current = s.revisions[b.head]!
  const next = s.revisions[id]
  ensure(next && next.role === 'assistant' && next.slot === current.slot && next.parent === current.parent,'invalid-swipe')
  if (id !== b.head) move(s,b,id)
  return id
}
export function fork(s:State,g:Guard,target:string,id:string,name:string) {
  const b = active(s,g)
  ensure(!s.branches[id] && pathTo(s,b.head).some(r=>r.id === target),'invalid-fork')
  const branch: Branch = {branch:id,story:b.story,source:b.branch,name,fork:target,head:target,epoch:0}
  s.branches[id] = branch
  return branch
}
export function rollback(s:State,g:Guard,target:string,recovery:string) {
  const b = active(s,g)
  ensure(target !== b.head && pathTo(s,b.head).some(r=>r.id === target),'invalid-rollback')
  fork(s,g,b.head,recovery,'Recovery')
  move(s,g,target)
  return recovery
}
export function edit(s:State,g:Guard,target:string,id:string,text:string,at:number,reduce:Reduce) {
  const b = active(s,g)
  const prior = s.revisions[target]
  ensure(prior?.parent,'invalid-edit')
  const dest = target === b.head ? b : fork(s,g,target,'fork-'+id,'Edit')
  writeTurn(s,dest,{...prior,id,derived:target,kind:'edit',attempt:null,text,at},reduce)
  return dest.branch
}
export function repairNexus(s:State,g:Guard,id:string,text:string,at:number) {
  const branch=active(s,g),prior=s.revisions[branch.head]!
  ensure(prior.role==='assistant'&&prior.attempt&&prior.parent,'repair-unavailable')
  const coins=s.snapshots[prior.id]!.coins
  writeTurn(s,branch,{...prior,id,derived:prior.id,kind:'repair-nexus',attempt:null,text,at},(_base,revision)=>snapshot(revision,coins))
  return branch.branch
}
export function inputs(s:State, a:Attempt) {
  active(s,a)
  ensure(a.status === 'running','inactive')
  return { history:pathTo(s,a.base).slice(1), prefix:a.prefix, base:a.base,
    mode:a.prefix ? 'continue' as const : a.mode, actor:a.mode === 'impersonate' ? 'traveler' : 'guide' }
}
