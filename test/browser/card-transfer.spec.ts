import {test,expect} from '@playwright/test'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {attachCard,decodeCard} from '../../packages/compatibility/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {v2Fixture,v3Fixture} from '../fixtures/card-fixtures.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('previews and confirms PNG imports, handles duplicates and reviews a lossy export on loopback',async({page,context})=>{
  test.setTimeout(55000)
  page.setDefaultTimeout(6500)
  const root=mkdtempSync(join(tmpdir(),'tavern-card-transfer-'))
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const panel=page.getByRole('region',{name:'Import preview'})
  const screenshot=async(name:string)=>{
    expect(await page.evaluate(()=>location.hash)).toBe('#characters')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await expect(page.locator('body')).not.toContainText('#pair=')
    await page.screenshot({path:'test-results/phase-2.5/'+name+'.png',animations:'disabled'})
  }
  try {
    await context.route('**/*',route=>new URL(route.request().url()).origin===host.origin?route.continue():route.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    const clean=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=220;canvas.height=220
      const ctx=canvas.getContext('2d')!
      const mist=ctx.createLinearGradient(0,0,0,220)
      mist.addColorStop(0,'#363456');mist.addColorStop(1,'#9f8078')
      ctx.fillStyle=mist;ctx.fillRect(0,0,220,220)
      ctx.fillStyle='#e7bc8d';ctx.beginPath();ctx.arc(140,57,25,0,Math.PI*2);ctx.fill()
      for(let layer=0;layer<3;layer++){
        ctx.fillStyle=['#524255','#38344d','#242940'][layer]!
        ctx.beginPath();ctx.moveTo(0,220)
        for(let x=0;x<=220;x+=6)ctx.lineTo(x,100+36*layer+Math.sin(x/26+layer)*13+Math.cos(x/16)*8)
        ctx.lineTo(220,220);ctx.fill()
      }
      ctx.fillStyle='#2a2435';ctx.fillRect(34,102,18,55);ctx.fillStyle='#f5ca7e';ctx.fillRect(32,97,23,8)
      return canvas.toDataURL('image/png').split(',')[1]!
    }),'base64')
    const v2=Buffer.from(attachCard(clean,'chara',JSON.stringify(v2Fixture())))
    const malformed=Buffer.from(attachCard(clean,'ccv3',JSON.stringify({...v2Fixture(),spec:'chara_card_v3',spec_version:'3.0'})))
    const good=Buffer.from(attachCard(clean,'ccv3',JSON.stringify(v3Fixture())))
    const split=clean.length-12
    const mixed=Buffer.concat([clean.subarray(0,split),malformed.subarray(split,-12),v2.subarray(split,-12),clean.subarray(-12)])
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Characters',exact:true}).click()
    await button('Import card').click()
    const choose=async(name:string,buffer:Buffer)=>{
      await page.getByLabel('Select card file',{exact:true}).setInputFiles({name,mimeType:'image/png',buffer})
    }
    await choose('mixed-card.png',mixed)
    await expect(page.getByRole('alert')).toContainText('The preferred V3 payload is invalid.')
    await expect(button('Confirm import')).toHaveCount(0)
    await screenshot('02-import-warnings')
    await button('Preview V2 fallback').click()
    await expect(panel).toContainText('Character Card V2')
    expect(Object.keys(repo.readLibrary().characters)).toHaveLength(0)

    await choose('celia-v3.png',good)
    await expect(panel).toContainText('Célia da Névoa')
    await expect(panel).toContainText('Character Card V3')
    await expect.poll(()=>panel.locator('img').evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true)
    await screenshot('01-import-preview')
    await button('Confirm import').click()
    await expect(page.getByRole('heading',{name:'Import complete'})).toBeVisible()
    expect(Object.keys(repo.readLibrary().characters)).toHaveLength(1)
    await screenshot('03-import-success')

    await choose('celia-v3.png',good)
    await expect(page.getByRole('heading',{name:'Possible duplicates'})).toBeVisible()
    await expect(button('Confirm import')).toBeDisabled()
    await screenshot('04-duplicate-handling')
    await page.getByRole('radio',{name:/Update as revision · Célia/}).check()
    await button('Confirm import').click()
    await expect(page.locator('.transferSuccess')).toContainText('Revision 2')

    await button('Back to library').click()
    await expect(page.locator('.characterCard')).toHaveCount(1)
    await button('Export Célia da Névoa').click()
    await page.getByLabel('Export format',{exact:true}).selectOption('v2-png')
    await button('Review export').click()
    await expect(page.getByRole('region',{name:'Compatibility warnings'})).toContainText('V2 omits the V3 field group_only_greetings.')
    await screenshot('05-export-review')
    const [download]=await Promise.all([page.waitForEvent('download'),button('Download card').click()])
    const path=await download.path()
    const card=decodeCard(readFileSync(path))
    expect(card.format).toBe('v2')
    expect(card.fields.alternateGreetings).toEqual(v3Fixture().data.alternate_greetings)
    expect(card.fields.extensions.regex_scripts).toBeUndefined()
    expect(await download.failure()).toBeNull()
    await button('Back to library').click()
    await button('Import card').click()
    await page.setViewportSize({width:390,height:844})
    await choose('celia-v3.png',good)
    await expect(panel).toContainText('Célia da Névoa')
    await screenshot('06-import-mobile')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
