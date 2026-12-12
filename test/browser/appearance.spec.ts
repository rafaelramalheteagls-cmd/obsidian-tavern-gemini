import {expect,test} from '@playwright/test'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {CharacterLibraryService} from '../../apps/server/src/characters.ts'
import {CharacterAssets} from '../../apps/server/src/character-assets.ts'
import {ChronicleService} from '../../apps/server/src/chronicles.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {PersonaService} from '../../apps/server/src/personas.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {workspacePreferences} from '../../packages/contracts/src/index.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('previews appearance, restores legacy layout and exercises all workspace routes on mobile',async({page,context})=>{
  test.setTimeout(60000)
  page.setDefaultTimeout(7000)
  const root=mkdtempSync(join(tmpdir(),'tavern-appearance-'))
  const db=join(root,'stories.sqlite')
  const settings=join(root,'workspace-preferences.json')
  const old={left:2,right:0,leftOpen:true,rightOpen:true,focus:false,narrative:'wide',accessExpanded:false,language:'en'}
  writeFileSync(settings,JSON.stringify(old))
  const repo=new SqliteRepository(db,undefined,true)
  const clock=()=>Date.UTC(2026,11,10,12)
  const assets=new CharacterAssets(root)
  let host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const route=(name:string)=>page.getByRole('link',{name,exact:true})
  const shell=page.locator('.shell')
  const preview=page.getByRole('region',{name:'Live preview'})
  const saved=()=>page.waitForResponse(r=>r.url().endsWith('/api/workspace/preferences')&&r.request().method()==='POST'&&r.ok())
  const persist=async(action:()=>Promise<unknown>)=>{await Promise.all([saved(),action()])}
  const fit=async()=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(await page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('main,.settings,.characterScroll,.feed')]
      .every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true)
  }
  const shot=async(name:string)=>{
    await fit()
    expect(await page.evaluate(()=>location.hash.includes('pair='))).toBe(false)
    await expect(page.locator('body')).not.toContainText('#pair=')
    await page.screenshot({path:'test-results/phase-2.6/'+name+'.png',animations:'disabled'})
  }
  const setSelect=async(label:string,value:string)=>persist(()=>page.getByLabel(label,{exact:true}).selectOption(value))
  try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===host.origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await expect(route('Characters')).toBeVisible()
    const art=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=640;canvas.height=240
      const g=canvas.getContext('2d')!
      const sky=g.createLinearGradient(0,0,0,240)
      sky.addColorStop(0,'#30344d');sky.addColorStop(1,'#976753')
      g.fillStyle=sky;g.fillRect(0,0,640,240)
      g.fillStyle='#f1c491';g.beginPath();g.arc(425,88,35,0,2*Math.PI);g.fill()
      for(let i=0;i<3;i++){
        g.fillStyle=['#564052','#38364b','#222637'][i]!
        g.beginPath();g.moveTo(0,240)
        for(let x=0;x<=640;x+=10)g.lineTo(x,110+i*24+Math.cos(x/58+i)*23)
        g.lineTo(640,240);g.fill()
      }
      return canvas.toDataURL('image/png').split(',')[1]!
    }),'base64')
    const {id:image}=await assets.upload(art)
    const character=new CharacterLibraryService(repo,id=>assets.has(id),clock).save({fields:{
      kind:'character',name:'Alba do Farol',description:'Guardiã da travessia e das luzes da baía.',
      personality:'Observadora e paciente.',scenario:'Um porto ao anoitecer.',
      firstMessage:'A luz de cobre mostra o caminho até o cais.',alternateGreetings:['A maré está subindo.'],
      exampleDialogue:'',systemPrompt:'',postHistoryInstructions:'',creatorNotes:'',privateNotes:'',
      creator:'',characterVersion:'',lorebook:null,extensions:{},avatar:image,cover:image
    },tags:['Porto'],collections:[]})
    const persona=new PersonaService(repo,id=>assets.has(id),clock).save({fields:{
      name:'Lia do Vale',description:'Cartógrafa da costa.',avatar:image,background:'',
      appearance:'',personality:'',privateNotes:''
    },tags:['Viajantes']})
    const manager=new ChronicleService(new Narrative(repo,clock),id=>assets.has(id),()=>false,clock)
    const campaign=manager.campaign({title:'Porto de Cobre',description:'Crônicas da baía, do farol e das primeiras travessias.',
      cover:image,character:character.character.id,defaultCharacterRevision:character.revision.id,defaultPersonaRevision:persona.revision.id})
    manager.create('owner',{key:'appearance-session',title:'Vigília da maré',campaign:campaign.id,provider:null,opening:{kind:'first'}})
    await openWorkspaceNavigation(page)
    await route('Settings').click()
    await button('Appearance').click()
    await expect(page.locator('#settings-appearance')).toBeFocused()
    await expect(page.getByLabel('Narrative width')).toHaveValue('wide')
    await expect(preview.locator('.prose')).toHaveCSS('font-size','18px')
    await setSelect('Narrative font','sans')
    await setSelect('Narrative font size','large')
    await setSelect('Line height','relaxed')
    await setSelect('Narrative width','narrow')
    await expect(preview.locator('.prose')).toHaveCSS('font-size','21px')
    await expect(preview.locator('.prose')).toHaveCSS('line-height','39.9px')
    await expect(preview.locator('.prose')).toHaveCSS('font-family',/Segoe UI/)
    await shot('01-appearance-desktop')
    await persist(()=>page.getByLabel('Show narrative and library avatars').uncheck())
    await persist(()=>page.getByLabel('Show campaign covers').uncheck())
    await expect(preview.locator('.avatar')).toBeHidden()
    await expect(preview.locator('.previewCover')).toBeHidden()
    await route('Home').click()
    await expect(page.locator('.campaignArtwork').first()).toBeHidden()
    await expect(page.getByRole('heading',{name:'Porto de Cobre',exact:true})).toBeVisible()
    await route('Characters').click()
    await expect(page.locator('.characterPortrait').first()).toBeHidden()
    await route('Personas').click()
    await expect(page.locator('.personaCard .characterPortrait').first()).toBeHidden()
    await route('Chronicles').click()
    await page.locator('.campaignCard').filter({hasText:'Porto de Cobre'}).getByRole('button',{name:'Open campaign'}).click()
    await expect(page.locator('.campaignBanner')).toBeHidden()
    await button('Resume conversation').click()
    const greeting=page.getByText('A luz de cobre mostra o caminho até o cais.',{exact:true})
    await expect(greeting).toHaveCSS('font-size','21px')
    await expect(page.locator('.row .avatar').first()).toBeHidden()
    await expect(page.locator('.inner').first()).toHaveCSS('max-width','640px')
    await shot('02-custom-reading-desktop')
    await openWorkspaceNavigation(page)
    await route('Settings').click()
    await button('Workspace').click()
    await setSelect('Navigation width','3')
    await setSelect('Session details width','2')
    await persist(()=>page.getByLabel('Expand navigation on desktop').uncheck())
    await persist(()=>page.getByLabel('Show session details on desktop').uncheck())
    await persist(()=>page.getByRole('checkbox',{name:'Focus mode',exact:true}).check())
    await expect(button('Exit focus mode')).toBeVisible()
    await page.reload()
    await expect(button('Exit focus mode')).toBeVisible()
    expect(workspacePreferences.parse(JSON.parse(readFileSync(settings,'utf8')))).toMatchObject({
      left:3,right:2,leftOpen:false,rightOpen:false,focus:true,narrativeFont:'sans',
      narrativeSize:'large',narrativeSpacing:'relaxed',narrative:'narrow',showAvatars:false,showCampaignCovers:false
    })
    await host.close()
    host=await openLocal(new SqliteRepository(db,undefined,true),undefined,true,root)
    await page.goto(host.link)
    await expect(button('Exit focus mode')).toBeVisible()
    await expect(shell).toHaveAttribute('data-left-width','3')
    await expect(shell).toHaveAttribute('data-right-width','2')
    await expect(shell).toHaveAttribute('data-left','false')
    await expect(shell).toHaveAttribute('data-right','false')
    await persist(()=>button('Exit focus mode').click())
    await openWorkspaceNavigation(page)
    await route('Chronicles').click()
    await page.locator('.campaignCard').filter({hasText:'Porto de Cobre'}).getByRole('button',{name:'Open campaign'}).click()
    await button('Resume conversation').click()
    await expect(greeting).toBeVisible()
    await openWorkspaceNavigation(page)
    await route('Settings').click()
    await button('Workspace').click()
    await shot('03-workspace-desktop')
    await persist(()=>button('Reset workspace').click())
    await expect(shell).toHaveAttribute('data-left-width','1')
    await expect(shell).toHaveAttribute('data-right-width','1')
    await expect(shell).toHaveAttribute('data-left','true')
    await expect(shell).toHaveAttribute('data-right','true')
    await button('Appearance').click()
    await persist(()=>button('Reset appearance').click())
    await expect(preview.locator('.prose')).toHaveCSS('font-size','18px')
    await expect(preview.locator('.avatar')).toBeVisible()
    await expect(preview.locator('.previewCover')).toBeVisible()
    await expect(shell).toHaveAttribute('data-narrative','standard')
    expect(JSON.parse(readFileSync(settings,'utf8')).accessExpanded).toBe(false)
    await button('Language').click()
    await setSelect('Interface language','pt-BR')
    await expect(page.locator('html')).toHaveAttribute('lang','pt-BR')
    await page.setViewportSize({width:390,height:844})
    const mobileRoute=async(name:string)=>{
      await button('Abrir conversas').click()
      await route(name).click()
      await expect(page.getByRole('heading',{name,exact:true})).toBeFocused()
    }
    await mobileRoute('Início')
    await expect(page.getByRole('heading',{name:'Campanhas recentes'})).toBeVisible()
    await shot('04-home-mobile')
    await mobileRoute('Personagens')
    await expect(page.getByRole('heading',{name:'Alba do Farol'})).toBeVisible()
    await fit()
    await mobileRoute('Personas')
    await expect(page.getByRole('heading',{name:'Lia do Vale'})).toBeVisible()
    await shot('05-personas-mobile')
    await mobileRoute('Crônicas')
    await page.locator('.campaignCard').filter({hasText:'Porto de Cobre'}).getByRole('button',{name:'Abrir campanha'}).click()
    await expect(page.locator('.campaignBanner')).toBeVisible()
    await shot('06-campaign-mobile')
    await button('Retomar conversa').click()
    await expect(greeting).toBeVisible()
    await expect(page.locator('.row .avatar').first()).toBeVisible()
    await expect(greeting).toHaveCSS('font-size','17px')
    await fit()
    await mobileRoute('Configurações')
    await button('Aparência').click()
    await expect(page.locator('#settings-appearance')).toBeFocused()
    await expect(page.getByRole('region',{name:'Prévia em tempo real'})).toBeVisible()
    await shot('07-appearance-mobile')
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
