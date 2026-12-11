import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {resolve,join,relative,isAbsolute} from 'node:path'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {chromium} from '@playwright/test'
import {restrictNetwork} from '../test/network.ts'
import {closing,opening,fixtureRecord,footerRecords,prose} from '../test/fixtures/omp.ts'
import {copperPrompt,copperResponses} from '../test/fixtures/copper-reach.ts'
restrictNetwork()
const [copiedEngine,presetFile,variant]=process.argv.slice(2)
const live=variant==='--phase39-relay'
const copper=variant==='--copper-reach'||live
assert(variant===undefined||copper,'Unknown capture variant')
assert(!live||process.connected,'The protected live host must supply the relay.')
assert(copiedEngine&&presetFile&&process.env.TAVERN_CHROMIUM,
  'Provide a disposable pinned engine copy, a local preset and TAVERN_CHROMIUM.')
const work=resolve('.data/prompt-parity-capture'),engine=resolve(copiedEngine)
const location=relative(work,engine)
assert(location&&!location.startsWith('..')&&!isAbsolute(location),'Engine copy must be under the isolated capture root.')
const bytes=readFileSync(presetFile)
assert.equal(createHash('sha256').update(bytes).digest('hex'),'4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3')
const preset=JSON.parse(bytes.toString('utf8'))
const data=live?mkdtempSync(join(work,'app-data-phase39-')):join(work,copper?'app-data-copper':'app-data')
const config=live?join(data,'config.yaml'):join(work,'config.yaml')
copyFileSync(join(engine,'default','config.yaml'),config)
const output=[opening,prose,fixtureRecord('obs_letter'),['<obs_nexus>',footerRecords[0],footerRecords[1],footerRecords[11],'</obs_nexus>'].join('\n'),closing].join('\n\n')
const fixture={character:{name:'Iona Vale',description:'Iona maintains the copper lamp.',personality:'Observant and practical.',
  scenario:'A tidal crossing at twilight.',first_mes:'The tide is turning.',mes_example:'<START>\n{{user}}: How long?\n{{char}}: Until the third bell.',
  system_prompt:'Use exact nautical terms.',post_history_instructions:'Keep attention on the east landing.',
  creator_notes:'Local notes.',alternate_greetings:[],tags:[],creator:'',character_version:'',extensions:{}},
  persona:{name:'Lia Reed',description:'Lia is a courier waiting on the quay.'},
  first:'Where is the mooring?',next:'What does the bell mark?' }
if(copper){
  Object.assign(fixture.character,{name:'Mira Vale',description:'Mira tends the ferry inn on the Copper Reach.',
    scenario:'Rain has swollen the river. A blue lantern marks the east landing after dusk.',
    first_mes:'Mira raises the blue lantern. “The last ferry leaves on the third bell.”',mes_example:'',
    system_prompt:'',post_history_instructions:'',creator_notes:''})
  fixture.persona={name:'Rowan Reed',description:'A courier waiting for the last ferry.'}
  fixture.first=copperPrompt
}
const historyVariants={malformed:output.replace('</obs_nexus>','</obs_unrecognized>'),partial:output.slice(0,output.indexOf('</obs_nexus>'))}
const captured=[]
let reply=output
let tag='startup'
let copperResponse
const model=live?'Cgg507/qwen4-35b-a3b':copper?'synthetic-copper':'synthetic-model'
function askHost(body){
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('relay-timeout')),200000)
    process.once('message',reply=>{clearTimeout(timeout);resolve(reply)})
    process.send({type:'completion',tag,body})
  })
}
const provider=createServer(async(req,res)=>{
  if(req.url!=='/v1/chat/completions'||req.method!=='POST'){res.writeHead(405).end();return}
  let raw=''
  for await(const chunk of req){raw+=chunk;if(raw.length>128*1024){res.writeHead(413).end();return}}
  captured.push({case:tag,body:JSON.parse(raw)})
  if(copper){
    if(live){
      try{
        copperResponse=await askHost(captured.at(-1).body)
        if(!copperResponse.complete){res.writeHead(502,{'Content-Type':'application/json'}).end('{"error":{"message":"Scoped comparison ended"}}');return}
      }catch{copperResponse={complete:false,finish:null};res.writeHead(502).end();return}
    }
    if(copperResponse.finish===null){res.writeHead(422,{'Content-Type':'application/json'}).end('{"error":{"message":"Synthetic rejection"}}');return}
    const frame=(delta,finish_reason)=>'data: '+JSON.stringify({id:'synthetic-one',object:'chat.completion.chunk',model:live?model:'synthetic-backend',
      choices:[{index:0,delta,finish_reason}]})+'\n\n'
    res.writeHead(200,{'Content-Type':'text/event-stream'}).end(frame({content:copperResponse.visible},null)+
      frame({},copperResponse.finish)+'data: [DONE]\n\n')
    return
  }
  res.setHeader('content-type','application/json')
  res.end(JSON.stringify({id:'synthetic-one',object:'chat.completion',choices:[{index:0,message:{role:'assistant',content:reply},finish_reason:'stop'}]}))
})
provider.listen(0,'127.0.0.1')
await once(provider,'listening')
const mock='http://127.0.0.1:'+provider.address().port+'/v1'
const userData=join(data,'default-user')
const seed=join(userData,'settings.json'),secrets=join(userData,'secrets.json')
if(existsSync(secrets))assert.deepEqual(JSON.parse(readFileSync(secrets,'utf8')),{})
if(!existsSync(seed)){
  const settings=JSON.parse(readFileSync(join(engine,'default','content','settings.json'),'utf8'))
  Object.assign(settings,{firstRun:false,username:fixture.persona.name,main_api:'openai'})
  if(live)Object.assign(settings.oai_settings,preset,{chat_completion_source:'custom',custom_url:mock,custom_model:model,
    stream_openai:true,temp_openai:.8,top_p_openai:.95,openai_max_context:32000,openai_max_tokens:4096,
    custom_exclude_body:'[presence_penalty, frequency_penalty]'})
  else Object.assign(settings.oai_settings,{chat_completion_source:'custom',custom_url:mock,custom_model:'synthetic-model'})
  mkdirSync(userData,{recursive:true})
  writeFileSync(seed,JSON.stringify(settings))
}
const slot=createServer()
slot.listen(0,'127.0.0.1')
await once(slot,'listening')
const port=slot.address().port
await new Promise(done=>slot.close(done))
const origin='http://127.0.0.1:'+port
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(systemroot|windir|path|temp|tmp|comspec|userprofile|localappdata|appdata)$/i.test(key)))
env.GIT_CEILING_DIRECTORIES=work
const server=spawn(process.execPath,['--import','tsx','--import',new URL('../test/child-guard.ts',import.meta.url).href,join(engine,'server.js'),
  '--configPath',config,'--dataRoot',data,'--port',String(port),'--listen','false','--enableIPv6','false','--browserLaunchEnabled','false'],
  {cwd:resolve('.'),env,stdio:['ignore','pipe','pipe'],windowsHide:true})
let serverTail=''
for(const stream of [server.stdout,server.stderr])stream.on('data',bytes=>{serverTail=(serverTail+bytes).slice(-3000)})
let browser
try{
  for(let i=0;;i++){
    if((await fetch(origin+'/csrf-token').catch(()=>null))?.ok)break
    if(i>480||server.exitCode!==null)throw Error('upstream startup: '+serverTail)
    await new Promise(resolve=>setTimeout(resolve,200))
  }
  console.log('pinned upstream started on isolated root')
  browser=await chromium.launch({executablePath:process.env.TAVERN_CHROMIUM,
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
  const context=await browser.newContext({serviceWorkers:'block'})
  await context.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url())
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/api/backends/chat-completions/generate'){
      const payload=request.postDataJSON()
      if(payload.chat_completion_source!=='custom'||payload.custom_url!==mock)return route.abort()
    }
    return route.continue()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  const page=await context.newPage()
  page.setDefaultTimeout(10000)
  const localFailures=[]
  page.on('response',res=>{if(res.status()>=400)localFailures.push([new URL(res.url()).pathname,res.status()])})
  page.on('request',request=>{
    if(new URL(request.url()).pathname==='/api/backends/chat-completions/generate'){
      const payload=request.postDataJSON()
      if(payload.chat_completion_source!=='custom'||payload.custom_url!==mock)
        localFailures.push(['unexpected chat route',payload.chat_completion_source,payload.custom_url===mock])
    }
  })
  await page.goto(origin)
  const welcome=page.locator('dialog[open]:has([data-i18n="Persona Name:"])')
  if(await welcome.isVisible()){
    await welcome.locator('textarea:visible').fill(fixture.persona.name)
    await welcome.getByText('Save',{exact:true}).click()
  }
  await page.waitForFunction(async()=>{
    const {eventSource,event_types}=await import('/scripts/events.js')
    return eventSource.autoFireLastArgs.has(event_types.APP_READY)
  },undefined,{timeout:30000})
  await page.evaluate(()=>{
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
    const api=document.getElementById('main_api')
    api.value='openai'
    api.dispatchEvent(new Event('change',{bubbles:true}))
  })
  console.log('upstream runtime ready')
  const card=Buffer.from(JSON.stringify({spec:'chara_card_v2',spec_version:'2.0',data:fixture.character}))
  let name
  if(live){
    // The file-input handler also selects the import asynchronously. Use the same local import endpoint
    // and await a single selection so it cannot replace the synthetic chat during compilation.
    name=await page.evaluate(async({serialized,user})=>{
      const app=await import('/script.js')
      const body=new FormData()
      body.append('avatar',new File([serialized],'synthetic-character.json',{type:'application/json'}))
      body.append('file_type','json')
      body.append('user_name',user)
      const response=await fetch('/api/characters/import',{method:'POST',headers:app.getRequestHeaders({omitContentType:true}),body})
      if(!response.ok)throw Error('isolated-character-import-failed')
      await app.getCharacters()
      return (await response.json()).file_name
    },{serialized:card.toString('utf8'),user:fixture.persona.name})
  }else{
    const [imported]=await Promise.all([page.waitForResponse(res=>res.url().endsWith('/api/characters/import')&&res.ok()),
      page.locator('#character_import_file').setInputFiles({name:'synthetic-character.json',mimeType:'application/json',buffer:card})])
    name=(await imported.json()).file_name
  }
  assert.equal(typeof name,'string')
  await page.waitForFunction(async name=>(await import('/script.js')).characters.some(card=>card.avatar===name+'.png'),name)
  await page.evaluate(async({name,persona,mock,preset,copper,live,model})=>{
    const app=await import('/script.js')
    const openai=await import('/scripts/openai.js')
    const power=await import('/scripts/power-user.js')
    if(app.main_api!=='openai')throw Error('Chat Completion selection did not bind')
    await app.selectCharacterById(app.characters.findIndex(card=>card.avatar===name+'.png'),{switchMenu:false})
    power.power_user.persona_description=persona.description
    Object.assign(openai.oai_settings,preset,{chat_completion_source:'custom',custom_url:mock,custom_model:'synthetic-model',
      stream_openai:false,temperature:1,top_p:1,openai_max_context:32000,openai_max_tokens:4096})
    if(copper){
      app.setUserName(persona.name,{toastPersonaNameChange:false})
      Object.assign(openai.oai_settings,{custom_model:model,stream_openai:true,temp_openai:.8,top_p_openai:.95,
        custom_exclude_body:'[presence_penalty, frequency_penalty]'})
    }
    app.setOnlineStatus('Synthetic loopback')
  },{name,persona:fixture.persona,mock,preset,copper,live,model})
  console.log('synthetic character and persona configured')
  const generate=async(operation,text,label)=>{
    const before=captured.length
    tag=label
    if(text)await page.locator('#send_textarea').fill(text)
    const error=await page.evaluate(async({operation,mock,copper,live,persona,character,preset,model})=>{
      const app=await import('/script.js')
      const {oai_settings}=await import('/scripts/openai.js')
      const {power_user,persona_description_positions}=await import('/scripts/power-user.js')
      if(app.main_api!=='openai')throw Error('Chat Completion selection changed')
      if(live){
        if(app.name2!==character.name||app.chat[0]?.mes!==character.first_mes)throw Error('isolated-character-not-ready')
        app.chat.splice(1)
        app.setUserName(persona.name,{toastPersonaNameChange:false})
      }
      // The active connection profile can restore the saved endpoint on chat changes.
      Object.assign(oai_settings,{chat_completion_source:'custom',custom_url:mock,custom_model:model})
      const url=document.getElementById('custom_api_url_text')
      url.value=mock
      url.dispatchEvent(new Event('input',{bubbles:true}))
      if(copper)Object.assign(oai_settings,preset,{chat_completion_source:'custom',custom_url:mock,custom_model:model,
        stream_openai:true,temp_openai:.8,top_p_openai:.95,openai_max_context:32000,openai_max_tokens:4096,
        custom_exclude_body:'[presence_penalty, frequency_penalty]'})
      if(live){
        power_user.persona_description=persona.description
        power_user.persona_description_position=persona_description_positions.IN_PROMPT
      }
      app.setOnlineStatus('Synthetic loopback')
      try{await app.Generate(operation)}catch(error){return error?.message??'generation-failed'}
    },{operation,mock,copper,live,persona:fixture.persona,character:fixture.character,preset,model})
    if(error&&(!copper||copperResponse?.finish!==null&&!live))throw Error(JSON.stringify({tag,localFailures,networkDenied:serverTail.includes('external-network-denied'),
      connectionRefused:serverTail.includes('ECONNREFUSED')}))
    assert.equal(captured.length,before+1,'Expected one mock request for '+tag+'; local HTTP failures: '+JSON.stringify(localFailures))
  }
  if(live){
    for(let index=1;index<=3;index++){
      await page.evaluate(async()=>{
        const app=await import('/script.js')
        const {promptManager}=await import('/scripts/openai.js')
        promptManager.activeCharacter={id:'100000'}
        app.chat.splice(1)
      })
      await generate('normal',fixture.first,'phase39-'+index)
      if(!copperResponse?.complete)break
      const displayed=await page.evaluate(async()=>(await import('/script.js')).chat.at(-1)?.mes??'')
      const digest=text=>createHash('sha256').update(text).digest('hex')
      process.send({type:'display',tag,visibleBytes:Buffer.byteLength(displayed),displayedSha256:digest(displayed),
        relaySha256:digest(copperResponse.visible),equal:displayed===copperResponse.visible})
      if(index===1){
        await page.setViewportSize({width:1920,height:1080})
        await page.screenshot({path:join(work,'phase39-upstream-desktop.png'),animations:'disabled'})
      }
    }
  }else if(copper){
    for(const response of copperResponses){
      copperResponse=response
      await page.evaluate(async()=>{
        const app=await import('/script.js')
        const {promptManager}=await import('/scripts/openai.js')
        promptManager.activeCharacter={id:'100000'}
        app.chat.splice(1)
      })
      await generate('normal',fixture.first,'E/'+response.tag)
      console.log('captured E/'+response.tag)
    }
    const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
    const results=captured.map(({case:label,body})=>{
      const {messages,...parameters}=body
      const response=copperResponses.find(item=>'E/'+item.tag===label)
      assert.equal(messages.filter(m=>m.role==='user').at(-1)?.content,copperPrompt)
      assert.equal(parameters.max_tokens,4096)
      assert.equal(parameters.temperature,.8)
      assert.equal(parameters.top_p,.95)
      assert.equal(parameters.stream,true)
      return {scenario:'E',fixture:response.tag,parameters,requestFingerprint:digest(body),messages:messages.map(({role,content})=>
        ({role,bytes:Buffer.byteLength(content),sha256:digest(content),nexusBlocks:(content.match(/<obs_nexus>[\s\S]*?<\/obs_nexus>/g)??[]).map(digest)})),
        outboundCalls:1,mockHttpStatus:response.finish===null?422:200,mockFinish:response.finish}
    })
    writeFileSync(join(work,'copper-upstream-sanitized.json'),JSON.stringify({upstream:'82b64a45c34facbc98ff4b9f33c067d3ccab6a17',liveRequests:0,results},null,2)+'\n')
  }else{
  for(const scope of ['100001','100000']){
    await page.evaluate(async scope=>{
      const app=await import('/script.js')
      const {promptManager}=await import('/scripts/openai.js')
      promptManager.activeCharacter={id:scope}
      app.chat.splice(1)
    },scope)
    reply=output
    for(const [kind,text] of [['initial',fixture.first],['history',fixture.next],['regenerate',null],['continue',null]]){
      const op=kind==='initial'||kind==='history'?'normal':kind
      await generate(op,text,scope+'/'+kind)
      console.log('captured '+scope+'/'+kind)
    }
    for(const [kind,previous] of Object.entries(historyVariants)){
      await page.evaluate(async()=>{(await import('/script.js')).chat.splice(1)})
      reply=previous
      await generate('normal',fixture.first,scope+'/prime-'+kind)
      reply=output
      await generate('normal',fixture.next,scope+'/'+kind)
      console.log('captured '+scope+'/'+kind)
    }
  }
  writeFileSync(join(work,'upstream-private.json'),JSON.stringify({sha:'82b64a45c34facbc98ff4b9f33c067d3ccab6a17',fixture,output,historyVariants,captured}))
  }
} finally{
  await browser?.close()
  server.kill()
  provider.closeAllConnections();provider.close()
  if(live&&process.connected)process.disconnect()
}
