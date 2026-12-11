import {describe,expect,test} from 'vitest'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {decodeObsidianPreset} from '@tavern/compatibility'
import {resolvePresetPlan} from '@tavern/prompt-engine'
import {presetTrigger,selectPresetBinding,validatePreset,type PresetBinding,type PresetRevision} from '@tavern/core'
import {MemoryRepository,restore,SqliteRepository} from '@tavern/database'
import {Narrative} from './src/index.ts'
import {PresetLibrary} from './src/presets.ts'
import {plan} from './src/planner.ts'

// Original miniature fixture with the stable IDs used by the verified coordination rules.
const short='9b137ab9-2a64-5288-8448-78d0cfe9777b',medium='802632fd-e285-5a1a-b68d-1e49efe0be39'
const long='f21e1e05-0a38-5d70-81e5-410517bdaae4',extended='ec2a6881-4970-5ba8-aa0d-ac3f5000858b'
const prompts=[
  {identifier:'category',name:'━━ 04 · RESPONSE LENGTH ━━'},
  ...[long,extended,medium,short,'obs-R02','obs-R01','obs-P06','obs-P05','obs-P07','obs-P08',
    'obs-W-opening','obs-W-both','obs-T01','obs-D01','obs-O01','obs-S01','obs-O02','obs-O04'].map(identifier=>({
    identifier,name:identifier,content:'Fixture {{unsupported}} <synthetic>sample</synthetic>',
    role:'system',injection_position:0,injection_depth:4,injection_order:100,forbid_overrides:false,
    ...(identifier==='obs-O01'?{injection_trigger:['normal','swipe','regenerate','group_chat']}:{}),
    ...(identifier==='obs-S01'?{injection_trigger:['continue']}:{}),
    future:{label:'névoa',nested:[null,false,0]}
  })),
  {identifier:'chatHistory',name:'History',marker:true}
]
const source={
  temperature:0.8,extensions:{regex_scripts:[{id:'test-script',findRegex:'(',
    replaceString:'<script>fixture</script>',disabled:false}],future:{weight:0}},
  api_key:'synthetic private value',
  prompts,prompt_order:[{character_id:100000,order:prompts.map(item=>({identifier:item.identifier,enabled:true,example:1}))}]
}
const bytes=new TextEncoder().encode(JSON.stringify(source))
const imported=()=>decodeObsidianPreset(bytes,{preset:'fixture',revision:'r1',sha256:'e'.repeat(64)})
const bind=(revision:PresetRevision,strategy:PresetBinding['strategy']='native'):PresetBinding=>
  ({preset:revision.preset,revision:revision.id,order:'100000',strategy})

test('stages ordered source metadata and extensions as inert data',()=>{
  const revision=imported()
  expect(revision.modules.map(module=>module.id)).toEqual(prompts.map(module=>module.identifier))
  expect(revision.modules[0]).toMatchObject({kind:'separator',category:'length',revision:'r1'})
  expect(revision.modules.at(-1)?.marker).toEqual({slot:'chatHistory'})
  expect(revision.modules[1]).toMatchObject({placement:{position:'relative',depth:4,order:100},
    role:'system',forbidOverrides:false,source:{future:{label:'névoa',nested:[null,false,0]}}})
  expect(revision.orders[0]?.entries[0]).toMatchObject({enabled:true,source:{example:1}})
  expect(revision.source.extensions).toEqual(source.extensions)
  expect(revision.source).not.toHaveProperty('api_key')
  expect(revision.provenance?.warnings).toContain('private-material-filtered')
  const unsafe=new TextEncoder().encode('{"prompts":[],"prompts":[]}')
  expect(()=>decodeObsidianPreset(unsafe,{preset:'a',revision:'b',sha256:'a'.repeat(64)})).toThrow('card-json-duplicate')
})

test('keeps Compatibility order and produces deterministic Native suppression',()=>{
  const revision=imported()
  const compat=resolvePresetPlan(revision,bind(revision,'compatibility'),'normal')
  expect(compat.ordered.map(module=>module.id)).toEqual(prompts.map(item=>item.identifier).filter(id=>!['category','obs-S01'].includes(id)))
  const native=resolvePresetPlan(revision,bind(revision),'normal')
  const hidden=Object.fromEntries(native.trace.filter(item=>item.rule).map(item=>[item.module,item.rule]))
  expect(hidden).toMatchObject({[long]:'shortest-length',[medium]:'shortest-length',[extended]:'shortest-length',
    'obs-R02':'adaptive-over-lean','obs-P06':'obs-P05-over-balanced','obs-W-opening':'opening-and-end-over-opening'})
  expect(native.ordered.map(module=>module.id)).toContain(short)
  expect(native.preferences.reviewGroups).toContain('creativity-fit')
  expect(native.ordered.map(module=>module.id)).toEqual(compat.ordered.map(module=>module.id).filter(id=>!(id in hidden)))
  expect(resolvePresetPlan(revision,bind(revision),'normal')).toEqual(native)
  const noWorld={...revision,orders:revision.orders.map(order=>({...order,
    entries:order.entries.map(item=>item.module==='obs-T01'?{...item,enabled:false}:item)}))}
  const trace=resolvePresetPlan(noWorld,bind(noWorld),'normal').trace
  expect(trace.find(item=>item.module==='obs-W-both')).toMatchObject({reason:'conflict',rule:'world-state-required'})
  const imitate=resolvePresetPlan(revision,bind(revision),'impersonate')
  expect(imitate.ordered.some(module=>module.tracker||module.diegetic)).toBe(false)
  expect(imitate.outputs).toHaveLength(0)
  expect(resolvePresetPlan(revision,bind(revision),'continue').outputs.map(item=>item.module)).toEqual(['obs-O02','obs-O04','obs-S01'])
  expect(presetTrigger('alternative')).toBe('swipe')
  expect(presetTrigger('regenerate',true)).toBe('group_chat')
  expect(presetTrigger('continue',true)).toBe('continue')
})

test('rejects invalid category, duplicate modules, unresolved references, cycles and invalid ordering',()=>{
  const revision=imported()
  const first=revision.modules[0]!,second=revision.modules[1]!
  const edit=(modules:PresetRevision['modules']):PresetRevision=>({...revision,modules:[...modules,...revision.modules.slice(2)]})
  expect(()=>validatePreset(edit([{...first,category:'invented' as never},second]))).toThrow('invalid-module')
  expect(()=>validatePreset(edit([first,first]))).toThrow('duplicate-module')
  expect(()=>validatePreset(edit([{...first,dependencies:[{module:'absent',kind:'requires'}]},second]))).toThrow('invalid-dependency')
  expect(()=>validatePreset(edit([{...first,dependencies:[{module:second.id,kind:'after'}]},second]))).toThrow('invalid-dependency-order')
  expect(()=>validatePreset(edit([{...first,dependencies:[{module:second.id,kind:'requires'}]},
    {...second,dependencies:[{module:first.id,kind:'requires'}]}]))).toThrow('dependency-cycle')
  expect(()=>validatePreset({...revision,orders:[{...revision.orders[0]!,entries:revision.orders[0]!.entries.slice(1)}]})).toThrow('invalid-order')
  const disabled={...revision,modules:revision.modules.map(module=>module.id==='obs-R01'?
    {...module,dependencies:[{module:'category',kind:'requires' as const}]}:module)}
  const dependent=resolvePresetPlan(disabled,bind(disabled),'normal')
  expect(dependent.trace.find(item=>item.module==='obs-R01')).toMatchObject({reason:'dependency',rule:'category'})
  expect(dependent.trace.find(item=>item.module==='obs-R02')?.reason).toBe('included')
})

describe.each(['memory','sqlite'])('%s preset storage',kind=>{
  test('keeps revisions and explicit bindings pinned while the preset head changes',()=>{
    const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'presets-'))
    const db=join(root,'preset.sqlite')
    let repo=kind==='memory'?new MemoryRepository():new SqliteRepository(db)
    try{
      let next=0
      const service=new PresetLibrary(repo,()=>String(++next),()=>42)
      const app=new Narrative(repo,()=>42)
      const story=app.execute('owner',{op:'create',key:'fixture-story',title:'Synthetic ferry'})
      const revision=service.stage(bytes)
      service.save('Fixture',revision)
      expect(repo.read().sessionConfigurations[story]?.preset).toBeUndefined()
      expect(repo.readPresets().presetRevisions[revision.id]?.source.extensions).toEqual(source.extensions)
      const binding=bind(revision)
      expect(selectPresetBinding(null,binding,binding)).toBeNull()
      expect(selectPresetBinding(undefined,null,binding)).toEqual(binding)
      const configuration=service.bindSession(story,story,binding)
      const second={...revision,id:'revised',prior:revision.id,number:2,
        modules:revision.modules.map(module=>({...module,revision:'revised',name:'Revised '+module.name}))}
      service.save('Edited',second)
      expect(()=>service.save('Old data',revision)).toThrow('stale')
      expect(()=>repo.writePresets(state=>{
        state.presetRevisions[revision.id]={...revision,source:{}}
      })).toThrow('immutable')
      expect(()=>service.bindSession(story,story,bind(second))).toThrow('stale')
      expect(()=>service.bindSession(story,configuration,{...binding,order:'missing'})).toThrow('invalid-preset-binding')
      expect(repo.read().sessionConfigurations[configuration]?.preset).toEqual(binding)
      const attempt=app.execute('owner',{op:'begin',mode:'normal',key:'a',guard:app.view(story).guard,text:'Look at the ferry.'})
      expect(repo.read().attempts[attempt]?.configuration).toBe(configuration)
      expect(JSON.stringify(plan(app.context('owner',attempt)).messages)).not.toContain('<synthetic>')
      expect(()=>service.bindSession(story,configuration,bind(second))).toThrow('session-busy')
      if(kind==='sqlite'){
        repo.close();repo=new SqliteRepository(db)
        expect(repo.readPresets().presets[revision.preset]?.revision).toBe('revised')
        expect(repo.read().sessionConfigurations[configuration]?.preset).toEqual(binding)
      }
    }finally{repo.close()}
  })
})

test('migrates v4 and restores its backup without rewriting existing records or adding bindings',()=>{
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'presets-migration-'))
  const file=join(root,'prior.sqlite'),restored=join(root,'restored.sqlite')
  const original=new SqliteRepository(file)
  const app=new Narrative(original,()=>42)
  const story=app.execute('owner',{op:'create',key:'story',title:'Synthetic existing chronicle'})
  const attempt=app.execute('owner',{op:'begin',mode:'normal',key:'move',guard:app.view(story).guard,text:'Check the landing.'})
  app.finish('owner',attempt,'The landing is clear.','stop')
  app.execute('owner',{op:'accept',attempt,key:'accept'})
  const before=original.read()
  original.close()
  const emulator=new DatabaseSync(file)
  emulator.exec('DROP TABLE presets; DROP TABLE presetRevisions; PRAGMA user_version=4')
  emulator.close()
  restore(file,restored)
  for(const path of [file,restored]){
    const migrated=new SqliteRepository(path)
    try{
      expect(migrated.read()).toEqual(before)
      expect(migrated.readPresets()).toEqual({presets:{},presetRevisions:{}})
      expect(migrated.read().sessionConfigurations[story]?.preset).toBeUndefined()
    }finally{migrated.close()}
    const inspector=new DatabaseSync(path,{readOnly:true})
    try{expect(inspector.prepare('PRAGMA user_version').get()?.user_version).toBe(5)}
    finally{inspector.close()}
  }
})
