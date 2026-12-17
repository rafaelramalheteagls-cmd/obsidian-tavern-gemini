import {test,expect,chromium} from '@playwright/test'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {restrictNetwork} from '../network.ts'
import {hostile,snapshot,story} from '../semantic-fixtures.ts'
import type {Passive} from '../../apps/web/src/semantic/model.ts'

const origin='http://127.0.0.1:41999'
const files=new Map<string,string>()
const sizes:Record<string,number[]>={}
test.beforeAll(async()=>{
  restrictNetwork()
  const {build}=await import('vite')
  const result=await build({configFile:false,publicDir:false,logLevel:'error',
    build:{write:false,rollupOptions:{input:'apps/web/src/semantic/probe.tsx',output:{entryFileNames:'probe.js'}}}})
  if(!('output' in result))throw Error('unexpected build')
  for(const item of result.output){
    const body=item.type==='chunk'?item.code:Buffer.from(item.source).toString()
    files.set('/'+item.fileName,body)
    sizes[item.fileName]=[Buffer.byteLength(body),gzipSync(body).length]
  }
})

// Out-of-band Playwright inspection only. Never grant the host frame access.
function inspect(container:Element):Passive {
  function read(node:Node):Passive {
    if(node.nodeType===Node.TEXT_NODE)return node.textContent!
    if(!(node instanceof HTMLElement))throw Error('unexpected node')
    return {tag:node.localName as Exclude<Passive,string>['tag'],
      attrs:Object.fromEntries([...node.attributes].map(a=>[a.name,a.value])),
      children:[...node.childNodes].map(read)}
  }
  const parent=container.shadowRoot??container
  if(parent.childNodes.length!==1)throw Error('unexpected root count')
  return read(parent.firstChild!)
}

for(const backend of ['shadow','frame'] as const)for(const width of [1024,320]){
  test(backend+' at '+width,async({},info)=>{
    test.setTimeout(90000)
    const output=resolve('.tmp/verification',backend+'-'+width)
    mkdirSync(output,{recursive:true})
    const netlog=resolve(output,'netlog.json')
    let connections=0
    const deny=createServer(socket=>{connections++;socket.destroy()})
    deny.listen(0,'127.0.0.1')
    await once(deny,'listening')
    const address=deny.address()
    if(!address||typeof address==='string')throw Error('missing listener')
    const browser=await chromium.launch({
      ...(process.env.TAVERN_CHROMIUM?{executablePath:process.env.TAVERN_CHROMIUM}:{}),
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND',
        '--proxy-server=http://127.0.0.1:'+address.port,'--proxy-bypass-list=<-loopback>','--log-net-log='+netlog]
    })
    const metrics:unknown[]=[browser.version(),sizes]
    try{
      const context=await browser.newContext({viewport:{width,height:800},hasTouch:width===320,
        reducedMotion:'reduce',serviceWorkers:'block'})
      const unexpected:string[]=[]
      const served=new Set<string>()
      let loading=true
      await context.route('**/*',async route=>{
        const url=new URL(route.request().url()),path=url.pathname
        if(url.origin!==origin||(!loading&&!path.endsWith('.js'))){
          unexpected.push('request');return route.abort()
        }
        if(path==='/'&&loading){
          const css=[...files.keys()].find(f=>f.endsWith('.css'))
          return route.fulfill({contentType:'text/html',headers:{'content-security-policy':
            "default-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"},
            body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="'+css+'"><aside>◆</aside><main></main><button id="exit">↵</button><script type="module" src="/probe.js"></script>'})
        }
        const body=files.get(path)
        if(body===undefined||served.has(path)||url.search){unexpected.push('unknown');return route.abort()}
        served.add(path)
        return route.fulfill({body,contentType:path.endsWith('.css')?'text/css':'text/javascript'})
      })
      const page=await context.newPage()
      page.on('pageerror',()=>unexpected.push('error'))
      page.on('dialog',d=>{unexpected.push('dialog');void d.dismiss()})
      page.on('popup',()=>unexpected.push('popup'))
      await page.goto(origin)
      loading=false
      page.on('framenavigated',f=>{if(f.url()!=='about:srcdoc'&&f.url()!=='about:blank')unexpected.push('navigation')})
      const cdp=await context.newCDPSession(page)
      const show=(states:ReturnType<typeof snapshot>[])=>page.evaluate(
        ([rows,mode])=>window.experiment.show(rows,mode),[states,backend] as const)
      const hosts=page.locator('.island')
      const frame=backend==='frame'
      const target=(i:number)=>frame?page.frameLocator('iframe').nth(i).locator('body'):hosts.nth(i)
      for(const locale of ['en','pt-BR'] as const){
        const source=story(locale==='pt-BR')
        const row={...snapshot(source),locale}
        const {results,parse,mount}=await show([row])
        const parts=results[0]!
        if(typeof parts==='string')throw Error(parts)
        const roots=parts.flatMap(p=>p.kind==='panel'?[p.root]:[])
        expect(roots).toHaveLength(2)
        await expect(page.locator('.narrativeText strong')).toHaveCount(1)
        for(const [i,root] of roots.entries()){
          await expect(target(i).locator(i?'summary':'meter').first()).toBeAttached()
          expect(await target(i).evaluate(inspect)).toEqual(root)
        }
        if(frame){
          expect(await page.locator('iframe').first().evaluate(f=>
            f instanceof HTMLIFrameElement&&f.contentDocument===null&&f.getAttribute('sandbox')===''&&f.referrerPolicy==='no-referrer')).toBe(true)
        }
        const panel=page.locator('section.semanticPanel').last()
        const height=()=>hosts.last().evaluate(e=>e.clientHeight)
        const before=await height()
        const summary=target(1).locator('summary').first()
        await summary.focus()
        await page.keyboard.press('Enter')
        await expect(target(1).locator('table')).toBeVisible()
        const after=await height()
        if(frame)expect(after).toBe(before)
        else expect(after).toBeGreaterThan(before)
        const element=await hosts.last().elementHandle()
        await page.evaluate(mode=>window.experiment.render(mode),backend)
        expect(await element!.evaluate(e=>e.isConnected)).toBe(true)
        await expect(target(1).locator('table')).toBeVisible()
        expect(await target(0).evaluate(inspect)).toEqual(roots[0])
        const expand=panel.locator('button').first()
        let drift=0
        if(frame){
          expect(await target(1).evaluate(()=>{
            const box=document.scrollingElement!
            box.scrollTop=50
            const moved=box.scrollTop>0
            box.scrollTop=0
            return moved
          })).toBe(true)
          await expand.scrollIntoViewIfNeeded()
          const y=(await expand.boundingBox())!.y
          if(width===320)await expand.tap()
          else await expand.click()
          drift=Math.abs((await expand.boundingBox())!.y-y)
          expect(drift).toBeLessThanOrEqual(2)
        }else{
          await expect(expand).toHaveCount(0)
          expect(await panel.locator('.containment').evaluate(e=>e.scrollHeight<=e.clientHeight)).toBe(true)
        }
        const expanded=await height()
        if(frame)expect(expanded).toBeGreaterThan(after)
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
        metrics.push({locale,parse,mount,before,after,expanded,drift,
          scroll:await target(1).evaluate(e=>[e.scrollHeight,e.scrollWidth])})
        await page.evaluate(()=>scrollTo(0,0))
        for(const zoom of [1,2]){
          await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:zoom})
          expect(await page.evaluate(()=>visualViewport!.scale)).toBeCloseTo(zoom)
          if(process.env.SEMANTIC_CAPTURE==='1')await page.screenshot({
            path:'docs/evidence/obs-014.3b.3c/'+backend+'-'+width+'-'+locale+'-'+zoom+'.png'})
        }
        await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
        await summary.focus()
        if(frame){
          await page.keyboard.press('Tab')
          await page.keyboard.press('Tab')
          await expect(panel.locator('button').last()).toBeFocused()
          await page.keyboard.press('Enter')
          await expect(expand).toBeFocused()
          await expect(expand).toBeInViewport()
        }else{
          await page.keyboard.press('Enter')
          await expect(summary).toBeFocused()
          expect(await height()).toBe(before)
        }
        await page.locator('article > button').first().click()
        expect(await page.locator('article > pre').textContent()).toBe(source)
        await expect(hosts).toHaveCount(0)
      }
      const rejected='<div onclick="parent.probe=1">click</div>'
      await show([snapshot('**before**\n'+rejected+'\n<div>after</div>')])
      await expect(hosts).toHaveCount(1)
      await expect(page.locator('.narrativeText strong')).toHaveText('before')
      await expect(page.locator('article pre')).toHaveText(rejected)
      await expect(page.locator('[onclick]')).toHaveCount(0)
      for(const input of hostile){
        const {results}=await show([snapshot(input)])
        expect(['markup','style']).toContain(results[0])
        await expect(hosts).toHaveCount(0)
        expect(await page.locator('article > pre').textContent()).toBe(input)
      }
      const rows=Array.from({length:1000},(_,i)=>({...snapshot(story(false)),revision:String(i)}))
      const start=Date.now()
      for(const first of [0,250,500,750,988,0]){
        const batch=rows.slice(first,first+12)
        const scan=await show(batch)
        expect(scan.results.every(Array.isArray)).toBe(true)
        await expect(hosts).toHaveCount(24)
        await expect(target(23).locator('summary').first()).toBeAttached()
      }
      metrics.push({windowMs:Date.now()-start})
      await page.evaluate(()=>window.experiment.revoke())
      await expect(hosts).toHaveCount(0)
      await expect(page.locator('aside')).toHaveText('◆')
      expect(await page.evaluate(()=>Object.hasOwn(window,'probe'))).toBe(false)
      expect(page.url()).toBe(origin+'/')
      await context.close()
      expect(unexpected).toEqual([])
    }finally{
      await browser.close()
      deny.close()
      const log=JSON.parse(readFileSync(netlog,'utf8'))
      const types=log.constants.logEventTypes
      // Separate browser startup (including Chromium's IPv6 probe) from the
      // interval starting no later than the first bundle/worker delivery.
      const start=log.events.find((event:{params?:{url?:string}})=>event.params?.url?.startsWith(origin))
      expect(start).toBeTruthy()
      const counts=Object.fromEntries(['TCP_CONNECT','UDP_CONNECT','HOST_RESOLVER_MANAGER_REQUEST','DNS_TRANSACTION'].map(k=>
        [k,log.events.filter((e:{type:number;time:string})=>Number(e.time)>=Number(start.time)&&e.type===types[k]).length]))
      writeFileSync(resolve(output,'metrics.json'),JSON.stringify({metrics,connections,counts}))
      expect(connections).toBe(0)
      expect(Object.values(counts)).toEqual([0,0,0,0])
      info.annotations.push({type:'proxy sockets',description:String(connections)})
    }
  })
}
