import {expect,test,type Locator} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {modelDefaults,type Inspection} from '../../packages/contracts/src/index.ts'
import {projectRoles,type Gateway,type ProviderEvent} from '../../packages/core/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {ModelLibrary} from '../../apps/server/src/models.ts'
import {PresetLibrary} from '../../apps/server/src/presets.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {closing,fullNexus,ompPreset,opening,prose} from '../fixtures/omp.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('inspects exact artifacts, compares locally, and exports bounded evidence in both layouts',async({page,context})=>{
  test.setTimeout(90000)
  page.setDefaultTimeout(7000)
  const root=mkdtempSync(join(tmpdir(),'tavern-inspector-'))
  const repo=new SqliteRepository(join(root,'offline.sqlite'))
  const story=new Narrative(repo,()=>42),presets=new PresetLibrary(repo),models=new ModelLibrary(root,story)
  const base=ompPreset()
  const tone=base.modules.find(item=>item.id==='obs-O02')!
  const styles=[
    {...tone,id:'gentle-style',name:'Reflective narration',category:'style' as const,template:'Use a measured, reflective narrative voice.'},
    {...tone,id:'concise-style',name:'Concise narration',category:'style' as const,template:'Keep the scene brief and grounded.'}
  ]
  const modules=[...base.modules.map(item=>item.id==='obs-O01'?
    {...item,name:'Opening Protocol',template:'{{setvar::waterline::rising}}{{trim}}Write the quay scene for {{user}}.'}:item),...styles]
  const preset={...base,modules,orders:base.orders.map(order=>({...order,
    entries:[...order.entries,...styles.map(item=>({module:item.id,enabled:true,source:{}}))]})),
    conflicts:[...base.conflicts,{kind:'prefer' as const,id:'brief-over-reflective',winner:'concise-style',suppress:['gentle-style']}]}
  presets.save('Harbor protocol',preset)
  const broken={...preset,preset:'broken-workshop',id:'broken-v1',modules:modules.map(item=>({...item,revision:'broken-v1',
    ...(item.id==='obs-O01'?{template:'{{setvar::waterline::{{user}}}}'}:{})}))}
  presets.save('Interrupted protocol',broken)
  const model=models.save({id:'f5bb25e6-822b-45ad-97ec-d009873d788a',expected:null,
    fields:{...modelDefaults('GLM'),name:'Harbor display model',model:'harbor-offline',scope:'offline',
      context:2048,maxOutput:1024,streaming:true,roles:['developer','assistant','user'],normalization:'system-as-developer',
      consecutive:'merge',budget:{kind:'history-priority',protect:2,priorities:['history']}}})
  function branch(key:string,title:string,blocked=false){
    const id=story.execute('owner',{op:'create',key,title})
    const chosen=blocked?broken:preset
    presets.bindSession(id,id,{preset:chosen.preset,revision:chosen.id,order:'fixture',strategy:'native'})
    models.bind({branch:id,configuration:story.view(id).configuration!.id,model:{profile:{id:model.id,revision:model.revision}}})
    return id
  }
  const quay=branch('inspector-quay','Inspector Quay')
  branch('broken-quay','Blocked Workshop',true)
  let seeded=''
  for(let i=1;i<=8;i++){
    seeded=story.execute('owner',{op:'begin',key:'seed-'+i,guard:story.view(quay).guard,mode:'normal',
      text:('I inspect marker '+i+' along the lower quay and note a flicker near the shed. ').repeat(9)})
    story.finish('owner',seeded,'Mira checks the west lantern and marks the rungs on the schedule board. '.repeat(9),'stop')
    story.execute('owner',{op:'accept',attempt:seeded,key:'saved-'+i})
  }
  const calls:{role:string;content:string}[][]=[]
  const gateway:Gateway={capabilities:{model:'harbor-offline',contextLimit:8192,maxOutput:1024,streaming:true,maxChoices:1},
    responseTokens:256,async discoverModels(){throw Error('unexpected discovery')},
    async *generate(request):AsyncGenerator<ProviderEvent>{
      calls.push(projectRoles(request.messages,request.normalization))
      yield {version:1,id:request.id,seq:1,type:'reasoningDelta',choice:0,exposed:'PRIVATE_SYNTHETIC_REASONING'}
      yield {version:1,id:request.id,seq:2,type:'textDelta',choice:0,text:[opening,prose,fullNexus,closing].join('\n')}
      yield {version:1,id:request.id,seq:3,type:'usage',usage:{source:'provider',input:214,output:11,reasoning:2,total:225}}
      yield {version:1,id:request.id,seq:4,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:5,type:'completed'}
    }}
  const host=await openLocal(repo,gateway,true,root)
  const outside:string[]=[]
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const scope=page.getByRole('dialog')
  const section=scope.getByRole('navigation',{name:'Inspector sections'})
  const navigate=async(name:string)=>section.getByRole('button',{name,exact:true}).click()
  const shot=async(name:string,anchor?:Locator)=>{
    if(anchor)await anchor.evaluate(element=>element.scrollIntoView({block:'start'}))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.textContent?.includes('#pair='))).toBe(false)
    const modal=await scope.count()?await scope.boundingBox():null
    if(modal&&page.viewportSize()!.width===390){
      expect(modal).toMatchObject({x:0,y:0,width:390,height:844})
      const header=await scope.locator('.inspectHeader').boundingBox()
      expect(header!.y).toBeGreaterThanOrEqual(0)
      expect(header!.y+header!.height).toBeLessThan(140)
    }
    await page.screenshot({path:'test-results/phase-3.7/'+name+'.png',animations:'disabled'})
  }
  const prompt=async()=>{await button('Inspect prompt').click();await expect(scope.getByText('Prompt Inspector Pro')).toBeVisible()}
  const close=async()=>{await scope.getByRole('button',{name:'Close',exact:true}).click();await expect(scope).toHaveCount(0)}
  const mobile=scope.getByLabel('Inspector section',{exact:true})
  try{
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin);return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('Inspector Quay').click()
    await button('Quick Inspector').click()
    await expect(page.getByRole('region',{name:'Quick Inspector'})).toContainText('Estimated input')
    await shot('01-desktop-quick')
    await button('Quick Inspector').click()
    await page.getByRole('textbox',{name:'Write a message…'}).fill('PRIVATE_SYNTHETIC_DRAFT: What does the harbor bell mean?')
    const reviewedResponse=page.waitForResponse(response=>response.url().endsWith('/api/inspect/preview')&&response.ok())
    await prompt()
    const reviewed=await (await reviewedResponse).json() as Inspection
    expect(reviewed.status).toBe('compiled')
    expect(reviewed.pro?.canonical?.length).toBeGreaterThan(reviewed.messages.length)
    await expect(scope.getByText('A preview provides no evidence of provider receipt.')).toBeVisible()
    await shot('02-desktop-overview')
    await button('Fullscreen').focus()
    await page.keyboard.press('Enter')
    await expect(button('Exit fullscreen')).toBeVisible()
    expect((await scope.boundingBox())?.width).toBe(1920)
    await button('Exit fullscreen').click()

    await navigate('Messages')
    const messages=scope.locator('#inspect-messages')
    await messages.getByLabel('Filter message role').selectOption('system')
    await expect(messages.getByText('1 · System',{exact:true})).toBeVisible()
    await shot('03-desktop-final-messages',messages)
    await messages.getByLabel('Filter message role').selectOption('')
    await button('Projected provider messages').click()
    await expect(messages.getByText('1 · Developer',{exact:true})).toBeVisible()
    await shot('04-desktop-projected-messages',messages)
    await button('Safe request parameters').click()
    await expect(messages.locator('pre')).toContainText('"max_tokens": 256')
    await navigate('Activation')
    const search=scope.getByRole('searchbox',{name:'Search inspection'})
    await search.fill('Opening Protocol')
    const emitted=scope.locator('#inspect-activation').getByRole('button',{name:/Show emitted message/}).first()
    await expect(emitted).toBeVisible()
    await shot('05-desktop-activation',scope.locator('#inspect-activation'))
    await emitted.focus()
    await page.keyboard.press('Enter')
    await expect(messages.locator('.inspectMessage:focus')).toHaveCount(1)
    await search.fill('waterline')
    await navigate('Macro Trace')
    await scope.getByText('Macro evaluation',{exact:false}).click()
    await expect(scope.locator('.inspectMacroList')).toContainText('waterline')
    await shot('06-desktop-macros',scope.locator('#inspect-macros'))
    await search.fill('')
    await navigate('Budget')
    const ledger=scope.locator('#inspect-budget')
    await expect(ledger.getByText('Projected input estimate')).toBeVisible()
    await shot('07-desktop-budget',ledger)
    await ledger.getByText('Removed context',{exact:false}).click()
    await ledger.getByText('Oldest eligible turns',{exact:false}).click()
    await expect(ledger.getByText('Whole turns were removed together.')).toBeVisible()
    await shot('08-desktop-history-reductions',ledger.locator('.budgetRemoved'))
    await navigate('Model')
    await expect(ledger.getByText('Pinned model revision',{exact:false})).toBeVisible()
    await shot('09-desktop-model',ledger.locator('.budgetDetails>details').first())
    await navigate('OMP Contracts')
    await expect(scope.getByText('Required for structured roleplay')).toBeVisible()
    await shot('10-desktop-omp',scope.locator('#inspect-omp'))

    await navigate('Compare')
    const before=repo.read()
    await button('Compare offline').click()
    const comparison=scope.locator('.inspectComparisonResult')
    await expect(comparison).toBeVisible()
    await comparison.getByText('Activation differences',{exact:false}).click()
    await expect(comparison.getByText('gentle-style',{exact:true})).toBeVisible()
    expect(repo.read()).toEqual(before)
    expect(calls).toHaveLength(0)
    await shot('11-desktop-comparison',comparison)
    await page.setViewportSize({width:390,height:844})
    await mobile.selectOption('compare')
    await shot('18-mobile-comparison',comparison)
    await mobile.selectOption('overview')
    await shot('14-mobile-navigation')
    await mobile.selectOption('messages')
    await button('Canonical messages').click()
    await shot('15-mobile-messages',messages)
    await mobile.selectOption('budget')
    await shot('16-mobile-budget',ledger)
    await page.setViewportSize({width:1920,height:1080})
    await navigate('Export')
    await button('Prepare redacted export').click()
    const exportPreview=scope.locator('.inspectExportPreview pre')
    const exported=await exportPreview.textContent()
    expect(JSON.parse(exported!)).toMatchObject({schemaVersion:1,fingerprint:reviewed.digest})
    expect(exported).not.toMatch(/PRIVATE_SYNTHETIC_DRAFT|PRIVATE_SYNTHETIC_REASONING|authorization|messages":/)
    const download=page.waitForEvent('download')
    await button('Download JSON').click()
    expect((await download).suggestedFilename()).toBe('tavern-inspector-diagnostics-v1.json')
    await shot('13-desktop-safe-export',scope.locator('#inspect-export'))
    await close()

    await button('Send').click()
    await expect(page.locator('.ompResponse').last()).toContainText(prose)
    expect(calls).toEqual([reviewed.messages.map((message,index)=>({...message,role:reviewed.pro!.request!.roles[index]}))])
    await prompt()
    await navigate('History')
    const history=scope.locator('#inspect-history')
    await history.getByLabel('Historical attempt').selectOption(seeded)
    await button('Inspect attempt').click()
    await expect(history.getByText('Exact historical messages and request body are unavailable.')).toBeVisible()
    const accepted=story.view(quay).history.at(-1)!.attempt!
    await history.getByLabel('Historical attempt').selectOption(accepted)
    await button('Inspect attempt').click()
    await expect(history.getByText('Gateway invocation observed',{exact:false})).toBeVisible()
    await expect(history.getByText('Provider-reported input / output / reasoning',{exact:false})).toContainText('214 / 11 / 2')
    await history.getByText('OMP structural diagnostics',{exact:false}).click()
    await shot('12-desktop-historical',history.locator('.inspectHistoricalRecord'))
    await close()

    await openWorkspaceNavigation(page)
    await button('Blocked Workshop').click()
    await prompt()
    await navigate('Diagnostics')
    await expect(scope.getByText('Nested macro calls are outside the reviewed subset.')).toBeVisible()
    await shot('19-desktop-diagnostics',scope.locator('#inspect-diagnostics'))
    await page.setViewportSize({width:390,height:844})
    await mobile.selectOption('diagnostics')
    await shot('17-mobile-diagnostics',scope.locator('#inspect-diagnostics'))
    await close()
    await page.locator('.navToggle').click()
    await page.getByLabel('Language',{exact:true}).selectOption('pt-BR')
    await openWorkspaceNavigation(page)
    await button('Blocked Workshop').click()
    await button('Inspecionar prompt').click()
    await scope.getByLabel('Seção do inspetor',{exact:true}).selectOption('diagnostics')
    await expect(scope.getByText('Chamadas de macro aninhadas estão fora do subconjunto verificado.')).toBeVisible()
    await shot('20-mobile-portuguese',scope.locator('#inspect-diagnostics'))
    expect(outside).toEqual([])
    expect(calls).toHaveLength(1)
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
