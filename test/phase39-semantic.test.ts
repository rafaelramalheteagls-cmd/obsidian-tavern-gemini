import {readFileSync} from 'node:fs'
import {expect,test} from 'vitest'
import {parseOmp,rewrapNexusContinuity} from '../packages/core/src/omp.ts'
import {copperNarrative,copperReply} from './fixtures/copper-reach.ts'
import {fixtureRecord,loomContract} from './fixtures/omp.ts'

const fixture=JSON.parse(readFileSync(new URL('../docs/evidence/phase-3.9/semantic-rubric.json',import.meta.url),'utf8')) as {
  concepts:{id:string;acceptable:string;violation:string;reason:string}[]}
const contract={...loomContract,trackers:['obs-T01','obs-T02','obs-T03','obs-T13']}

test.each(fixture.concepts)('the parser preserves the exact human-review material for $id',row=>{
  expect(row.reason).toBeTruthy()
  for(const prose of [row.acceptable,row.violation]){
    const response=copperReply.replace(copperNarrative,prose)
    const parsed=parseOmp(response,contract)
    expect(parsed.structure).toBe('valid')
    expect(parsed.elements.filter(item=>item.kind==='prose').map(item=>response.slice(item.span.start,item.span.end)).join('').trim()).toBe(prose)
    expect(rewrapNexusContinuity(response,contract)).toBeUndefined()
  }
})

test('deterministic wrapper repair is idempotent and cannot publish duplicate Continuity identity',()=>{
  const record=fixtureRecord('obs_memory'),second=fixtureRecord('obs_memory','Keep the ferry rope dry.')
  const group=(other:string)=>record.replace('\n</obs_memory>','\n\n'+other.slice('<obs_memory>\n'.length))
  const original=copperReply.replace(record,group(second))
  const fixed=rewrapNexusContinuity(original,contract)
  expect(fixed).toBe(copperReply.replace(record,record+'\n'+second))
  expect(rewrapNexusContinuity(fixed!,contract)).toBeUndefined()
  expect(rewrapNexusContinuity(copperReply.replace(record,group(record)),contract)).toBeUndefined()
})
