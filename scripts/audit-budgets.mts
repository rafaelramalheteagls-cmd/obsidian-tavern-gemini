import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {compileBound,strictBudget,type ContextProjection,type ContextSlot} from '../packages/prompt-engine/src/index.ts'
import type {BudgetPolicy,Message,Mode} from '../packages/core/src/index.ts'
import {modelEstimator} from '../apps/server/src/models.ts'
import {modelDefaults} from '../packages/contracts/src/index.ts'

const path=process.argv[2]
assert(path,'Pass the supplied local Obsidian reference.')
const bytes=readFileSync(path)
const sha256=createHash('sha256').update(bytes).digest('hex')
assert.equal(sha256,'4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
const original=decodeObsidianPreset(bytes,{preset:'reference',revision:'reference-v1',sha256})
const empty={state:'empty',messages:[]} as const
const message=(role:Message['role'],content:string):Message=>({role,content})
const from=(...messages:Message[])=>({state:'available',messages} as const)
const scope=original.orders.map(order=>order.id)
const capacities=[8192,16384,32000,65536,131072]
const outputs=[512,1024,2048,4096,8192]
const lengths=[0,16,96]
const modes:Mode[]=['normal','continue','impersonate']
const policies:BudgetPolicy[]=[
  {kind:'strict',protect:2,priorities:[]},{kind:'history-priority',protect:2,priorities:[]},
  {kind:'adaptive',protect:2,priorities:['lorebook','examples','history','optional-modules']}
]
const rows=[]
const examples=[]
const projections=[]
for(const order of scope)for(const strategy of ['compatibility','native'] as const)
for(const turns of lengths)for(const mode of modes){
  const prior=Array.from({length:turns},(_,index)=>[
    message('user','At dock '+(index+1)+', I check the bell and ask for the next rope. '+
      'I mark the shift on a map kept in the harbor office. '.repeat(4)),
    message('assistant','The quay keeper points at the mooring and describes the approach. '+
      'Water taps the dock and a copper lamp lights the tally board. '.repeat(6))
  ]).flat()
  const history=[...prior,message('user','Where is the mooring?')]
  const markers:Record<ContextSlot,ContextProjection>={worldInfoBefore:from(message('system','Public tide notice.')),
    worldInfoAfter:{state:'unavailable',messages:[]},personaDescription:from(message('system','Lia is a ferry passenger.')),
    charDescription:from(message('system','NPC_CONTEXT_SENTINEL')),charPersonality:empty,scenario:empty,dialogueExamples:empty,
    chatHistory:from(...history)}
  const binding={preset:original.preset,revision:original.id,order,strategy}
  const prefix=mode==='continue'?(strategy==='compatibility'?'Lia sets a hand on the rail.':'Lia sets a hand on the rail'):''
  if(turns===0&&mode==='normal'){
    const variants=[
      {name:'same-role-merge',projection:{...strictBudget.projection,consecutive:'merge' as const}},
      {name:'conservative-overhead',projection:strictBudget.projection,
        estimator:modelEstimator({...modelDefaults(),overhead:'conservative'}).estimator}
    ]
    for(const {name,projection,estimator} of variants){
      const result=compileBound({revision:original,binding,mode,markers,prefix,contextLimit:32000,output:1024,margin:128,
        identity:{user:'Lia',char:'Iona'},budgetConfig:{...strictBudget,projection},...(estimator?{estimator}:{})})
      assert.equal(result.status,'compiled')
      projections.push({order,strategy,name,compiled:result.ledger.compiled,projected:result.ledger.projected,
        overhead:result.ledger.costs.overhead,messages:result.messages.length,transformations:result.ledger.transformations.length})
    }
  }
  for(const policy of policies)for(const capacity of capacities)for(const output of outputs){
    const result=compileBound({revision:original,binding,mode,markers,prefix,contextLimit:capacity,output,margin:128,maxOutput:8192,
      identity:{user:'Lia',char:'Iona'},budgetConfig:{...strictBudget,policy},
      historyIds:history.map((_,index)=>'synthetic-turn-'+String(index+1).padStart(3,'0'))})
    const {ledger}=result
    const blocked=result.diagnostics.filter(item=>item.severity==='blocked').map(item=>item.code)
    assert(blocked.every(code=>code==='context-overflow'))
    const row={order,strategy,turns,mode,policy:policy.kind,capacity,output,compiled:ledger.compiled,input:ledger.input,
      overhead:ledger.costs.overhead,mandatory:ledger.costs.protocol,remaining:ledger.remaining,removed:ledger.removed.length,
      blocked:!!blocked.length,rawTemplate:result.rawTemplateTokens,expandedTemplate:result.expandedTemplateTokens}
    if(order===scope[0]&&turns===96&&capacity===32000&&output===1024&&mode==='normal'){
      examples.push({...row,removedIds:ledger.removed.map(item=>item.id),costs:ledger.costs})
    }
    rows.push(row)
  }
}
const totals=Object.fromEntries(policies.map(policy=>{
  const relevant=rows.filter(row=>row.policy===policy.kind)
  return [policy.kind,{checked:relevant.length,blocked:relevant.filter(row=>row.blocked).length}]
}))
const columns=Object.keys(rows[0]!)
console.log(JSON.stringify({version:1,sha256,scope,capacities,outputs,lengths,modes,totals,columns,
  rows:rows.map(row=>Object.values(row)),examples,projections},null,0))
