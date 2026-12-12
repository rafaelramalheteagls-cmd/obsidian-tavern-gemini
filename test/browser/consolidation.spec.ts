import {expect,test,type Locator} from '@playwright/test'
import {createHash} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {ComparisonResult,Inspection} from '../../packages/contracts/src/index.ts'
import {parseOmp,type Gateway,type ProviderEvent} from '../../packages/core/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {closing,fixtureRecord,footerRecords,opening,prose} from '../fixtures/omp.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('imports the reviewed reference and exercises its five operations through the offline workspace',async({page,context})=>{
  const reference=process.env.TAVERN_ENGINE_REFERENCE
  test.skip(!reference,'Set TAVERN_ENGINE_REFERENCE to the supplied private reference.')
  test.setTimeout(105000)
  page.setDefaultTimeout(9000)
  const bytes=readFileSync(reference!)
  const hash=createHash('sha256').update(bytes).digest('hex')
  expect(hash).toBe('4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
  const source=JSON.parse(bytes.toString('utf8'))
  const root=mkdtempSync(join(tmpdir(),'tavern-consolidation-'))
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const app=new Narrative(repo,()=>42)
  const calls:string[]=[]
  const queue:{first:string;rest?:string;hold?:boolean}[]=[]
  let release:(()=>void)|undefined
  const mock:Gateway={capabilities:{model:'reference-offline',contextLimit:32000,maxOutput:4096,streaming:true,maxChoices:1},
    responseTokens:4096,async discoverModels(){throw Error('Discovery forbidden')},
    async *generate(request,signal):AsyncGenerator<ProviderEvent>{
      calls.push(request.id)
      const result=queue.shift()
      if(!result)throw Error('Unexpected generation')
      yield {version:1,id:request.id,seq:1,type:'reasoningDelta',choice:0,exposed:'PRIVATE_FIXTURE_REASONING'}
      yield {version:1,id:request.id,seq:2,type:'textDelta',choice:0,text:result.first}
      if(result.hold)await new Promise<void>(resolve=>{
        release=resolve
        signal.addEventListener('abort',()=>resolve(),{once:true})
        if(signal.aborted)resolve()
      })
      if(signal.aborted)return
      if(result.rest)yield {version:1,id:request.id,seq:3,type:'textDelta',choice:0,text:result.rest}
      yield {version:1,id:request.id,seq:4,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:5,type:'completed'}
    }}
  const host=await openLocal(repo,mock,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const route=(name:string)=>page.getByRole('link',{name,exact:true})
  const input=page.getByRole('textbox',{name:'Write a message…'})
  const engineTab=(name:string)=>page.getByRole('navigation',{name:'Engine sections'}).getByRole('button',{name,exact:true})
  const scope=page.getByRole('dialog')
  const inspectorTab=(name:string)=>scope.getByRole('navigation',{name:'Inspector sections'}).getByRole('button',{name,exact:true})
  const shot=async(name:string,anchor?:Locator)=>{
    if(anchor)await anchor.evaluate(element=>element.scrollIntoView({block:'start'}))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.innerText.includes('#pair='))).toBe(false)
    await page.screenshot({path:'test-results/phase-3.8/'+name+'.png',animations:'disabled'})
  }
  const evidence:unknown[]=[]
  const outside:string[]=[]
  const capture=(path:string,click:()=>Promise<void>)=>Promise.all([
    page.waitForResponse(response=>response.request().method()==='POST'&&new URL(response.url()).pathname===path&&response.ok()),click()
  ]).then(([response])=>response.json())
  const openInspector=async()=>{
    await button('Inspect prompt').click()
    await expect(scope.getByText('Prompt Inspector Pro',{exact:true})).toBeVisible()
  }
  const closeInspector=async()=>{await button('Close').click();await expect(scope).toHaveCount(0)}
  const nexus=['<obs_nexus>',footerRecords[0],footerRecords[1],footerRecords[11],'</obs_nexus>'].join('\n')
  const full=[opening,prose,fixtureRecord('obs_letter'),nexus,closing].join('\n\n')
  const cut=full.indexOf('</obs_nexus>')+5
  const prefix=full.slice(0,cut),suffix=full.slice(cut)
  try{
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin)
      return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await route('Obsidian Engine').click()
    await page.getByLabel('Import Obsidian preset',{exact:true}).setInputFiles({name:'Obsidian v0.9.9.7.json',mimeType:'application/json',buffer:bytes})
    const preview=page.getByRole('region',{name:'Import preview'})
    await expect(preview).toContainText(hash)
    expect(Object.keys(repo.readPresets().presets)).toHaveLength(0)
    await shot('01-import-preview',preview)
    await button('Confirm import').click()
    await expect(page.getByRole('status')).toContainText('Preset imported and saved')
    const [revision]=Object.values(repo.readPresets().presetRevisions)
    expect(revision?.provenance?.warnings).not.toContain('private-material-filtered')
    expect(revision?.modules).toHaveLength(160)
    expect(revision?.modules.filter(item=>item.kind==='separator')).toHaveLength(20)
    expect(revision?.modules.filter(item=>item.tracker)).toHaveLength(16)
    expect(revision?.modules.filter(item=>item.diegetic)).toHaveLength(17)
    expect(revision?.modules.map(({source,template})=>({...source,...(template===undefined?{}:{content:template})}))).toEqual(source.prompts)
    expect(revision?.orders.map(({source,entries})=>({...source,order:entries.map(entry=>entry.source)}))).toEqual(source.prompt_order)
    const {prompts:_prompts,prompt_order:_orders,...metadata}=source
    expect(revision?.source).toEqual(metadata)
    expect(metadata.extensions.regex_scripts).toHaveLength(125)
    await shot('02-reference-library')
    await engineTab('Quick Configuration').click()
    await shot('03-quick-configuration')
    await engineTab('Module Manager').click()
    const categories=page.getByRole('region',{name:'Module categories'})
    await shot('04-module-categories',categories)
    await button('New module').click()
    await page.getByLabel('Module name',{exact:true}).fill('Synthetic navigation note')
    await button('Expand module content').click()
    await scope.getByLabel('Expanded module content').fill('Use the blue lantern to describe the ferry crossing.')
    await shot('05-expanded-module')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('textbox',{name:'Module content',exact:true})).toHaveValue('Use the blue lantern to describe the ferry crossing.')
    await button('Save Revision').click()
    await expect(page.getByRole('status')).toContainText('Revision saved')
    expect(repo.readPresets().presetRevisions[revision!.id]).toEqual(revision)
    await openWorkspaceNavigation(page)
    await route('Characters').click()
    await button('New character').click()
    await page.getByLabel('Name',{exact:true}).fill('Mira Vale')
    await button('Save character').click()
    await expect.poll(()=>Object.keys(repo.readLibrary().characters)).toHaveLength(1)
    await openWorkspaceNavigation(page)
    await route('Personas').click()
    await button('New persona').click()
    await page.getByLabel('Name',{exact:true}).fill('Rowan Reed')
    await page.getByLabel('Description',{exact:true}).fill('A fictional courier at the quay.')
    await button('Save persona').click()
    await expect.poll(()=>Object.keys(repo.readPersonas().personas)).toHaveLength(1)
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await button('New campaign').click()
    await page.getByLabel('Campaign title').fill('Copper Reach')
    await page.getByLabel('Associated character').selectOption(Object.keys(repo.readLibrary().characters)[0]!)
    await page.getByLabel('Default persona revision').selectOption(Object.keys(repo.readPersonas().personaRevisions)[0]!)
    await button('Save campaign').click()
    await button('New session').click()
    await page.getByLabel('Session title').fill('Third bell')
    await page.getByLabel('Opening greeting').selectOption('empty')
    await button('Save session').click()
    await expect.poll(()=>Object.values(repo.read().sessions).find(row=>row.title==='Third bell')).toBeTruthy()
    const session=Object.values(repo.read().sessions).find(row=>row.title==='Third bell')!
    const branch=Object.values(repo.read().branches).find(row=>row.story===session.id)!.branch
    expect(app.view(branch).configuration?.preset).toBeUndefined()
    await openWorkspaceNavigation(page)
    await route('Obsidian Engine').click()
    await button('Open preset · Obsidian v0.9.9.7').click()
    await page.getByLabel('Selected revision',{exact:true}).selectOption(revision!.id)
    await expect(page.getByLabel('Selected revision',{exact:true})).toHaveValue(revision!.id)
    await engineTab('Preset Library').click()
    await button('Manage bindings').click()
    await page.getByLabel('Binding type').selectOption('campaign')
    await page.getByLabel('Binding target').selectOption(session.campaign)
    await button('Bind selected revision').click()
    await expect.poll(()=>repo.read().campaigns[session.campaign]?.defaultPreset?.revision).toBe(revision!.id)
    expect(app.view(branch).configuration?.preset).toBeUndefined()
    await shot('06-campaign-binding',page.getByRole('region',{name:'Preset bindings'}))
    await page.getByLabel('Binding type').selectOption('session')
    await page.getByLabel('Binding target').selectOption(session.id)
    await button('Bind selected revision').click()
    await expect.poll(()=>app.view(branch).configuration?.preset?.revision).toBe(revision!.id)
    await shot('07-session-binding',page.getByRole('region',{name:'Preset bindings'}))
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await page.locator('.campaignCard').filter({hasText:'Copper Reach'}).getByRole('button',{name:'Open campaign'}).click()
    await page.locator('.sessionCard').filter({hasText:'Third bell'}).getByRole('button',{name:'Resume conversation'}).click()
    await openWorkspaceNavigation(page)
    await route('Settings').click()
    await button('Model Profiles').click()
    await button('New model profile').click()
    await page.getByLabel('Model profile name').fill('Copper Reach offline')
    await page.getByLabel('Exact model identifier').fill('reference-offline')
    await page.getByLabel('Compatibility scope').selectOption('offline')
    await page.getByLabel('Configured context capacity').fill('32000')
    await page.getByLabel('Maximum supported output').fill('4096')
    await page.getByLabel('Default output reservation').fill('4096')
    await shot('08-model-profile',page.getByRole('form',{name:'Model profile editor'}))
    await button('Save model revision').click()
    await expect(button('Copper Reach offline · r1')).toBeVisible()
    await page.getByLabel('Session model revision').selectOption({label:'Copper Reach offline · r1 · reference-offline'})
    await button('Apply to current session').click()
    await expect.poll(()=>app.view(branch).configuration?.model?.profile).toBeTruthy()
    await button('Third bell').click()
    await input.fill('Where does the blue lantern mark the crossing?')
    await openInspector()
    await expect(scope).toContainText('Complete compilation')
    await shot('09-compiled-overview',scope.locator('#inspect-overview'))
    await inspectorTab('Messages').click()
    await button('Projected provider messages').click()
    await expect(scope.locator('.inspectMessage')).not.toHaveCount(0)
    await button('Collapse messages').click()
    await shot('10-projected-messages',scope.locator('#inspect-messages'))
    await closeInspector()
    queue.push({first:full})
    await button('Send').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(full)
    const normal=Object.values(repo.read().attempts).at(-1)!
    expect(normal.compilation?.omp).toBeTruthy()
    expect(parseOmp(full,normal.compilation!.omp!).structure).toBe('valid')
    await page.locator('.ompNexus summary').first().click()
    await page.locator('[data-schema="obs-T02"] summary').first().click()
    await shot('11-unified-narrative',page.locator('.ompResponse').first())

    await input.fill('And what should I watch for at the east landing?')
    queue.push({first:prefix})
    await button('Send').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(prefix)
    await input.fill('Which ferry leaves last?')
    await openInspector()
    await inspectorTab('Compare').click()
    const before=repo.read()
    for(const order of ['100000','100001']){
      const sides=scope.locator('.inspectComparisonSide')
      for(const side of await sides.all()){
        await side.getByLabel('Preset revision').selectOption(revision!.id)
        await side.getByLabel('Prompt-order scope').selectOption(order)
      }
      for(const mode of ['normal','continue','regenerate','alternative','impersonate']){
        for(const side of await sides.all())await side.getByLabel('Operation').selectOption(mode)
        const result:ComparisonResult=await capture('/api/inspect/compare',()=>button('Compare offline').click())
        expect([result.left.status,result.right.status]).toEqual(['compiled','compiled'])
        expect(result.left.canonicalCount).toBeGreaterThan(0)
        expect(result.right.canonicalCount).toBeGreaterThan(0)
        expect(!!result.right.omp).toBe(mode!=='impersonate')
        evidence.push({order,mode,left:{input:result.left.input,canonical:result.left.canonicalCount,projected:result.left.count,
          selected:result.left.selected,macros:result.left.macroCount,contract:!!result.left.omp},
          right:{input:result.right.input,canonical:result.right.canonicalCount,projected:result.right.count,
            selected:result.right.selected,macros:result.right.macroCount,contract:!!result.right.omp},
          changeCounts:{activation:result.activation.length,context:result.context.length,canonical:result.canonicalChanges,
            projected:result.messageChanges,parameters:result.parameters.length,macros:result.macros.length,diagnostics:result.diagnostics.length}})
        if(order==='100000'&&mode==='continue')await shot('12-comparison',scope.locator('.inspectComparisonResult'))
      }
    }
    expect(repo.read()).toEqual(before)
    expect(calls).toHaveLength(2)
    await closeInspector()
    await input.clear()
    queue.push({first:suffix.slice(0,9),rest:suffix.slice(9),hold:true})
    await button('Continue').click()
    await expect(page.getByLabel('Streaming continuation')).toBeVisible()
    await shot('13-continue',page.getByLabel('Streaming continuation'))
    release!()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(full)
    const revised=full.replace('Wait for the third bell.','Listen for the third bell.')
    queue.push({first:revised})
    await button('New alternative').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(revised)
    await shot('14-alternative')
    await button('Previous reply').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(full)
    await button('Next reply').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(revised)
    expect(calls).toHaveLength(4)
    const regenerate=full.replace('Wait for the third bell.','The third bell marks departure.')
    queue.push({first:regenerate})
    await button('Regenerate').click()
    await expect.poll(()=>app.view(branch).history.at(-1)?.text).toBe(regenerate)
    queue.push({first:'I ask Mira which path follows the river.'})
    await button('Draft as Rowan Reed').click()
    await expect(input).toHaveValue('I ask Mira which path follows the river.')
    await shot('15-impersonate')
    await input.clear()
    queue.push({first:'A stopped draft.',hold:true})
    await input.fill('What do you see on the distant shore?')
    await button('Send').click()
    await expect(page.locator('article[aria-busy="true"] .ompResponse .prose')).toHaveText('A stopped draft.')
    await button('Stop').click()
    await expect(input).toBeEnabled()
    expect(app.view(branch).history.some(row=>row.text==='A stopped draft.')).toBe(false)
    expect(calls).toHaveLength(7)
    await openInspector()
    await inspectorTab('History').click()
    const select=scope.getByRole('combobox',{name:'Historical attempt',exact:true})
    await select.selectOption(normal.id)
    await button('Inspect attempt').click()
    await expect(button('View exact retained artifact')).toBeVisible()
    await expect(scope).not.toContainText('PRIVATE_FIXTURE_REASONING')
    await inspectorTab('Export').click()
    await button('Prepare redacted export').click()
    const exported=scope.locator('.inspectExportPreview pre')
    await expect(exported).toBeVisible()
    await expect(exported).not.toContainText(prose)
    await closeInspector()
    const state=repo.read()
    const compilePreview=()=>page.evaluate(async command=>{
      const {csrf}=await (await fetch('/api/session')).json()
      const response=await fetch('/api/inspect/preview',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf},
        body:JSON.stringify(command)})
      if(!response.ok)throw Error('Preview failed: '+response.status)
      return response.json() as Promise<Inspection>
    },{key:'8eaaed36-eda8-4887-996d-ff6e9634f09c',guard:app.view(branch).guard,configuration:app.view(branch).configuration!.id,
      mode:'normal',text:'What does the coast look like?'})
    const unified=await compilePreview()
    await openWorkspaceNavigation(page)
    await route('Settings').click()
    await button('Appearance').click()
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/workspace/preferences')&&r.request().method()==='POST'&&r.ok()),
      page.getByLabel('Diegetic presentation').selectOption('immersive')])
    await button('Third bell').click()
    await expect(page.locator('.ompResponse[data-diegetic=immersive]').first()).toBeVisible()
    await shot('16-immersive-narrative',page.locator('.ompResponse').first())
    await page.reload()
    await expect(page.locator('.ompResponse[data-diegetic=immersive]').first()).toBeVisible()
    expect(repo.read()).toEqual(state)
    expect(await compilePreview()).toEqual(unified)
    await page.setViewportSize({width:390,height:844})
    await shot('17-mobile-narrative',page.locator('.ompResponse').first())
    const drawer=page.locator('.navToggle')
    await drawer.click()
    await page.getByLabel('Language',{exact:true}).selectOption('pt-BR')
    await page.keyboard.press('Escape')
    await expect(drawer).toHaveAttribute('aria-expanded','false')
    await expect(page.getByRole('button',{name:'Inspecionar prompt'})).toBeVisible()
    await shot('18-mobile-pt-br')
    expect(outside).toEqual([])
    const destination='test-results/phase-3.8'
    mkdirSync(destination,{recursive:true})
    writeFileSync(join(destination,'REFERENCE_COMPARISON.json'),JSON.stringify({hash,comparisons:evidence},null,2)+'\n')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
