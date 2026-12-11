import {randomUUID} from 'node:crypto'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Readable} from 'node:stream'
import {expect,test,vi} from 'vitest'
import {defaults,modelDefaults,type Connection} from '@tavern/contracts'
import {nexusEvidence,parseOmp} from '@tavern/core'
import {SqliteRepository} from '@tavern/database'
import {FakeGateway,ProductionGateway} from '@tavern/provider-gateway'
import {copperPrompt,copperResponses} from '../../test/fixtures/copper-reach.ts'
import {Narrative,hash} from './src/index.ts'
import {profileSettings} from './src/bound-planner.ts'
import {ChronicleService} from './src/chronicles.ts'
import {generate} from './src/generation.ts'
import {completionFor,projectedBody} from './src/inspection-artifact.ts'
import {ModelLibrary,modelSettings} from './src/models.ts'
import {phaseThreePractice} from './src/phase-three-practice.ts'
import {prepareGeneration} from './src/prepare-generation.ts'
import {PresetLibrary} from './src/presets.ts'

const io=vi.hoisted(()=>({request:vi.fn()}))
vi.mock('node:dns/promises',()=>({lookup:async()=>[{address:'8.8.8.8'}]}))
vi.mock('node:https',()=>({request:io.request}))
const compact=(messages:{role:string;content:string}[])=>messages.map(m=>({role:m.role,bytes:Buffer.byteLength(m.content),sha256:hash(m.content),
  nexusBlocks:(m.content.match(/<obs_nexus>[\s\S]*?<\/obs_nexus>/g)??[]).map(hash)}))

test.skipIf(!process.env.TAVERN_ENGINE_REFERENCE)('records independent Copper Reach requests through the guarded production adapter with synthetic HTTPS',async()=>{
  const root=phaseThreePractice(mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'matrix-')),process.env.TAVERN_ENGINE_REFERENCE)
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const app=new Narrative(repo,()=>42,true)
  try{
    const seed=Object.values(repo.read().sessions)[0]!
    const initial=app.view(seed.id).configuration!.preset!
    const chronicles=new ChronicleService(app,()=>false,()=>false)
    const presets=new PresetLibrary(repo),models=new ModelLibrary(root,app)
    const profiles=['A','B','C','D','F'].map(scenario=>{
      const profile:Connection={...defaults(randomUUID()),model:'synthetic-copper',name:'Offline matrix',auth:'keyless',
        base:'https://mock.example.invalid/v1',maxOutput:4096,contextLimit:32000,streaming:scenario!=='F',
        supported:['temperature','top_p'],temperature:.8,top_p:.95}
      const strategy=scenario==='C'||scenario==='D'?'compatibility' as const:'native' as const
      const grouping=scenario==='B'||scenario==='D'?'merge' as const:'allow' as const
      const model=models.save({id:randomUUID(),expected:null,fields:{...modelDefaults('DeepSeek'),name:scenario,model:profile.model,
        scope:profile.id,context:32000,maxOutput:4096,supported:profile.supported,streaming:profile.streaming,reasoning:'none',consecutive:grouping}})
      return {scenario,profile,model,strategy,grouping}
    })
    const results=[]
    for(const [index,mock] of copperResponses.entries())for(const {scenario,profile,model,strategy,grouping} of profiles){
      const {branch}=chronicles.create('fixture',{key:'trial-'+scenario+'-'+index,title:'Synthetic trial',campaign:seed.campaign,opening:{kind:'first'},provider:null})
      const config=presets.bindSession(branch,app.view(branch).configuration!.id,{...initial,strategy})
      models.bind({branch,configuration:config,model:{profile:{id:model.id,revision:model.revision}}})
      const key=randomUUID(),settings=modelSettings(profileSettings(profile),models,profile)
      const prepared=prepareGeneration(app,'fixture',{key,mode:'normal',guard:app.view(branch).guard,text:copperPrompt},settings,profile.id)
      const plan=prepared.inspection
      if('dispatchEligible' in plan&&!plan.dispatchEligible){
        expect(grouping).toBe('merge')
        expect(plan.diagnostics.map(item=>item.code)).toContain('message-limit')
        results.push({scenario,index,grouping,strategy,classification:'local-compilation-block',diagnostics:plan.diagnostics.map(item=>item.code),calls:0})
        continue
      }
      const wire=projectedBody(completionFor('op-'+key,'normal',plan,profile.model,profile.streaming),prepared.settings,{gateway:new FakeGateway(),connection:profile})!
      const {messages,...parameters}=wire
      expect(messages.filter(m=>m.role==='user')).toEqual([{role:'user',content:copperPrompt}])
      expect(messages.filter(m=>m.role==='assistant')).toEqual([{role:'assistant',content:
        'Mira raises the blue lantern. “The last ferry leaves on the third bell.”'}])
      expect(parameters).toMatchObject({max_tokens:4096,temperature:.8,top_p:.95,stream:profile.streaming})
      expect(parameters).not.toHaveProperty('stop')
      expect(parameters).not.toHaveProperty('reasoning_effort')
      let actual:typeof wire|undefined
      io.request.mockImplementation((_options,respond)=>({once(){},on(){},end(raw:string){
        actual=JSON.parse(raw)
        const usage={prompt_tokens:13700,completion_tokens:mock.visible?256:0,completion_tokens_details:{reasoning_tokens:64}}
        const frame=(delta:object,finish_reason?:string)=>'data: '+JSON.stringify({model:'synthetic-backend',choices:[{index:0,delta,finish_reason}]})+'\n\n'
        const content=mock.tag==='http-422'?'{}':profile.streaming?
          frame({content:mock.visible.slice(0,70),reasoning_content:'SYNTHETIC_INTERNAL_SIGNAL'})+frame({content:mock.visible.slice(70)},mock.finish!)+
            'data: '+JSON.stringify({choices:[],usage})+'\n\ndata: [DONE]\n\n':
          JSON.stringify({model:'synthetic-backend',choices:[{index:0,message:{content:mock.visible},finish_reason:mock.finish}],usage})
        respond(Object.assign(Readable.from([Buffer.from(content)]),{headers:{},statusCode:mock.tag==='http-422'?422:200}))
      }}))
      const gateway=new ProductionGateway(prepared.settings.wireProfile??profile,()=>null,{base:profile.base,profileId:profile.id,
        expires:Date.now()+30000,model:profile.model,operation:'chat',bodyHash:hash(wire)},prepared.settings.estimator)
      const attempt=app.execute('fixture',prepared.command)
      const started=performance.now()
      const outcome=await generate(app,gateway,'fixture',attempt,new AbortController().signal,async()=>{},true,undefined,plan,prepared.settings.estimator)
      const elapsedMs=Math.round(performance.now()-started)
      expect(actual).toEqual(wire)
      expect(gateway.delivery?.attempts).toBe(1)
      expect('visible' in outcome&&outcome.visible).toBe(mock.visible)
      expect('completed' in outcome&&outcome.completed).toBe(mock.tag!=='http-422')
      const contract='omp' in plan?plan.omp:undefined
      expect(contract?.trackers).toEqual(['obs-T01','obs-T02','obs-T03','obs-T13'])
      const parsed=mock.visible?parseOmp(mock.visible,contract!):undefined
      const nexus=parsed?nexusEvidence(mock.visible,contract!,parsed,mock.finish==='stop'):null
      expect(nexus).toBe(({valid:'recognized',absent:'missing-required',length:'malformed',malformed:'malformed','http-422':null})[mock.tag])
      const wrapper=parsed?.elements.find(item=>item.kind==='nexus')
      const diagnosticCodes=parsed?.diagnostics.map(item=>item.code)??[]
      const checks=parsed?{
        openingWorld:parsed.elements.some(item=>item.kind==='tracker'&&item.schema.tag==='obs_world'&&!item.invalid),
        narrative:parsed.elements.some(item=>item.kind==='prose'&&!!mock.visible.slice(item.span.start,item.span.end).trim()),
        nexusOpen:mock.visible.includes('<obs_nexus>'),nexusClose:mock.visible.includes('</obs_nexus>'),
        trackers:Object.fromEntries(['obs_internal','obs_relation','obs_memory'].map(tag=>[tag,
          wrapper?.elements.some(item=>item.kind==='tracker'&&item.schema.tag===tag&&!item.invalid)??false])),
        closingWorld:parsed.elements.some(item=>item.kind==='tracker'&&item.schema.tag==='obs_world_end'&&!item.invalid),
        fieldOrderError:diagnosticCodes.includes('field-order'),truncated:mock.finish==='length'
      }:null
      if(mock.tag==='valid')expect(checks).toMatchObject({openingWorld:true,narrative:true,nexusOpen:true,nexusClose:true,
        trackers:{obs_internal:true,obs_relation:true,obs_memory:true},closingWorld:true,fieldOrderError:false})
      const projection='projection' in plan?plan.projection:undefined
      const canonical=projection?.canonical??plan.messages
      const modules=Object.fromEntries(['obs-O01','obs-O04','obs-R02'].map(id=>{
        const row=plan.trace.find(item=>item.id===id)
        const index=projection?.canonicalSources.findIndex(sources=>sources.some(source=>source.id===id))??-1
        return [id,{position:row?.position,canonicalPosition:index,canonicalSha256:index<0?null:hash(canonical[index]!.content),
          projectedSha256:row?.position==null?null:hash(plan.messages[row.position]!.content)}]
      }))
      results.push({scenario,index,grouping,strategy,fixture:mock.tag,parameters,context:plan.budget,elapsedMs,
        canonical:compact(canonical),
        projected:compact(messages),requestFingerprint:hash(wire),modules,
        roleCounts:Object.fromEntries(['system','assistant','user'].map(role=>[role,messages.filter(m=>m.role===role).length])),
        delivery:gateway.delivery,terminal:outcome.status,...('error' in outcome?{error:outcome.error}:{}),
        ...('usage' in outcome?{usage:outcome.usage,finish:outcome.finishReason}:{}),nexus,structure:parsed?.structure,
        diagnosticCodes,checks,visibleResponse:mock.visible})
    }
    expect(results).toHaveLength(25)
    expect(JSON.stringify(results)).not.toContain('SYNTHETIC_INTERNAL_SIGNAL')
    if(process.env.TAVERN_MATRIX_EVIDENCE)
      writeFileSync(process.env.TAVERN_MATRIX_EVIDENCE,JSON.stringify({kind:'synthetic-https',liveRequests:0,results},null,2)+'\n')
  }finally{repo.close()}
})
