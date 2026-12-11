import { expect, test } from 'vitest'
import { compile, expand, type Request } from '@tavern/prompt-engine'
import { activate } from '@tavern/lore-engine'
import { MemoryRepository } from '@tavern/database'
import { Narrative } from './src/index.ts'
import { plan } from './src/planner.ts'

const fixture:Request = {mode:'normal',history:[],values:{user:'{{char}}'},prefix:'U',contextLimit:1000,output:10,margin:0,
  modules:[
    {id:'A',role:'system',place:'before',template:'{{user}}',modes:[],required:true},
    {id:'B',role:'user',place:'depth',depth:1,order:5,template:'B'},
    {id:'C',role:'assistant',place:'depth',depth:1,order:5,template:'C'},
    {id:'D',role:'system',place:'depth',depth:1,order:1,template:'D'},
    {id:'E',role:'system',place:'depth',depth:0,template:'E'},
    {id:'off',role:'system',place:'before',template:'{{bad}}',enabled:false},
    {id:'only',role:'system',place:'tail',template:'x',modes:['continue']}
  ],order:['off','A','C','B','D','only','E']}
test('T05 order, role ties, zero/one depth, opaque interpolation and mode',()=>{
  const result = compile(fixture)
  expect(result.messages.map(m=>m.content)).toEqual(['{{char}}','D','C','B','U','E'])
  expect(result.trace.map(t=>t.reason)).toContain('disabled')
  expect(compile({...fixture,mode:'continue'}).messages.at(-1)?.content).toBe('x')
  expect(()=>expand('{{unknown}}',{})).toThrow('unsupported-macro')
  expect(()=>compile({...fixture,order:[]})).toThrow('invalid-order')
  expect(()=>compile({...fixture,order:fixture.order.map(()=> 'A')})).toThrow('invalid-order')
})
test('T05 exact fit, optional removal, one over mandatory fails before dispatch',()=>{
  const minimal = {...fixture,modules:fixture.modules.slice(0,1),order:['A']}
  const exact = compile(minimal).budget.input + 10
  expect(compile({...fixture,contextLimit:exact}).messages).toEqual(compile(minimal).messages)
  expect(()=>compile({...minimal,contextLimit:exact-1})).toThrow('context-overflow')
  expect(activate(['lantern'],undefined,1)[0]?.reason).toBe('lore-budget')
  expect(activate(['lantern',...Array<string>(6).fill('x')])[0]?.reason).toBe('no-match')
})
test('T05 T11 stable authorized projections exclude sibling lore, rejected text and private memory',()=>{
  const app = new Narrative(new MemoryRepository(),()=>1,true)
  const branch = app.execute('s',{key:'create',op:'create',title:'Passage'})
  const guard = ()=>app.view(branch).guard
  const id = app.execute('s',{key:'first',op:'begin',mode:'normal',text:'hello {{char}}',guard:guard()})
  app.finish('s',id,'lantern SIBLING','stop')
  const a = app.execute('s',{op:'accept',attempt:id,key:'accept'})
  app.evidence(branch+':'+guard().epoch,'PRIVATE','traveler',[a])
  const run = (mode:'regenerate'|'normal'|'impersonate') => app.context('s',app.execute('s',{key:mode,op:'begin',mode,text:'',guard:guard()}))
  const input = run('regenerate')
  const first = plan(input)
  expect(first).toEqual(plan(input))
  expect(first.lore[0]?.reason).toBe('no-match')
  expect(JSON.stringify(first.messages)).not.toMatch(/SIBLING|PRIVATE/)
  const regular = plan(run('normal'))
  expect(regular.lore[0]?.reason).toBe('included')
  expect(JSON.stringify(regular.messages)).not.toContain('PRIVATE')
  expect(JSON.stringify(plan(run('impersonate')).messages)).toContain('PRIVATE')
})
