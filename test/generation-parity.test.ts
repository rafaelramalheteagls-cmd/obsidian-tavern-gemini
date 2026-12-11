import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {expect,test} from 'vitest'
import {decodeObsidianPreset} from '../packages/compatibility/src/index.ts'
import {nexusEvidence,parseOmp,type Message} from '../packages/core/src/index.ts'
import {compileBound,type ContextProjection,type ContextSlot} from '../packages/prompt-engine/src/index.ts'
import {closing,fixtureRecord,footerRecords,loomContract,opening,prose} from './fixtures/omp.ts'

test('pinned downstream comparison records raw OMP preservation and the observed partial whitespace difference',()=>{
  type Digest={role:string;sha256:string;trimmed:string}
  type Row={strategy:string;order:string;kind:string;status:string;matchingParameters:boolean|null;
    capture:{messages:Digest[]};tavern:{projected:Digest[];diagnostics:string[]}}
  const evidence=JSON.parse(readFileSync(new URL('../docs/evidence/generation-reliability/PARITY_FIXTURES.json',import.meta.url),'utf8')) as {
    capturedRequests:number;fixture:{visibleMockResponse:string;historyVariants:{malformed:string;partial:string}};cases:Row[]
  }
  const digest=(text:string)=>createHash('sha256').update(text).digest('hex')
  expect(evidence.capturedRequests).toBe(16)
  expect(evidence.cases).toHaveLength(24)
  for(const row of evidence.cases){
    if(row.strategy==='native'&&row.kind==='continue'){
      expect(row.tavern.diagnostics).toContain('omp-continuation-complete')
      expect(row.status).toBe('blocked')
      expect(row.matchingParameters).toBeNull()
      expect(row.tavern.projected).toEqual([])
    }else expect(row.matchingParameters).toBe(true)
    const previous=row.kind==='history'?evidence.fixture.visibleMockResponse:
      row.kind==='malformed'||row.kind==='partial'?evidence.fixture.historyVariants[row.kind]:undefined
    if(previous===undefined)continue
    const upstream=row.capture.messages.filter(item=>item.role==='assistant').at(-1)
    const local=row.tavern.projected.filter(item=>item.role==='assistant').at(-1)
    expect(upstream?.sha256).toBe(digest(row.kind==='partial'?previous.trim():previous))
    expect(local?.sha256).toBe(digest(previous))
    expect(local?.trimmed).toBe(upstream?.trimmed)
  }
})

test.skipIf(!process.env.TAVERN_ENGINE_REFERENCE)('actual reference expands complete Nexus declarations and resets disabled tracker values',()=>{
  const bytes=readFileSync(process.env.TAVERN_ENGINE_REFERENCE!)
  const hash=createHash('sha256').update(bytes).digest('hex')
  expect(hash).toBe('4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
  const original=decodeObsidianPreset(bytes,{preset:'audit',revision:'audit-v1',sha256:hash})
  const raw=[opening,prose,fixtureRecord('obs_letter'),'<obs_nexus>',footerRecords[0],footerRecords[1],footerRecords[11],'</obs_nexus>',closing].join('\n')
  const malformed=raw.replace('</obs_nexus>','</obs_unrecognized>')
  const partial=raw.slice(0,raw.indexOf('</obs_nexus>'))
  const none={state:'empty',messages:[]} as const
  const build=(history:Message[]):Record<ContextSlot,ContextProjection>=>({
    worldInfoBefore:none,worldInfoAfter:none,charDescription:none,charPersonality:none,scenario:none,
    personaDescription:none,dialogueExamples:none,chatHistory:{state:'available',messages:history}
  })
  const trackers=['obs-T02','obs-T03','obs-T13']
  const disabled={...original,orders:original.orders.map(scope=>({...scope,entries:scope.entries.map(entry=>
    trackers.includes(entry.module)?{...entry,enabled:false}:entry)}))}
  for(const strategy of ['compatibility','native'] as const)for(const {id:order} of original.orders){
    const binding={preset:original.preset,revision:original.id,order,strategy}
    const probe=(revision:typeof original,history:Message[])=>compileBound({revision,binding,markers:build(history),mode:'normal',
      identity:{user:'Rowan',char:'Mira'},prefix:'',contextLimit:32000,output:4096,margin:128})
    const first=probe(original,[{role:'user',content:'Where is the ferry?'}])
    expect(first.status).toBe('compiled')
    const emitted=(plan:typeof first)=>plan.messages[plan.trace.find(row=>row.id==='obs-O01')!.position!]!.content
    const instruction=emitted(first)
    for(const tag of ['obs_nexus','obs_internal','obs_relation','obs_memory','obs_world'])
      expect(instruction).toContain('<'+tag+'>')
    expect(instruction).toContain('</obs_nexus>')
    expect(instruction).not.toMatch(/\{\{(?:getvar|setvar)::/)
    expect(first.omp?.trackers).toEqual(['obs-T01',...trackers])
    for(const history of [raw,malformed,partial]){
      const following=probe(original,[{role:'assistant',content:history},{role:'user',content:'What happens next?'}])
      expect(emitted(following)).toBe(instruction)
      expect(following.messages).toContainEqual({role:'assistant',content:history})
    }
    const turnedOff=probe(disabled,[{role:'assistant',content:raw},{role:'user',content:'Continue the scene.'}])
    expect(turnedOff.omp?.trackers).toEqual(['obs-T01'])
    for(const tag of ['obs_nexus','obs_internal','obs_relation','obs_memory'])
      expect(emitted(turnedOff)).not.toContain('<'+tag+'>')
    expect(turnedOff.messages).toContainEqual({role:'assistant',content:raw})
  }
})

test('distinguishes missing, unrecognized and broken Nexus without guessing roleplay intent',()=>{
  const assess=(value:string,complete=true)=>nexusEvidence(value,loomContract,parseOmp(value,loomContract),complete)
  expect(assess(prose)).toBe('absent')
  expect(assess(opening+'\n'+prose)).toBe('missing-required')
  expect(assess(opening+'\n'+prose,false)).toBe('interrupted-before-nexus')
  expect(assess(prose+'\n<OBS_NEXUS>')).toBe('unrecognized')
  expect(assess(prose+'\n<obs_nexus>')).toBe('malformed')
})
