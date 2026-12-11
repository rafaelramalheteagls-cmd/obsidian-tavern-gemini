import {expect,test} from 'vitest'
import type {Message,Mode,ProviderEvent} from '@tavern/core'
import {compileBound,type ContextProjection,type ContextSlot} from '@tavern/prompt-engine'
import {MemoryRepository} from '@tavern/database'
import {Narrative} from './src/index.ts'
import {PresetLibrary} from './src/presets.ts'
import {gatewaySettings} from './src/bound-planner.ts'
import {prepareGeneration} from './src/prepare-generation.ts'
import {generate} from './src/generation.ts'
import {protocolFixture} from '../../test/fixtures/protocols.ts'
import {captureGateway} from '../../test/fixtures/compilation.ts'

const fixture=protocolFixture()
const binding={preset:fixture.preset,revision:fixture.id,order:'fixture',strategy:'native' as const}
const empty={state:'empty',messages:[]} as const
const value=(role:Message['role'],content:string)=>({state:'available',messages:[{role,content}]} as const)
const publicHistory='[OOC: Is the ferry operating?] I look at the mooring. {{setvar::format::INERT}}'
const markers:Record<ContextSlot,ContextProjection>={worldInfoBefore:value('system','NPC_PRIVATE_LORE'),
  worldInfoAfter:empty,personaDescription:value('system','Lía: maps harbors.'),charDescription:value('system','NPC_PRIVATE_CARD'),
  charPersonality:value('system','NPC_PRIVATE_TRAIT'),scenario:value('system','NPC_PRIVATE_CONTEXT'),
  dialogueExamples:value('system','NPC_PRIVATE_EXAMPLE'),chatHistory:value('user',publicHistory)}
const identity={user:'Lía',char:'Íona'}
function prompt(mode:Mode,revision=fixture,prefix='',contextLimit=8192,context=markers){
  return compileBound({revision,binding,mode,identity,markers:context,prefix,contextLimit,output:128,margin:128})
}

test('runs declarations once before O01 and clears tracker declarations across scope changes',()=>{
  for(const mode of ['normal','regenerate','alternative'] as const){
    const result=prompt(mode)
    expect(result.status).toBe('compiled')
    expect(result.messages).toContainEqual({role:'system',content:'Write one ferry scene for Lía.\n<tide>Level: rising</tide>'})
    expect(result.messages).toContainEqual({role:'user',content:publicHistory})
    expect(result.trace.filter(item=>item.reason==='macro-only').map(item=>item.id)).toEqual(['initialize','tracker'])
    expect(result.macroEvents.filter(item=>item.type==='setvar').map(item=>item.effect)).toEqual(['initialize','replace'])
    expect(result.contracts).toEqual(['obs-O01','obs-O02','obs-O04'])
  }
  const disabled={...fixture,orders:fixture.orders.map(order=>({...order,entries:order.entries.map(entry=>
    entry.module==='tracker'?{...entry,enabled:false}:entry)}))}
  const pureOoc='[OOC: I need a short pause.]'
  const result=prompt('normal',disabled,'',8192,{...markers,chatHistory:value('user',pureOoc)})
  expect(result.messages).toContainEqual({role:'user',content:pureOoc})
  expect(JSON.stringify(result.messages)).not.toContain('<tide>')
  expect(result.macroEvents.some(item=>item.module==='tracker')).toBe(false)
  expect(result.trace.find(item=>item.id==='obs-O01')?.expandedTokens).toBeDefined()
})

test('Continue retains incomplete or complete prefixes as opaque text and uses S01 plus the source nudge',()=>{
  for(const prefix of ['Lía opens the', '<tide>Level: ris', '<tide>\nLevel: rising', 'Lía arrives.\n<tide>Level: rising</tide>']){
    const result=prompt('continue',fixture,prefix)
    expect(result.status).toBe('compiled')
    expect(result.messages.slice(-2)).toEqual([{role:'assistant',content:prefix+' '},{role:'system',content:'Resume at the cutoff. Follow S01.'}])
    expect(result.messages.filter(item=>item.content.startsWith(prefix))).toHaveLength(1)
    expect(result.contracts).toContain('obs-S01')
    expect(result.contracts).not.toContain('obs-O01')
    expect(result.continueSeparator).toBe(' ')
  }
  expect(prompt('continue',fixture,'Lía arrives. ').continueSeparator).toBe('')
  const prefill={...fixture,source:{...fixture.source,continue_prefill:true}}
  expect(prompt('continue',prefill,'Lía arrives.').diagnostics).toContainEqual({code:'unsupported-provider-prefill',severity:'blocked'})
  const limited=prompt('normal',fixture,'',250)
  expect(limited.messages).toEqual([])
  expect(limited.expandedTemplateTokens).toBeGreaterThan(0)
  expect(limited.diagnostics).toContainEqual({code:'context-overflow',severity:'blocked'})
})

test('player draft contains X01 and the expanded external prompt while excluding NPC context and output contracts',()=>{
  const result=prompt('impersonate')
  expect(result.status).toBe('compiled')
  expect(result.contracts).toEqual(['obs-X01','protocol/impersonation_prompt'])
  expect(result.messages).toContainEqual({role:'system',content:'Only Lía may speak or act in this draft.'})
  expect(result.messages.at(-1)?.content).toBe('Write only Lía’s voluntary action or spoken words. Leave Íona’s response to the next turn.')
  expect(result.messages).toContainEqual({role:'system',content:'Lía: maps harbors.'})
  expect(JSON.stringify(result.messages)).not.toMatch(/NPC_PRIVATE|<tide>|Write one ferry scene/)
  expect(result.trace.filter(item=>item.reason==='impersonate-context')).toHaveLength(6)
  expect(result.macroEvents.every(item=>item.type==='char'||item.type==='user')).toBe(true)
})

test('commits the selected continuation separator in the new suffix and keeps accepted text intact on cancellation',async()=>{
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>42),presets=new PresetLibrary(repo)
  const branch=app.execute('owner',{op:'create',key:'protocol-story',title:'Synthetic protocol'})
  presets.save('Fixture',fixture);presets.bindSession(branch,branch,binding)
  const initial=app.execute('owner',{op:'begin',key:'seed',guard:app.view(branch).guard,mode:'normal',text:'Start.'})
  app.finish('owner',initial,'The bell','stop')
  app.execute('owner',{op:'accept',key:'publish',attempt:initial})
  const base=app.view(branch).guard
  const mock=captureGateway([])
  mock.generate=async function*(request):AsyncGenerator<ProviderEvent>{
    yield {version:1,id:request.id,seq:1,type:'textDelta',choice:0,text:'sounds.'}
    yield {version:1,id:request.id,seq:2,type:'choiceEnd',choice:0,reason:'stop'}
    yield {version:1,id:request.id,seq:3,type:'completed'}
  }
  async function attempt(key:string,cancel:boolean){
    const artifact=prepareGeneration(app,'owner',{key,guard:base,mode:'continue',text:''},gatewaySettings(mock))
    const id=app.execute('owner',artifact.command)
    const controller=new AbortController()
    const run=await generate(app,mock,'owner',id,controller.signal,async text=>{
      expect(text).toBe(' sounds.')
      if(cancel)controller.abort()
    },true,undefined,artifact.inspection)
    return run.status
  }
  expect(await attempt('cancel',true)).toBe('cancelled')
  expect(app.view(branch).guard).toEqual(base)
  expect(app.view(branch).history.at(-1)?.text).toBe('The bell')
  expect(await attempt('continue',false)).toBe('accepted')
  expect(app.view(branch).history.at(-1)?.text).toBe('The bell sounds.')
  expect(repo.read().revisions[base.head]?.text).toBe('The bell')
})
