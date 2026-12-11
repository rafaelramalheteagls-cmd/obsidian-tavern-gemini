import {expect,test} from '@playwright/test'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {ChronicleService} from '../../apps/server/src/chronicles.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {engineFixture,balanced,concise} from '../fixtures/engine-reference.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('reviews a preset, edits scoped modules, previews activation and pins saved revisions in both layouts',async({page,context})=>{
  test.setTimeout(90000)
  page.setDefaultTimeout(7500)
  const root=mkdtempSync(join(tmpdir(),'tavern-engine-'))
  const repo=new SqliteRepository(join(root,'offline.sqlite'),undefined,true)
  const app=new Narrative(repo,()=>42)
  const chronicles=new ChronicleService(app,()=>true,()=>true)
  const campaign=chronicles.campaign({title:'Copper Harbor',description:'Fictional harbor',cover:null,
    character:null,defaultCharacterRevision:null,defaultPersonaRevision:null})
  const session=chronicles.create('owner',{title:'Lantern watch',key:'engine-session',campaign:campaign.id,
    provider:null,opening:{kind:'empty'}}).branch
  const host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const tab=(name:string)=>page.getByRole('navigation',{name:'Engine sections'}).getByRole('button',{name,exact:true})
  const shot=async(name:string,section?:string)=>{
    const scroll=page.locator('.engineScroll')
    if(section){
      const element=page.getByRole('region',{name:section,exact:true})
      await element.evaluate(el=>el.scrollIntoView({block:'nearest'}))
    }else await scroll.evaluate(el=>el.scrollTop=0)
    expect(await page.evaluate(()=>location.hash)).toBe('#engine')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await expect(page.locator('body')).not.toContainText('#pair=')
    await page.screenshot({path:'test-results/phase-3.2/'+name+'.png',animations:'disabled'})
  }
  const external:string[]=[],inference:string[]=[]
  try{
    await context.route('**/*',route=>{
      const target=new URL(route.request().url())
      if(target.origin!==host.origin){external.push(target.origin);return route.abort()}
      if(route.request().method()==='POST'&&/^\/api\/(generate|live\/(send|direct|models))/.test(target.pathname))inference.push(target.pathname)
      return route.continue()
    })
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Obsidian Engine',exact:true}).click()
    await expect(page.getByRole('complementary',{name:'Engine details'})).not.toContainText('Lantern watch')
    const real=process.env.TAVERN_ENGINE_REFERENCE
    const input=real?readFileSync(real):engineFixture
    const file=page.getByLabel('Import Obsidian preset',{exact:true})
    await expect(file).toBeEnabled()
    expect(await page.evaluate(async()=>{
      const response=await fetch('/api/engine/import',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:'{}'})
      return response.status
    })).toBe(403)
    await file.setInputFiles({name:'Obsidian reference.json',mimeType:'application/json',buffer:input})
    const review=page.getByRole('region',{name:'Import preview'})
    await expect(review).toContainText(createHash('sha256').update(input).digest('hex'))
    await expect(review).toContainText('100000')
    await expect(review).toContainText('100001')
    await expect(review).toContainText('16 / 17')
    if(real)await expect(review).toContainText('160')
    expect(Object.keys(repo.readPresets().presets)).toHaveLength(0)
    await review.locator('summary').filter({hasText:'Generation settings'}).click()
    await review.evaluate(el=>el.scrollIntoView({block:'start'}))
    await shot('02-obsidian-import-preview','Import preview')
    await button('Confirm import').click()
    await expect(page.getByRole('status')).toContainText('Preset imported and saved')
    const imported=Object.values(repo.readPresets().presets)[0]!
    expect(repo.read().sessionConfigurations[session]?.preset).toBeUndefined()
    await shot('01-preset-library')
    await button('Manage bindings').click()
    await page.getByLabel('Binding target',{exact:true}).selectOption(session)
    await button('Bind selected revision').click()
    await expect(page.getByRole('status')).toContainText('Preset revision bound')
    const pinned=repo.read().sessions[session]!.configuration
    expect(repo.read().sessionConfigurations[pinned]?.preset?.revision).toBe(imported.revision)
    await shot('10-session-preset-binding','Preset bindings')

    await tab('Quick Configuration').click()
    await page.getByRole('checkbox',{name:/^Concise/}).check()
    await page.getByRole('checkbox',{name:/^Balanced ·/}).check()
    await shot('03-quick-configuration')
    await button('Run activation preview').click()
    const activation=page.getByRole('region',{name:'Activation preview'})
    await expect(activation).toContainText('Shortest active length wins')
    await shot('09-conflict-diagnostics','Activation preview')
    await button('Effective order').click()
    await expect(activation.locator('ol')).toContainText('Concise')
    await shot('08-activation-preview','Activation preview')
    await page.getByLabel('Compilation strategy',{exact:true}).selectOption('compatibility')
    await page.getByLabel('Preview generation mode',{exact:true}).selectOption('continue')
    await button('Run activation preview').click()
    await expect(activation.locator('ol')).toContainText('Balanced')
    await expect(activation.locator('ol')).toContainText('S01 ·')
    await page.getByLabel('Preview generation mode',{exact:true}).selectOption('impersonate')
    await page.getByLabel('Compilation strategy',{exact:true}).selectOption('native')
    await button('Run activation preview').click()
    await expect(activation.locator('ol')).toContainText('X01')
    await expect(activation.locator('ol')).not.toContainText('T01 ·')

    await tab('Module Manager').click()
    const search=page.getByRole('searchbox',{name:'Search modules'})
    await search.fill(concise)
    const moduleRegion=page.getByRole('region',{name:'Module categories'})
    await expect(moduleRegion.getByRole('checkbox',{name:/Enable module · Concise/})).toBeChecked()
    const scope=page.getByLabel('Order scope',{exact:true})
    await scope.selectOption('100001')
    await expect(moduleRegion.getByRole('checkbox',{name:/Enable module · Concise/})).not.toBeChecked()
    await scope.selectOption('100000')
    await button('Move earlier · Concise · 100–250 words').focus()
    await page.keyboard.press('Enter')
    await search.fill('')
    await shot('04-module-categories')
    await button('New module').click()
    await page.getByLabel('Module name',{exact:true}).fill('Harbor guidance')
    await page.getByLabel('Category',{exact:true}).selectOption('foundation')
    await page.getByLabel('Module content',{exact:true}).fill('<strong data-test="inert">Guide the ferry.</strong>')
    await expect(page.locator('strong[data-test="inert"]')).toHaveCount(0)
    page.once('dialog',dialog=>dialog.dismiss())
    await page.getByRole('link',{name:'Home',exact:true}).click()
    await expect(page).toHaveURL(/#engine$/)
    await shot('05-module-editor','Module editor')
    await button('Duplicate module').click()
    await expect(page.getByLabel('Module name',{exact:true})).toHaveValue('Harbor guidance (2)')
    await button('Advanced properties').click()
    await page.getByLabel('Injection position',{exact:true}).selectOption('depth')
    await page.getByLabel('Injection depth',{exact:true}).fill('2')
    await page.getByLabel('Override policy',{exact:true}).selectOption('true')
    await page.getByLabel('Dependency module',{exact:true}).selectOption(concise)
    await button('Add dependency').click()
    await shot('06-advanced-module-properties','Advanced module properties')
    await page.getByLabel('Protocol module',{exact:true}).selectOption(concise)
    await page.getByLabel('Dependency module',{exact:true}).selectOption(balanced)
    await button('Add dependency').click()
    await page.getByLabel('Protocol module',{exact:true}).selectOption(balanced)
    await page.getByLabel('Dependency module',{exact:true}).selectOption(concise)
    await button('Add dependency').click()
    await button('Save Revision').click()
    await expect(page.getByRole('alert')).toContainText('Dependencies form a cycle')
    await button('Remove dependency').click()
    await button('Save Revision').click()
    await expect(page.getByRole('status')).toContainText('Revision saved')
    const state=repo.readPresets()
    const saved=state.presetRevisions[state.presets[imported.id]!.revision]!
    const prior=state.presetRevisions[imported.revision]!
    expect(saved.orders[1]?.entries.slice(0,prior.modules.length)).toEqual(prior.orders[1]?.entries)
    expect(saved.orders[0]?.entries.findIndex(row=>row.module===concise)).toBe(prior.orders[0]!.entries.findIndex(row=>row.module===concise)-1)
    expect(repo.read().sessionConfigurations[pinned]?.preset?.revision).toBe(imported.revision)
    expect(prior.modules.some(module=>module.name==='Harbor guidance')).toBe(false)

    await tab('Revision History').click()
    await button('Inspect 1').click()
    await expect(page.getByRole('region',{name:'Selected preset revision'})).toContainText('Historical · read only')
    await shot('07-revision-history','Revision history')
    await tab('Module Manager').click()
    await page.getByRole('searchbox',{name:'Search modules'}).fill(concise)
    await moduleRegion.getByRole('button',{name:/^Concise/}).click()
    await expect(page.getByLabel('Module name',{exact:true})).toBeDisabled()
    await tab('Preset Library').click()
    await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('pt-BR')
    await expect(page.getByRole('heading',{name:'Motor Obsidian',exact:true})).toBeVisible()
    await shot('12-portuguese-engine')
    await page.setViewportSize({width:390,height:844})
    await shot('11-mobile-engine')
    await button('Detalhes do motor').click()
    await expect(page.getByRole('complementary',{name:'Detalhes do motor'})).toContainText('Escopo da ordem')
    await expect(page.getByRole('complementary',{name:'Detalhes do motor'})).not.toContainText('Lantern watch')
    expect(inference).toEqual([])
    expect(external).toEqual([])
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
