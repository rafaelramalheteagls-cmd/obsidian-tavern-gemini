import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import type {Mode,Message,PresetBinding,PresetRevision} from '../packages/core/src/index.ts'
import {MemoryRepository} from '../packages/database/src/index.ts'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {compileBound,resolvePresetPlan,type ContextProjection,type ContextSlot} from '../packages/prompt-engine/src/index.ts'
import {Narrative,hash} from '../apps/server/src/index.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {gatewaySettings} from '../apps/server/src/bound-planner.ts'
import {prepareGeneration} from '../apps/server/src/prepare-generation.ts'
import {generate} from '../apps/server/src/generation.ts'
import {isBoundPlan} from '../apps/server/src/planner.ts'
import {captureGateway} from '../test/fixtures/compilation.ts'
import {protocolFixture} from '../test/fixtures/protocols.ts'

const path=process.argv[2]
assert(path,'Pass the supplied reference JSON.')
const bytes=readFileSync(path)
const sha256=createHash('sha256').update(bytes).digest('hex')
const original=decodeObsidianPreset(bytes,{preset:'reference',revision:'reference-v1',sha256})
const none={state:'empty',messages:[]} as const
const from=(role:Message['role'],content:string)=>({state:'available',messages:[{role,content}]} as const)
const markers:Record<ContextSlot,ContextProjection>={worldInfoBefore:from('system','Public tide notice.'),
  worldInfoAfter:{state:'unavailable',messages:[]},personaDescription:from('system','Lia is a ferry passenger.'),
  charDescription:from('system','NPC_CONTEXT_SENTINEL'),charPersonality:none,scenario:none,dialogueExamples:none,
  chatHistory:from('user','Where is the mooring?')}
const identity={user:'Lia',char:'Iona'}
const modes:[Mode,boolean][]=[['normal',false],['regenerate',false],['alternative',false],['normal',true],['continue',false],['impersonate',false]]
const budgets=[[8192,512],[8192,1024],[32000,1024],[32000,8192]] as const
const prefix='Lia sets a hand on the rail.'
function compile(revision:PresetRevision,binding:PresetBinding,mode:Mode,group:boolean,contextLimit:number,output:number,context=markers,continuationPrefix=prefix){
  return compileBound({revision,binding,mode,group,markers:context,identity,prefix:mode==='continue'?continuationPrefix:'',
    contextLimit,output,margin:128,maxOutput:8192})
}
const scopes=original.orders.map(order=>({
  scope:order.id,variants:(['compatibility','native'] as const).map(strategy=>{
    const binding={preset:original.preset,revision:original.id,order:order.id,strategy}
    return {strategy,modes:modes.map(([mode,group])=>{
      const selected=resolvePresetPlan(original,binding,mode,group)
      const probe=compile(original,binding,mode,group,32000,1024)
      assert(probe.status==='compiled',JSON.stringify(probe.diagnostics))
      const requested=budgets.map(([limit,output])=>{
        const result=compile(original,binding,mode,group,limit,output)
        assert(result.diagnostics.every(item=>item.severity!=='blocked'||item.code==='context-overflow'))
        return {budget:result.budget,status:result.status,dispatchEligible:result.status==='compiled',
          fingerprint:hash([binding,result.mode,result.trigger,result.budget,result.messages,result.trace,result.macroEvents,result.contracts]),
          diagnostics:result.diagnostics}
      })
      if(mode==='impersonate'){
        assert.equal(selected.ordered.length,11)
        assert.deepEqual(probe.contracts,['obs-X01','protocol/impersonation_prompt'])
        assert(!probe.messages.some(item=>item.content.includes('NPC_CONTEXT_SENTINEL')||item.content.includes('Public tide notice.')))
        assert(probe.messages.at(-1)?.content.includes('Lia')&&probe.messages.at(-1)?.content.includes('Iona'))
        assert(probe.macroEvents.every(item=>!['setvar','getvar'].includes(item.type)))
      }
      if(mode==='continue'){
        assert(probe.contracts.includes('obs-S01')&&!probe.contracts.includes('obs-O01'))
        assert.equal(probe.messages.filter(item=>item.content===prefix+' ').length,1)
      }
      const effects=Object.fromEntries([...new Set(probe.macroEvents.map(item=>item.effect))].map(effect=>
        [effect,probe.macroEvents.filter(item=>item.effect===effect).length]))
      const traced=['obs-profile-reset','obs-S00','obs-T01','obs-T02',...probe.contracts]
      const evaluationAndPlacement=probe.trace.filter(line=>traced.includes(line.id)).map(
        ({id,definitionIndex,sourceIndex,evaluationIndex,rawTokens,expandedTokens,placement,sourceRole,effectiveRole,depth,injectionOrder,positions,reason})=>
          ({id,definitionIndex,sourceIndex,evaluationIndex,rawTokens,expandedTokens,placement,sourceRole,effectiveRole,depth,injectionOrder,positions,reason}))
      const eventSample=traced.flatMap(id=>probe.macroEvents.filter(event=>event.module===id).slice(0,2))
      return {mode,group,trigger:probe.trigger,active:selected.ordered.map(item=>item.id),
        evaluationAndPlacement,eventSample,
        contracts:probe.contracts,macroOnly:probe.trace.filter(item=>item.reason==='macro-only').map(item=>item.id),
        macroOperations:probe.macroEvents.length,effects,rawTemplateTokens:probe.rawTemplateTokens,expandedTemplateTokens:probe.expandedTemplateTokens,
        messageCount:probe.messages.length,unresolvedSyntax:[],budgetCases:requested,
        ...(mode==='impersonate'?{selectedProjection:probe.trace.filter(line=>selected.ordered.some(module=>module.id===line.id))
          .map(({id,reason,source,effectiveRole,positions})=>({id,reason,source,effectiveRole,positions}))}:{})}
    })}
  })
}))
const changes=new Set(['obs-R01','obs-R02','obs-P05','obs-P06','obs-W-opening','obs-W-both',
  '9b137ab9-2a64-5288-8448-78d0cfe9777b','802632fd-e285-5a1a-b68d-1e49efe0be39'])
function overrides(world:boolean){
  const revised={...original,orders:original.orders.map(order=>({...order,entries:order.entries.map(entry=>
    entry.module==='obs-T01'?{...entry,enabled:world}:changes.has(entry.module)?{...entry,enabled:true}:entry)}))}
  const binding={preset:revised.preset,revision:revised.id,order:'100000',strategy:'native' as const}
  const result=compile(revised,binding,'normal',false,32000,1024)
  assert.equal(result.status,'compiled')
  const contract=result.messages[result.trace.find(line=>line.id==='obs-O01')!.position!]!.content
  const opening=contract.includes('<obs_world>'),ending=contract.includes('<obs_world_end>')
  assert.equal(opening,world);assert.equal(ending,world)
  const decisions=result.trace.filter(line=>line.reason==='conflict').map(({id,reason,rule})=>({id,reason,rule}))
  assert(decisions.some(line=>line.id==='obs-R02'&&line.rule==='adaptive-over-lean'))
  assert(decisions.some(line=>line.id==='obs-P06'&&line.rule==='obs-P05-over-balanced'))
  assert(decisions.some(line=>line.id==='802632fd-e285-5a1a-b68d-1e49efe0be39'&&line.rule==='shortest-length'))
  assert(decisions.some(line=>line.id==='obs-W-opening'&&line.rule===(world?'opening-and-end-over-opening':'world-state-required')))
  return {world,opening,ending,decisions}
}
const vocab=[...original.modules.map(module=>module.template??''),String(original.source.impersonation_prompt),
  String(original.source.continue_nudge_prompt)].join('\n')
const matches=[...vocab.matchAll(/\{\{([a-z]+)(?=::|\}\})/gi)]
const vocabulary=Object.fromEntries([...new Set(matches.map(match=>match[1]!.toLowerCase()))].sort().map(kind=>
  [kind,matches.filter(match=>match[1]!.toLowerCase()===kind).length]))
assert.equal(Object.keys(vocabulary).join(','),'char,getvar,setvar,trim,user')
assert(!/\{\{[^{}]*\{\{/u.test(vocab))
const literal=protocolFixture()
const binding={preset:literal.preset,revision:literal.id,order:'fixture',strategy:'native' as const}
const examples=modes.filter(([mode,group])=>!group&&['normal','continue','impersonate'].includes(mode)).map(([mode])=>
  compile(literal,binding,mode,false,8192,512))
const repo=new MemoryRepository(),app=new Narrative(repo,()=>42),library=new PresetLibrary(repo,()=> 'synthetic-config',()=>42)
const branch=app.execute('owner',{op:'create',key:'fixture',title:'Synthetic ferry'})
library.save('Synthetic protocols',literal)
library.bindSession(branch,branch,binding)
const calls:{content:readonly Message[]}[]=[]
const gateway=captureGateway(calls)
const request=prepareGeneration(app,'owner',{key:'reviewed',guard:app.view(branch).guard,mode:'normal',text:'Where is the mooring?'},gatewaySettings(gateway))
assert(isBoundPlan(request.inspection)&&request.inspection.dispatchEligible)
const id=app.execute('owner',request.command)
const run=await generate(app,gateway,'owner',id,new AbortController().signal,async()=>{},true,undefined,request.inspection)
assert('compiled' in run&&run.status==='accepted')
assert.deepEqual(calls[0]?.content,request.inspection.messages)
assert.equal(request.inspection.digest,run.compiled.digest)

const continueCases=[
  ['interrupted narrative','Lia reaches for the'],
  ['partial field','<tide>Level: ris'],
  ['open tracker','<tide>\nLevel: rising'],
  ['completed-looking output','Lia arrives.\n<tide>Level: rising</tide>']
].map(([state,locked])=>{
  const plan=compile(literal,binding,'continue',false,8192,512,markers,locked)
  assert.equal(plan.messages.at(-2)?.content,locked+' ')
  return {state,locked,messages:plan.messages,contracts:plan.contracts,structuralClassification:'deferred'}
})
console.log(JSON.stringify({
  reference:{sha256,vocabulary,definitions:original.modules.length,scopes,conflictProbes:[overrides(true),overrides(false)],dispatches:0},
  expandedSyntheticExamples:examples,continueCases,
  equivalence:{previewFingerprint:request.inspection.digest,dispatchFingerprint:run.compiled.digest,
    previewMessagesHash:hash(request.inspection.messages),dispatchMessagesHash:hash(calls[0]?.content),mockDispatches:calls.length}
},null,2))
