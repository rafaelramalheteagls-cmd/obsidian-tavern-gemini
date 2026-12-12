import {expect,test} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {PersonaService} from '../../apps/server/src/personas.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('personas manage defaults and revisions without changing an existing chronicle',async({page,context})=>{
  test.setTimeout(45000)
  page.setDefaultTimeout(7000)
  const root=mkdtempSync(join(tmpdir(),'tavern-personas-'))
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const personas=new PersonaService(repo,()=>true)
  const host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const route=(name:string)=>page.getByRole('link',{name,exact:true})
  const card=(name:string)=>page.locator('.personaCard').filter({has:page.getByRole('heading',{name,exact:true})})
  const shot=async(name:string)=>{
    await expect(page.locator('body')).not.toContainText('#pair=')
    expect(await page.evaluate(()=>location.hash)).toBe('#personas')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await page.screenshot({path:'test-results/phase-2.3/'+name+'.png',animations:'disabled'})
  }
  const newChat=async(name:string)=>{
    await button('New chat').click()
    await page.getByRole('textbox',{name:'Chat name'}).fill(name)
    await button('Create chat').click()
    await expect(page.getByRole('heading',{name,exact:true})).toBeVisible()
  }
  const inspect=async(expected:string,excluded:string)=>{
    await button('Inspect prompt').click()
    const dialog=page.getByRole('dialog')
    await expect(dialog).toContainText(expected)
    await expect(dialog).not.toContainText(excluded)
    await expect(dialog).not.toContainText('Synthetic private rehearsal')
    await button('Close').click()
  }
  try{
    await context.route('**/*',route=>new URL(route.request().url()).origin===host.origin?route.continue():route.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    for(const [name,description,tag] of [
      ['Ansel Fen','A ferryman who keeps a map of the western shoals.','Harbor'],
      ['Mara Quill','A cartographer recording the roads through the reed valley.','Travelers']
    ] as const){
      personas.save({fields:{name,description,avatar:null,background:'',appearance:'',personality:'',privateNotes:''},tags:[tag]})
    }
    await openWorkspaceNavigation(page)
    await route('Personas').click()
    await expect(card('Ansel Fen')).toBeVisible()
    await button('New persona').click()
    await button('Save persona').click()
    await expect(page.getByRole('alert')).toContainText('Enter a name')
    await page.getByLabel('Name',{exact:true}).fill('Lark Reed')
    await page.getByLabel('Description',{exact:true}).fill('A winter courier who knows the ice roads.')
    await page.getByLabel('Background',{exact:true}).fill('Raised among the keepers of the northern bells.')
    await page.getByLabel('Appearance',{exact:true}).fill('Green wool coat and weathered boots.')
    await page.getByLabel('Personality',{exact:true}).fill('Listens carefully before asking a question.')
    await page.getByLabel('Private notes',{exact:true}).fill('Synthetic private rehearsal notes')
    await page.getByLabel('Tags · separated by commas').fill('Travelers, Winter')
    page.once('dialog',dialog=>dialog.dismiss())
    await route('Home').click()
    await expect(page).toHaveURL(/#personas$/)
    const png=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=96;canvas.height=96
      const context=canvas.getContext('2d')!
      const color=context.createLinearGradient(0,0,96,96)
      color.addColorStop(0,'#926044');color.addColorStop(1,'#26283d')
      context.fillStyle=color;context.fillRect(0,0,96,96)
      context.fillStyle='#f2c797';context.beginPath();context.arc(36,31,15,0,Math.PI*2);context.fill()
      context.fillStyle='#232337';context.beginPath();context.moveTo(0,84);context.lineTo(30,52)
      context.lineTo(43,69);context.lineTo(66,45);context.lineTo(96,79);context.lineTo(96,96);context.lineTo(0,96);context.fill()
      return canvas.toDataURL('image/png').split(',')[1]!
    }),'base64')
    await page.getByLabel('Avatar',{exact:true}).setInputFiles({name:'local-lark.png',mimeType:'image/png',buffer:png})
    await expect(page.locator('.assetPreview')).toBeVisible()
    await page.locator('.characterScroll').evaluate(el=>el.scrollTop=0)
    await shot('03-persona-editor-desktop')
    await button('Save persona').click()
    await expect(page.getByRole('status')).toHaveText('Persona saved')
    await button('Back to personas').click()
    await expect(card('Lark Reed')).toBeVisible()
    await shot('01-persona-library-desktop')
    const global=page.getByLabel('Global default persona')
    await global.selectOption({label:'Lark Reed'})
    await expect(card('Lark Reed').getByText('Global default',{exact:true})).toBeVisible()
    await shot('02-global-default-desktop')
    await newChat('Winter crossing')
    await inspect('A winter courier','Navigator')
    await openWorkspaceNavigation(page)
    await route('Personas').click()
    await card('Lark Reed').getByRole('button',{name:'Open editor',exact:true}).click()
    await page.getByLabel('Name',{exact:true}).fill('Lark the Navigator')
    await page.getByLabel('Description',{exact:true}).fill('A navigator familiar with the northern ice.')
    await button('Save persona').click()
    await expect(page.getByRole('status')).toHaveText('Persona saved')
    await button('Revision 1').click()
    await expect(page.getByText('Read-only revision 1')).toBeVisible()
    await expect(page.locator('.revisionPreview pre')).toContainText('A winter courier')
    await page.locator('.characterScroll').evaluate(el=>el.scrollTop=0)
    await shot('04-persona-revision-history')
    await button('Back to personas').click()
    await card('Lark the Navigator').getByRole('button',{name:'Duplicate',exact:true}).click()
    await expect(card('Lark the Navigator (copy)')).toBeVisible()
    await card('Lark the Navigator (copy)').getByRole('button',{name:'Archive',exact:true}).click()
    await expect(card('Lark the Navigator (copy)')).toHaveCount(0)
    await page.getByLabel('Show',{exact:true}).selectOption('archived')
    await card('Lark the Navigator (copy)').getByRole('button',{name:'Restore',exact:true}).click()
    await page.getByLabel('Show',{exact:true}).selectOption('active')
    await page.getByLabel('Tag',{exact:true}).selectOption('Harbor')
    await expect(page.locator('.personaCard')).toHaveCount(1)
    await page.getByLabel('Tag',{exact:true}).selectOption('')
    await page.getByLabel('Search personas').fill('navigator')
    await expect(page.locator('.personaCard')).toHaveCount(2)
    await page.getByLabel('Search personas').fill('')
    await page.reload()
    await expect(card('Lark the Navigator').getByText('Global default',{exact:true})).toBeVisible()
    await openWorkspaceNavigation(page)
    await button('Winter crossing').click()
    await inspect('A winter courier','A navigator')
    await newChat('Northern ice')
    await inspect('A navigator familiar','A winter courier')
    await openWorkspaceNavigation(page)
    await route('Personas').click()
    await page.setViewportSize({width:390,height:844})
    await shot('05-persona-library-mobile')
    await card('Lark the Navigator').getByRole('button',{name:'Open editor',exact:true}).click()
    await expect(page.getByLabel('Name',{exact:true})).toHaveValue('Lark the Navigator')
    await page.locator('.characterScroll').evaluate(el=>el.scrollTop=0)
    await shot('06-persona-editor-mobile')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
