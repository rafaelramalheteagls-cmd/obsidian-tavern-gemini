import { test, expect } from '@playwright/test'
import { createServer, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { SqliteRepository } from '../../packages/database/src/index.ts'
import { defaults } from '../../packages/contracts/src/index.ts'
import { LoopbackGateway } from '../../packages/provider-gateway/src/index.ts'
import { openLocal } from '../../apps/server/src/http.ts'
import { Profiles } from '../../apps/server/src/profiles.ts'
import { restrictNetwork } from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})
const screens=[
  '01-desktop-overview',
  '02-api-connections',
  '03-generation-settings',
  '04-live-authorization',
  '05-chat-conversation',
  '06-streaming-response',
  '07-reasoning-indicator',
  '08-message-actions',
  '09-swipe-alternatives',
  '10-impersonate',
  '11-message-editing',
  '12-partial-response',
  '13-prompt-inspector',
  '14-error-handling',
  '15-branch-management',
  '16-portuguese-interface',
  '17-mobile-overview',
  '18-mobile-chat',
  '19-mobile-api-connections',
  '20-mobile-generation-settings',
  '21-mobile-message-actions',
  '22-mobile-streaming',
  '23-mobile-portuguese'
]
test('owner chat, local swipes, interrupted recovery, revocation and bilingual evidence',async({page,context})=>{
  test.setTimeout(80000)
  const root=mkdtempSync(join(tmpdir(),'tavern-owner-'))
  const secret='synthetic-'+randomUUID()
  const calls:ServerResponse[]=[]
  const server=createServer(async(req,res)=>{
    for await(const _ of req) { /* drain the synthetic request */ }
    res.setHeader('Content-Type','text/event-stream')
    calls.push(res)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const addr=server.address()
  if(!addr||typeof addr==='string')throw Error('mock')
  const base='http://127.0.0.1:'+addr.port+'/v1'
  const profiles=new Profiles(root)
  const id=randomUUID()
  profiles.save({...defaults(id),name:'River studio',model:'mock-chat',auth:'keyless',base,timeoutMs:30000})
  const host=await openLocal(new SqliteRepository(join(root,'mock.sqlite'),undefined,true),
    new LoopbackGateway({base,approvedPort:addr.port,syntheticKey:secret,timeoutMs:30000}),true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const click=(name:string)=>button(name).last().click()
  const composer=page.locator('.composer textarea')
  const shot=async(n:number)=>{
    await expect(page.locator('body')).not.toContainText(secret)
    expect(await page.evaluate(()=>['','#home','#chronicles','#chat','#characters','#personas','#settings'].includes(location.hash))).toBe(true)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(n<=16?1920:390)
    await page.screenshot({path:'test-results/phase-1.3/'+screens[n-1]+'.png',animations:'disabled'})
  }
  const correctionShot=(name:string)=>page.screenshot({path:'test-results/corrections/'+name+'.png',animations:'disabled'})
  const frame=(delta:object,finish_reason:string|null=null)=>'data: '+JSON.stringify({choices:[{index:0,delta,finish_reason}]})+'\n\n'
  const ask=async(action:string,text?:string)=>{
    const n=calls.length
    if(text)await composer.fill(text)
    await click(action)
    await expect.poll(()=>calls.length).toBe(n+1)
    return calls[n]!
  }
  const finish=async(res:ServerResponse,content:string)=>{
    res.end(frame({content},'stop')+'data: [DONE]\n\n')
    await expect(button('Stop')).toHaveCount(0)
  }
  const settings=async()=>page.getByRole('heading',{name:'Generation parameters'}).evaluate(e=>{
    e.closest('section')!.scrollIntoView({block:'start'})
    e.closest('.connections')!.scrollBy(0,-84)
  })
  try {
    await context.route('**/*',r=>new URL(r.request().url()).origin===host.origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    await expect(button('Ask about the lantern')).toBeVisible()
    await shot(1)
    await page.setViewportSize({width:390,height:844})
    await shot(17)
    await page.setViewportSize({width:1920,height:1080})
    await openWorkspaceNavigation(page)
    await click('API Connections')
    await click('River studio')
    await click('Select profile')
    await expect(button('Selected')).toBeDisabled()
    await shot(2)
    await settings()
    await shot(3)
    await page.getByText('Advanced Connection Controls',{exact:true}).click()
    await page.getByLabel('Limit requests',{exact:true}).check()
    await page.getByLabel('Limit cumulative estimated tokens',{exact:true}).check()
    await page.getByLabel('Set an expiration',{exact:true}).check()
    await page.getByRole('combobox',{name:'Billing policy'}).selectOption('free')
    await page.locator('.authorization').evaluate(e=>e.scrollIntoView({block:'center'}))
    await shot(4)
    page.once('dialog',dialog=>dialog.accept())
    await click('Connect')
    await expect(button('Disconnect')).toBeVisible()
    await click('Back to chat')
    await click('Ask about the lantern')
    await click('Inspect prompt')
    await expect(page.getByRole('dialog')).toContainText('What does the blue lantern mean?')
    await expect(button('Authorize & send once')).toHaveCount(0)
    await click('Close')
    expect(calls).toHaveLength(0)
    const first=await ask('Send')
    first.write(frame({reasoning_content:'private test marker'}))
    await expect(page.getByRole('status')).toContainText('Reasoning signal received')
    await expect(page.locator('body')).not.toContainText('private test marker')
    await shot(7)
    first.write(frame({content:'“Blue marks the ferry crossing after dusk.” Mira shields the wick from the rain.'}))
    await expect(page.locator('.writing')).toContainText('Blue marks')
    await shot(6)
    await finish(first,' “Watch for it through the mist.”')
    await finish(await ask('Send','How do you find the far bank in fog?'),
      'Mira taps the rail twice. “I listen for the bell in the willow tree. It sounds different when the river rises.”')
    await expect(page.getByRole('status')).toContainText('Completed')
    await shot(5)
    await click('Dismiss')
    await button('Copy response').last().hover()
    await shot(8)
    await finish(await ask('New alternative'),'“There’s a brass bell on the far bank.” Mira tips her head. “Hear it? Two notes, then silence.”')
    await expect(page.locator('.candidate')).toContainText('brass bell')
    await expect(page.locator('article').last()).toContainText('willow tree')
    await click('Accept response')
    await expect(page.locator('.pager')).toContainText('2 / 2')
    await click('Previous reply')
    await expect(page.locator('article').last()).toContainText('willow tree')
    await click('Next reply')
    await expect(page.locator('article').last()).toContainText('brass bell')
    expect(calls).toHaveLength(3)
    await shot(9)
    await correctionShot('02-alternative-navigation')
    await finish(await ask('Draft as Rowan'),'I listen for the second note. “Who rings the bell, Mira?”')
    await expect(composer).toHaveValue(/second note/)
    await shot(10)
    await composer.fill('')
    await click('Edit')
    await shot(11)
    await click('Cancel')
    const partial=await ask('Continue')
    partial.end(frame({content:' A low note carries across the water. Mira reaches for'}))
    await expect(button('Resume partial')).toBeEnabled()
    await shot(12)
    await click('Discard response')
    await expect(page.locator('.candidate')).toHaveCount(0)
    await click('Inspect prompt')
    await expect(page.getByRole('dialog')).toContainText('brass bell')
    await shot(13)
    await click('Close')
    const failure=await ask('Regenerate')
    failure.writeHead(503)
    failure.end()
    await expect(button('Stop')).toHaveCount(0)
    await expect(page.getByRole('status')).toContainText('Provider error')
    await expect(button('Connection error')).toBeVisible()
    await shot(14)
    await click('Branch here')
    // Scope the conversation count to the sidebar conversation list (tool strip is a separate nav).
    await expect(page.locator('.chronicleNav nav button')).toHaveCount(2)
    await shot(15)
    await openWorkspaceNavigation(page)
    await page.getByRole('combobox').selectOption('pt-BR')
    await shot(16)
    await page.getByRole('combobox').selectOption('en')
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:390,height:844})
    await page.locator('.feed').evaluate(e=>e.scrollTop=0)
    await shot(18)
    await click('Open conversations')
    await click('API Connections')
    await shot(19)
    await settings()
    await shot(20)
    await click('Back to chat')
    await button('Edit').last().focus()
    await shot(21)
    const mobile=await ask('Send','Who rings the bell?')
    mobile.write(frame({content:'“The keeper at the mill,” Mira says. “She can hear the oars before she sees us.”'}))
    await expect(page.locator('.writing')).toContainText('keeper')
    await shot(22)
    await finish(mobile,'')
    await click('Open conversations')
    await page.getByRole('combobox').selectOption('pt-BR')
    await click('Fechar')
    await expect(page.getByRole('status')).toContainText('Concluído')
    await shot(23)
    await page.reload()
    await expect(page.getByText(/keeper at the mill/)).toBeVisible()
    const summary=page.getByRole('region',{name:'Status da autorização ao vivo'})
    await expect(summary).toContainText('5 solicitações restantes')
    await expect(summary).toContainText('Expira')
    await correctionShot('03-authorization-counters')
    const authorizationSummary=page.locator('.accessDetails summary')
    await authorizationSummary.click()
    await expect(summary).toBeHidden()
    await page.screenshot({path:'test-results/phase-2.1/07-authorization-compact-mobile.png',animations:'disabled'})
    await authorizationSummary.click()
    await expect(summary).toBeVisible()
    const original=await page.locator('article .prose').last().textContent()
    const continuing=await ask('Continuar')
    continuing.write(frame({content:' Beyond the mill, a lantern swings.'}))
    const inline=page.locator('.continuation')
    await expect(inline).toHaveText(' Beyond the mill, a lantern swings.')
    expect(await inline.locator('..').textContent()).toBe(original+' Beyond the mill, a lantern swings.')
    await expect(page.locator('article[aria-busy]')).toHaveCount(0)
    await correctionShot('01-continue-streaming')
    await click('Parar')
    await expect(button('Parar')).toHaveCount(0)
    expect(await page.locator('article .prose').last().textContent()).toBe(original)
    await page.reload()
    await expect(page.locator('article .prose').last()).toHaveText(original!)
    await click('Abrir conversas')
    await click('Conexões de API')
    await click('Desconectar')
    await expect(button('Conectar')).toBeVisible()
    await click('Voltar à conversa')
    await expect(button('Enviar')).toBeDisabled()
    await expect(page.getByText('Desconectado. Reconecte para conversar.',{exact:true})).toBeVisible()
    await expect(button('Continuar')).toBeDisabled()
    await correctionShot('04-authorization-revoked')
    await click('Desconectado')
    await expect(button('Conectar')).toBeVisible()
    await page.getByText('Controles avançados de conexão',{exact:true}).click()
    await expect(page.getByRole('combobox',{name:'Política de cobrança'})).toHaveValue('paid')
    expect(calls).toHaveLength(8)
  } finally {
    await host.close()
    server.closeAllConnections()
    server.close()
    rmSync(root,{recursive:true,force:true})
  }
})
