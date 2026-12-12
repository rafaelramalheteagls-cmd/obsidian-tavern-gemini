import {expect,test,type Locator} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createServer,type ServerResponse} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {defaults,operations,type Access} from '../../packages/contracts/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {LoopbackGateway} from '../../packages/provider-gateway/src/index.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {Profiles} from '../../apps/server/src/profiles.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('connects with unlimited local limits, restores on restart and explicitly dispatches each chat operation',async({page,context})=>{
  test.setTimeout(90000)
  page.setDefaultTimeout(9000)
  const root=mkdtempSync(join(tmpdir(),'tavern-connect-'))
  const requests:string[]=[],calls:ServerResponse[]=[]
  const provider=createServer(async(req,res)=>{
    requests.push(req.method+' '+req.url)
    for await(const _ of req){ /* Drain the mock payload. */ }
    if(req.method!=='POST'||req.url!=='/v1/chat/completions'){
      res.writeHead(405).end()
      return
    }
    res.setHeader('Content-Type','text/event-stream')
    calls.push(res)
  })
  provider.listen(0,'127.0.0.1')
  await once(provider,'listening')
  const addr=provider.address()
  if(!addr||typeof addr==='string')throw Error('Mock address unavailable')
  const base='http://127.0.0.1:'+addr.port+'/v1'
  const syntheticKey='synthetic-'+randomUUID()
  const mock=new LoopbackGateway({base,approvedPort:addr.port,syntheticKey,timeoutMs:15000})
  const profiles=new Profiles(root)
  profiles.save({...defaults(randomUUID()),name:'Copper Ferry Studio',base,model:'mock-chat',auth:'keyless'})
  const start=()=>openLocal(new SqliteRepository(join(root,'fiction.sqlite'),undefined,true),mock,true,root)
  let host=await start()
  const external:string[]=[],browserSends:string[]=[]
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const settings=page.getByRole('form',{name:'Connection status'})
  const composer=page.getByRole('textbox',{name:'Write a message…'})
  const enabled=()=>page.evaluate(async()=>await (await fetch('/api/access')).json() as Access|null)
  const frame=(content:string,finish_reason:string|null)=>'data: '+JSON.stringify({choices:[{index:0,delta:{content},finish_reason}]})+'\n\n'
  async function ask(name:string,text?:string){
    const before=calls.length
    if(text)await composer.fill(text)
    await button(name).click()
    await expect.poll(()=>calls.length).toBe(before+1)
    return calls[before]!
  }
  async function finish(res:ServerResponse,text:string){
    res.end(frame(text,'stop')+'data: [DONE]\n\n')
    await expect(button('Stop')).toHaveCount(0)
  }
  async function approve(label:string,locale='en',accept=true){
    const confirmation=page.waitForEvent('dialog').then(async dialog=>{
      const content=dialog.message()
      const valid=content.includes('mock-chat')&&content.includes(base)&&
        content.includes(locale==='en'?'may incur provider charges':'pode gerar cobranças')
      if(valid&&accept)await dialog.accept()
      else await dialog.dismiss()
      expect(valid).toBe(true)
    })
    await Promise.all([confirmation,button(label).click()])
  }
  async function shot(name:string,anchor?:Locator){
    if(anchor)await anchor.evaluate(el=>el.scrollIntoView({block:'start'}))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.innerText.includes('#pair='))).toBe(false)
    expect((await page.locator('body').innerText()).includes(syntheticKey)).toBe(false)
    await page.screenshot({path:'test-results/live-access-usability/'+name+'.png',animations:'disabled'})
  }
  // The connection-state pill lives in the Tavern tool strip under the Phase 3.10.1 shell.
  const header=page.getByRole('navigation',{name:'Tavern tools'})
  try{
    await context.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin!==host.origin){external.push(url.origin);return route.abort()}
      if(/^\/api\/(live\/(send|direct|models)|connections\/test)/.test(url.pathname))browserSends.push(url.pathname)
      return route.continue()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await expect(header.getByRole('button',{name:'Demo',exact:true})).toBeVisible()
    await openWorkspaceNavigation(page)
    await button('API Connections').click()
    await button('Copper Ferry Studio').click()
    await expect(settings).toContainText('Disconnected')
    await expect(page.getByRole('navigation',{name:'Settings sections'}).getByText('Live Access',{exact:true})).toHaveCount(0)
    await shot('01-api-connections',settings)
    await approve('Connect','en',false)
    expect(await enabled()).toBeNull()
    expect(profiles.catalog().selected).toBe('demo')
    expect(requests).toEqual([])
    await settings.getByText('Advanced Connection Controls',{exact:true}).click()
    const limit=settings.getByLabel('Limit requests',{exact:true})
    await expect(limit).not.toBeChecked()
    await expect(settings.getByLabel('Limit cumulative estimated tokens',{exact:true})).not.toBeChecked()
    await expect(settings.getByLabel('Set an expiration',{exact:true})).not.toBeChecked()
    await limit.check()
    await expect(settings.getByLabel('Maximum requests')).toBeVisible()
    await settings.getByLabel('Limit chat operations',{exact:true}).check()
    await shot('05-advanced-restrictions',settings)
    await settings.getByLabel('Limit chat operations',{exact:true}).uncheck()
    await limit.uncheck()
    await settings.getByText('Advanced Connection Controls',{exact:true}).click()
    await page.getByLabel('Restore connection after restart').check()
    await approve('Connect')
    await expect(settings.getByRole('heading',{name:'Connected',exact:true})).toBeVisible()
    const access=await enabled()
    expect(access).toMatchObject({operations:[...operations],requests:null,tokens:null,minutes:null,remaining:null,available:null,expires:null,
      remember:true,consent:'approve-charges'})
    expect(requests).toEqual([])
    expect(browserSends).toEqual([])
    await shot('02-connected',settings)
    await button('Generation').click()
    const reasoning=page.getByLabel('Show provider-exposed reasoning during streaming')
    await expect(reasoning).not.toBeChecked()
    await reasoning.check()
    await expect(settings.getByRole('heading',{name:'Connected',exact:true})).toBeVisible()
    expect(await enabled()).toEqual(access)
    await reasoning.uncheck()
    await button('Back to chat').click()
    await expect(header.getByRole('button',{name:'Connected',exact:true})).toBeVisible()
    await expect(page.locator('.accessDetails')).toHaveCount(0)
    await shot('03-chat-indicator')
    await finish(await ask('Send','When do the lamps come on?'),'The lamps glow at dusk.')
    await finish(await ask('Continue'),' A bell calls across the water.')
    await expect(page.getByText('The lamps glow at dusk. A bell calls across the water.')).toBeVisible()
    await finish(await ask('Regenerate'),'A copper lantern shines.')
    await finish(await ask('New alternative'),'Another lamp is already lit.')
    await expect(page.locator('.candidate')).toContainText('Another lamp is already lit.')
    await button('Accept response').click()
    await button('Previous reply').click()
    await expect(page.getByText('A copper lantern shines.',{exact:true})).toBeVisible()
    await button('Next reply').click()
    expect(requests).toHaveLength(4)
    await finish(await ask('Draft as Rowan'),'I follow the light.')
    await expect(composer).toHaveValue('I follow the light.')
    await composer.clear()
    const interrupted=await ask('Continue')
    interrupted.end(frame(' Mira raises the lantern.',null))
    await expect(button('Resume partial')).toBeEnabled()
    await finish(await ask('Resume partial'),' The crossing is clear.')
    await expect(page.locator('.candidate')).toContainText('Mira raises the lantern. The crossing is clear.')
    await button('Accept response').click()
    await expect(page.locator('article').last()).toContainText('The crossing is clear.')
    expect(requests).toHaveLength(7)
    expect((await enabled())?.remaining).toBeNull()

    await host.close()
    host=await start()
    await page.goto(host.link)
    await expect(header.getByRole('button',{name:'Connected',exact:true})).toBeVisible()
    expect(await enabled()).toEqual(access)
    expect(requests).toHaveLength(7)
    expect(browserSends).toHaveLength(7)
    await header.getByRole('button',{name:'Connected',exact:true}).click()
    await page.getByLabel('Display name').fill('Copper Ferry Studio · Edited')
    await button('Save connection').click()
    await expect(settings.getByText('Profile changed. Reconnect to use the saved settings.',{exact:true})).toBeVisible()
    expect(await enabled()).toBeNull()
    await shot('06-reauthorization',settings)
    await page.getByLabel('Restore connection after restart').check()
    await approve('Connect')
    await expect(button('Disconnect')).toBeVisible()
    await button('Disconnect').click()
    await expect(settings.getByRole('heading',{name:'Disconnected',exact:true})).toBeVisible()
    await shot('04-disconnected',settings)
    await page.reload()
    await expect(settings.getByRole('heading',{name:'Disconnected',exact:true})).toBeVisible()
    expect(await enabled()).toBeNull()
    await page.setViewportSize({width:390,height:844})
    await shot('07-mobile-connection',settings)
    await button('Language').click()
    await page.getByRole('combobox',{name:'Interface language',exact:true}).selectOption('pt-BR')
    await approve('Conectar','pt-BR')
    const translated=page.getByRole('form',{name:'Estado da conexão'})
    await expect(translated.getByRole('heading',{name:'Conectado',exact:true})).toBeVisible()
    await shot('08-mobile-pt-br',translated)
    expect(requests).toEqual(Array.from({length:7},()=> 'POST /v1/chat/completions'))
    expect(browserSends).toEqual(Array.from({length:7},()=>'/api/live/direct'))
    expect(external).toEqual([])
  }finally{
    await host.close()
    provider.closeAllConnections();provider.close()
    rmSync(root,{recursive:true,force:true})
  }
})
