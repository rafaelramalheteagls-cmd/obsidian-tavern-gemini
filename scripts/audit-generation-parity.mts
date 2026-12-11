import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {defaults} from '../packages/contracts/src/index.ts'
import {MemoryRepository} from '../packages/database/src/index.ts'
import {FakeGateway} from '../packages/provider-gateway/src/index.ts'
import {resolvePresetPlan} from '../packages/prompt-engine/src/index.ts'
import {macroRuntime} from '../packages/prompt-engine/src/macros.ts'
import {CharacterLibraryService} from '../apps/server/src/characters.ts'
import {PersonaService} from '../apps/server/src/personas.ts'
import {ChronicleService} from '../apps/server/src/chronicles.ts'
import {Narrative} from '../apps/server/src/index.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {profileSettings} from '../apps/server/src/bound-planner.ts'
import {prepareGeneration} from '../apps/server/src/prepare-generation.ts'
import {inspectArtifact,completionFor,projectedBody} from '../apps/server/src/inspection-artifact.ts'

const [source,capture]=process.argv.slice(2)
assert(source&&capture,'Provide the local original preset and isolated upstream capture paths.')
const bytes=readFileSync(source)
const hash=(content:unknown)=>createHash('sha256').update(typeof content==='string'?content:JSON.stringify(content)).digest('hex')
const sourceHash=createHash('sha256').update(bytes).digest('hex')
assert.equal(sourceHash,'4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
const upstream=JSON.parse(readFileSync(capture,'utf8'))
assert.equal(upstream.sha,'82b64a45c34facbc98ff4b9f33c067d3ccab6a17')
type WireMessage={role:string;content:string}
const fixture=upstream.fixture
const profile={...defaults('synthetic-profile'),name:'Synthetic parity route',base:'https://capture.example.invalid/v1',
  model:'synthetic-model',auth:'keyless' as const,contextLimit:32000,maxOutput:4096,temperature:1,top_p:1,streaming:false,
  supported:['temperature','top_p','frequency_penalty','presence_penalty'] as const}
const target={gateway:new FakeGateway(),connection:{...profile,supported:[...profile.supported]}}
const settings=profileSettings(target.connection)
const tags=['obs_world','obs_world_end','obs_nexus','obs_internal','obs_relation','obs_memory','obs_letter']
const markers=(value:string)=>Object.fromEntries(tags.flatMap(tag=>{
  const open=value.split('<'+tag+'>').length-1,close=value.split('</'+tag+'>').length-1
  return open||close?[[tag,[open,close]]]:[]
}))
const sequence=(messages:WireMessage[])=>messages.map(({role,content})=>({role,sha256:hash(content),length:content.length,
  trimmed:hash(content.trim()),markers:markers(content)}))
const audited=['obs-profile-reset','obs-S00','obs-T01','obs-T02','obs-T03','obs-T13','obs-O01','obs-O02','obs-O04','obs-R02']
const watched=['obs_nexus_open','obs_nexus_close','obs_a_internal','obs_t_internal','obs_f_internal',
  'obs_a_relations','obs_t_relations','obs_f_relations','obs_a_continuity','obs_t_continuity','obs_f_continuity','obs_f_world','obs_f_end']
const cases=[]
for(const strategy of ['compatibility','native'] as const)for(const order of ['100001','100000']){
  const repo=new MemoryRepository()
  const app=new Narrative(repo,()=>42,true)
  const presets=new PresetLibrary(repo)
  const revision=presets.stage(bytes)
  presets.save('Reviewed reference',revision)
  const character=fixture.character
  const card=new CharacterLibraryService(repo,()=>false).save({fields:{kind:'character',name:character.name,
    description:character.description,personality:character.personality,scenario:character.scenario,firstMessage:character.first_mes,
    alternateGreetings:[],exampleDialogue:character.mes_example,systemPrompt:character.system_prompt,postHistoryInstructions:character.post_history_instructions,
    creatorNotes:'',privateNotes:'',creator:'',characterVersion:'',lorebook:null,extensions:{},avatar:null,cover:null},tags:[],collections:[]})
  const player=new PersonaService(repo,()=>false).save({fields:{...fixture.persona,avatar:null,background:'',appearance:'',personality:'',privateNotes:''},tags:[]})
  const chronicles=new ChronicleService(app,()=>false,()=>false)
  const campaign=chronicles.campaign({title:'Synthetic comparison',description:'',cover:null,character:card.character.id,
    defaultCharacterRevision:card.revision.id,defaultPersonaRevision:player.revision.id})
  const binding={preset:revision.preset,revision:revision.id,order,strategy}
  const createBranch=(label:string)=>{
    const {branch}=chronicles.create('probe',{title:'Parity',key:'synthetic-parity-'+label,campaign:campaign.id,provider:null,opening:{kind:'first'}})
    presets.bindSession(branch,app.view(branch).configuration!.id,binding)
    return branch
  }
  const mainBranch=createBranch('complete')
  for(const kind of ['initial','history','regenerate','continue','malformed','partial'] as const){
    const historicalVariant=kind==='malformed'||kind==='partial'
    const branch=historicalVariant?createBranch(kind):mainBranch
    if(historicalVariant){
      const prepared=prepareGeneration(app,'probe',{key:'prime-'+kind,guard:app.view(branch).guard,mode:'normal',text:fixture.first},settings,target.connection.id)
      const attempt=app.execute('probe',prepared.command)
      app.finish('probe',attempt,upstream.historyVariants[kind],kind==='partial'?'interrupted':'stop')
      app.execute('probe',{op:kind==='partial'?'acceptPartial':'accept',key:'accept-prime-'+kind,attempt})
    }
    const mode=kind==='continue'||kind==='regenerate'?kind:'normal'
    const prepared=prepareGeneration(app,'probe',{key:'probe-'+kind,guard:app.view(branch).guard,mode,
      text:kind==='initial'?fixture.first:mode==='normal'?fixture.next:''},settings,target.connection.id)
    const plan=inspectArtifact(prepared.inspection,prepared.context,settings,target,'probe-'+kind)
    const projected=plan.status==='blocked'?undefined:projectedBody(completionFor('probe-'+kind,mode,plan,profile.model,false),settings,target)
    const upstreamBody=upstream.captured.find((entry:{case:string})=>entry.case===order+'/'+kind)?.body
    assert(upstreamBody,'missing upstream capture')
    const {messages:actual,...upstreamParameters}=upstreamBody as {messages:WireMessage[];[key:string]:unknown}
    const {messages:wire,...parameters}=projected??{messages:[]}
    const tavernParameters=projected?parameters:null
    const canonical=plan.pro.canonical??plan.messages
    const activation=resolvePresetPlan(revision,binding,mode)
    const runtime=macroRuntime({char:character.name,user:fixture.persona.name})
    const modules=[]
    for(const entry of activation.ordered){
      if(entry.kind!=='template'||!entry.template?.trim())continue
      const result=runtime.expand(entry.id,entry.template)
      if(!audited.includes(entry.id))continue
      const positions=plan.trace.find(row=>row.id===entry.id)?.positions??[]
      const variables=entry.id==='obs-S00'||/^obs-T/.test(entry.id)?Object.fromEntries(watched.map(name=>{
        const value=runtime.expand('local-audit-read','{{getvar::'+name+'}}').text
        return [name,{bytes:Buffer.byteLength(value),sha256:hash(value),markers:markers(value)}]
      })):undefined
      modules.push({id:entry.id,bytes:result.expandedBytes,sha256:hash(result.text),positions,
        role:entry.role??'system',depth:entry.placement?.depth,order:entry.placement?.order,markers:markers(result.text),variables})
    }
    const historical=wire.filter(item=>item.role==='assistant').map(item=>markers(item.content))
    const nexusBlock=(value:string)=>/<obs_nexus>[\s\S]*?<\/obs_nexus>/u.exec(value)?.[0]??''
    const blocks=(messages:WireMessage[])=>messages.map(item=>nexusBlock(item.content)).filter(Boolean).map(hash)
    cases.push({strategy,order,kind,status:plan.status??'compiled',capture:{messageCount:actual.length,parameters:upstreamParameters,
      messages:sequence(actual),nexusBlockHashes:blocks(actual)},tavern:{
      canonical:sequence(canonical),projected:sequence(wire),parameters:tavernParameters,nexusBlockHashes:blocks(wire),
      macros:plan.macroEvents?.length,context:plan.budget,diagnostics:plan.diagnostics?.map(item=>item.code),historical,
      modules},equalWire:JSON.stringify(actual)===JSON.stringify(wire),
      matchingParameters:tavernParameters?Object.entries(upstreamParameters).every(([key,value])=>Object.is(tavernParameters[key],value))&&
        Object.keys(upstreamParameters).length===Object.keys(tavernParameters).length:null,
      matchingRoleAndContent:wire.filter(item=>actual.some(other=>other.role===item.role&&other.content===item.content)).length})
    if(kind==='initial'||kind==='history'){
      const attempt=app.execute('probe',prepared.command)
      app.finish('probe',attempt,upstream.output,'stop')
      app.execute('probe',{op:'accept',key:'accept-'+kind,attempt})
    }
  }
}
console.log(JSON.stringify({sourceHash,upstream:upstream.sha,capturedRequests:upstream.captured.length,
  fixture:{...fixture,visibleMockResponse:upstream.output,historyVariants:upstream.historyVariants},cases},null,2))
