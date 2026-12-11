import {expect,test} from 'vitest'
import {fallback,type Message,type BudgetConfig} from '../core/src/index.ts'
import {allocateBudget,historyBudgetUnits,strictBudget,type BudgetUnit} from './src/budget.ts'

const message=(role:Message['role'],content:string):Message=>({role,content})
const history=[message('user','Old question '.repeat(20)),message('assistant','Old answer '.repeat(20)),
  message('user','Recent question'),message('assistant','Recent answer'),message('user','Current turn')]
const turns=historyBudgetUnits(history,['old-user','old-assistant','recent-user','recent-assistant','current'])
const mandatory={id:'O01',category:'protocol'} as const
const instruction=message('system','Required instructions')
const capacity={contextLimit:350,margin:128,output:128}
const configure=(options:Partial<BudgetConfig>):BudgetConfig=>({...strictBudget,...options})

test('computes exact boundaries using the final projected input, all reservations and message overhead',()=>{
  const used=fallback.input([instruction])
  const limit=used+128+128+64
  const request={...capacity,contextLimit:limit}
  const result=allocateBudget([instruction],[mandatory],fallback,request,'normal',configure({reasoning:64}))
  expect(result.ledger).toMatchObject({input:used,remaining:0,overflow:false,reasoning:64,outputReserved:true})
  expect(Object.values(result.ledger.costs).reduce((sum,cost)=>sum+cost,0)).toBe(used)
  expect(allocateBudget([instruction],[mandatory],fallback,{...request,contextLimit:limit-1},'normal',configure({reasoning:64})).ledger.overflow).toBe(true)
  expect(allocateBudget([instruction],[mandatory],fallback,{...request,inputCeiling:used-1},'normal',configure({reasoning:64})).ledger.overflow).toBe(true)
})
test('removes whole oldest turns only when explicitly configured and retains the prefix and mandatory protocol',()=>{
  const prefix=message('assistant','The lantern was still')
  const input=[instruction,...history,prefix]
  const units:BudgetUnit[]=[mandatory,...turns,{id:'locked-prefix',category:'history',locked:true}]
  const strict=allocateBudget(input,units,fallback,capacity,'continue')
  expect(strict.ledger.overflow).toBe(true)
  expect(strict.ledger.removed).toEqual([])
  const config=configure({policy:{kind:'history-priority',protect:2,priorities:[]}})
  const result=allocateBudget(input,units,fallback,capacity,'continue',config)
  expect(result.ledger.overflow).toBe(false)
  expect(result.ledger.removed.map(item=>item.id)).toEqual(['old-user','old-assistant'])
  expect(result.messages).toEqual([instruction,...history.slice(2),prefix])
  expect(allocateBudget(input,units,fallback,capacity,'continue',config)).toEqual(result)
  expect(input).toHaveLength(7)
})
test('uses Adaptive category priority and respects the protected history minimum',()=>{
  const lore=message('system','Optional acquired map '.repeat(14))
  const examples=message('system','Optional example '.repeat(11))
  const input=[instruction,lore,examples,...history]
  const units:BudgetUnit[]=[mandatory,{id:'lore',category:'lorebook',optional:'lorebook'},
    {id:'examples',category:'character',optional:'examples'},...turns]
  const config=configure({policy:{kind:'adaptive',protect:3,priorities:['examples','lorebook','history']}})
  const result=allocateBudget(input,units,fallback,capacity,'normal',config)
  expect(result.ledger.removed.map(item=>item.id)).toEqual(['examples','lore'])
  expect(result.ledger.overflow).toBe(true)
  expect(result.messages[0]).toEqual(instruction)
  expect(result.messages.at(-1)).toEqual(history.at(-1))
})
test('joins only explicitly permitted same-role messages and records the authoritative role normalization',()=>{
  const input=[instruction,message('system','Also required'),...history.slice(-1)]
  const units=[mandatory,mandatory,turns.at(-1)!]
  const projection={...strictBudget.projection,roles:['developer','user','assistant'] as const}
  const config=configure({projection:{...projection,roles:[...projection.roles],normalization:'system-as-developer',consecutive:'merge'}})
  const result=allocateBudget(input,units,fallback,capacity,'normal',config)
  expect(result.roles).toEqual(['developer','user'])
  expect(result.messages[0]?.content).toBe('Required instructions\n\nAlso required')
  expect(result.ledger.compiled).toBeGreaterThan(result.ledger.projected)
  expect(result.ledger.transformations.map(value=>value.kind)).toEqual(['system-as-developer','system-as-developer','join-same-role'])
  expect(allocateBudget([input[2]!,input[2]!],[turns.at(-1)!,turns.at(-1)!],fallback,capacity,'normal',config).diagnostics)
    .toContain('model-protected-role')
})
test('blocks unsupported role, intermediate instruction, consecutive policy and Continue without rewriting',()=>{
  const config=configure({projection:{...strictBudget.projection,system:'leading-only',roles:['system','user'],consecutive:'block',continuation:'block'}})
  const input=[message('user','Old'),instruction,instruction,message('assistant','Locked')]
  const result=allocateBudget(input,[turns[0]!,mandatory,mandatory,turns[1]!],fallback,capacity,'continue',config)
  expect(result.messages).toEqual(input)
  expect(result.diagnostics).toEqual(['model-continue','model-intermediate-system','model-consecutive','model-role'])
})
