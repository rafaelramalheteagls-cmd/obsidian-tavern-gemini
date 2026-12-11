import {expect,test} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {type CharacterFields} from '../../packages/contracts/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {CharacterLibraryService} from '../../apps/server/src/characters.ts'
import {CharacterAssets} from '../../apps/server/src/character-assets.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
test('character library, editor, historical revisions and pinned chronicles in two layouts',async({page,context})=>{
  test.setTimeout(45000)
  page.setDefaultTimeout(6500)
  const root=mkdtempSync(join(tmpdir(),'tavern-characters-'))
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const assets=new CharacterAssets(root)
  const library=new CharacterLibraryService(repo,id=>assets.has(id))
  const host=await openLocal(repo,undefined,true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const screenshot=async(name:string)=>{
    await expect(page.locator('body')).not.toContainText('pair=')
    expect(await page.evaluate(()=>location.hash)).toBe('#characters')
    const expected=page.viewportSize()!.width
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(expected)
    await page.screenshot({path:'test-results/phase-2.2/'+name+'.png',animations:'disabled'})
  }
  const fixture=(name:string,kind:CharacterFields['kind'],description:string):CharacterFields=>({
    name,kind,description,personality:'Patient and observant.',scenario:'The lamps are lit along the harbor.',
    firstMessage:'You have arrived before the harbor bell.',alternateGreetings:['The water is calm tonight.'],
    exampleDialogue:'Traveler: Which light marks the quay?\nKeeper: Follow the copper lamp.',
    systemPrompt:'Write in the present tense.',postHistoryInstructions:'Leave decisions with the traveler.',
    creatorNotes:'Synthetic editor fixture.',privateNotes:'Local rehearsal note.',creator:'Tavern fixtures',
    characterVersion:'1.0',lorebook:{entries:[{keys:['lamp'],content:'The copper lamp marks the quay.'}]},
    extensions:{sample:{theme:'harbor'}},avatar:null,cover:null
  })
  try{
    await context.route('**/*',route=>new URL(route.request().url()).origin===host.origin?route.continue():route.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    const paint=async(seed:number)=>Buffer.from(await page.evaluate(n=>{
      const canvas=document.createElement('canvas')
      canvas.width=420;canvas.height=170
      const ctx=canvas.getContext('2d')!
      const sky=ctx.createLinearGradient(0,0,0,170)
      const shades=[['#992e3c','#282638'],['#226166','#141c39'],['#6f4f8a','#302337'],['#845336','#241c28']]
      sky.addColorStop(0,shades[n]![0]!);sky.addColorStop(1,shades[n]![1]!)
      ctx.fillStyle=sky;ctx.fillRect(0,0,420,170)
      ctx.fillStyle='#e6ba84'
      ctx.beginPath();ctx.arc(95+n*42,48,17+n*4,0,Math.PI*2);ctx.fill()
      for(let layer=0;layer<3;layer++){
        ctx.fillStyle=['#382c43','#292637','#201f2b'][layer]!
        ctx.beginPath();ctx.moveTo(0,170)
        for(let x=0;x<=420;x+=14)ctx.lineTo(x,89+24*layer+Math.sin(x/42+n+layer)*19+Math.cos(x/31)*11)
        ctx.lineTo(420,170);ctx.fill()
      }
      return canvas.toDataURL('image/png').split(',')[1]!
    },seed),'base64')
    const seafarers=library.collection({name:'Harbor stories'})
    const night=library.collection({name:'After dark'})
    const characters=[
      fixture('Iona Vale','character','A patient harbor keeper who maps safe routes by the copper lamps.'),
      fixture('The Saltline Coast','world','Islands, old ferry paths and wind that changes at the high tide.'),
      fixture('The Night Watch','ensemble','Three bell keepers pass the night watch between the upper quays.'),
      fixture('Voice of the River','narrator','A quiet storyteller who follows boats along the river at dusk.')
    ]
    for(const [i,item] of characters.entries()){
      const {id}=await assets.upload(await paint(i))
      const saved=library.save({fields:{...item,cover:id},tags:i<2?['Harbor','Ferries']:['Harbor','Night'],
        collections:i<2?[seafarers.id]:[seafarers.id,night.id]})
      if(i===0)library.select({ids:[saved.character.id],operation:'favorite'})
    }
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Characters',exact:true}).click()
    await expect(page.getByRole('heading',{name:'Iona Vale'})).toBeVisible()
    await expect(page.locator('.characterCards article')).toHaveCount(4)
    for(const image of await page.locator('img.characterCover').all())
      await expect.poll(()=>image.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true)
    await screenshot('01-library-grid')
    await button('List').click()
    await page.getByLabel('Sort',{exact:true}).selectOption('name')
    await screenshot('02-library-list')
    await page.getByLabel('Collection',{exact:true}).selectOption(night.id)
    await page.getByLabel('Tag',{exact:true}).selectOption('Night')
    await expect(page.locator('.characterCards article')).toHaveCount(2)
    await screenshot('03-collections-and-filters')
    await page.getByLabel('Search characters').fill('river')
    await expect(page.locator('.characterCards article')).toHaveCount(1)
    await page.getByLabel('Search characters').fill('')
    await page.getByLabel('Select visible').check()
    await button('Archive selected').click()
    await expect(page.getByText('No characters match these filters.')).toBeVisible()
    await page.getByLabel('Show',{exact:true}).selectOption('archived')
    await expect(page.locator('.characterCards article')).toHaveCount(2)
    await page.getByLabel('Select visible').check()
    await button('Restore selected').click()
    await page.getByLabel('Show',{exact:true}).selectOption('favorites')
    await page.getByLabel('Collection',{exact:true}).selectOption('')
    await page.getByLabel('Tag',{exact:true}).selectOption('')
    await expect(page.locator('.characterCards article')).toHaveCount(1)
    await button('Open editor').click()
    await screenshot('04-editor-identity')
    await page.getByLabel('Avatar',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:await paint(2)})
    await expect(page.locator('.assetPreview.avatar')).toBeVisible()
    await button('Definition').click()
    await page.getByLabel('Description',{exact:false}).fill('A harbor keeper who keeps a log of the copper lamps.')
    page.once('dialog',dialog=>dialog.dismiss())
    await page.getByRole('link',{name:'Home',exact:true}).click()
    await expect(page).toHaveURL(/#characters$/)
    await expect(page.getByLabel('Description',{exact:false})).toHaveValue('A harbor keeper who keeps a log of the copper lamps.')
    await screenshot('05-editor-definition')
    await button('Greetings').click()
    await button('Add greeting').click()
    await page.getByLabel('Greeting 2',{exact:true}).fill('The crossing is clear.')
    await screenshot('06-editor-greetings')
    await button('Advanced').click()
    await screenshot('07-editor-advanced')
    await button('Lorebook').click()
    await screenshot('08-editor-lorebook')
    await button('Metadata').click()
    await page.getByLabel('Private notes',{exact:true}).fill('Local rehearsal note. Never send this.')
    await screenshot('09-editor-metadata')
    await button('Save character').click()
    await expect(page.getByRole('status')).toHaveText('Character saved')
    await button('Revision 1').click()
    await expect(page.getByText('Read-only revision 1')).toBeVisible()
    await expect(page.locator('.revisionPreview pre')).toContainText('maps safe routes')
    await screenshot('10-revision-history')
    await button('Back to library').click()
    await button('Start chronicle').click()
    await expect(page.getByText('You have arrived before the harbor bell.')).toBeVisible()
    await button('Inspect prompt').click()
    await expect(page.getByRole('dialog')).toContainText('keeps a log of the copper lamps')
    await expect(page.getByRole('dialog')).not.toContainText('Never send this')
    await button('Close').click()
    await openWorkspaceNavigation(page)
    await page.getByRole('link',{name:'Characters',exact:true}).click()
    await page.getByLabel('Show',{exact:true}).selectOption('recent')
    await expect(page.locator('.characterCards article')).toHaveCount(1)
    await page.setViewportSize({width:390,height:844})
    await button('Grid').click()
    await screenshot('11-library-mobile')
    await button('Open editor').click()
    await button('Definition').click()
    await page.locator('.characterScroll').evaluate(element=>element.scrollTop=0)
    await screenshot('12-editor-mobile')
    await button('Back to library').click()
    await page.getByLabel('Show',{exact:true}).selectOption('active')
    await button('New collection').click()
    await page.getByLabel('Collection name').fill('Upper quay')
    await button('Save collection').click()
    await expect(page.getByText('No characters match these filters.')).toBeVisible()
    await button('New character').click()
    await button('Save character').click()
    await expect(page.getByRole('alert')).toContainText('Enter a name')
    await page.getByLabel('Name',{exact:true}).fill('Keeper of the Upper Quay')
    await button('Metadata').click()
    await page.getByRole('checkbox',{name:'Upper quay',exact:true}).check()
    await page.getByLabel('Extension metadata JSON',{exact:true}).fill('{bad')
    await button('Save character').click()
    await expect(page.getByRole('alert')).toContainText('valid JSON')
    await page.getByLabel('Extension metadata JSON',{exact:true}).fill('{"harbor":{"lantern":true}}')
    await button('Save character').click()
    await expect(page.getByText('Character saved')).toBeVisible()
    await button('Back to library').click()
    await expect(page.getByRole('heading',{name:'Keeper of the Upper Quay',exact:true})).toBeVisible()
    await page.getByLabel('Select Keeper of the Upper Quay').check()
    await button('Duplicate selected').click()
    await expect(page.getByRole('heading',{name:'Keeper of the Upper Quay (copy)',exact:true})).toBeVisible()
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
