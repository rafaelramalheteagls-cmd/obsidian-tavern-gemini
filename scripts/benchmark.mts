import { mkdtempSync,rmSync,statSync,writeFileSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { SqliteRepository } from '../packages/database/src/index.ts'
import { create,begin,finish,accept } from '../packages/chat-engine/src/index.ts'
import { reduceTurn } from '../packages/world-engine/src/index.ts'
import { guardOf } from '../packages/core/src/index.ts'
import { Narrative } from '../apps/server/src/index.ts'
import { plan } from '../apps/server/src/planner.ts'
import assert from 'node:assert/strict'

const results=[]
for(const size of [100,1000,5000,10000]){
  const root=mkdtempSync(join(tmpdir(),'tavern-bench-')),file=join(root,'bench.sqlite')
  const repo=new SqliteRepository(file,undefined,true)
  const app=new Narrative(repo,()=>1)
  try {
    repo.write(s=>{
      create(s,'bench','Ferry log',0)
      for(let i=0;i<size/2;i++){
        const id='turn-'+i
        begin(s,guardOf(s.branches.bench!),'normal',id,'owner',i,'What did you see near marker '+i+'?',reduceTurn)
        finish(s,id,'owner','The river was still beneath the bridge at marker '+i+'.','stop',false)
        accept(s,id,'owner',false,i,reduceTurn)
      }
    })
    const timings={load:[] as number[],plan:[] as number[],publish:[] as number[],select:[] as number[]}
    function measure<T>(key:keyof typeof timings,fn:()=>T) {
      const start=performance.now(),value=fn()
      timings[key].push(Number((performance.now()-start).toFixed(2)))
      return value
    }
    for(let i=0;i<3;i++){
      const view=measure('load',()=>app.view('bench'))
      assert.equal(view.history.length,size)
      const id=app.execute('owner',{op:'begin',guard:view.guard,mode:'alternative',text:'',key:'swipe-'+i})
      const draft=app.context('owner',id)
      const compiled=measure('plan',()=>plan(draft,4096,512))
      assert(compiled.budget.input<=3456)
      app.finish('owner',id,'A silver ripple circles the post.','stop')
      measure('publish',()=>app.execute('owner',{op:'accept',attempt:id,key:'publish-'+i}))
      const next=app.view('bench')
      measure('select',()=>app.execute('owner',{op:'select',guard:next.guard,target:view.guard.head,key:'restore-'+i}))
      assert.equal(app.view('bench').guard.head,view.guard.head)
    }
    const medianMs=Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,[...v].sort((a,b)=>a-b)[1]]))
    const row={messages:size,medianMs,databaseBytes:statSync(file).size,rssBytes:process.memoryUsage().rss,samplesMs:timings}
    results.push(row)
    console.log(size,medianMs)
  } finally {repo.close();rmSync(root,{recursive:true,force:true})}
}
mkdirSync('docs/evidence/phase-1.3',{recursive:true})
writeFileSync('docs/evidence/phase-1.3/benchmark.json',JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,results},null,2)+'\n')
