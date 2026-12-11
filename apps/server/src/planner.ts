import { fallback,type EffectiveModel,type ModelPlanProvenance } from '@tavern/core'
import { project } from '@tavern/character-engine'
import { activate } from '@tavern/lore-engine'
import { allocateBudget,compile,historyBudgetUnits,type Block,type BudgetUnit } from '@tavern/prompt-engine'
import {boundPlan,modelArtifact,type PlanSettings} from './bound-planner.ts'
import { hash, type Narrative } from './index.ts'

export function plan(context:ReturnType<Narrative['context']>, contextLimit=8192,output=512,estimator=fallback,settings?:PlanSettings) {
  settings=settings?.resolve?.(context)??settings
  if(context.configuration?.preset)return boundPlan(context,settings??{contextLimit,output,estimator,generation:{}})
  const actors:Record<string,string> = project(context.actor)
  const custom=context.character
  if(custom){
    actors.char=custom.fields.name
    actors.character=''
    if(context.actor==='guide') actors.speaker=custom.fields.name
    actors.version=custom.id+'/'+actors.version!
  }
  const persona=context.persona
  if(persona!==undefined){
    actors.user=persona?.revision.fields.name??'the user'
    actors.persona=persona?.revision.fields.description??''
    if(context.actor==='traveler')actors.speaker=actors.user!
    actors.version=actors.version!.replace(/traveler-1$/,persona?.revision.id??'no-persona')
  }
  const lore = custom?[]:activate(context.history.map(r=>r.text))
  const values:Record<string,string> = { ...actors, coins:String(context.coins) }
  const modules:Block[] = [
    {id:'identity',template:persona===null?'Write as {{speaker}}. {{char}}: {{character}}':'Write as {{speaker}}. {{char}}: {{character}} {{user}}: {{persona}}',role:'system',place:'before',required:true},
    {id:'world',template:'Purse before this turn: {{coins}} coins.',role:'system',place:'before',required:true},
    {id:'voice',template:'Keep the scene grounded in the river valley.',role:'system',place:'depth',depth:1,order:20,priority:20},
    {id:'continue',template:'Continue the final reply without repeating it.',role:'system',place:'tail',modes:['continue'],required:true},
    {id:'draft',template:'Draft a message for {{user}}.',role:'system',place:'tail',modes:['impersonate'],required:true}
  ]
  if(custom){
    const fields=custom.fields
    // Only named prompt fields may cross this boundary. JSON metadata and notes stay local.
    const blocks=[
      {field:'description',role:'system',place:'before',priority:60},
      {field:'personality',role:'system',place:'before',priority:55},
      {field:'scenario',role:'system',place:'before',priority:50},
      {field:'systemPrompt',role:'system',place:'before',priority:65},
      {field:'exampleDialogue',role:'system',place:'before',priority:35},
      {field:'firstMessage',role:'assistant',place:'before',priority:30},
      {field:'postHistoryInstructions',role:'system',place:'tail',priority:65}
    ] as const
    for(const [index,block] of blocks.entries()){
      const content=fields[block.field]
      if(custom.source&&(block.field==='systemPrompt'||block.field==='postHistoryInstructions'))continue
      if(!content.trim()||(block.field==='firstMessage'&&context.configuration&&context.configuration.opening.kind!=='original'))continue
      const id='card/'+block.field,key='card'+String.fromCharCode(97+index)
      values[key]=content
      modules.push({id,template:'{{'+key+'}}',role:block.role,place:block.place,priority:block.priority})
    }
    modules.splice(modules.findIndex(module=>module.id==='voice'),1)
  }
  const opening=context.configuration?.opening
  if(opening&&'text' in opening){
    values.sessionopening=opening.text
    modules.push({id:'session/opening',template:'{{sessionopening}}',role:'assistant',place:'before',priority:30})
  }
  if(persona){
    // Local notes, tags, and avatar references are outside the model projection.
    for(const field of ['background','appearance','personality'] as const){
      const content=persona.revision.fields[field]
      if(!content.trim())continue
      const key='persona'+field
      values[key]=content
      modules.push({id:'persona/'+field,template:'{{'+key+'}}',role:'system',place:'before',priority:45})
    }
  }
  for (const entry of lore) {
    values.lore = entry.text
    modules.push({id:'lore/'+entry.id,template:'{{lore}}',role:'system',place:'before',priority:40,enabled:entry.reason==='included'})
  }
  context.memories.slice(-32).forEach((m,index)=>{
    const key = 'memory'+String.fromCharCode(97+Math.floor(index/26),97+index%26)
    values[key] = m.text
    modules.push({id:'memory/'+m.id,template:'{{'+key+'}}',role:'system',place:'before',priority:30})
  })
  const specialized=!!(settings?.effective||settings?.budgetConfig||settings?.problems?.length)
  const actual=specialized?settings!:undefined
  const result = compile({modules,order:modules.map(m=>m.id),values,history:context.history,mode:context.mode,
    prefix:context.prefix,contextLimit:actual?.contextLimit??contextLimit,output:actual?.output??output,
    estimator:actual?.estimator??estimator,margin:actual?.margin??128,retainAll:specialized})
  if(actual){
    const historyUnits=historyBudgetUnits(context.history.map(row=>({role:row.role,content:row.text})),context.history.map(row=>'turn/'+row.id))
    const rows=new Map(historyUnits.map(row=>[row.id,row]))
    const units:BudgetUnit[]=result.trace.filter(row=>row.position!==null).sort((a,b)=>a.position!-b.position!).map(row=>{
      const id=row.id
      if(id==='locked-prefix')return {id,category:'history',locked:true}
      if(id==='identity')return {id,category:'character'}
      if(id==='world'||id.startsWith('memory/'))return {id,category:'state'}
      if(id.startsWith('lore/'))return {id,category:'lorebook',optional:'lorebook'}
      if(id.startsWith('persona/'))return {id,category:'persona'}
      if(id.startsWith('card/')||id==='session/opening')return {id,category:'character',
        ...(id==='card/exampleDialogue'?{optional:'examples'}:{})}
      return rows.get(id)??(id==='continue'||id==='draft'?{id,category:'protocol'}:{id,category:'modules',optional:'optional-modules'})
    })
    const allocation=allocateBudget(result.messages,units,actual.estimator,{...result.budget,
      ...(actual.maxOutput===undefined?{}:{maxOutput:actual.maxOutput}),...(actual.inputCeiling===undefined?{}:{inputCeiling:actual.inputCeiling})},
      context.mode,actual.budgetConfig)
    allocation.ledger.excluded=result.trace.filter(row=>row.position===null)
      .map(({id,reason,cost})=>({id,reason,cost}))
    const diagnostics=[...allocation.diagnostics,...(actual.problems??[]),...(allocation.ledger.overflow?['context-overflow']:[]),
      ...(allocation.messages.length>2048||allocation.messages.some(item=>item.content.length>32000)?['message-limit']:[])]
      .map(code=>({code,severity:'blocked' as const}))
    for(const row of result.trace)if(row.position!==null){
      const projected=allocation.positions.get(row.position)
      row.position=projected??null
      if(projected===undefined)row.reason='budget'
    }
    const messages=diagnostics.length?[]:allocation.messages
    const digest=hash(['model-3.6',actors.version,context.guard,context.base,context.configuration?.id,context.mode,
      actual.generation,actual.effective,messages,allocation.ledger,allocation.roles,diagnostics])
    return {...result,messages,assets:actors.version,lore:lore.map(({id,reason})=>({id,reason})),
      ledger:allocation.ledger,projectedRoles:diagnostics.length?[]:allocation.roles,
      ...(diagnostics.length?{}:{projection:allocation.projection}),
      budget:{...result.budget,input:allocation.ledger.input},digest,status:diagnostics.length?'blocked' as const:'compiled' as const,
      diagnostics,dispatchEligible:!diagnostics.length,policy:'model-3.6',
      ...modelArtifact(actual,allocation.ledger,digest,context.configuration?.id??'')}
  }
  return {...result,policy:'native-1',assets:actors.version,lore:lore.map(({id,reason})=>({id,reason})),
    effectiveModel:undefined as EffectiveModel|undefined,modelPlan:undefined as ModelPlanProvenance|undefined,
    digest:hash(['native-1',actors.version,context.guard,result,...(context.configuration?[context.configuration.id]:[])])}
}


export type PromptPlan=ReturnType<typeof plan>


export function isBoundPlan(value:PromptPlan):value is ReturnType<typeof boundPlan>{
  return 'binding' in value
}
