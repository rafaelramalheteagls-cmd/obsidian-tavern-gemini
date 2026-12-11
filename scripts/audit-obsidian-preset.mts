import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {resolvePresetPlan} from '../packages/prompt-engine/src/index.ts'

const path=process.argv[2]
assert(path,'Pass the supplied Obsidian preset JSON path.')
const bytes=readFileSync(path)
const sha256=createHash('sha256').update(bytes).digest('hex')
const input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
const revision=decodeObsidianPreset(bytes,{preset:'source-audit',revision:'source-audit-1',sha256})
const {prompts:_prompts,prompt_order:_orders,...sourceSettings}=input
assert.deepEqual(JSON.parse(JSON.stringify(revision.source)),sourceSettings)
assert.deepEqual(revision.orders[0]?.entries,revision.orders[1]?.entries)
assert.deepEqual(revision.modules.map(module=>module.id),input.prompts.map((prompt:{identifier:string})=>prompt.identifier))
for(const [index,module] of revision.modules.entries()){
  const {content,...source}=input.prompts[index]
  assert.equal(module.template,content)
  assert.deepEqual({...module.source},source)
}
for(const [index,order] of revision.orders.entries()){
  const {order:entries,...source}=input.prompt_order[index]
  assert.deepEqual({...order.source},source)
  assert.deepEqual(order.entries.map(entry=>({...entry.source})),entries)
}
const macros=[...new Set([...bytes.toString('utf8').matchAll(/\{\{\s*([a-z_]+)(?=\s*(?:::|\}\}))/gi)]
  .map(match=>match[1]!.toLowerCase()))].sort()
const scripts=input.extensions.regex_scripts as {disabled:boolean}[]
const inventory={
  sha256,bytes:bytes.length,definitions:revision.modules.length,
  separators:revision.modules.filter(module=>module.kind==='separator').length,
  nonSeparators:revision.modules.filter(module=>module.kind!=='separator').length,
  scopes:revision.orders.map(order=>order.id),
  enabled:revision.orders.map(order=>order.entries.filter(entry=>entry.enabled).length),
  markers:revision.modules.filter(module=>module.marker).map(module=>module.id),
  trackers:revision.modules.filter(module=>module.tracker).length,
  diegetic:revision.modules.filter(module=>module.diegetic).length,
  scripts:scripts.length,enabledScripts:scripts.filter(script=>!script.disabled).length,macros,
  warnings:revision.provenance?.warnings
}
assert.deepEqual([inventory.definitions,inventory.separators,inventory.nonSeparators,inventory.markers.length,
  inventory.trackers,inventory.diegetic,inventory.scripts,inventory.enabledScripts],[160,20,140,8,16,17,125,120])
assert.deepEqual(inventory.scopes,['100000','100001'])
assert.deepEqual(inventory.enabled,[69,69])
for(const macro of ['setvar','getvar','trim','user','char'])assert(inventory.macros.includes(macro))
const options={preset:revision.preset,revision:revision.id,order:'100000',strategy:'native'} as const
const fresh=resolvePresetPlan(revision,options,'normal')
const continued=resolvePresetPlan(revision,options,'continue')
const impersonate=resolvePresetPlan(revision,options,'impersonate')
assert.deepEqual(fresh.outputs.map(item=>item.module),['obs-O01','obs-O02','obs-O04'])
assert.deepEqual(continued.outputs.map(item=>item.module),['obs-O02','obs-O04','obs-S01'])
assert(impersonate.outputs.length===0&&!impersonate.ordered.some(module=>module.tracker||module.diegetic))
console.log(JSON.stringify({...inventory,activeByMode:{normal:fresh.ordered.length,continue:continued.ordered.length,
  impersonate:impersonate.ordered.length}},null,2))
