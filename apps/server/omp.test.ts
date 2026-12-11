import {expect,test} from 'vitest'
import {MemoryRepository} from '@tavern/database'
import {parseOmp,ompSchemas,rewrapNexusContinuity,type Gateway,type ProviderEvent} from '@tavern/core'
import {reviewOmpPreset} from '../../test/fixtures/omp-reference.ts'
import {closing,completeOmp,fixtureRecord,fullNexus,loomContract,opening,prose} from '../../test/fixtures/omp.ts'
import {Narrative} from './src/index.ts'
import {PresetLibrary} from './src/presets.ts'
import {gatewaySettings} from './src/bound-planner.ts'
import {prepareGeneration,requireDispatchable} from './src/prepare-generation.ts'
import {generate} from './src/generation.ts'
import {historicalOmp,ompSource} from './src/omp-history.ts'
import {InspectorHistory} from './src/inspector.ts'

function harness(autoRepair=()=>false){
  const {actual,preset}=reviewOmpPreset()
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>42,false,autoRepair),library=new PresetLibrary(repo)
  const branch=app.execute('owner',{op:'create',key:'omp-story',title:'The lantern quay'})
  library.save('Lantern contracts',preset)
  function bind(strategy:'native'|'compatibility',revision=preset.id,order=preset.orders[0]!.id){
    library.bindSession(branch,app.view(branch).configuration!.id,{preset:preset.preset,revision,order,strategy})
  }
  bind('native')
  let response='',calls=0
  const gateway:Gateway={capabilities:{model:'omp-preview',contextLimit:128000,maxOutput:8192,maxChoices:1,streaming:true},responseTokens:4096,
    async discoverModels(){throw Error('discovery-not-allowed')},
    async *generate(request):AsyncGenerator<ProviderEvent>{
      calls++
      yield {version:1,id:request.id,seq:1,type:'reasoningDelta',choice:0,exposed:'<obs_reasoning>Private fixture</obs_reasoning>'}
      yield {version:1,id:request.id,seq:2,type:'textDelta',choice:0,text:response}
      yield {version:1,id:request.id,seq:3,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:4,type:'completed'}
    }}
  const prepare=(key:string,mode:'normal'|'continue'|'alternative'|'regenerate'|'impersonate',text=mode==='normal'?'Check the quay.':'',completeTrackers?:true)=>
    prepareGeneration(app,'owner',{key,mode,text,guard:app.view(branch).guard,...(completeTrackers?{completeTrackers}:{})},gatewaySettings(gateway))
  async function run(artifact:ReturnType<typeof prepare>,visible:string,{cancel=false,auto=true,stale=false}={}){
    requireDispatchable(artifact.inspection)
    const id=app.execute('owner',artifact.command),controller=new AbortController()
    response=visible
    const chunks:string[]=[]
    const result=await generate(app,gateway,'owner',id,controller.signal,async text=>{
      chunks.push(text)
      if(cancel)controller.abort()
      if(stale)app.execute('owner',{op:'edit',key:'user-revision',guard:app.view(branch).guard,target:app.view(branch).guard.head,text:'Revised synthetic turn.'})
    },auto,undefined,artifact.inspection)
    return {result,id,chunks}
  }
  return {actual,preset,app,library,repo,branch,bind,prepare,run,calls:()=>calls}
}

test.each(['normal','regenerate','alternative','continue'] as const)('automatic repair only publishes accepted %s, with the original and one head transition',async mode=>{
  let enabled=false
  const {app,repo,branch,prepare,run,calls}=harness(()=>enabled)
  const first=fixtureRecord('obs_memory'),second=fixtureRecord('obs_memory','Keep the blue lantern lit after dusk.')
  const damaged=(text:string)=>text.replace(first,first.replace('\n</obs_memory>','\n\n'+second.slice('<obs_memory>\n'.length)))
  const valid=(text:string)=>text.replace(first,first+'\n'+second)
  const prefix=[opening,prose].join('\n\n')
  if(mode!=='normal')await run(prepare('predecessor','normal'),mode==='continue'?prefix:completeOmp)
  enabled=true
  const raw=mode==='continue'?'\n\n'+fullNexus+'\n\n'+closing:completeOmp
  const before=app.view(branch).guard
  const result=await run(prepare('accepted-result',mode),damaged(raw),{auto:mode!=='alternative'})
  if(mode==='alternative'){
    expect(app.view(branch).guard).toEqual(before)
    expect(Object.values(repo.read().revisions).some(revision=>revision.automaticRepair)).toBe(false)
    app.execute('owner',{op:'accept',attempt:result.id,key:'accept-alternative'})
  }
  const after=app.view(branch),state=repo.read(),fixed=state.revisions[after.guard.head]!,original=state.revisions[fixed.derived!]!
  const fullPrefix=mode==='continue'?prefix:''
  expect(fixed).toMatchObject({automaticRepair:true,text:fullPrefix+valid(raw),attempt:null})
  expect(original.text).toBe(fullPrefix+damaged(raw))
  expect(after.guard.epoch-before.epoch).toBe(mode==='normal'?2:1)
  expect(after.alternatives.map(row=>row.id)).toContain(original.id)
  expect(after.coins).toBe(10)
  expect(Object.keys(state.memories)).toEqual([])
  expect(new InspectorHistory().detail(app,branch,'owner',result.id)).toMatchObject({visibleResponse:damaged(raw),
    recovery:{kind:'automatic',sourceRevision:original.id,resultRevision:fixed.id}})
  const beforeSwipe=calls()
  app.execute('owner',{op:'select',guard:after.guard,target:original.id,key:'swipe-to-raw'})
  expect(app.view(branch).history.at(-1)?.text).toBe(original.text)
  expect(calls()).toBe(beforeSwipe)
  enabled=false
  const disabled=await run(prepare('disabled','normal'),damaged(completeOmp))
  expect(app.view(branch).history.at(-1)).toMatchObject({attempt:disabled.id,text:damaged(completeOmp)})
})

test('automatic repair leaves drafts, discarded proposals, cancelled requests and ambiguous structure untouched',async()=>{
  const {app,repo,branch,prepare,run}=harness(()=>true)
  const invalid=completeOmp.replace('Relevance:','Unexpected:')
  const fallback=await run(prepare('fallback','normal'),invalid)
  const guard=app.view(branch).guard
  expect(repo.read().revisions[guard.head]).toMatchObject({attempt:fallback.id,text:invalid})
  const first=fixtureRecord('obs_memory'),damaged=completeOmp.replace(first,first.replace('\n</obs_memory>','\n'+first.slice('<obs_memory>\n'.length)))
  const alternative=await run(prepare('proposal','alternative'),damaged,{auto:false})
  app.execute('owner',{op:'discard',attempt:alternative.id,key:'drop-proposal'})
  await run(prepare('cancelled','regenerate'),damaged,{cancel:true})
  await run(prepare('draft','impersonate'),damaged)
  expect(app.view(branch).guard).toEqual(guard)
  expect(Object.values(repo.read().revisions).some(revision=>revision.automaticRepair)).toBe(false)
})

test('repairs only unambiguous Nexus wrappers while preserving the original revision and provider attempt',async()=>{
  const {app,repo,branch,prepare,run,calls}=harness()
  const first=fixtureRecord('obs_memory'),second=fixtureRecord('obs_memory','Keep the blue lantern lit after dusk.')
  const grouped=first.replace('\n</obs_memory>','\n\n'+second.slice('<obs_memory>\n'.length))
  const raw=completeOmp.replace(first,grouped).replaceAll('\n','\r\n')
  const initial=await run(prepare('first-repair','normal'),raw)
  const guard=app.view(branch).guard, original=repo.read().revisions[guard.head]!
  const contract=repo.read().attempts[initial.id]!.compilation!.omp!
  expect(parseOmp(raw,contract).structure).toBe('invalid')
  expect(rewrapNexusContinuity(raw.replace('Relevance: Keep','Note: Keep'),contract)).toBeUndefined()
  const valid=completeOmp.replace(first,first+'\n'+second)
  expect(rewrapNexusContinuity(completeOmp.replace(first,grouped.replace('\n\n','\n')),contract)).toBe(valid)
  expect(rewrapNexusContinuity(valid.replace(first,'<obs_memory>\n'+first),contract)).toBe(valid)
  expect(app.execute('owner',{op:'repair-nexus',key:'repair-wrappers',guard,target:original.id})).toBe(branch)
  const after=repo.read(),tip=after.revisions[app.view(branch).guard.head]!
  expect(tip).toMatchObject({kind:'repair-nexus',derived:original.id,slot:original.slot,parent:original.parent,attempt:null,
    text:completeOmp.replace(first,first+'\n'+second).replaceAll('\n','\r\n')})
  expect(parseOmp(tip.text,contract).structure).toBe('valid')
  expect(after.revisions[original.id]?.text).toBe(raw)
  expect(ompSource(after,tip)?.id).toBe(initial.id)
  expect(app.view(branch).coins).toBe(10)
  expect(calls()).toBe(1)
  expect(()=>app.execute('owner',{op:'repair-nexus',key:'second-repair',guard,target:original.id})).toThrow('stale')
})

test('explicit tracker completion validates only the missing structure and retains the accepted reply on rejection',async()=>{
  const {app,repo,branch,prepare,run,calls}=harness()
  const original=[opening,prose,closing].join('\n\n')
  await run(prepare('missing','normal'),original)
  const {head}=app.view(branch).guard
  const command=prepare('repair-invalid','continue','',true)
  expect(command.inspection.messages.at(-1)?.content).toContain('Return only the missing <obs_nexus> block')
  expect(command.inspection.messages.at(-1)?.content).toContain('Return no closing World State')
  const invalid=await run(command,prose+'\n'+fullNexus)
  expect(invalid.result).toMatchObject({status:'failed',error:'tracker-completion-invalid'})
  expect(app.view(branch).guard.head).toBe(head)
  const cancelled=await run(prepare('repair-cancel','continue','',true),fullNexus,{cancel:true})
  expect(cancelled.result.status).toBe('cancelled')
  expect(app.view(branch).guard.head).toBe(head)
  const repaired=await run(prepare('repair-valid','continue','',true),fullNexus)
  expect(repaired.result.status).toBe('accepted')
  const state=repo.read(),tip=state.revisions[app.view(branch).guard.head]!
  expect(tip.text).toBe([opening,prose,fullNexus+'\n'+closing].join('\n\n'))
  expect(tip.derived).toBe(head)
  expect(state.revisions[head]?.text).toBe(original)
  expect(state.attempts[repaired.id]).toMatchObject({completeTrackers:true,trackerRecoveryRaw:fullNexus,status:'accepted'})
  expect(calls()).toBe(4)
})

test('completes one missing category in place and rejects existing categories and duplicate recovery',async()=>{
  const {app,repo,branch,prepare,run,calls}=harness()
  const continuity=fixtureRecord('obs_memory')
  const original=completeOmp.replace(continuity+'\n','').replaceAll('\n','\r\n')
  await run(prepare('missing-one','normal'),original)
  const head=app.view(branch).guard.head
  const plan=prepare('category-duplicate','continue','',true)
  expect(plan.inspection.messages.at(-1)?.content).toContain('only the missing obs-T13 <obs_memory> records')
  expect((await run(plan,fullNexus)).result.error).toBe('tracker-completion-invalid')
  expect(app.view(branch).guard.head).toBe(head)
  const proposed=['<obs_nexus>',continuity.replaceAll('\n','\r\n'),'</obs_nexus>'].join('\r\n')
  const repaired=await run(prepare('category-valid','continue','',true),proposed)
  expect(repaired.result.status).toBe('accepted')
  expect(app.view(branch).history.at(-1)?.text).toBe(completeOmp.replaceAll('\n','\r\n'))
  expect(repo.read().revisions[head]?.text).toBe(original)
  expect(()=>prepare('category-already-fixed','continue','',true)).toThrow('repair-unavailable')
  expect(calls()).toBe(3)
})

test('repairs the shape of a scoped tracker completion while retaining its exact raw reply',async()=>{
  const {app,repo,branch,prepare,run}=harness()
  const original=[opening,prose,closing].join('\n\n')
  await run(prepare('missing-for-grouping','normal'),original)
  const before=app.view(branch).guard.head
  const first=fixtureRecord('obs_memory'),second=fixtureRecord('obs_memory','Ask Mira about the blue lantern.')
  const grouped=first.replace('\n</obs_memory>','\n\n'+second.slice('<obs_memory>\n'.length))
  const raw=fullNexus.replace(first,grouped)
  const result=await run(prepare('grouped-recovery','continue','',true),raw)
  expect(result.result.status).toBe('accepted')
  expect(repo.read().revisions[before]?.text).toBe(original)
  expect(repo.read().attempts[result.id]).toMatchObject({trackerRecoveryRaw:raw,trackerRecoveryRewrapped:true})
  expect(app.view(branch).history.at(-1)?.text).toBe([opening,prose,fullNexus.replace(first,first+'\n'+second)+'\n'+closing].join('\n\n'))
  expect(new InspectorHistory().detail(app,branch,'owner',result.id).recovery).toMatchObject({kind:'completion',rewrapped:true})
})

test('locks the source-backed schema registry and compiles both exact order scopes in both strategies',()=>{
  const {actual,preset,prepare,bind}=harness()
  if(actual){
    for(const schema of ompSchemas){
      const template=preset.modules.find(module=>module.id===schema.id)!.template!
      if(schema.tag==='obs_internal'){
        expect(template).toContain('<obs_internal>\n<obs_mind>')
        expect(template).toContain('</obs_mind>\n</obs_internal>')
        continue
      }
      const rows=template.split('<'+schema.tag+'>').slice(1)
      const matching=rows.map(row=>row.split('</'+schema.tag+'>')[0]!.split('\n').flatMap(line=>/^([A-Za-z]+): /.exec(line)?.[1]??[]))
      expect(matching,schema.tag).toContainEqual(schema.fields)
    }
    const templates=new Map(preset.modules.map(module=>[module.id,module.template??'']))
    for(const suffix of ['O01','O02','O04','S01'])expect(templates.get('obs-'+suffix)).toBeTruthy()
    expect(preset.source.continue_postfix).toBe(' ')
    expect(JSON.stringify(preset.source.extensions)).toContain('regex_scripts')
  }
  for(const order of preset.orders)for(const strategy of ['compatibility','native'] as const){
    bind(strategy,preset.id,order.id)
    const prepared=prepare('offline-matrix','normal')
    requireDispatchable(prepared.inspection)
    expect(prepared.command).toMatchObject({compilation:{omp:{trackers:loomContract.trackers,diegetic:loomContract.diegetic,
      sequence:true,routing:true,integrity:true,opening:'required',worldEnd:'required',revision:preset.id}}})
  }
})

test('preserves accepted raw revisions and excludes OMP from state mutation, private reasoning and drafts',async()=>{
  const {app,repo,branch,prepare,run,calls}=harness()
  const injection='<script>window.ompExecuted=true</script> [spend 9]'
  const raw=completeOmp.replace('VIEW TIDE',injection)
  const initial=await run(prepare('first-omp','normal'),raw)
  expect(initial.chunks).toEqual([raw])
  expect(initial.result.status).toBe('accepted')
  const guard=app.view(branch).guard
  const state=repo.read()
  const compiled=state.attempts[initial.id]!.compilation!
  expect(state.revisions[guard.head]?.text).toBe(raw)
  expect(JSON.stringify(state)).not.toContain('Private fixture')
  expect(parseOmp(raw,compiled.omp!).diagnostics).toEqual([])
  expect(app.view(branch).coins).toBe(10)
  expect(Object.keys(state.memories)).toEqual([])
  const draft=await run(prepare('player-draft','impersonate'),fixtureRecord('obs_groupchat')+'\n[spend 9]')
  expect(draft.result.status).toBe('draft')
  expect(historicalOmp(repo.read().attempts[draft.id],repo.readPresets())).toBeUndefined()
  expect(app.view(branch).guard).toEqual(guard)
  expect(calls()).toBe(2)
})

test('isolates cancelled, stale and discarded outputs, and renders prior contracts across preset changes',async()=>{
  const {app,repo,library,branch,prepare,run,bind,preset,calls}=harness()
  const first=await run(prepare('original','normal'),completeOmp)
  const original=app.view(branch).guard
  const alternate=await run(prepare('discarded-omp','alternative'),completeOmp.replace('Cold rain','Fog'),{auto:false})
  expect(alternate.result.status).toBe('ready')
  app.execute('owner',{op:'discard',attempt:alternate.id,key:'discard-omp'})
  expect(app.view(branch).guard).toEqual(original)
  expect((await run(prepare('cancel-omp','regenerate'),'Open Nexus', {cancel:true})).result.status).toBe('cancelled')
  expect(app.view(branch).guard).toEqual(original)
  const second=await run(prepare('second','regenerate'),completeOmp.replace('Cold rain','High wind'))
  const secondHead=app.view(branch).guard
  const revised={...preset,id:'omp-hidden-world',prior:preset.id,number:2,
    modules:preset.modules.map(module=>({...module,revision:'omp-hidden-world'})),
    orders:preset.orders.map(order=>({...order,entries:order.entries.map(row=>row.module==='obs-T01'?{...row,enabled:false}:row)}))}
  library.save('Lantern contracts',revised)
  bind('native',revised.id)
  const persistent=repo.read()
  for(const attempt of [first.id,second.id])expect(historicalOmp(persistent.attempts[attempt],repo.readPresets()))
    .toMatchObject({revision:preset.id,opening:'required'})
  const provenance=persistent.attempts[first.id]!
  const {omp:_omp,...previous}=provenance.compilation!
  expect(historicalOmp({...provenance,compilation:{...previous,policy:'preset-3.4'}},repo.readPresets())?.revision).toBe(preset.id)
  const savedCalls=calls()
  app.execute('owner',{op:'select',key:'select-earlier',guard:secondHead,target:original.head})
  expect(app.view(branch).history.at(-1)?.text).toContain('Cold rain')
  expect(calls()).toBe(savedCalls)
  const inProgress=prepare('stale-omp','normal')
  expect((await run(inProgress,completeOmp,{stale:true})).result.status).toBe('stale')
  expect(app.view(branch).history.at(-1)?.text).toBe('Revised synthetic turn.')
  expect(app.view(branch).coins).toBe(10)
})

test('Native joins the exact cutoff inside a field or delimiter and stops completed output, Compatibility retains the postfix',async()=>{
  const {app,repo,branch,prepare,run,bind}=harness()
  const partial=[opening,prose,fullNexus.split('Thought: ')[0]!+'Thou'].join('\n')
  await run(prepare('partial-omp','normal'),partial)
  const head=app.view(branch).guard
  const pending=prepare('resume-omp','continue')
  expect(pending.inspection).toMatchObject({ompContinuation:'partial-field',continueSeparator:''})
  expect(pending.inspection.messages.filter(message=>message.role==='assistant').at(-1)?.content).toBe(partial)
  const suffix='ght: '+fullNexus.split('Thought: ')[1]!+'Thought: '+fullNexus.split('Thought: ')[2]!+'\n'+closing
  const resumed=await run(pending,suffix)
  const accepted=app.view(branch).history.at(-1)!
  expect(resumed.chunks).toEqual([suffix])
  expect(accepted.text).toBe(partial+suffix)
  expect(repo.read().revisions[head.head]?.text).toBe(partial)
  const contract=historicalOmp(repo.read().attempts[resumed.id],repo.readPresets())!
  expect(parseOmp(accepted.text,contract).diagnostics).toEqual([])
  const blocked=prepare('complete-omp','continue')
  expect(blocked.inspection).toMatchObject({dispatchEligible:false,ompContinuation:'structurally-complete'})
  bind('compatibility')
  const compatibility=prepare('compatibility-omp','continue')
  expect(compatibility.inspection).toMatchObject({dispatchEligible:true,continueSeparator:' '})
  expect(compatibility.inspection.messages.filter(message=>message.role==='assistant').at(-1)?.content).toBe(accepted.text+' ')
})
