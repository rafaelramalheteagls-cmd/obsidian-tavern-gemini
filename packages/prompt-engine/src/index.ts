import { ensure, fallback, type TokenEstimator, type Mode, type Message, type Revision } from '@tavern/core'

export type Block = {
  id:string; template:string; role:Message['role']; place:'before'|'depth'|'tail'
  required?:boolean; priority?:number; order?:number; depth?:number; modes?:Mode[]; enabled?:boolean
}
export type Request = {
  estimator?:TokenEstimator; modules:readonly Block[]; order:readonly string[]; values:Readonly<Record<string,string>>
  history:readonly Revision[]; mode:Mode; prefix:string; contextLimit:number; output:number; margin:number
  retainAll?:boolean
}
type Unit = Message & {id:string; place:Block['place']|'history'; index:number; depth:number; order:number; priority:number; required:boolean}
type Trace = {id:string; reason:string; cost:number; position:number|null; depth:number|null}

export function expand(template:string, values:Request['values']) {
  ensure(template.length <= 4096,'template-limit')
  let count = 0
  const pattern = /\{\{([a-z]+)\}\}/g
  ensure(!/[{}]/.test(template.replace(pattern,'')),'unsupported-macro')
  const output = template.replace(pattern,(_,key:string)=>{
    ensure(++count <= 64 && Object.hasOwn(values,key),'unsupported-macro')
    return values[key]!
  })
  ensure(output.length <= 8192,'template-limit')
  return output
}
export function compile(r:Request) {
  ensure([r.contextLimit,r.output,r.margin].every(n=>Number.isSafeInteger(n) && n>=0) && r.output>0,'invalid-budget')
  const counter=r.estimator??fallback
  const remaining = r.contextLimit-r.output-r.margin
  const definitions = new Map(r.modules.map(m=>[m.id,m]))
  ensure(definitions.size === r.modules.length && definitions.size <= 128 &&
    r.order.length === definitions.size && new Set(r.order).size === definitions.size,'invalid-order')
  const trace = new Map<string,Trace>()
  const units: Unit[] = []
  function add(u:Unit) {
    ensure(!trace.has(u.id),'duplicate-block')
    trace.set(u.id,{id:u.id,cost:counter.message(u),reason:'included',position:null,depth:u.place==='depth'?u.depth:null})
    units.push(u)
  }
  r.order.forEach((id,index)=>{
    const m = definitions.get(id)
    ensure(m,'missing-module')
    const reason = m.enabled === false ? 'disabled' : m.modes?.length && !m.modes.includes(r.mode) ? 'mode' : ''
    if (reason) {
      trace.set(id,{id,reason,cost:0,position:null,depth:null})
      return
    }
    ensure(Number.isSafeInteger(m.depth ?? 0) && (m.depth ?? 0)>=0,'invalid-depth')
    add({id,role:m.role,content:expand(m.template,r.values),index,place:m.place,
      required:m.required ?? false,priority:m.priority ?? 0,order:m.order ?? 100,depth:m.depth ?? 0})
  })
  r.history.forEach((m,index)=>add({id:'turn/'+m.id,role:m.role,content:m.text,index,place:'history',
    required:index === r.history.length-1,priority:50,order:0,depth:0}))
  if (r.prefix) add({id:'locked-prefix',role:'assistant',content:r.prefix,place:'history',index:r.history.length,
    required:true,priority:100,depth:0,order:0})

  let cost = counter.input(units)
  const omitted = new Set<string>()
  const optional = units.filter(u=>!u.required).sort((a,b)=>a.priority-b.priority || a.index-b.index)
  for (const unit of optional) {
    if (r.retainAll||cost<=remaining) break
    omitted.add(unit.id)
    trace.get(unit.id)!.reason = 'budget'
    // Only the built-in estimator guarantees additive per-message costs.
    cost = counter===fallback ? cost-trace.get(unit.id)!.cost : counter.input(units.filter(x=>!omitted.has(x.id)))
  }
  ensure(r.retainAll||cost<=remaining,'context-overflow')
  const group = (place:Unit['place'])=>units.filter(u=>u.place===place && !omitted.has(u.id))
  const history = group('history')
  const injections = group('depth').sort((a,b)=>a.order-b.order || a.index-b.index)
  const ordered = group('before')
  for (let i=0;i<=history.length;i++) {
    for (const u of injections) {
      if (Math.max(0,history.length-u.depth) !== i) continue
      if (u.depth>history.length) trace.get(u.id)!.reason='clamped'
      ordered.push(u)
    }
    if (history[i]) ordered.push(history[i]!)
  }
  ordered.push(...group('tail'))
  const messages = ordered.map(({id,role,content},position)=>{
    trace.get(id)!.position = position
    return {role,content}
  })
  ensure(counter.input(messages) === cost,'ledger-mismatch')
  return {messages,trace:[...trace.values()],mode:r.mode,
    budget:{input:cost,contextLimit:r.contextLimit,output:r.output,margin:r.margin,counter:counter.id}}
}


export {resolvePresetPlan} from './preset-plan.ts'
export {ompContract,sameOmpShape} from './omp-contract.ts'
export {allocateBudget,historyBudgetUnits,strictBudget,type BudgetUnit} from './budget.ts'


export {compileBound,contextSlots} from './bound.ts'
export type {BoundResult,BoundTrace,BoundDiagnostic,ContextProjection,ContextSlot} from './bound.ts'
