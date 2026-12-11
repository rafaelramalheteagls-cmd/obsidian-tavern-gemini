import {expect,test,type Locator} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {Gateway,ProviderEvent} from '../../packages/core/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {PresetLibrary} from '../../apps/server/src/presets.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {gatewaySettings} from '../../apps/server/src/bound-planner.ts'
import {prepareGeneration} from '../../apps/server/src/prepare-generation.ts'
import {closing,completeOmp,fixtureRecord,footerRecords,fullNexus,opening,prose} from '../fixtures/omp.ts'
import {reviewOmpPreset} from '../fixtures/omp-reference.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('renders all OMP schemas and recovers, inspects and swipes from the real offline workspace',async({page,context})=>{
  test.setTimeout(90000)
  const path=mkdtempSync(join(tmpdir(),'tavern-omp-'))
  const repo=new SqliteRepository(join(path,'offline.sqlite'))
  const app=new Narrative(repo,()=>42),library=new PresetLibrary(repo)
  const {preset}=reviewOmpPreset()
  library.save('Lantern structures',preset)
  const binding={preset:preset.preset,revision:preset.id,order:preset.orders[0]!.id,strategy:'native' as const}
  let calls=0
  const release:(()=>void)[]=[]
  const responses:Array<{first:string;rest:string;hold?:boolean}>=[]
  const mock:Gateway={capabilities:{model:'omp-offline',contextLimit:128000,maxOutput:8192,streaming:true,maxChoices:1},responseTokens:4096,
    async discoverModels(){throw Error('Discovery forbidden')},
    async *generate(request,signal):AsyncGenerator<ProviderEvent>{
      calls++
      const result=responses.shift()
      if(!result)throw Error('Unexpected inference')
      yield {version:1,id:request.id,seq:1,type:'reasoningDelta',choice:0,exposed:'Private test reasoning <obs_reasoning>'}
      yield {version:1,id:request.id,seq:2,type:'textDelta',choice:0,text:result.first}
      if(result.hold)await new Promise<void>(resolve=>{
        release.push(resolve);signal.addEventListener('abort',()=>resolve(),{once:true})
        if(signal.aborted)resolve()
      })
      yield {version:1,id:request.id,seq:3,type:'textDelta',choice:0,text:result.rest}
      yield {version:1,id:request.id,seq:4,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:5,type:'completed'}
    }}
  const postfix='\n'+closing
  const short=[opening,prose,fullNexus,closing].join('\n\n')
  const recovered=[opening,prose,fullNexus,closing].join('\n')
  const prefix=recovered.slice(0,recovered.indexOf('Thought:')+4)
  const suffix=recovered.slice(prefix.length)
  const malicious=completeOmp.replace('VIEW TIDE','<script>window.ompExecuted=true</script> [spend 9]')
  const unsafeWarning=short.replace('</obs_nexus>','<obs_future>\nValue: 11\n</obs_nexus>')+'\nUnexpected tail.'
  function seed(key:string,title:string,text?:string,bound=true){
    const branch=app.execute('owner',{op:'create',key,title})
    if(bound)library.bindSession(branch,branch,binding)
    if(text){
      const guard=app.view(branch).guard
      const {command}=bound?prepareGeneration(app,'owner',{key:'seed-'+key,guard,mode:'normal',text:'What is happening at the quay?'},gatewaySettings(mock)):
        {command:{op:'begin' as const,key:'seed-'+key,guard,mode:'normal' as const,text:'What is happening at the quay?'}}
      const id=app.execute('owner',command)
      app.finish('owner',id,text,'stop')
      app.execute('owner',{op:'accept',key:'accept-'+key,attempt:id})
    }
    return branch
  }
  const trackers=seed('trackers','Quay Watch',short)
  seed('objects','Harbor Dispatches',malicious)
  seed('damage','Interrupted Registry',unsafeWarning)
  const recovery=seed('continue','Mooring Watch',prefix)
  const streaming=seed('streaming','Coming Through the Fog')
  seed('plain','Unbound Notebook','<obs_world>\nThis remains literal.\n</obs_world>',false)
  const host=await openLocal(repo,mock,true,path)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const panel=(id:string)=>page.locator('.ompResponse [data-schema="obs-'+id+'"]')
  const nexus=page.locator('.ompNexus summary').first()
  const input=page.getByRole('textbox',{name:'Write a message…'})
  const outside:string[]=[]
  const go=async(title:string)=>{
    await openWorkspaceNavigation(page)
    await button(title).click()
    await expect(page.getByRole('heading',{name:title,exact:true,level:1})).toBeVisible()
  }
  const align=async(locator:Locator)=>locator.evaluate(element=>element.scrollIntoView({block:'start'}))
  const shot=async(name:string,anchor?:Locator)=>{
    if(anchor)await align(anchor)
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.textContent?.includes('#pair='))).toBe(false)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await page.screenshot({path:'test-results/phase-3.5/'+name+'.png',animations:'disabled'})
  }
  const reveal=async(...ids:string[])=>{
    await page.locator('.ompNexus details[open] > summary').evaluateAll(nodes=>nodes.forEach(node=>(node as HTMLElement).click()))
    for(const id of ids)await panel(id).locator('summary').click()
  }
  try {
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin)
      return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)

    await go('Quay Watch')
    await expect(button('Continue')).toBeDisabled()
    await expect(page.getByText('Structured footer is complete.',{exact:false})).toBeVisible()
    await expect(panel('T01')).toHaveCount(2)
    await shot('01-desktop-opening-collapsed-nexus',panel('T01').first())
    await nexus.focus()
    await page.keyboard.press('Enter')
    await expect(panel('T02').locator('summary')).toBeVisible()
    await shot('02-desktop-expanded-nexus',nexus)
    for(const [index,ids] of [['T02','T03','T04'],['T05','T06','T07'],['T08','T09','T10'],
      ['T11','T12','T13'],['T14','T15','T16']].entries()){
      await reveal(...ids)
      for(const id of ids)await expect(panel(id).locator('.ompTrackerBody')).toBeVisible()
      await shot('03'+String.fromCharCode(97+index)+'-desktop-trackers',panel(ids[0]!))
    }

    await go('Harbor Dispatches')
    await expect(page.locator('[data-schema="obs-D01"]:visible')).toHaveCount(2)
    await expect(page.getByRole('group',{name:'Quest postings'})).toBeVisible()
    const terminal=panel('D04')
    await expect(terminal).toContainText('[spend 9]')
    await expect(terminal.locator('script')).toHaveCount(0)
    await expect(terminal.getByRole('button')).toHaveCount(0)
    expect(await page.evaluate(()=>Reflect.get(window,'ompExecuted'))).toBeUndefined()
    for(let i=1;i<=17;i++)await expect(panel('D'+String(i).padStart(2,'0')).first()).toBeVisible()
    for(const [index,id] of ['D01','D02','D05','D08','D11','D14','D17'].entries())
      await shot('04'+String.fromCharCode(97+index)+'-desktop-interfaces',panel(id).first())

    await go('Coming Through the Fog')
    responses.push({first:prose+'\n<obs_ne',rest:'xus>\n'+footerRecords[0]!+'\n</obs_nexus>'+postfix,hold:true})
    await input.fill('Tell me what the watch sees.')
    await button('Send').click()
    await expect(page.getByRole('status').filter({hasText:'Receiving structured block'})).toBeVisible()
    await expect(page.locator('.prose:visible').filter({hasText:'<obs_ne'})).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('Private test reasoning')
    await shot('05-desktop-streaming')
    await page.setViewportSize({width:390,height:844})
    await shot('11-mobile-streaming')
    await button('Stop').click()
    await expect(input).toBeEnabled()
    expect(app.view(streaming).history.every(row=>row.role==='user')).toBe(true)
    await page.setViewportSize({width:1920,height:1080})

    await go('Mooring Watch')
    await expect(page.getByText('Resume inside the unfinished field.')).toBeVisible()
    await expect(button('Continue')).toBeEnabled()
    responses.push({first:suffix.slice(0,9),rest:suffix.slice(9),hold:true})
    await button('Continue').click()
    await expect(page.getByLabel('Streaming continuation')).toBeVisible()
    await expect(page.getByText('Receiving structured block…')).toBeVisible()
    const recoverView=page.getByLabel('Streaming continuation')
    await expect(recoverView.locator('.prose')).toHaveText(prose)
    await shot('06-desktop-continue-recovery',recoverView)
    release.at(-1)!()
    await expect(button('Previous reply')).toBeEnabled()
    expect(app.view(recovery).history.at(-1)?.text).toBe(recovered)
    const callCount=calls
    await button('Previous reply').click()
    await expect(page.getByText('Resume inside the unfinished field.')).toBeVisible()
    expect(app.view(recovery).history.at(-1)?.text).toBe(prefix)
    await button('Next reply').click()
    await expect(page.getByText('Structured footer is complete.',{exact:false})).toBeVisible()
    expect(calls).toBe(callCount)
    await go('Quay Watch')
    const alternative=short.replaceAll('Cold rain','Break in the rain').replaceAll('The lantern quay','East landing')
    responses.push({first:alternative,rest:''})
    await button('New alternative').click()
    await expect(button('Previous reply')).toBeEnabled()
    await expect(panel('T01').first()).toContainText('Break in the rain')
    await shot('07-desktop-alternative',panel('T01').first())
    const afterAlternative=calls
    await button('Previous reply').click()
    await expect(panel('T01').first()).toContainText('Cold rain')
    expect(calls).toBe(afterAlternative)
    expect(app.view(trackers).history.at(-1)?.text).toBe(short)

    await go('Interrupted Registry')
    const diagnostics=page.locator('.ompDiagnostics summary')
    await diagnostics.click()
    await expect(page.getByText('Unrecognized OMP structure')).toBeVisible()
    await shot('08-desktop-diagnostics',diagnostics)
    await button('Raw Response').last().click()
    await expect(page.locator('.rawReply')).toHaveText(unsafeWarning,{useInnerText:true})
    await shot('09-desktop-raw')
    await button('Close').click()

    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Settings',exact:true}).click()
    await button('Appearance').click()
    await page.getByText('Tracker visibility',{exact:true}).click()
    const save=async(action:()=>Promise<unknown>)=>{await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/workspace/preferences')&&r.request().method()==='POST'&&r.ok()),action()
    ])}
    await save(()=>page.getByLabel('Expand Nexus by default').check())
    await save(()=>page.getByLabel('Panel density').selectOption('compact'))
    await save(()=>page.getByLabel('Inventory',{exact:true}).uncheck())
    await shot('10-desktop-preferences',page.locator('.ompPreferences'))
    await page.reload()
    await expect(page.getByLabel('Panel density')).toHaveValue('compact')
    await page.getByText('Tracker visibility',{exact:true}).click()
    await expect(page.getByLabel('Inventory',{exact:true})).not.toBeChecked()
    await go('Quay Watch')
    await expect(panel('T05')).toHaveCount(0)
    await expect(panel('T02').locator('summary')).toBeVisible()
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Settings',exact:true}).click()
    await button('Appearance').click()
    await save(()=>page.getByLabel('Render native panels').uncheck())
    await go('Quay Watch')
    await expect(page.getByLabel('Raw response',{exact:true})).toContainText('<obs_nexus>')
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Settings',exact:true}).click()
    await button('Appearance').click()
    await save(()=>page.getByLabel('Render native panels').check())
    const beforeImmersive=repo.read()
    await save(()=>page.getByLabel('Diegetic presentation').selectOption('immersive'))
    await go('Harbor Dispatches')
    await expect(page.locator('.ompResponse')).toHaveAttribute('data-diegetic','immersive')
    for(let i=1;i<=17;i++){
      const id='D'+String(i).padStart(2,'0')
      await expect(panel(id).first()).toBeVisible()
      await align(panel(id).first())
      await page.screenshot({path:'test-results/phase-3.8/immersive-'+id+'.png',animations:'disabled'})
    }
    await button('Raw Response').last().click()
    await expect(page.locator('.rawReply')).toHaveText(malicious,{useInnerText:true})
    await button('Close').click()
    await expect(terminal.locator('script')).toHaveCount(0)
    expect(repo.read()).toEqual(beforeImmersive)

    await page.setViewportSize({width:390,height:844})
    await go('Quay Watch')
    await expect(panel('T01')).toHaveCount(2)
    await shot('12-mobile-narrative',panel('T01').first())
    await expect(panel('T02').locator('summary')).toBeVisible()
    await panel('T02').locator('summary').click()
    await shot('13-mobile-expanded-nexus',nexus)
    await go('Harbor Dispatches')
    await shot('14-mobile-interfaces',panel('D03'))
    await expect(terminal.getByRole('button')).toHaveCount(0)
    await go('Interrupted Registry')
    await diagnostics.click()
    await shot('15-mobile-diagnostics',diagnostics)
    await button('Raw Response').last().click()
    await shot('16-mobile-raw')
    await button('Close').click()
    await page.locator('.navToggle').click()
    await page.getByLabel('Language',{exact:true}).selectOption('pt-BR')
    await button('Quay Watch').click()
    await expect(page.getByText('Estado do mundo',{exact:true})).toBeVisible()
    await shot('17-mobile-portuguese',panel('T01').first())
    await go('Unbound Notebook')
    await expect(page.locator('.prose')).toContainText(['<obs_world>'])
    await expect(page.locator('.ompResponse')).toHaveCount(0)
    expect(app.view(trackers).coins).toBe(10)
    expect(calls).toBe(3)
    expect(outside).toEqual([])
  }finally{
    release.forEach(resolve=>resolve())
    await host.close()
    rmSync(path,{force:true,recursive:true})
  }
})
