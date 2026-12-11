import {fork} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {copyFileSync,mkdtempSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {defaults} from '../packages/contracts/src/index.ts'
import type {Completion,Finish,Usage} from '../packages/core/src/index.ts'
import {projectRequest} from '../packages/provider-gateway/src/index.ts'
import {production} from '../apps/server/src/production.ts'
import {Profiles} from '../apps/server/src/profiles.ts'
import {MatrixScope,routes} from './beavernet-matrix-scope.mts'

const [consent,preset,limitArg]=process.argv.slice(2)
const limit=Number(limitArg)
if(process.platform!=='win32'||consent!=='--authorized-phase39-upstream'||!preset||![1,2,3].includes(limit)||!process.env.TAVERN_CHROMIUM)
  throw Error('An explicit upstream scope and a bounded trial count are required.')

const base='https://net.beaverai.org/v1',route=routes[3],parent=resolve('.data','multi-model-validation')
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const evidence=JSON.parse(readFileSync(resolve('docs/evidence/multi-model-live-validation/upstream-loopback.json'),'utf8')) as {
  upstream:string;results:{messages:{role:string;bytes:number;sha256:string}[]}[]}
const pin='82b64a45c34facbc98ff4b9f33c067d3ccab6a17'
const engine=resolve('.data','prompt-parity-capture','engine')
const manifest=JSON.parse(readFileSync(join(engine,'package.json'),'utf8')) as {version:string}
if(evidence.upstream!==pin||manifest.version!=='1.19.1')throw Error('The pinned upstream capture does not match.')
const earlier=readFileSync(join(parent,'attempts.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
if(!earlier.some(row=>row.wave==='complete'&&row.model===route.model&&row.success===true))throw Error('Recoveries did not establish the selected route.')
const catalog=JSON.parse(readFileSync(join(parent,'phase-3.9-catalog.json'),'utf8')) as {observedAt:string;cards:{id:string;found:boolean}[]}
const age=Date.now()-Date.parse(catalog.observedAt)
if(!Number.isFinite(age)||age<0||age>3600000||!catalog.cards.some(card=>card.id===route.model&&card.found))throw Error('Current catalog required.')
const sourceRoot=resolve('.data','phase-3-owner-practice'),source=new Profiles(sourceRoot).catalog()
const binding=source.profiles.find(item=>item.id===source.selected&&item.base===base&&item.auth==='required'&&item.provisioned)
if(!binding)throw Error('The protected connection is unavailable.')

const lock=join(parent,'active-run.lock')
writeFileSync(lock,'upstream-comparison',{flag:'wx',flush:true})
try{
  const ledger=new MatrixScope(parent)
  const root=mkdtempSync(join(parent,'phase39-upstream-host-')),profiles=new Profiles(root)
  const credential=join(sourceRoot,binding.credentialRef+'.dpapi')
  const hostCredential=join(root,binding.credentialRef+'.dpapi')
  copyFileSync(credential,hostCredential)
  const boundCipher=readFileSync(credential)
  const profile={...defaults(binding.id),name:'Phase 3.9 pinned upstream relay',base,model:route.model,auth:'required' as const,
    discovery:false,streaming:true,contextLimit:32000,maxOutput:4096,timeoutMs:180000,temperature:.8,top_p:.95,
    supported:['temperature','top_p'],inline:'think' as const,fields:['reasoning','reasoning_content','reasoning_details','thinking']}
  profiles.save(profile)
  profiles.select(profile.id)
  const selected=profiles.catalog().profiles.find(item=>item.id===profile.id)!
  const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>/^(systemroot|windir|path|temp|tmp|comspec|userprofile|localappdata|appdata|TAVERN_CHROMIUM)$/i.test(name)))
  const child=fork(resolve('scripts','capture-sillytavern-parity.mjs'),[engine,resolve(preset),'--phase39-relay'],
    {execArgv:['--import','tsx'],env,windowsHide:true})
  let busy=false,attempted=0,stopped=false
  const tags=new Set<string>()
  const completed=new Set<string>()
  const append=(row:unknown)=>writeFileSync(join(parent,'attempts.jsonl'),JSON.stringify(row)+'\n',{flag:'a',flush:true,mode:0o600})
  function send(body:object){if(child.connected)child.send(body)}
  async function generate(tag:string,body:unknown){
    if(!body||typeof body!=='object'||Array.isArray(body))throw Error('unexpected-upstream-body')
    const request=body as Record<string,unknown>
    const allowed=['model','temperature','top_p','max_tokens','stream','messages']
    if(Object.keys(request).length!==allowed.length||Object.keys(request).some(key=>!allowed.includes(key))||
      request.model!==route.model||request.temperature!==.8||request.top_p!==.95||request.max_tokens!==4096||
      request.stream!==true||!Array.isArray(request.messages))throw Error('unapproved-upstream-parameters')
    const golden=evidence.results[0]!.messages
    if(request.messages.length!==golden.length||request.messages.some((m,index)=>{
      const expected=golden[index]!
      return !m||Object.keys(m).length!==2||typeof m.content!=='string'||m.role!==expected.role||
        Buffer.byteLength(m.content)!==expected.bytes||digest(m.content)!==expected.sha256
    }))throw Error('unapproved-upstream-messages')
    const completion:Completion={id:randomUUID(),model:route.model,mode:'normal',messages:request.messages,
      stream:true,output:4096,reasoning:'disabled'}
    const wire=projectRequest(profile,completion)
    if(allowed.some(key=>digest(request[key])!==digest(wire[key as keyof typeof wire])))throw Error('relay-would-alter-request')
    const delay=Math.max(0,ledger.nextAllowedAt(route)-Date.now())
    if(delay>180000)throw Error('provider-cooldown-pending')
    if(delay)await wait(delay)
    if(!child.connected||!readFileSync(hostCredential).equals(boundCipher)||!readFileSync(credential).equals(boundCipher))throw Error('credential-binding-changed')
    const fingerprint=digest(wire),started=Date.now()
    const gateway=production(root,{profileId:profile.id,base,model:route.model,operation:'chat',expires:started+30000,bodyHash:fingerprint},
      current=>{if(digest(current)!==digest(selected)||!readFileSync(hostCredential).equals(boundCipher))throw Error('credential-binding-changed')})
    const serial=ledger.reserve(route,'parity-upstream')
    let visible='',finish:Finish|null=null,usage:Usage|null=null,completedStream=false,reasoning=false,failure:string|undefined
    for await(const event of gateway.generate(completion,AbortSignal.timeout(185000))){
      if(event.type==='textDelta')visible+=event.text
      else if(event.type==='reasoningDelta')reasoning=true
      else if(event.type==='choiceEnd')finish=event.reason
      else if(event.type==='usage')usage=event.usage
      else if(event.type==='completed')completedStream=true
      else if(event.type==='failed')failure=event.code
    }
    const transport=gateway.delivery
    const status=transport?.httpStatus===402?'billing-risk':finish==='filtered'?'refused':failure??finish??'interrupted'
    const complete=completedStream&&(finish==='stop'||finish==='length')&&!!visible.trim()
    ledger.finish(serial,status,status==='rate-limit'?transport?.retryAt??Date.now()+120000:transport?.retryAt)
    append({serial,wave:'parity-upstream',operation:'normal',model:route.model,pin,tag,terminal:status,transport,finish,usage,reasoning,
      durationMs:Date.now()-started,requestFingerprint:fingerprint,upstreamBodyFingerprint:digest(request),messages:golden,
      settings:{temperature:.8,top_p:.95,max_tokens:4096,stream:true},visibleResponse:visible})
    console.log(JSON.stringify({serial,status,transport,finish,durationMs:Date.now()-started}))
    if(complete)completed.add(tag)
    if(!complete)stopped=true
    return {complete,finish,visible:complete?visible:''}
  }
  try{
    await new Promise<void>((resolve,reject)=>{
      child.once('error',reject)
      child.once('exit',code=>code===0?resolve():reject(Error('isolated-upstream-exited')))
      child.on('message',async(message:unknown)=>{
        if(!message||typeof message!=='object')return
        const row=message as {type?:string;tag?:string;body?:unknown;equal?:boolean;visibleBytes?:number;displayedSha256?:string;relaySha256?:string}
        if(!row.tag||!/^phase39-[1-3]$/.test(row.tag))return
        if(row.type==='display'&&completed.delete(row.tag)){
          append({wave:'parity-upstream',operation:'displayed-response',tag:row.tag,equal:row.equal,visibleBytes:row.visibleBytes,
            displayedSha256:row.displayedSha256,relaySha256:row.relaySha256})
        }else if(row.type==='completion'){
          if(stopped||busy||tags.has(row.tag)||attempted>=limit){send({complete:false,finish:null});return}
          busy=true;attempted++;tags.add(row.tag)
          try{send(await generate(row.tag,row.body))}
          catch(error){
            stopped=true
            const code=error instanceof Error&&/^[a-z-]{1,60}$/.test(error.message)?error.message:'local-relay-failure'
            console.log(JSON.stringify({wave:'parity-upstream',status:code}))
            send({complete:false,finish:null})
          }finally{busy=false}
        }
      })
    })
  }finally{if(child.exitCode===null)child.kill();profiles.select('demo')}
}finally{unlinkSync(lock)}
