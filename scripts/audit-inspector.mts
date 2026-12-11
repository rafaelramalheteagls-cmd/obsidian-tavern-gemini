import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {MemoryRepository} from '../packages/database/src/index.ts'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {Narrative,hash} from '../apps/server/src/index.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {gatewaySettings} from '../apps/server/src/bound-planner.ts'
import {compareCompilation} from '../apps/server/src/inspector.ts'
import {captureGateway,literalPreset} from '../test/fixtures/compilation.ts'

const reference=process.argv[2]
const bytes=reference?readFileSync(reference):undefined
const sourceHash=bytes?createHash('sha256').update(bytes).digest('hex'):undefined
if(reference)assert.equal(sourceHash,'4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
const preset=bytes&&sourceHash?decodeObsidianPreset(bytes,{preset:'reference',revision:'reference-v1',sha256:sourceHash}):literalPreset()
const repo=new MemoryRepository(),app=new Narrative(repo,()=>42)
let counter=0
const library=new PresetLibrary(repo,()=> 'config-'+(++counter),()=>42)
library.save('Offline comparison fixture',preset)
const branch=app.execute('offline-owner',{op:'create',key:'synthetic-inspector',title:'Synthetic inspector quay'})
const calls:{content:readonly import('../packages/core/src/index.ts').Message[]}[]=[]
const gateway=captureGateway(calls,65536)
const fixed='91355e08-1331-47f7-a73f-c27d73c240aa' as ReturnType<typeof import('node:crypto').randomUUID>
const results=preset.orders.map(order=>{
  const config=library.bindSession(branch,app.view(branch).configuration!.id,{preset:preset.preset,revision:preset.id,order:order.id,strategy:'native'})
  const input={...app.view(branch).guard,configuration:config,text:'What color is the harbor signal?',
    left:{strategy:'compatibility' as const},right:{strategy:'native' as const}}
  const before=hash(repo.read())
  const result=compareCompilation(app,'offline-owner',input,gatewaySettings(gateway),{gateway},fixed)
  assert.equal(hash(repo.read()),before)
  assert.equal(calls.length,0)
  assert.equal(result.left.status,'compiled')
  assert.equal(result.right.status,'compiled')
  const {messages,...summary}=result
  return {order:order.id,...summary,messages:messages.map(({previous,next,...diff})=>({...diff,
    ...(previous?{previousRole:previous.role,previousExcerptHash:hash(previous.content)}:{}),
    ...(next?{nextRole:next.role,nextExcerptHash:hash(next.content)}:{})}))}
})
console.log(JSON.stringify({schemaVersion:1,fixture:reference?'pinned-source':'synthetic',...(sourceHash?{sourceHash}:{}),
  externalRequests:0,results},null,2))
