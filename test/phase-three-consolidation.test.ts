import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,test} from 'vitest'
import {parseOmp,type Gateway,type ProviderEvent} from '../packages/core/src/index.ts'
import {SqliteRepository} from '../packages/database/src/index.ts'
import {gatewaySettings} from '../apps/server/src/bound-planner.ts'
import {generate} from '../apps/server/src/generation.ts'
import {Narrative} from '../apps/server/src/index.ts'
import {phaseThreePractice} from '../apps/server/src/phase-three-practice.ts'
import {prepareGeneration} from '../apps/server/src/prepare-generation.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {closing,fullNexus,opening,prose} from './fixtures/omp.ts'
import {reviewOmpPreset} from './fixtures/omp-reference.ts'

test('recovers a retained structured suffix without publishing the interrupted attempt',async()=>{
  const root=mkdtempSync(join(tmpdir(),'tavern-retained-omp-'))
  const repo=new SqliteRepository(join(root,'practice.sqlite'),undefined,true)
  const app=new Narrative(repo,()=>42,true)
  const owner='synthetic-owner',profile='synthetic-profile'
  try{
    const branch=app.execute(owner,{op:'create',key:'retained-omp',title:'Retained offline fixture'})
    const {preset}=reviewOmpPreset()
    const library=new PresetLibrary(repo)
    library.save('Reviewed trackers',preset)
    library.bindSession(branch,app.view(branch).configuration!.id,{preset:preset.preset,revision:preset.id,
      order:preset.orders[0]!.id,strategy:'native'})
    const full=[opening,prose,fullNexus,closing].join('\n')
    const end=full.indexOf('Thought:')+4
    const prefix=full.slice(0,end),suffix=full.slice(end)
    let calls=0
    const gateway:Gateway={capabilities:{model:'retained-offline',contextLimit:65536,maxOutput:4096,streaming:true,maxChoices:1},
      responseTokens:4096,async discoverModels(){throw Error('Discovery forbidden')},
      async *generate(request):AsyncGenerator<ProviderEvent>{
        calls++
        yield {version:1,id:request.id,seq:1,type:'textDelta',choice:0,text:calls===1?prefix:suffix}
        if(calls===1)yield {version:1,id:request.id,seq:2,type:'failed',code:'interrupted',retryAt:null}
        else{
          yield {version:1,id:request.id,seq:2,type:'choiceEnd',choice:0,reason:'stop'}
          yield {version:1,id:request.id,seq:3,type:'completed'}
        }
      }}
    const context=gatewaySettings(gateway)
    async function run(resume?:string){
      const prepared=prepareGeneration(app,owner,{key:resume?'continue-recovery':'normal-recovery',
        guard:app.view(branch).guard,mode:resume?'continue':'normal',text:resume?'':'What is happening at the quay?'},context,profile,resume)
      const id=app.execute(owner,prepared.command)
      const result=await generate(app,gateway,owner,id,new AbortController().signal,async()=>{},true,
        undefined,prepared.inspection,prepared.settings.estimator)
      return {id,result}
    }
    const interrupted=await run()
    expect(interrupted.result.status).toBe('partial')
    const pending=app.view(branch)
    expect(pending.history.map(row=>row.role)).toEqual(['user'])
    expect(repo.read().candidates[interrupted.id]?.text).toBe(prefix)
    const retry=await run(interrupted.id)
    expect(retry.result.status).toBe('ready')
    expect(app.view(branch).guard).toEqual(pending.guard)
    expect(repo.read().candidates[retry.id]?.text).toBe(full)
    app.execute(owner,{op:'discard',attempt:interrupted.id,key:'discard-old-partial'})
    app.execute(owner,{op:'accept',attempt:retry.id,key:'accept-recovered'})
    const history=app.view(branch).history
    expect(history.map(row=>row.role)).toEqual(['user','assistant'])
    expect(history.at(-1)?.text).toBe(full)
    expect(parseOmp(full,repo.read().attempts[retry.id]!.compilation!.omp!).structure).toBe('valid')
    expect(repo.read().memories).toEqual({})
    expect(calls).toBe(2)
  }finally{repo.close();rmSync(root,{recursive:true,force:true})}
})

test('the disposable practice command requires the reviewed reference',()=>{
  const root=mkdtempSync(join(tmpdir(),'tavern-phase-three-'))
  try{
    expect(()=>phaseThreePractice(root)).toThrow(/Prepare Phase 3/)
    if(process.env.TAVERN_ENGINE_REFERENCE){
      const prepared=phaseThreePractice(root,process.env.TAVERN_ENGINE_REFERENCE)
      expect(phaseThreePractice(root)).toBe(prepared)
      expect(()=>phaseThreePractice(root,process.env.TAVERN_ENGINE_REFERENCE)).toThrow(/EEXIST/)
    }
  }finally{rmSync(root,{recursive:true,force:true})}
})
