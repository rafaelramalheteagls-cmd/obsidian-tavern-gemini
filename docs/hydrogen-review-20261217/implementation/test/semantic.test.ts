import {expect,it,vi} from 'vitest'
import {project} from '../apps/web/src/semantic/parse.ts'
import {bytes,envelope,receive,type Part} from '../apps/web/src/semantic/model.ts'
import {ProjectionWindow,type Snapshot,type View} from '../apps/web/src/semantic/controller.ts'
import {hostile,snapshot,story} from './semantic-fixtures.ts'

const panel='<div>x</div>'
it('preserves UTF-16 ranges, protected examples, unclosed fences and exact source',()=>{
  const prose='🌙\r\n`<div>example</div>`\n\\<div>x</div>\n```html\r\n'+panel+'\r\n```\r\n'
  const source=prose+story(false)+'\n~~~\n'+panel
  const result=project(source) as Part[]
  expect(result.map(p=>p.kind)).toEqual(['narrative','panel','narrative','panel','narrative'])
  expect(result.map(p=>source.slice(p.start,p.end)).join('')).toBe(source)
  expect(Object.isFrozen(result)).toBe(true)
  for(const p of result)if(p.kind==='panel'){
    expect(Object.isFrozen(p.root.children)).toBe(true)
    expect(Object.isFrozen(p.root.attrs)).toBe(true)
  }
  expect(project('<div>&lt;script&gt; &amp; **x**</div>')).toMatchObject([{root:{children:['<script> & **x**']}}])
})
it.each(hostile.map((s,i)=>[i,s] as const))('denies hostile fixture %i atomically',(_,s)=>{
  expect(['markup','style']).toContain(project(panel+'\n'+s))
})

const rows=(n:number,m:number)=>'<table><tbody>'+('<tr>'+'<td></td>'.repeat(m)+'</tr>').repeat(n)+'</tbody></table>'
const nested=(n:number)=>'<details><summary>x</summary>'.repeat(n)+'</details>'.repeat(n)
const fixed=bytes(envelope({tag:'div',attrs:{},children:[]},'pt-BR'))
const caps:[string,number,(n:number)=>string][]=[
  ['input',32768,n=>'é'.repeat(16384)+'x'.repeat(n-32768)],
  ['islands',8,n=>(panel+'\n').repeat(n)],
  ['nodes',512,n=>'<div>'+'<span></span>'.repeat(n-1)+'</div>'],
  ['tokens',2048,n=>'<div>'+'a '.repeat(1023)+'x'.repeat(n-2048)+'</div>'],
  ['depth',16,n=>'<div>'.repeat(n)+'</div>'.repeat(n)],
  ['disclosures',2,n=>nested(n)],
  ['columns',6,n=>rows(1,n)],['rows',20,n=>rows(n,1)],
  ['class length',64,n=>'<div class="'+'x'.repeat(n)+'"></div>'],
  ['classes',8,n=>'<div class="'+'a '.repeat(n)+'"></div>'],
  ['output',65536,n=>'<div>'+'"'.repeat(10000)+'x'.repeat(n-fixed-60000)+'</div>']
]
it.each(caps)('checks %s at limit and plus one',(_,limit,make)=>{
  expect(Array.isArray(project(make(limit)))).toBe(true)
  expect(project(make(limit+1))).toBe('limit')
})
it('keeps consent, display identities and late work separate across 100 revoke cycles',()=>{
  vi.stubGlobal('window',globalThis)
  try{
    const worker={postMessage:vi.fn(),terminate:vi.fn(),onmessage:(_e:{data:unknown})=>{}}
    const controller=new ProjectionWindow(new AbortController().signal,()=>worker as unknown as Worker)
    const original=snapshot('unchanged')
    let state:Snapshot=original
    const publish=vi.fn<(v:View|null)=>void>()
    for(let i=0;i<100;i++){
      state={...original,consentGeneration:i,display:{kind:'regex',text:panel,authorized:true,combined:true,decisionVersion:String(i)}}
      const exit=controller.select(()=>state,publish)
      expect(worker.postMessage).toHaveBeenLastCalledWith(panel)
      const late=worker.onmessage
      worker.onmessage({data:project(panel)})
      expect(publish.mock.calls.at(-1)![0]?.original).toBe(original.source)
      exit()
      controller.select(()=>state,publish)()
      expect(worker.postMessage).toHaveBeenCalledTimes(i+1)
      controller.invalidate()
      const calls=publish.mock.calls.length
      late({data:project(panel)})
      expect(publish).toHaveBeenCalledTimes(calls)
    }
  }finally{vi.unstubAllGlobals()}
})

it('checks cloned data before either sink',()=>{
  for(const root of [{tag:'script',attrs:{},children:[]},{tag:'div',attrs:{onclick:'bad'},children:[]}]){
    expect(()=>receive(panel,[{kind:'panel',start:0,end:panel.length,root}] as Part[])).toThrow()
  }
})

it('keeps all authority local, gates OMP and history, expires, kills and ignores late work',()=>{
  vi.useFakeTimers()
  vi.stubGlobal('window',globalThis)
  try{
    const signal=new AbortController()
    const worker={postMessage:vi.fn(),terminate:vi.fn(),onmessage:(_e:{data:unknown})=>{}}
    const create=vi.fn(()=>worker as unknown as Worker)
    const controller=new ProjectionWindow(signal.signal,create)
    const original=snapshot(panel)
    let state:Snapshot=original
    const publish=vi.fn<(v:View|null)=>void>()
    const select=()=>controller.select(()=>state,publish)
    for(const change of [{omp:true},{history:false},{accepted:false},{validated:false},{selected:false},{html:false},
      {visible:false},{imported:true},{expires:Date.now()},{source:'<obs_bad>\n'+panel},
      {display:{kind:'regex' as const,authorized:true,combined:false,text:panel,decisionVersion:'1'}}]){
      state={...original,...change}
      select()
      expect(publish).toHaveBeenLastCalledWith(null)
    }
    state={...original,source:'```\n'+panel}
    select()()
    expect(create).not.toHaveBeenCalled()
    state=original
    select()
    expect(worker.postMessage.mock.calls).toEqual([[panel]])
    const late=worker.onmessage
    vi.advanceTimersByTime(100)
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({result:'timeout'}))
    select()
    late({data:project(panel)})
    state={...state,epoch:2}
    worker.onmessage({data:project(panel)})
    expect(publish).toHaveBeenLastCalledWith(null)
    const exit=select()
    worker.onmessage({data:project(panel)})
    const first=publish.mock.calls.at(-1)![0]!
    exit()
    select()()
    expect(worker.postMessage).toHaveBeenCalledTimes(3)
    state={...state,alternative:'other',expires:Date.now()+200}
    select()
    expect(worker.postMessage).toHaveBeenCalledTimes(4)
    worker.onmessage({data:project(panel)})
    expect(first.original).toBe(panel)
    vi.advanceTimersByTime(200)
    expect(publish).toHaveBeenLastCalledWith(null)
    state=original
    select()
    signal.abort()
    worker.onmessage({data:project(panel)})
    expect(publish).toHaveBeenLastCalledWith(null)
  }finally{vi.unstubAllGlobals();vi.useRealTimers()}
})
