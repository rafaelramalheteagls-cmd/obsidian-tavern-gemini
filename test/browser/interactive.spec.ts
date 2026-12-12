import { test, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { SqliteRepository } from '../../packages/database/src/index.ts'
import { LoopbackGateway } from '../../packages/provider-gateway/src/index.ts'
import { openLocal } from '../../apps/server/src/http.ts'
import { restrictNetwork } from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test('paired web review, explicit send, reload and mobile pre-header stop on loopback',async({page,context})=>{
  const root=mkdtempSync(join(tmpdir(),'web-live-'))
  const secret='synthetic-'+randomUUID()
  const calls:string[]=[]
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req) body+=chunk
    calls.push(body)
    if(calls.length!==1)return
    const frame=(delta:object,finish_reason:string|null=null)=>'data: '+JSON.stringify({choices:[{index:0,delta,finish_reason}]})+'\n\n'
    res.write(frame({reasoning_content:secret}))
    setTimeout(()=>res.write(frame({content:'The last boat '})),350)
    setTimeout(()=>res.end(frame({content:'leaves at dusk.'},'stop')+'data: [DONE]\n\n'),1200)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const addr=server.address()
  if(!addr||typeof addr==='string')throw Error('mock')
  const base='http://127.0.0.1:'+addr.port+'/v1'
  const host=await openLocal(new SqliteRepository(join(root,'mock.sqlite'),undefined,true),
    new LoopbackGateway({base,approvedPort:addr.port,syntheticKey:secret,timeoutMs:15000}),true,root)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  try {
    await context.route('**/*',r=>new URL(r.request().url()).origin===host.origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',ws=>ws.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('API Connections').click()
    await button('New profile').click()
    await page.getByLabel('Display name').fill('Loopback · Offline test')
    await page.getByLabel('API base URL').fill(base)
    await page.getByLabel('Manual model ID').fill('mock-chat')
    await expect(page.getByLabel('Timeout (ms)')).toHaveValue('180000')
    await page.getByLabel('Timeout (ms)').fill('15000')
    await page.getByLabel('Authentication').selectOption('keyless')
    await page.getByLabel('Input ceiling (optional)').fill('512')
    await button('Save connection').click()
    await button('Select profile').click()
    await expect(button('Selected')).toBeDisabled()
    await page.getByText('Advanced Connection Controls',{exact:true}).click()
    await page.getByLabel('Use per-message review for diagnostics').check()
    await button('Back to chat').click()
    const composer=page.locator('.composer textarea')
    await composer.fill('When does the last ferry leave?')
    await button('Review prompt').click()
    const dialog=page.getByRole('dialog')
    await expect(dialog).toContainText('Waiting for authorization')
    await expect(dialog).toContainText('When does the last ferry leave?')
    const messages=await dialog.locator('.block p').allTextContents()
    expect(calls).toHaveLength(0)
    await page.screenshot({path:'test-results/live-review.png'})
    await button('Authorize & send once').click()
    await expect(page.getByRole('status')).toContainText('Reasoning signal received')
    await expect(page.locator('.writing')).toContainText('The last boat')
    await expect(page.getByText('Completed',{exact:true})).toBeVisible()
    expect(JSON.parse(calls[0]!).messages.map((m:{content:string})=>m.content)).toEqual(messages)
    await page.reload()
    await expect(page.getByText('The last boat leaves at dusk.')).toBeVisible()
    expect((await page.content()).includes(secret)).toBe(false)
    await page.screenshot({path:'test-results/live-chat.png'})
    await openWorkspaceNavigation(page)
    await page.getByRole('combobox').selectOption('pt-BR')
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:390,height:844})
    await button('Abrir conversas').click()
    await button('Conexões de API').click()
    await page.getByText('Controles avançados de conexão',{exact:true}).click()
    await page.getByLabel('Usar revisão por mensagem para diagnóstico').check()
    await button('Voltar à conversa').click()
    await composer.fill('A travessia demora muito?')
    await button('Revisar prompt').click()
    await expect(dialog).toContainText('Aguardando autorização')
    await button('Autorizar e enviar uma vez').click()
    await expect(page.getByText(/Aguardando provedor · [1-9]/)).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({path:'test-results/live-mobile.png'})
    await button('Parar').click()
    await expect(page.getByText('Cancelado',{exact:true})).toBeVisible()
    await page.reload()
    await expect(page.getByText('A travessia demora muito?')).toBeVisible()
    await expect(page.getByText('The last boat leaves at dusk.')).toHaveCount(1)
    expect(calls).toHaveLength(2)
  } finally {
    await host.close()
    server.closeAllConnections()
    server.close()
    rmSync(root,{recursive:true,force:true})
  }
})
