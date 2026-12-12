import {expect,test} from '@playwright/test'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {decodeObsidianPreset} from '../../packages/compatibility/src/index.ts'
import type {Message} from '../../packages/core/src/index.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {PresetLibrary} from '../../apps/server/src/presets.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {captureGateway,literalPreset} from '../fixtures/compilation.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('shows complete and blocked compilations, dispatches the exact reviewed fixture and blocks stale or unresolved sends',async({page,context})=>{
  test.setTimeout(45000)
  const root=mkdtempSync(join(tmpdir(),'tavern-compilation-'))
  const repo=new SqliteRepository(join(root,'offline.sqlite'))
  const app=new Narrative(repo,()=>42),presets=new PresetLibrary(repo)
  const first=app.execute('owner',{op:'create',key:'literal',title:'Synthetic ferry'})
  const second=app.execute('owner',{op:'create',key:'unresolved',title:'Unresolved reference'})
  const literal=literalPreset()
  const actual=process.env.TAVERN_ENGINE_REFERENCE?readFileSync(process.env.TAVERN_ENGINE_REFERENCE):undefined
  const synthetic=literalPreset('The template contains {{unsupported}}.')
  const blocked=actual?decodeObsidianPreset(actual,{preset:'blocked',revision:'blocked-v1',sha256:createHash('sha256').update(actual).digest('hex')}):
    {...synthetic,id:'blocked-v1',preset:'blocked',modules:synthetic.modules.map(item=>({...item,revision:'blocked-v1'}))}
  presets.save('Literal fixture',literal)
  presets.save('Unresolved fixture',blocked)
  const config=presets.bindSession(first,first,{preset:literal.preset,revision:literal.id,order:'main',strategy:'native'})
  presets.bindSession(second,second,{preset:blocked.preset,revision:blocked.id,order:blocked.orders[0]!.id,strategy:'compatibility'})
  const calls:{content:readonly Message[]}[]=[]
  const host=await openLocal(repo,captureGateway(calls),true,root)
  const outside:string[]=[]
  const dialog=page.getByRole('dialog')
  const status=page.getByRole('region',{name:'Compilation status'})
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const input=page.getByRole('textbox',{name:'Write a message…'})
  async function shot(name:string){
    await expect(dialog).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(['','#chat']).toContain(await page.evaluate(()=>location.hash))
    await expect(page.locator('body')).not.toContainText('#pair=')
    await page.screenshot({path:'test-results/phase-3.3/'+name+'.png',animations:'disabled'})
  }
  try{
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin);return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('Synthetic ferry').click()
    await input.fill('Where does the lantern mark the landing?')
    const inspect=page.waitForResponse(response=>response.url().endsWith('/api/inspect/preview')&&response.ok())
    await button('Inspect prompt').click()
    const response=await inspect
    const reviewed=await response.json() as {messages:Message[];digest:string}
    await expect(status).toContainText('Complete compilation')
    await expect(dialog).toContainText('A blue lantern marks the ferry crossing after dusk.')
    await shot('01-complete-compilation')
    await dialog.getByRole('button',{name:'Close',exact:true}).click()
    const refused=await page.evaluate(async({guard,configuration})=>{
      const auth=await fetch('/api/session').then(response=>response.json())
      return (await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json','x-csrf':auth.csrf},
        body:JSON.stringify({key:'f132ceaa-e24f-4a69-9b87-f09f04f4f390',mode:'normal',text:'Stale preview.',guard,configuration,inspectionDigest:'0'.repeat(64)})})).status
    },{guard:app.view(first).guard,configuration:config})
    expect(refused).toBe(409)
    expect(app.view(first).history).toEqual([])
    await button('Send').click()
    await expect(page.getByText('A synthetic ferry reply.',{exact:true})).toBeVisible()
    expect(calls.map(item=>item.content)).toEqual([reviewed.messages])
    expect(Object.values(repo.read().attempts)[0]?.compilation?.planDigest).toBe(reviewed.digest)

    await openWorkspaceNavigation(page)
    await button('Unresolved reference').click()
    await input.fill('Keep this unsent.')
    await button('Inspect prompt').click()
    await expect(status).toContainText('Compilation blocked')
    await expect(status).toContainText(actual?'exceeds the available input or output budget':'uses an unsupported macro')
    await expect(dialog.locator('.block')).toHaveCount(0)
    await shot('02-blocked-compilation')
    await dialog.getByRole('button',{name:'Close',exact:true}).click()
    await button('Send').click()
    await expect(status).toContainText('Compilation blocked')
    expect(calls).toHaveLength(1)
    expect(app.view(second).history).toEqual([])
    expect(Object.keys(repo.read().attempts)).toHaveLength(1)
    await dialog.getByRole('button',{name:'Close',exact:true}).click()
    await openWorkspaceNavigation(page)
    await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('pt-BR')
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:390,height:844})
    await button('Inspecionar prompt').click()
    await expect(page.getByRole('region',{name:'Estado da compilação'})).toContainText('Compilação bloqueada')
    await shot('03-blocked-mobile-pt-br')
    expect(outside).toEqual([])
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
