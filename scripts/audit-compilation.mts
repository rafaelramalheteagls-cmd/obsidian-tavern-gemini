import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import type {Message,Mode,PresetRevision} from '../packages/core/src/index.ts'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {resolvePresetPlan} from '../packages/prompt-engine/src/index.ts'
import {MemoryRepository} from '../packages/database/src/index.ts'
import {Narrative,hash} from '../apps/server/src/index.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {gatewaySettings} from '../apps/server/src/bound-planner.ts'
import {prepareGeneration} from '../apps/server/src/prepare-generation.ts'
import {generate} from '../apps/server/src/generation.ts'
import {isBoundPlan} from '../apps/server/src/planner.ts'
import {captureGateway,literalPreset} from '../test/fixtures/compilation.ts'

const path=process.argv[2]
assert(path,'Pass the supplied Obsidian reference JSON.')
const bytes=readFileSync(path)
const sourceSha256=createHash('sha256').update(bytes).digest('hex')
const original=decodeObsidianPreset(bytes,{preset:'reported-reference',revision:'reported-reference-v1',sha256:sourceSha256})
const received:{content:readonly Message[]}[]=[]
const gateway=captureGateway(received),settings=gatewaySettings(gateway)
function fixture(revision?:PresetRevision,strategy:'native'|'compatibility'='native',order=revision?.orders[0]?.id??'main'){
  const repo=new MemoryRepository(), app=new Narrative(repo,()=>42)
  const branch=app.execute('owner',{op:'create',key:'synthetic-ferry',title:'Synthetic ferry'})
  const binding=revision&&{preset:revision.preset,revision:revision.id,order,strategy}
  if(revision&&binding){
    const library=new PresetLibrary(repo,()=> 'synthetic-configuration',()=>42)
    library.save('Fixture',revision)
    library.bindSession(branch,branch,binding)
  }
  const command={key:'synthetic-plan',guard:app.view(branch).guard,mode:'normal' as const,text:'What marks the lantern crossing?'}
  return {app,repo,prepared:prepareGeneration(app,'owner',command,settings)}
}
const legacy=fixture().prepared.inspection
const compatibility=fixture(literalPreset(),'compatibility').prepared.inspection
const native=fixture(literalPreset())
const ready=native.prepared.inspection
assert(isBoundPlan(ready)&&ready.dispatchEligible)
assert(isBoundPlan(compatibility)&&compatibility.dispatchEligible)
const attempt=native.app.execute('owner',native.prepared.command)
const dispatched=await generate(native.app,gateway,'owner',attempt,new AbortController().signal,async()=>{},true,undefined,ready)
assert('compiled' in dispatched&&dispatched.status==='accepted')
const previewMessagesHash=hash(ready.messages)
const dispatchMessagesHash=hash(received[0]?.content)
assert.equal(previewMessagesHash,dispatchMessagesHash)
assert.equal(ready.digest,native.repo.read().attempts[attempt]?.compilation?.planDigest)

const realScopes=original.orders.map(order=>{
  const byMode=(['normal','continue','regenerate','alternative','impersonate'] as const satisfies readonly Mode[]).map(mode=>{
    const activated=resolvePresetPlan(original,{preset:original.preset,revision:original.id,order:order.id,strategy:'native'},mode)
    return {mode,trigger:activated.trigger,active:activated.ordered.length,contracts:activated.outputs.map(item=>item.module)}
  })
  const plans=(['native','compatibility'] as const).map(strategy=>{
    const inspected=fixture(original,strategy,order.id).prepared.inspection
    assert(isBoundPlan(inspected)&&!inspected.dispatchEligible&&inspected.messages.length===0)
    assert(inspected.diagnostics.some(item=>item.code==='unsupported-macro'))
    return {strategy,status:inspected.status,dispatchEligible:inspected.dispatchEligible,fingerprint:inspected.digest,
      diagnostics:inspected.diagnostics,placements:inspected.trace.filter(item=>item.placement==='depth'||
        ['worldInfoBefore','chatHistory','obs-O02','obs-O04','obs-O01','obs-S01'].includes(item.id))}
  })
  return {scope:order.id,byMode,plans}
})
const publicPlan=(value:typeof legacy)=>({policy:value.policy,messages:value.messages,budget:value.budget,fingerprint:value.digest})
console.log(JSON.stringify({
  evidence:'Original synthetic chat, marker and literal module fixtures; reference output contains IDs, structural traces and diagnostics only.',
  legacy:publicPlan(legacy),compatibility:{...publicPlan(compatibility),trace:compatibility.trace,diagnostics:compatibility.diagnostics},
  native:{...publicPlan(ready),trace:ready.trace},
  equivalence:{previewMessagesHash,dispatchMessagesHash,previewFingerprint:ready.digest,dispatchFingerprint:dispatched.compiled.digest,
    mockDispatches:received.length},
  reference:{sourceSha256,definitions:original.modules.length,scopes:realScopes,dispatches:0}
},null,2))
