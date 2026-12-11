import { ensure, matches, pathTo, type Memory, type State } from '@tavern/core'

export function retrieve(s: State, base: string, actor: string) {
  const allowed = new Set(pathTo(s,base).map(r => r.id))
  return Object.values(s.memories).filter(m =>
    m.version === 1 && m.sources.length > 0 && m.sources.every(id => allowed.has(id)) &&
    (m.audience === '*' || m.audience === actor))
    .sort((a,b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1)
}

export function publishEvidence(s: State, jobId: string, evidence: Omit<Memory,'id'|'version'>) {
  const job = s.jobs[jobId]
  ensure(job, 'unknown-job')
  if (job.status !== 'pending') return job.status
  const b = s.branches[job.branch]
  if (!b || !matches(b,job)) return job.status = 'stale'
  const path = new Set(pathTo(s,job.head).map(r => r.id))
  ensure(evidence.sources.includes(job.source) && evidence.sources.every(id => path.has(id)), 'invalid-evidence')
  ensure(evidence.text.trim() && evidence.text.length <= 2048, 'invalid-evidence')
  s.memories[job.id] = { ...evidence, id:job.id, version:1 }
  return job.status = 'published'
}
