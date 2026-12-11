import {projectRoles,type BudgetCategory,type BudgetConfig,type BudgetCost,type BudgetLedger,type Message,type Mode,type TokenEstimator} from '@tavern/core'

export const strictBudget:BudgetConfig={
  policy:{kind:'strict',protect:2,priorities:[]},
  projection:{roles:['system','user','assistant'],system:'allow',consecutive:'allow',normalization:'exact',continuation:'allow'},
  reasoning:0,uncertainty:'estimated'
}
export type BudgetUnit={id:string;category:Exclude<BudgetCost,'overhead'>;optional?:BudgetCategory;group?:string;locked?:boolean;trace?:string}
type Item={message:Message;position:number;unit:BudgetUnit}
type Limits={contextLimit:number;inputCeiling?:number;output:number;maxOutput?:number;margin:number}

export function allocateBudget(messages:readonly Message[],units:readonly BudgetUnit[],counter:TokenEstimator,
  limits:Limits,mode:Mode,config=strictBudget){
  const {policy,projection,reasoning,uncertainty}=config
  const inputLimit=Math.min(limits.inputCeiling??Infinity,limits.contextLimit-limits.output-limits.margin-reasoning)
  const indexed=messages.map((message,position)=>({message,position,unit:units[position]??{id:'message/'+position,category:'modules' as const}}))
  const removed:BudgetLedger['removed']=[]
  const groups=new Map<string,Item[]>()
  for(const entry of indexed){
    if(entry.unit.optional!=='history'||!entry.unit.group)continue
    const group=groups.get(entry.unit.group)??[]
    group.push(entry);groups.set(entry.unit.group,group)
  }
  const protectedGroups=new Set([...groups.keys()].slice(-policy.protect))
  const omitted=new Set<number>()
  const selected=()=>indexed.filter(item=>!omitted.has(item.position))
  function project(items:Item[]){
    const result:{message:Message;index:number[];locked:boolean}[]=[]
    const diagnostics=new Set<string>()
    const transformations:BudgetLedger['transformations']=[]
    let discourse=false
    if(mode==='continue'&&projection.continuation==='block')diagnostics.add('model-continue')
    for(const {message,position,unit} of items){
      const role=projectRoles([message],projection.normalization)[0]!.role
      if(role!==message.role)transformations.push({kind:'system-as-developer',positions:[position]})
      if(!projection.roles.includes(role))diagnostics.add('model-role')
      const instruction=role==='system'||role==='developer'
      if(instruction&&discourse&&projection.system==='leading-only')diagnostics.add('model-intermediate-system')
      if(!instruction)discourse=true
      const prev=result.at(-1)
      if(prev?.message.role===message.role){
        if(projection.consecutive==='block')diagnostics.add('model-consecutive')
        if(projection.consecutive==='merge'){
          if(prev.locked||unit.locked)diagnostics.add('model-protected-role')
          else{
            transformations.push({kind:'join-same-role',positions:[...prev.index,position]})
            prev.message={role:message.role,content:prev.message.content+'\n\n'+message.content};prev.index.push(position)
            continue
          }
        }
      }
      result.push({message,index:[position],locked:!!unit.locked})
    }
    return {result,diagnostics,transformations}
  }
  let projected=project(indexed)
  const input=()=>counter.input(projected.result.map(item=>item.message))
  let total=input()
  const additive=counter.additive&&projection.consecutive!=='merge'
  const priorities=policy.kind==='history-priority'?['history'] as const:policy.kind==='adaptive'?policy.priorities:[]
  const reasons:Record<BudgetCategory,string>={history:'oldest-eligible-turn',lorebook:'optional-lorebook',
    examples:'optional-examples','optional-modules':'optional-module'}
  for(const category of priorities){
    if(total<=inputLimit)break
    const batches=category==='history'?[...groups].filter(([key])=>!protectedGroups.has(key)).map(([,items])=>items):
      indexed.filter(item=>item.unit.optional===category&&!item.unit.locked).map(item=>[item])
    // Work in the declared order. Only the final projection can determine exact estimator and framing costs.
    for(const batch of batches){
      if(total<=inputLimit)break
      for(const {position,message,unit} of batch){
        omitted.add(position)
        const cost=counter.message(message)
        if(additive)total-=cost
        removed.push({id:unit.id,reason:reasons[category],cost,policy:policy.kind,category,...(unit.group?{group:unit.group}:{})})
      }
      if(!additive){projected=project(selected());total=input()}
    }
  }
  if(additive&&omitted.size){projected=project(selected());total=input()}
  const cost:BudgetLedger['costs']={protocol:0,modules:0,character:0,persona:0,lorebook:0,state:0,history:0,overhead:0}
  for(const item of projected.result){
    let remaining=counter.output(item.message.content)
    for(const [index,position] of item.index.entries()){
      const unit=indexed[position]!
      const share=index===item.index.length-1?remaining:Math.min(remaining,counter.output(unit.message.content))
      cost[unit.unit.category]+=share
      remaining-=share
    }
  }
  cost.overhead=total-Object.values(cost).reduce((sum,value)=>sum+value,0)
  const outputReserved=limits.output>0&&limits.output<=(limits.maxOutput??Infinity)&&inputLimit>=0
  const overflow=!outputReserved||total>inputLimit
  const chosen=projected.result.map(item=>item.message)
  const ledger:BudgetLedger={policy:policy.kind,contextLimit:limits.contextLimit,output:limits.output,margin:limits.margin,reasoning,
    input:total,remaining:inputLimit-total,inputLimit,compiled:counter.input(messages),projected:total,counter:counter.id,uncertainty,
    costs:cost,removed,excluded:[],transformations:projected.transformations,overflow,outputReserved}
  const positions=new Map<number,number>()
  projected.result.forEach((item,index)=>{for(const old of item.index)positions.set(old,index)})
  const retained=selected()
  const source=(unit:BudgetUnit)=>({id:unit.id,trace:unit.trace??unit.id,category:unit.category,...(unit.group?{group:unit.group}:{})})
  return {messages:chosen,ledger,positions,diagnostics:[...projected.diagnostics],roles:projectRoles(chosen,projection.normalization).map(item=>item.role),
    projection:{
      ...(chosen.length!==retained.length?{canonical:retained.map(item=>item.message)}:{}),
      canonicalSources:retained.map(item=>[source(item.unit)]),
      projectedSources:projected.result.map(item=>item.index.map(index=>source(indexed[index]!.unit))),
      canonicalCosts:retained.map(item=>counter.message(item.message)),
      projectedCosts:chosen.map(message=>counter.message(message))
    }}
}

export function historyBudgetUnits(messages:readonly Message[],ids:readonly string[]):BudgetUnit[]{
  let current='prelude'
  return messages.map((message,index)=>{
    const id=ids[index]??'history/'+index
    if(message.role==='user')current=id
    // Pre-user openings and the current user block are protected. Never split a user/assistant unit.
    return {id,category:'history',...(current==='prelude'?{}:{optional:'history',group:current}),
      ...(message.role==='user'&&index===messages.length-1?{locked:true}:{})}
  })
}
