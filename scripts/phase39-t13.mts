import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const sourceHash='4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3'
const insertion=`Each individual Continuity record must have its own complete <obs_memory> opening and </obs_memory> closing wrapper. For multiple records, repeat the entire block. Never place multiple Fact/Source/Relevance groups inside one wrapper. These are formatting examples only. Replace every placeholder with a distinct established fact and its evidence, and never copy the examples into the scene or treat them as state.

<obs_memory>
Fact: [first established fact]
Source: [first evidence source]
Relevance: [first concrete implication]
</obs_memory>

<obs_memory>
Fact: [second established fact]
Source: [second evidence source]
Relevance: [second concrete implication]
</obs_memory>
`

export function experimentalT13(reference:string){
  const bytes=readFileSync(reference)
  if(createHash('sha256').update(bytes).digest('hex')!==sourceHash)throw Error('reference-preset-mismatch')
  const preset=JSON.parse(bytes.toString('utf8')) as {prompts:{identifier:string;content:string}[]}
  const [tracker,...duplicates]=preset.prompts.filter(prompt=>prompt.identifier==='obs-T13')
  const anchor=' Empty tag: obs_memory.}}{{setvar::obs_f_continuity::'
  if(!tracker||duplicates.length||tracker.content.split(anchor).length!==2)throw Error('unexpected-continuity-module')
  tracker.content=tracker.content.replace(anchor,' Empty tag: obs_memory.\n'+insertion+'}}{{setvar::obs_f_continuity::')
  return {bytes:Buffer.from(JSON.stringify(preset,null,2)+'\n'),insertion}
}
