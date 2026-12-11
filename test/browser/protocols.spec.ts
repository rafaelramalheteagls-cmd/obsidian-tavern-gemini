import {expect,test} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {Message} from '../../packages/core/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {PresetLibrary} from '../../apps/server/src/presets.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {captureGateway} from '../fixtures/compilation.ts'
import {protocolFixture} from '../fixtures/protocols.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('inspects expanded modes, malformed nested syntax and expanded budget limits on desktop and mobile',async({page,context})=>{
  test.setTimeout(45000)
  const root=mkdtempSync(join(tmpdir(),'tavern-protocols-'))
  const repo=new SqliteRepository(join(root,'offline.sqlite'))
  const app=new Narrative(repo,()=>42),library=new PresetLibrary(repo)
  function seed(key:string,title:string,override?:string){
    const preset=protocolFixture(),revision=key+'-v1'
    const branch=app.execute('owner',{op:'create',key,title})
    library.save(title,{...preset,id:revision,preset:key,modules:preset.modules.map(item=>({...item,revision,
      ...(override&&item.id==='obs-O01'?{template:override}:{})}))})
    library.bindSession(branch,branch,{preset:key,revision,order:'fixture',strategy:'native'})
    return branch
  }
  const normal=seed('good','Ferry protocols')
  seed('invalid','Nested macro fixture','{{setvar::tide::{{user}}}}')
  seed('large','Expansion budget fixture','{{setvar::wide::'+'x'.repeat(1090)+'}}'+'{{getvar::wide}}'.repeat(28))
  const begin=app.execute('owner',{op:'begin',key:'seed-reply',guard:app.view(normal).guard,mode:'normal',text:'Is the crossing open?'})
  app.finish('owner',begin,'The ferryman looks toward the', 'stop')
  app.execute('owner',{op:'accept',key:'seed-accepted',attempt:begin})
  const calls:{content:readonly Message[]}[]=[]
  const host=await openLocal(repo,captureGateway(calls),true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const dialog=page.getByRole('dialog')
  const status=page.getByRole('region',{name:'Compilation status'})
  const outside:string[]=[]
  const shot=async(name:string)=>{
    await expect(dialog).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(await page.evaluate(()=>location.hash.includes('pair='))).toBe(false)
    await page.screenshot({path:'test-results/phase-3.4/'+name+'.png',animations:'disabled'})
  }
  const inspect=async(title:string)=>{
    await openWorkspaceNavigation(page)
    await button(title).click()
    await button('Inspect prompt').click()
  }
  const op=async(mode:string)=>{
    await dialog.getByLabel('Inspect operation').selectOption(mode)
    await button('Compile preview').click()
  }
  try{
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin);return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await inspect('Ferry protocols')
    await expect(status).toContainText('Complete compilation')
    await expect(dialog).toContainText('Write one ferry scene for Rowan.')
    await expect(dialog.locator('tide')).toHaveCount(0)
    await status.getByText('Macro evaluation',{exact:false}).click()
    await shot('01-expanded-normal')
    await status.getByText('Macro evaluation',{exact:false}).click()
    await op('continue')
    await expect(status).toContainText('obs-S01')
    await expect(status).not.toContainText('obs-O01')
    await expect(dialog).toContainText('Resume at the cutoff. Follow S01.')
    await shot('02-continue')
    await op('impersonate')
    await expect(status).toContainText('obs-X01')
    await expect(dialog).toContainText('Only Rowan may speak or act in this draft.')
    await expect(status).not.toContainText('obs-O01')
    await shot('03-player-draft')
    await dialog.getByRole('button',{name:'Close',exact:true}).click()

    await inspect('Nested macro fixture')
    await expect(status).toContainText('Nested macro calls are outside the reviewed subset.')
    await shot('04-macro-diagnostics')
    await dialog.getByRole('button',{name:'Close',exact:true}).click()
    await inspect('Expansion budget fixture')
    await expect(status).toContainText('exceeds the available input or output budget')
    await shot('05-expanded-budget')
    await dialog.getByRole('button',{name:'Close',exact:true}).click()

    await openWorkspaceNavigation(page)
    await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('pt-BR')
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:390,height:844})
    await button('Inspecionar prompt').click()
    await expect(page.getByRole('region',{name:'Estado da compilação'})).toContainText('Compilação bloqueada')
    await shot('06-mobile-pt-br')
    expect(outside).toEqual([])
    expect(calls).toEqual([])
    expect(app.view(normal).history.at(-1)?.text).toBe('The ferryman looks toward the')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
