import {describe,expect,test} from 'vitest'
import {OmpStream,classifyOmpContinuation,ompDiegetic,ompLimits,ompTrackers,parseOmp,type OmpContract,type OmpElement} from './src/omp.ts'
import {closing,completeOmp,fixtureRecord,footerRecords,fullNexus,loomContract,minds,ompBlock,opening,prose} from '../../test/fixtures/omp.ts'

const contract=(override:Partial<OmpContract>={})=>({...loomContract,...override})
const nexus=(...records:string[])=>['<obs_nexus>',...records,'</obs_nexus>'].join('\n')
function panels(elements:readonly OmpElement[]):Extract<OmpElement,{kind:'tracker'|'diegetic'}>[] {
  return elements.flatMap(item=>item.kind==='nexus'?panels(item.elements):item.kind==='tracker'||item.kind==='diegetic'?[item]:[])
}

describe('Obsidian 0.9.9.7 interpretation',()=>{
  test.each(ompTrackers)('validates $id with every ordered required field and its wrapper',schema=>{
    const snippet=schema.tag==='obs_internal'?minds:fixtureRecord(schema.tag)
    const raw=schema.tag==='obs_world'?snippet+'\n'+prose:nexus(snippet)
    const parsed=parseOmp(raw,contract({trackers:[schema.id],opening:schema.tag==='obs_world'?'required':'off',worldEnd:'off'}))
    expect(parsed.diagnostics).toEqual([])
    const [node]=panels(parsed.elements)
    expect(node?.schema).toEqual(schema)
    expect(raw.slice(node!.span.start,node!.span.end).trimEnd()).toBe(snippet)
    expect(node?.records).toHaveLength(schema.tag==='obs_internal'?2:1)
  })
  test.each(ompDiegetic)('validates $id in its position within the scene',schema=>{
    const snippet=fixtureRecord(schema.tag),raw='Before\n'+snippet+'\nAfter.'
    const parsed=parseOmp(raw,contract({trackers:[],opening:'off',worldEnd:'off',diegetic:[schema.id]}))
    expect(parsed.diagnostics).toEqual([])
    expect(parsed.elements.map(node=>node.kind)).toEqual(['prose','diegetic','prose'])
    const [node]=panels(parsed.elements)
    expect(node?.records[0]?.fields.map(field=>field.name)).toEqual(schema.fields)
    expect(raw.slice(node!.span.start,node!.span.end)).toBe(snippet+'\n')
  })
  test('reads the complete scene, consecutive notices, repeated identity records and all empty category forms',()=>{
    const parsed=parseOmp(completeOmp,loomContract)
    expect(parsed.structure).toBe('valid')
    expect(parsed.diagnostics).toEqual([])
    expect(panels(parsed.elements)).toHaveLength(35)
    const tags=ompTrackers.slice(1).map(schema=>schema.tag)
    const empties=tags.map((tag,index)=>ompBlock(tag,[['State',tag==='obs_economy'?'Unknown':['None','Unknown','Inactive'][index%3]!]]))
    const raw=[opening,prose,nexus(...empties),closing].join('\n')
    const empty=parseOmp(raw,loomContract)
    expect(empty.diagnostics).toEqual([])
    expect(panels(empty.elements).filter(node=>node.empty)).toHaveLength(15)
    const inventory=fixtureRecord('obs_inventory')
    const repeated=parseOmp(nexus(inventory,inventory.replace('Copper lantern','Dry wick')),contract({opening:'off',worldEnd:'off',trackers:['obs-T05']}))
    expect(repeated.diagnostics).toEqual([])
    expect(panels(repeated.elements)).toHaveLength(2)
  })
  test('distinguishes malformed structures, forbidden placement, inactive entries and semantic uncertainty',()=>{
    const early=closing+'\n'+opening
    const raw=[early,fixtureRecord('obs_poster'),
      nexus(footerRecords[2]!,footerRecords[0]!,footerRecords[0]!,fixtureRecord('obs_inventory'),ompBlock('obs_future',[['Name','Unknown']])),
      '<obs_nexus>','<obs_notice>','Title: Stray','</obs_nexus>','The scene keeps going.'].join('\n')
    const response=parseOmp(raw,contract({trackers:['obs-T01','obs-T02','obs-T03','obs-T04'],diegetic:[]}))
    expect(response.structure).toBe('invalid')
    const codes=response.diagnostics.map(issue=>issue.code)
    expect(codes).toEqual(expect.arrayContaining(['world-placement','duplicate-wrapper','duplicate-singleton','after-terminal',
      'tracker-order','disabled-category','disabled-interface','missing-category','unsupported-interface','missing-close','unexpected-nesting']))
    const bad=fixtureRecord('obs_relation').replace('Affinity: 62','Affinity: 107').replace('Trust: 71','Unverified: 3')
    expect(parseOmp(nexus(bad),contract({opening:'off',worldEnd:'off',trackers:['obs-T03']})).diagnostics.map(item=>item.code))
      .toEqual(expect.arrayContaining(['invalid-value','unexpected-field','missing-field']))
    expect(parseOmp('Can we pause the story?',loomContract).uncertainty).toBe('roleplay-or-ooc')
    expect(parseOmp([opening,prose].join('\n'),loomContract).diagnostics.map(issue=>issue.code)).toContain('missing-nexus')
    expect(parseOmp([opening,prose,fullNexus].join('\n'),contract({worldEnd:'adaptive'})).uncertainty).toBe('adaptive-world')
    expect(parseOmp('<obs_nexus bad>',loomContract).diagnostics.map(issue=>issue.code)).toContain('malformed-tag')
  })
  test('preserves CRLF, fragmented Unicode and raw spans at single-unit and varied chunk boundaries',()=>{
    const source=completeOmp.replace('Cold rain','Cold rain ☔ 🐦').replaceAll('\n','\r\n')
    const expected=parseOmp(source,loomContract)
    for(const width of [1,2,3,7,17,128,source.length]){
      const stream=new OmpStream(loomContract)
      for(let start=0;start<source.length;start+=width)stream.append(source.slice(start,start+width))
      expect(stream.finish()).toEqual(expected)
    }
    const stream=new OmpStream(loomContract)
    stream.append(opening+'\n'+prose+'\n<obs_ne')
    expect(stream.snapshot().elements.at(-1)?.kind).toBe('pending')
    stream.append('xus>\n<obs_int')
    expect(stream.snapshot().elements.at(-1)).toMatchObject({kind:'pending',tag:'obs_nexus'})
    expect(stream.finish().structure).toBe('incomplete')
    expect(expected.elements.map(node=>source.slice(node.span.start,node.span.end)).join('')).toBe(source)
  })
  test('bounds bytes, depth, fields, records and diagnostics without content-dependent repair',()=>{
    const unicode='café 🐦\n'+'x'.repeat(128)
    for(const bytes of [5,9,12,18]){
      const limits={...ompLimits,bytes}
      const stream=new OmpStream(loomContract,limits)
      for(let i=0;i<unicode.length;i++)stream.append(unicode[i]!)
      expect(stream.finish()).toEqual(parseOmp(unicode,loomContract,limits))
      expect(stream.finish().diagnostics[0]?.code).toBe('input-limit')
    }
    const fixtures:[string,string,Partial<typeof ompLimits>][]=[
      [minds,'nesting-limit',{nestedDepth:1}],[completeOmp,'record-limit',{records:5}],
      [ompBlock('obs_message',[['Body','z'.repeat(100)]]),'field-limit',{fieldLength:20}]
    ]
    for(const [input,code,limits] of fixtures)
      expect(parseOmp(input,loomContract,{...ompLimits,...limits}).diagnostics.some(issue=>issue.code===code)).toBe(true)
    const damage='</obs_fake>\n'.repeat(100)
    const parsed=parseOmp(damage,loomContract,{...ompLimits,diagnostics:3})
    expect(parsed.structure).toBe('invalid')
    expect(parsed.diagnostics).toHaveLength(3)
  })
  test('classifies structural cutoffs without declaring semantic completion',()=>{
    const base=[opening,prose].join('\n')
    const cases=[
      [base+'\n<obs_ne','partial-tag'],[base+'\n<obs_nexus>\n<obs_status>\nNa','partial-field'],
      [base+'\n<obs_nexus>\n<obs_status>\nName: Ro','partial-field'],
      [base+'\n<obs_nexus>\n<obs_status>\n','open-record'],[base+'\n<obs_nexus>\n','open-nexus'],
      [base,'missing-footer'],[completeOmp,'structurally-complete'],['And then the lantern be','interrupted-narrative'],
      ['Can we pause for a moment?','ambiguous'],[base+'\n</obs_future>','ambiguous']
    ] as const
    for(const [text,status] of cases)expect(classifyOmpContinuation(text,loomContract),text).toBe(status)
    const continuation=contract({mode:'continue',prefixLength:base.length,opening:'allowed'})
    expect(parseOmp('New scene.\n'+opening,continuation).diagnostics.map(item=>item.code)).toContain('world-placement')
    const legacy=fixtureRecord('obs_inventory').replace('Owner: Rowan\n','')
    const legacyFooter=nexus(legacy)
    const legacyContract=contract({mode:'continue',prefixLength:legacyFooter.length,trackers:['obs-T05'],opening:'off',worldEnd:'off'})
    expect(panels(parseOmp(legacyFooter,legacyContract).elements)[0]?.records[0]?.legacy).toBe(true)
    expect(parseOmp(legacyFooter,{...legacyContract,prefixLength:0}).diagnostics.map(item=>item.code)).toContain('missing-field')
  })
})
