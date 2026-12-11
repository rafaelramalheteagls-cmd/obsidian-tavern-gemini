import {expect,test} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {defaults,type CharacterFields} from '../../packages/contracts/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {CharacterLibraryService} from '../../apps/server/src/characters.ts'
import {PersonaService} from '../../apps/server/src/personas.ts'
import {Profiles} from '../../apps/server/src/profiles.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('Chronicles creates and resumes independent sessions and shows historical configurations',async({page,context})=>{
  test.setTimeout(55000)
  page.setDefaultTimeout(7000)
  const root=mkdtempSync(join(tmpdir(),'tavern-campaigns-'))
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const characters=new CharacterLibraryService(repo,()=>true)
  const personas=new PersonaService(repo,()=>true)
  const profile={...defaults(randomUUID()),name:'Harbor profile',base:'https://fixture.example.invalid/v1',model:'synthetic',auth:'keyless'}
  new Profiles(root).save(profile)
  const card:CharacterFields={name:'Iona Vale',kind:'character',description:'An original harbor keeper.',
    personality:'Attentive to the weather.',scenario:'The low quay after dark.',firstMessage:'The bell has just sounded.',
    alternateGreetings:['Follow the copper lamp to my quay.'],exampleDialogue:'',systemPrompt:'',
    postHistoryInstructions:'',creatorNotes:'',privateNotes:'SYNTHETIC PRIVATE',creator:'',
    characterVersion:'',lorebook:null,extensions:{},avatar:null,cover:null}
  const original=characters.save({fields:card,tags:[],collections:[]})
  const firstPersona=personas.save({fields:{name:'Lark Reed',description:'A winter courier.',avatar:null,background:'',
    appearance:'',personality:'',privateNotes:''},tags:[]})
  const nextPersona=personas.save({fields:{name:'Mara Quill',description:'A cartographer.',avatar:null,background:'',
    appearance:'',personality:'',privateNotes:''},tags:[]})
  const host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const route=(name:string)=>page.getByRole('link',{name,exact:true})
  const campaignCard=()=>page.locator('.campaignCard').filter({has:page.getByRole('heading',{name:'Harbor lights',exact:true})})
  const member=(name:string)=>page.locator('.sessionCard').filter({has:page.getByRole('heading',{name,exact:true})})
  const screenshots=async(name:string)=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await expect(page.locator('body')).not.toContainText('#pair=')
    await page.screenshot({path:'test-results/phase-2.4/'+name+'.png',animations:'disabled'})
  }
  try{
    await context.route('**/*',route=>new URL(route.request().url()).origin===host.origin?route.continue():route.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await button('New campaign').click()
    await page.getByLabel('Campaign title').fill('Harbor lights')
    await page.getByLabel('Description').fill('A string of tidal villages follows the bells and lamps that guide ferries home.')
    await page.getByLabel('Associated character').selectOption(original.character.id)
    await page.getByLabel('Default persona revision').selectOption(firstPersona.revision.id)
    const cover=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=680;canvas.height=180
      const ctx=canvas.getContext('2d')!
      const sky=ctx.createLinearGradient(0,0,0,180)
      sky.addColorStop(0,'#3a2b47');sky.addColorStop(1,'#9b6150')
      ctx.fillStyle=sky;ctx.fillRect(0,0,680,180)
      ctx.fillStyle='#f6ca93';ctx.beginPath();ctx.arc(480,72,29,0,Math.PI*2);ctx.fill()
      for(let i=0;i<3;i++){
        ctx.fillStyle=['#3c344e','#2d293e','#211f32'][i]!
        ctx.beginPath();ctx.moveTo(0,180)
        for(let x=0;x<=680;x+=10)ctx.lineTo(x,93+i*23+22*Math.sin(x/62+i)+12*Math.cos(x/83))
        ctx.lineTo(680,180);ctx.fill()
      }
      return canvas.toDataURL('image/png').split(',')[1]!
    }),'base64')
    await page.getByLabel('Cover image',{exact:true}).setInputFiles({name:'synthetic-harbor.png',mimeType:'image/png',buffer:cover})
    await expect(page.locator('.campaignCoverPreview img')).toBeVisible()
    await screenshots('01-campaign-creation')
    await button('Save campaign').click()
    await expect(page.getByRole('heading',{name:'Harbor lights',exact:true})).toBeVisible()
    await screenshots('02-campaign-overview')

    await button('New session').click()
    await page.getByLabel('Session title').fill('Evening watch')
    await page.getByLabel('Preferred provider').selectOption(profile.id)
    await page.getByLabel('Opening greeting').selectOption('0')
    await expect(page.getByText('Follow the copper lamp to my quay.')).toBeVisible()
    await button('Save session').click()
    await expect(member('Evening watch')).toBeVisible()

    await button('New session').click()
    await page.getByLabel('Session title').fill('Quiet morning')
    await page.getByLabel('Opening greeting').selectOption('empty')
    await button('Save session').click()
    await expect(member('Quiet morning')).toBeVisible()
    await screenshots('03-session-navigation')
    await member('Quiet morning').getByRole('button',{name:'Resume conversation'}).click()
    await expect(page.locator('.workspace header')).toContainText('Quiet morning')
    await expect(page.locator('.row')).toHaveCount(0)

    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await campaignCard().getByRole('button',{name:'Open campaign'}).click()
    await member('Evening watch').getByRole('button',{name:'Resume conversation'}).click()
    await expect(page.locator('.workspace header')).toContainText('Evening watch')
    await expect(page.getByText('Follow the copper lamp to my quay.')).toBeVisible()
    await page.getByRole('button',{name:'Session details',exact:true}).click()
    await expect(page.getByRole('complementary',{name:'Session details'})).toContainText('Harbor profile')
    await page.keyboard.press('Escape')
    await expect(page.locator('footer')).toContainText('Offline demo')
    await button('Inspect prompt').click()
    await expect(page.getByRole('dialog')).toContainText('A winter courier.')
    await expect(page.getByRole('dialog')).not.toContainText('SYNTHETIC PRIVATE')
    await button('Close').click()
    await page.getByRole('textbox',{name:'Write a message…'}).fill('What does the lantern mark?')
    await button('Send').click()
    await expect(page.getByText(/One flash for the ferry/)).toBeVisible()
    await page.getByRole('button',{name:'Session details',exact:true}).click()
    await expect(page.getByRole('complementary',{name:'Session details'})).toContainText('Selected reply used configuration 1')
    await page.keyboard.press('Escape')
    await screenshots('04-active-chat')
    await page.getByRole('button',{name:'Branch here',exact:true}).last().click()
    await expect(page.locator('nav [aria-current]')).toContainText('Branch')

    const revision=characters.save({id:original.character.id,expectedRevision:original.revision.id,
      fields:{...card,description:'The keeper now maps the western harbor.'},tags:[],collections:[]})
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await campaignCard().getByRole('button',{name:'Open campaign'}).click()
    await expect(member('Evening watch').getByRole('button',{name:/Open branch/})).toBeVisible()
    await member('Evening watch').getByRole('button',{name:'Edit session'}).click()
    await page.getByLabel('Character revision',{exact:true}).selectOption(revision.revision.id)
    await page.getByLabel('Persona revision',{exact:true}).selectOption(nextPersona.revision.id)
    await screenshots('05-revision-selection')
    await button('Save session').click()
    await expect(member('Evening watch')).toContainText('Configuration 2')
    await member('Evening watch').getByRole('button',{name:'Resume conversation'}).click()
    await expect(page.getByText(/One flash for the ferry/)).toBeVisible()
    await page.getByRole('button',{name:'Session details',exact:true}).click()
    await expect(page.getByRole('complementary',{name:'Session details'})).toContainText('Selected reply used configuration 1')
    await page.keyboard.press('Escape')
    await button('Inspect prompt').click()
    await expect(page.getByRole('dialog')).toContainText('maps the western harbor')
    await expect(page.getByRole('dialog')).toContainText('Mara Quill')
    await expect(page.locator('article').filter({hasText:'What does the lantern mark?'}).getByRole('heading')).toContainText('Lark Reed')
    await expect(page.getByRole('dialog')).toContainText('Follow the copper lamp to my quay.')
    await button('Close').click()

    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await campaignCard().getByRole('button',{name:'Open campaign'}).click()
    await button('Archive campaign').click()
    await expect(page.getByText('Archived campaign · Sessions are read-only.')).toBeVisible()
    await member('Evening watch').getByRole('button',{name:'Resume conversation'}).click()
    await expect(page.getByRole('textbox',{name:'Write a message…'})).toBeDisabled()
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await page.getByLabel('Show campaigns').selectOption('archived')
    await campaignCard().getByRole('button',{name:'Open campaign'}).click()
    await button('Restore campaign').click()
    await expect(button('New session')).toBeVisible()
    await page.setViewportSize({width:390,height:844})
    await screenshots('06-campaign-mobile')
    await member('Evening watch').getByRole('button',{name:'Resume conversation'}).click()
    await expect(page.getByRole('textbox',{name:'Write a message…'})).toBeEnabled()
    await screenshots('07-session-mobile')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
