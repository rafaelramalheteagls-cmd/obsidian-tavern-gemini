import {expect,test} from 'vitest'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {defaults} from '@tavern/contracts'
import {Profiles} from './src/profiles.ts'
import {OwnerAccess} from './src/access.ts'
import {LiveReviews} from './src/live.ts'
import {compileBound,type ContextProjection,type ContextSlot} from '@tavern/prompt-engine'
import type {Message,PresetRevision} from '@tavern/core'
import {MemoryRepository} from '@tavern/database'
import {literalPreset,captureGateway} from '../../test/fixtures/compilation.ts'
import {Narrative} from './src/index.ts'
import {PresetLibrary} from './src/presets.ts'
import {isBoundPlan} from './src/planner.ts'
import {CharacterLibraryService} from './src/characters.ts'
import {PersonaService} from './src/personas.ts'
import {ChronicleService} from './src/chronicles.ts'
import {gatewaySettings} from './src/bound-planner.ts'
import {prepareGeneration,requireDispatchable} from './src/prepare-generation.ts'
import {generate} from './src/generation.ts'

const empty={state:'empty',messages:[]} as const
const markers:Record<ContextSlot,ContextProjection>={worldInfoBefore:empty,personaDescription:empty,charDescription:empty,
  charPersonality:empty,scenario:empty,worldInfoAfter:{state:'unavailable',messages:[]},dialogueExamples:empty,chatHistory:empty}
const guide=literalPreset()
const binding={preset:guide.preset,revision:guide.id,order:'main',strategy:'native'} as const
function compile(revision=guide,mode:'normal'|'continue'|'impersonate'|'alternative'='normal',history:readonly Message[]=[],prefix=''){
  return compileBound({revision,binding,mode,markers:{...markers,chatHistory:history.length?{state:'available',messages:history}:empty},
    prefix,contextLimit:4096,output:128,margin:128})
}

test('anchors relative modules to the selected scope and applies stable numeric depth ordering',()=>{
  const user={role:'user',content:'Where is the ferry?'} as const
  const result=compile(guide,'normal',[user])
  expect(result.status).toBe('compiled')
  expect(result.messages.slice(-7)).toEqual([
    {role:'assistant',content:'Watch the tide.'},{role:'user',content:'One marked buoy.'},{role:'system',content:'Stay near the bank.'},
    {role:'system',content:'The tide table is posted.'},user,{role:'system',content:'Listen for the bell.'},{role:'system',content:'The end marker.'}])
  expect(result.trace.find(item=>item.id==='clamp')).toMatchObject({reason:'clamped',placement:'depth',boundary:0,forbidOverrides:true,
    sourceRole:null,effectiveRole:'system'})
  expect(result.trace.find(item=>item.id==='tail')).toMatchObject({sourceIndex:19,definitionIndex:0})
  expect(result.trace.find(item=>item.id==='worldInfoAfter')?.reason).toBe('unavailable')
  expect(result.trace.find(item=>item.id==='separator')?.position).toBeNull()
  expect(result.trace.find(item=>item.id==='wide')?.reason).toBe('conflict')
  expect(compile().trace.find(item=>item.id==='chatHistory')?.reason).toBe('empty')
  const compatibility=compileBound({revision:guide,binding:{...binding,strategy:'compatibility',order:'alternate'},
    mode:'normal',markers,prefix:'',contextLimit:4096,output:128,margin:128})
  expect(compatibility.messages.map(message=>message.content)).toContain('Write a detailed scene.')
  expect(compatibility.messages.map(message=>message.content)).not.toContain('Speak as the harbor keeper.')
  expect(compatibility.diagnostics).toContainEqual({code:'compatibility-depth-ties',severity:'limited'})
  const grouped=compileBound({revision:guide,binding,mode:'normal',group:true,markers,prefix:'',
    contextLimit:4096,output:128,margin:128})
  expect(grouped.trigger).toBe('group_chat')
  expect(grouped.messages.map(message=>message.content)).toContain('Allow an ensemble voice.')
})

test('blocks macrolike syntax intact, unknown and duplicate markers, and budgets that cannot fit',()=>{
  const raw='Use {{unsupported::literal}}.'
  const unresolved=literalPreset(raw)
  const blocked=compile(unresolved)
  expect(blocked.messages).toEqual([])
  expect(blocked.diagnostics).toContainEqual({code:'unsupported-macro',severity:'blocked',module:'unresolved'})
  expect(unresolved.modules.at(-1)?.template).toBe(raw)
  const badMarkers={...guide,modules:guide.modules.map(item=>item.id==='worldInfoAfter'?{...item,marker:{slot:'chatHistory'}}:item)}
  expect(compile(badMarkers).diagnostics.some(item=>item.code==='duplicate-context-marker')).toBe(true)
  const unknown={...guide,modules:guide.modules.map(item=>item.id==='worldInfoAfter'?{...item,marker:{slot:'alien'}}:item)}
  expect(compile(unknown).diagnostics.some(item=>item.code==='unknown-context-marker')).toBe(true)
  const squeezed=compileBound({revision:guide,binding,mode:'normal',markers,prefix:'',contextLimit:140,output:128,margin:128})
  expect(squeezed.status).toBe('blocked')
  expect(squeezed.messages).toEqual([])
  expect(squeezed.diagnostics.some(item=>item.code==='context-overflow')).toBe(true)
})

function make(custom?:PresetRevision){
  const repo=new MemoryRepository(),app=new Narrative(repo,()=>42)
  const library=new PresetLibrary(repo)
  const branch=app.execute('owner',{op:'create',title:'Synthetic ferry',key:'ferry'})
  if(custom){
    library.save('Literal',custom)
    library.bindSession(branch,branch,binding)
  }
  return {repo,app,library,branch}
}
test('keeps the unbound planner contract and rejects stale prepared configuration before a user write',()=>{
  const {repo,app,library,branch}=make()
  const base=app.view(branch).guard
  const command={key:'first',guard:base,mode:'normal' as const,text:'lantern'}
  const legacy=prepareGeneration(app,'owner',command,gatewaySettings(captureGateway([])))
  expect(legacy.inspection.policy).toBe('native-1')
  expect(legacy.inspection.messages.some(item=>item.content.startsWith('Purse before'))).toBe(true)
  library.save('Literal',guide)
  library.bindSession(branch,branch,binding)
  expect(()=>app.execute('owner',legacy.command)).toThrow('stale')
  expect(repo.read().attempts).toEqual({})
  expect(app.view(branch).history).toEqual([])
})

test('pins character, persona and an older preset revision while excluding private fields',()=>{
  const {app,repo,library}=make()
  const character=new CharacterLibraryService(repo,()=>true).save({fields:{
    name:'Iona',kind:'character',description:'Harbor keeper',personality:'Patient',scenario:'Copper quay',
    firstMessage:'The first bell rings.',alternateGreetings:[],exampleDialogue:'A fictional dialogue',
    systemPrompt:'PRIVATE_OVERRIDE',postHistoryInstructions:'PRIVATE_POST',creatorNotes:'PRIVATE_CREATOR',privateNotes:'PRIVATE_CARD',
    creator:'PRIVATE_AUTHOR',characterVersion:'',lorebook:{entries:[{content:'PRIVATE_BOOK'}]},extensions:{fixture:'PRIVATE_EXTENSION'},avatar:null,cover:null
  },tags:['PRIVATE_TAG'],collections:[]})
  const persona=new PersonaService(repo,()=>true).save({fields:{name:'Lark',description:'Ferry guest',avatar:null,background:'Maps harbors',
    appearance:'Copper coat',personality:'Quiet',privateNotes:'PRIVATE_PERSONA'},tags:['PRIVATE_TAG']})
  library.save('Literal',guide)
  const chronicles=new ChronicleService(app,()=>true,()=>true)
  const campaign=chronicles.campaign({title:'Fixture',description:'',cover:null,character:character.character.id,
    defaultCharacterRevision:character.revision.id,defaultPersonaRevision:persona.revision.id})
  const branch=chronicles.create('owner',{title:'First',key:'fixture-session',campaign:campaign.id,provider:null,opening:{kind:'first'}}).branch
  library.bindSession(branch,branch,binding)
  library.save('Newer',{...guide,id:'literal-v2',number:2,prior:guide.id,modules:guide.modules.map(item=>({...item,revision:'literal-v2',
    ...(item.id==='voice'?{template:'LATEST_ONLY'}:{})}))})
  const picked=prepareGeneration(app,'owner',{key:'new-user',guard:app.view(branch).guard,mode:'normal',text:'Look.'},gatewaySettings(captureGateway([]))).inspection
  expect(isBoundPlan(picked)&&picked.binding.revision).toBe(guide.id)
  expect(picked.messages.filter(item=>item.content==='The first bell rings.')).toEqual([{role:'assistant',content:'The first bell rings.'}])
  const serialized=JSON.stringify(picked.messages)
  expect(serialized).not.toMatch(/PRIVATE_|LATEST_ONLY|Purse before/)
  for(const value of ['Harbor keeper','Patient','Copper quay','A fictional dialogue','Ferry guest','Maps harbors','Copper coat','Quiet'])
    expect(serialized).toContain(value)
})

test('sends the exact frozen plan once, excludes sibling lineages and preserves Continue and draft invariants',async()=>{
  const {app,repo,branch}=make(guide)
  const calls:{content:readonly Message[]}[]=[]
  const gateway=captureGateway(calls),settings=gatewaySettings(gateway)
  function prepare(key:string,mode:'normal'|'alternative'|'regenerate'|'continue'|'impersonate',text=''){
    return prepareGeneration(app,'owner',{guard:app.view(branch).guard,key,mode,text},settings)
  }
  const first=prepare('first','normal','Literal {{user}}')
  const firstAgain=prepare('first','normal','Literal {{user}}')
  expect(firstAgain.inspection).toEqual(first.inspection)
  expect(repo.read().attempts).toEqual({})
  const send=async(value:typeof first,select=true)=>{
    requireDispatchable(value.inspection)
    const id=app.execute('owner',value.command)
    return generate(app,gateway,'owner',id,new AbortController().signal,async()=>{},select,undefined,value.inspection)
  }
  await send(first)
  expect(calls[0]?.content).toBe(first.inspection.messages)
  expect(repo.read().attempts['op-first']?.compilation?.planDigest).toBe(first.inspection.digest)
  expect(calls[0]?.content.filter(item=>item.content==='Literal {{user}}')).toHaveLength(1)
  const accepted=app.view(branch)
  const alt=prepare('alternate','alternative')
  expect(JSON.stringify(alt.inspection.messages)).not.toContain('synthetic ferry reply')
  await send(alt,false)
  app.execute('owner',{op:'discard',key:'discard-alt',attempt:'op-alternate'})
  expect(app.view(branch).guard).toEqual(accepted.guard)
  const replacement=prepare('regenerate','regenerate')
  expect(JSON.stringify(replacement.inspection.messages)).not.toMatch(/synthetic ferry reply|Offer another view/)
  const continuing=prepare('continue','continue')
  const prefix=accepted.history.at(-1)!.text
  expect(continuing.inspection.messages.filter(item=>item.content===prefix)).toHaveLength(1)
  await send(continuing)
  expect(app.view(branch).history.at(-1)?.text).toBe(prefix+' A synthetic ferry reply.')
  const before=app.view(branch).guard
  const draft=await send(prepare('draft','impersonate'))
  expect(draft.status).toBe('draft')
  expect(app.view(branch).guard).toEqual(before)
  const after=app.view(branch).guard
  app.execute('owner',{op:'select',key:'choose-old',guard:after,target:accepted.guard.head})
  expect(calls).toHaveLength(4)
  expect(()=>app.execute('owner',replacement.command)).toThrow('stale')
})

test('a blocked preflight leaves no attempt or turn and never reaches the mock gateway',()=>{
  const {app,repo,branch}=make(literalPreset('Use {{unsupported}}.'))
  const calls:{content:readonly Message[]}[]=[]
  const frozen=prepareGeneration(app,'owner',{guard:app.view(branch).guard,key:'blocked',mode:'normal',text:'Leave no writes.'},gatewaySettings(captureGateway(calls)))
  expect(()=>requireDispatchable(frozen.inspection)).toThrow('compilation-blocked')
  expect(repo.read().attempts).toEqual({})
  expect(app.view(branch).history).toHaveLength(0)
  expect(calls).toHaveLength(0)
})


test('a blocked live compilation does not consume a request or token reservation',()=>{
  const {app,repo,branch,library}=make(literalPreset('Use {{unsupported}}.'))
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'compile-access-'))
  const profiles=new Profiles(root)
  const profile={...defaults('49102916-c0b1-4201-91d0-997c923e7a0d'),name:'Fixture',base:'https://fixture.example.invalid/v1',
    auth:'keyless' as const,model:'synthetic-model'}
  profiles.save(profile);profiles.select(profile.id)
  const access=new OwnerAccess(root,profiles,()=>1000)
  access.pair('owner')
  const scope=access.activate('owner',{profile,provisioned:false,consent:'confirmed-free',
    settings:{operations:['normal'],requests:2,tokens:4000,minutes:10,remember:false,billing:'free',transient:false}})
  const calls:{content:readonly Message[]}[]=[]
  const reviews=new LiveReviews(root,profiles,app,captureGateway(calls),()=>1000)
  const command={key:'9fef9c65-562f-4807-b36c-638232f3254a',guard:app.view(branch).guard,mode:'normal',text:'Fixture.'}
  expect(()=>reviews.direct('owner',{version:scope.version,profileId:profile.id,command},access)).toThrow('compilation-blocked')
  const clean={...guide,id:'literal-v2',prior:guide.id,number:2,modules:guide.modules.map(module=>({...module,revision:'literal-v2'}))}
  library.save('Clean',clean)
  library.bindSession(branch,app.view(branch).configuration!.id,{...binding,revision:'literal-v2'})
  expect(()=>reviews.direct('owner',{version:scope.version,profileId:profile.id,
    command:{...command,inspectionDigest:'0'.repeat(64)}},access)).toThrow('stale')
  expect(access.status('owner')).toMatchObject({remaining:2,available:4000})
  expect(repo.read().attempts).toEqual({})
  expect(calls).toEqual([])
})
