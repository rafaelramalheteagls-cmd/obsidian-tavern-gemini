import {expect,test} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {defaults} from '../../packages/contracts/src/index.ts'
import {MemoryRepository} from '../../packages/database/src/index.ts'
import {LoopbackGateway} from '../../packages/provider-gateway/src/index.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {Profiles} from '../../apps/server/src/profiles.ts'
import {unlock} from '../../apps/server/src/vault.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('manages a Windows key in the paired UI, keeps it across restart and probes only the loopback fixture',async({page,context})=>{
  test.setTimeout(80000)
  page.setDefaultTimeout(9000)
  const root=mkdtempSync(join(tmpdir(),'tavern-ui-credentials-'))
  const profiles=new Profiles(root)
  const key='synthetic-'+randomUUID(),replacement='synthetic-'+randomUUID()
  const requests:string[]=[]
  const provider=createServer((req,res)=>{
    requests.push(req.method+' '+req.url)
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({data:[{id:'mock-chat'},{id:'fixture-extra'}]}))
  })
  provider.listen(0,'127.0.0.1')
  await once(provider,'listening')
  const addr=provider.address()
  if(!addr||typeof addr==='string')throw Error('Mock address unavailable')
  const base='http://127.0.0.1:'+addr.port+'/v1'
  const mock=new LoopbackGateway({base,approvedPort:addr.port,syntheticKey:'synthetic-'+randomUUID()})
  profiles.save({...defaults(randomUUID()),name:'Loopback model lab',base,auth:'keyless',model:'mock-chat',discovery:true})
  const start=()=>openLocal(new MemoryRepository(),mock,true,root)
  let host=await start()
  const foreign:string[]=[],credentialResponses:Promise<boolean>[]=[]
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const form=()=>page.getByRole('region',{name:'Connection setup'})
  const apiKey=page.getByLabel('API Key',{exact:true})
  const status=page.getByRole('status')
  const confirm=async(name:string,text:string,accept=true)=>{
    const approved=page.waitForEvent('dialog').then(async dialog=>{
      const safe=!dialog.message().includes(key)&&!dialog.message().includes(replacement)
      const matches=dialog.message().includes(text)
      if(accept&&safe&&matches)await dialog.accept()
      else await dialog.dismiss()
      expect(safe).toBe(true)
      expect(matches).toBe(true)
    })
    await Promise.all([approved,button(name).click()])
  }
  const shot=async(name:string,locale='en')=>{
    await page.getByRole('region',{name:locale==='en'?'Connection setup':'Configuração da conexão'})
      .evaluate(el=>{
        el.scrollIntoView({block:'start'})
        if(el.parentElement?.previousElementSibling?.textContent)el.closest('.connections')?.scrollBy(0,-52)
      })
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.innerText.includes('#pair='))).toBe(false)
    const text=await page.locator('body').innerText()
    expect(text.includes(key)||text.includes(replacement)).toBe(false)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await page.screenshot({path:'test-results/api-usability/'+name+'.png',animations:'disabled'})
  }
  try{
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      foreign.push(origin)
      return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    page.on('response',response=>{
      if(response.url().endsWith('/api/connections/credential'))credentialResponses.push(response.text().then(text=>
        !text.includes(key)&&!text.includes(replacement)))
    })
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('API Connections').click()
    await button('New profile').click()
    await page.getByLabel('Display name').fill('Synthetic key practice')
    await page.getByLabel('API base URL').fill('https://credentials.example.invalid/v1')
    await expect(form()).toContainText('No encrypted record')
    await shot('01-no-credential')
    await apiKey.fill(key)
    await button('Show key').click()
    await expect(apiKey).toHaveAttribute('type','text')
    await button('Hide key').click()
    await expect(apiKey).toHaveAttribute('type','password')
    await shot('02-masked-entry')
    await confirm('Save connection','https://credentials.example.invalid/v1')
    await expect(status).toContainText('Credential saved.')
    await expect(apiKey).toHaveValue('')
    await expect(form()).toContainText('Encrypted record present')
    const saved=profiles.catalog().profiles.find(item=>item.name==='Synthetic key practice')!
    expect(unlock(root,saved)===key).toBe(true)
    expect(requests).toEqual([])
    await shot('03-encrypted-credential')
    await button('Select profile').click()
    await expect(button('Connect')).toBeDisabled()
    await apiKey.fill(replacement)
    await confirm('Replace credential','Replace the credential')
    await expect(status).toContainText('Credential replaced.')
    await expect(apiKey).toHaveValue('')
    expect(unlock(root,saved)===replacement).toBe(true)
    await shot('04-replacement')

    await host.close()
    host=await start()
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('API Connections').click()
    await expect(form()).toContainText('Encrypted record present')
    await expect(apiKey).toHaveValue('')
    expect(unlock(root,saved)===replacement).toBe(true)
    expect(await page.evaluate(keys=>[...keys].every(key=>![
      location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage),document.cookie
    ].some(value=>value.includes(key))),[key,replacement])).toBe(true)

    await page.getByLabel('API base URL').fill('https://different.example.invalid/v1')
    await button('Save connection').click()
    await expect(status).toContainText('Delete the bound credential before changing destination')
    await expect(button('Replace credential')).toBeDisabled()
    await confirm('Delete credential','https://credentials.example.invalid/v1',false)
    await expect(form()).toContainText('Encrypted record present')
    await confirm('Delete credential','https://credentials.example.invalid/v1')
    await expect(status).toContainText('Credential deleted.')
    await expect(form()).toContainText('No encrypted record')
    await page.getByRole('combobox',{name:'Authentication',exact:true}).selectOption('optional')
    await button('Save connection').click()
    await expect(status).toContainText('saved locally')
    expect(profiles.catalog().profiles.find(item=>item.id===saved.id)).toMatchObject({
      base:'https://different.example.invalid/v1',auth:'optional',provisioned:false
    })

    await button('Loopback model lab').click()
    await button('Select profile').click()
    await confirm('Fetch models','Authorize one model listing?',false)
    expect(requests).toEqual([])
    await confirm('Fetch models','Authorize one model listing?')
    await expect(status).toContainText('Models found · 2')
    await expect(page.getByRole('option',{name:'fixture-extra'})).toHaveCount(1)
    await shot('05-model-discovery')
    await confirm('Test connection','without running inference')
    await expect(status).toContainText('Models endpoint responded · HTTP 200')
    await shot('06-connection-test')
    await page.getByLabel('Model selection').selectOption('mock-chat')
    await expect(page.getByLabel('Manual model ID')).toHaveValue('mock-chat')
    await button('Save connection').click()
    expect(requests).toEqual(['GET /v1/models','GET /v1/models'])

    await button('Synthetic key practice').click()
    await page.setViewportSize({width:390,height:844})
    await shot('07-mobile-connection')
    await button('Language').click()
    await page.locator('#settings-language select').selectOption('pt-BR')
    await shot('08-mobile-pt-br','pt-BR')
    expect(await Promise.all(credentialResponses)).toEqual([true,true,true])
    expect(foreign).toEqual([])
  }finally{
    await host.close()
    provider.closeAllConnections();provider.close()
    rmSync(root,{recursive:true,force:true})
  }
})
