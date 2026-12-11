import {createHash,randomUUID} from 'node:crypto'
import {constants,copyFileSync,existsSync,mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium,type Browser,type Page,type Route} from '@playwright/test'
import {defaults,modelDefaults,type Access,type AttemptInspection,type Connection,type Inspection,type Start,type StreamItem,type View} from '../packages/contracts/src/index.ts'
import {completeMissingNexus,missingNexusPlan,parseOmp,rewrapNexusContinuity,type State} from '../packages/core/src/index.ts'
import {SqliteRepository} from '../packages/database/src/index.ts'
import {openLocal} from '../apps/server/src/http.ts'
import {Narrative} from '../apps/server/src/index.ts'
import {phaseThreePractice} from '../apps/server/src/phase-three-practice.ts'
import {ChronicleService} from '../apps/server/src/chronicles.ts'
import {ModelLibrary} from '../apps/server/src/models.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {Profiles} from '../apps/server/src/profiles.ts'
import {prepareGeneration} from '../apps/server/src/prepare-generation.ts'
import {profileSettings} from '../apps/server/src/bound-planner.ts'
import {safeInspectorExport,visibleInspectorExport} from '../apps/web/src/inspector-export.ts'
import {copperPrompt} from '../test/fixtures/copper-reach.ts'
import {MatrixScope,routes,freeRoutes,type TrialRoute,type Wave} from './beavernet-matrix-scope.mts'
import {experimentalT13} from './phase39-t13.mts'

const [consent,waveArg,reference,selected,limitArg]=process.argv.slice(2)
const free=consent==='--authorized-freeinference-roleplay'
const waves=free?['free-baseline','free-t13','free-complete','free-compare']:
  ['screen','A','B','AB','app','recovery','complete','parity-native','parity-compat']
if(process.platform!=='win32'||(!free&&consent!=='--authorized-free-roleplay')||!reference||!waves.includes(waveArg??''))
  throw Error('Use --authorized-free-roleplay and a documented validation wave.')
const comparison=waveArg==='AB'
let wave:Wave=comparison?'A':waveArg as Wave
const target=(free?freeRoutes:routes).find(route=>route.model===selected)
const phase39=target===routes[3],parity=wave.startsWith('parity-')
if((wave!=='screen'||selected)&&!target)throw Error('A route on the explicit allowlist is required.')
const preflight=limitArg==='preflight'
const runLimit=limitArg===undefined?undefined:Number(limitArg)
if(limitArg!==undefined&&(!target||(!preflight&&(!Number.isInteger(runLimit)||runLimit!<1||runLimit!>(wave==='app'?6:5)))))
  throw Error('A bounded run requires one explicit route and a limit within the selected wave.')
if(phase39&&!preflight&&(!runLimit||runLimit>3))throw Error('Phase 3.9 requires an explicit limit of at most three per wave.')
if(free&&(!target||(!preflight&&(!runLimit||runLimit>3))||(target===freeRoutes[2]&&wave!=='free-compare')))
  throw Error('FreeInference requires an explicit eligible model and at most three trials per wave.')

const base=free?'https://freeinference.org/v1':'https://net.beaverai.org/v1',parent=resolve('.data','multi-model-validation')
const captureRoot=free?join(parent,'phase-3.9.1'):parent
const requestedOutput=free&&wave!=='free-compare'?8192:4096
if(phase39&&!preflight){
  const catalog=JSON.parse(readFileSync(join(parent,'phase-3.9-catalog.json'),'utf8')) as
    {observedAt:string;cards:{id:string;found:boolean;card:string|null}[]}
  const age=Date.now()-Date.parse(catalog.observedAt)
  if(!Number.isFinite(age)||age<0||age>3600000||!catalog.cards.some(card=>card.found&&card.id===target.model&&card.card?.includes(target.model)))
    throw Error('Verify the current Phase 3.9 route catalog before dispatch.')
}else if(wave==='complete'&&!preflight){
  const catalog=JSON.parse(readFileSync(join(parent,'recovery-catalog.json'),'utf8')) as {observedAt:string;exactAlias:string|null}
  const age=Date.now()-Date.parse(catalog.observedAt)
  if(!Number.isFinite(age)||age<0||age>1800000||!catalog.exactAlias?.includes(routes[0].model)||
    !catalog.exactAlias.includes(routes[0].canonical))throw Error('Verify the live route catalog before dispatch.')
}
const inventory=JSON.parse(readFileSync(join(parent,free?'phase-3.9.1-discovery.json':phase39?'phase-3.9-discovery.json':'discovery.json'),'utf8')) as
  {httpStatus:number;observedAt?:string;destination?:string;attempts?:number;inventory:{models:{id:string;context?:number;maxOutput?:number|null;unstable?:boolean}[]}}
if(free&&(inventory.destination!==base||inventory.attempts!==1||!inventory.observedAt||
  Date.now()-Date.parse(inventory.observedAt)>4*3600000))throw Error('Current authenticated FreeInference inventory required.')
const chosen=target?[target]:routes.slice(0,3)
for(const route of chosen){
  const published=inventory.inventory.models.find(item=>item.id===route.canonical)
  if(inventory.httpStatus!==200||!published||(!free&&published.unstable!==false)||published.unstable===true||(published.context??0)<32000||
    (published.maxOutput!==null&&(published.maxOutput??(free?requestedOutput:0))<requestedOutput))
    throw Error('The allowlisted route is unavailable at the required limits.')
}
const sourceRoot=resolve('.data','phase-3-owner-practice'),source=new Profiles(sourceRoot).catalog()
const bound=source.profiles.find(p=>(free||p.id===source.selected)&&p.base===base&&(free||p.auth==='required')&&p.provisioned)
if(!bound||free&&source.profiles.filter(p=>p.base===base&&p.provisioned).length!==1)
  throw Error('The existing protected connection is unavailable or ambiguous.')
mkdirSync(parent,{recursive:true})
const lock=join(parent,'active-run.lock')
writeFileSync(lock,'active',{flag:'wx',flush:true})
const sha=(text:string)=>createHash('sha256').update(text).digest('hex')
const headState=(state:State)=>sha(JSON.stringify([state.memories,state.campaigns,state.sessionConfigurations]))
let browser:Browser|undefined
let host:Awaited<ReturnType<typeof openLocal>>|undefined
let repo:SqliteRepository|undefined
try{
  const accounting=new MatrixScope(parent)
  const prepared=join(captureRoot,'phase-3-owner-practice','synthetic-phase-three-v1')
  const root=phaseThreePractice(captureRoot,existsSync(prepared)?undefined:resolve(reference))
  const sourceCredential=join(sourceRoot,bound.credentialRef+'.dpapi'),credential=join(root,bound.credentialRef+'.dpapi')
  if(!existsSync(credential))copyFileSync(sourceCredential,credential,constants.COPYFILE_EXCL)
  if(!readFileSync(sourceCredential).equals(readFileSync(credential)))throw Error('Bound credential changed. Discard this trial root only after reviewing its reservations.')
  repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  const app=new Narrative(repo,Date.now),seed=repo.read().sessions['op-phase-three-practice']!
  const baselineBinding=app.view(seed.id).configuration!.preset!
  const chronicles=new ChronicleService(app,()=>false,()=>false),library=new PresetLibrary(repo),models=new ModelLibrary(root,app)
  let binding=baselineBinding
  if(wave==='free-t13'){
    const draft=experimentalT13(resolve(reference)),revision=library.stage(draft.bytes)
    library.save('Obsidian v0.9.9.7 · Experimental T13',revision)
    binding={...baselineBinding,preset:revision.preset,revision:revision.id}
  }
  host=await openLocal(repo,undefined,true,root)
  const {origin,link}=host
  const headers:Record<string,string>={origin,'content-type':'application/json'}
  const call=(path:string,body?:unknown)=>fetch(origin+'/api/'+path,{headers,
    ...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})})
  const pair=await call('pair',{code:link.split('#pair=')[1]})
  if(!pair.ok)throw Error('local-pairing-refused')
  headers.cookie=pair.headers.get('set-cookie')!.split(';')[0]!
  async function json<T>(path:string,body?:unknown):Promise<T>{
    const response=await call(path,body)
    if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.code??'local-request-refused')}
    return response.json() as Promise<T>
  }
  headers['x-csrf']=(await json<{csrf:string}>('session')).csrf
  let page:Page|undefined
  if(process.env.TAVERN_CAPTURE_CHROMIUM){
    browser=await chromium.launch({executablePath:process.env.TAVERN_CAPTURE_CHROMIUM,args:['--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
    const context=await browser.newContext({viewport:{width:1920,height:1080},serviceWorkers:'block'})
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    await context.routeWebSocket('**/*',socket=>socket.close())
    await context.addCookies([{name:'ot',value:headers.cookie.slice(3),url:origin,httpOnly:true,sameSite:'Strict'}])
    page=await context.newPage()
  }
  async function snapshot(branch:string,serial:number,responseText?:string,fingerprint?:string){
    if(!page)return
    await page.goto(origin+'/#chat')
    await page.evaluate(branch=>localStorage.setItem('branch',branch),branch)
    await page.reload()
    await page.getByRole('heading',{name:/^Copper Reach · \d+$/}).waitFor({timeout:8000})
    const terminal=page.locator('.row').last()
    const rendering={serial,narrative:await terminal.locator('.prose').count()>0,
      opening:await terminal.locator('[data-schema="obs-T01"]').count()>0,nexus:await terminal.locator('.ompNexus').count()>0,
      unparsedBlocks:await terminal.locator('.ompUnparsed').count()}
    writeFileSync(join(captureRoot,'renderings.jsonl'),JSON.stringify(rendering)+'\n',{flag:'a',flush:true,mode:0o600})
    if(serial>9&&wave==='app'&&accounting.count(target!,'app')>1)return
    if(serial>9&&(wave==='A'||wave==='B')&&accounting.count(target!,wave)>1)return
    await terminal.locator('.ompNexus > summary').first().click({timeout:400}).catch(()=>undefined)
    if(rendering.opening||rendering.narrative)await page.screenshot({path:join(captureRoot,'trial-'+serial+'-chat.png'),animations:'disabled'})
    const failed=page.getByText('Provider error details',{exact:true})
    if(free&&await failed.isVisible()){
      if(!await page.getByRole('button',{name:'Inspect failed attempt'}).isVisible())await failed.click()
      await page.getByRole('button',{name:'Inspect failed attempt'}).click()
    }else await page.getByRole('button',{name:'Inspect prompt'}).click()
    const dialog=page.getByRole('dialog')
    await dialog.getByText('Actual provider dispatch observed').waitFor({timeout:5000})
    await page.screenshot({path:join(captureRoot,'trial-'+serial+'-inspector.png'),animations:'disabled'})
    if(free){
      await dialog.getByRole('navigation',{name:'Inspector sections'}).getByRole('button',{name:'Export',exact:true}).click()
      await dialog.getByText('Export visible content',{exact:true}).click()
      await dialog.getByLabel('Include visible messages and response').check()
      await dialog.getByRole('button',{name:'Prepare visible export'}).click()
      const exported=JSON.parse(await dialog.locator('.inspectExportPreview pre').innerText())
      const transport=exported.diagnostics.transport
      append({wave,model:target?.model,operation:'inspector-visible-export',local:true,sourceSerial:serial,
        matchesRetainedText:exported.visibleResponse===responseText,exactRequest:transport.requestFingerprint===fingerprint,
        httpStatus:transport.httpStatus,finish:transport.finishReason,usage:[transport.reportedInput,transport.reportedOutput,transport.reportedReasoning]})
      if(serial===39||serial===42){
        await dialog.getByRole('button',{name:'Close',exact:true}).click()
        await page.setViewportSize({width:390,height:844})
        await page.screenshot({path:join(captureRoot,'trial-'+serial+'-mobile.png'),animations:'disabled'})
        await page.setViewportSize({width:1920,height:1080})
      }
    }
    if(wave==='app'){
      await dialog.getByRole('navigation',{name:'Inspector sections'}).getByRole('button',{name:'Export',exact:true}).click()
      await dialog.getByText('Export visible content',{exact:true}).click()
      await dialog.getByLabel('Include visible messages and response').check()
      await dialog.getByRole('button',{name:'Prepare visible export'}).click()
      const artifact=JSON.parse(await dialog.locator('.inspectExportPreview pre').innerText())
      const request=artifact.diagnostics.transport
      append({wave,model:target?.model,operation:'inspector-visible-export',local:true,sourceSerial:serial,
        matchesRetainedText:artifact.visibleResponse===responseText,exactRequest:request.requestFingerprint===fingerprint,
        httpStatus:request.httpStatus,finish:request.finishReason,usage:[request.reportedInput,request.reportedOutput,request.reportedReasoning],
        wireVisibleSha256:request.wireVisibleSha256})
    }
    if(serial===1){
      await dialog.getByRole('button',{name:'Close',exact:true}).click()
      await page.setViewportSize({width:390,height:844})
      await page.screenshot({path:join(parent,'trial-1-mobile.png'),animations:'disabled'})
      await page.setViewportSize({width:1920,height:1080})
    }
  }
  const prepareProfile=(route:TrialRoute):Connection=>({...defaults(bound.id),name:(free?'FreeInference':'BeaverNet')+' · Copper Reach',base,model:route.model,
    auth:'required',discovery:false,streaming:true,contextLimit:32000,maxOutput:requestedOutput,timeoutMs:180000,temperature:.8,top_p:.95,
    supported:['temperature','top_p'],inline:'think',fields:['reasoning','reasoning_content','reasoning_details','thinking']})
  const view=(branch:string)=>json<View>('chats/'+branch)
  function newTrial(serial:number,profile:Connection){
    const {branch}=chronicles.create('matrix',{key:randomUUID(),title:'Copper Reach · '+serial,campaign:seed.campaign,opening:{kind:'first'},provider:null})
    const configuration=library.bindSession(branch,app.view(branch).configuration!.id,wave==='parity-compat'?{...binding,strategy:'compatibility'}:binding)
    const model=models.save({id:randomUUID(),expected:null,fields:{...modelDefaults(),name:'Matrix '+wave,model:profile.model,
      scope:profile.id,context:32000,maxOutput:profile.maxOutput,supported:profile.supported,streaming:true,reasoning:free?'unknown':'none',consecutive:wave==='B'?'merge':'allow'}})
    models.bind({branch,configuration,model:{profile:{id:model.id,revision:model.revision}}})
    return branch
  }
  const append=(item:unknown)=>writeFileSync(join(captureRoot,'attempts.jsonl'),JSON.stringify(item)+'\n',{flag:'a',flush:true,mode:0o600})
  const fault=(e:unknown)=>e instanceof Error&&/^[a-z-]{1,40}$/.test(e.message)?e.message:'local-failure'
  async function send(route:TrialRoute,profile:Connection,serial:number,branch:string,access:Access,command:Start){
    let result:StreamItem|undefined
    let recorded=false
    const started=Date.now()
    try{
      const response=await call('live/direct',{version:access.version,profileId:profile.id,command})
      if(!response.ok){const problem=await response.json().catch(()=>({}));throw Error(problem.code??'local-request-refused')}
      const wire=await response.text()
      result=wire.trim().split('\n').map(line=>JSON.parse(line) as StreamItem).findLast(item=>item.type==='end')
      if(result?.type!=='end')throw Error('interrupted-local-stream')
      const detail=await json<AttemptInspection>('inspect/history/'+branch+'/op-'+command.key)
      const transport=detail.transport??result.transport
      const responseText=detail.visibleResponse
      const roles=detail.inspection?.pro?.request?.roles??[]
      const extractedSha256=responseText?sha(responseText):null
      const equalsWire=transport?.wireVisibleSha256&&extractedSha256?transport.wireVisibleSha256===extractedSha256:null
      const status=transport?.httpStatus===402?'billing-risk':result.status==='content-filter'?'refused':result.status
      const retryAt=status==='rate-limit'?transport?.retryAt??Date.now()+120000:transport?.retryAt
      accounting.finish(serial,status,retryAt)
      recorded=true
      append({serial,wave,model:route.model,canonical:route.canonical,operation:command.mode,branch,attempt:detail.attempt.id,
        transport,durationMs:Date.now()-started,roles,roleCounts:Object.fromEntries([...new Set(roles)].map(role=>[role,roles.filter(x=>x===role).length])),
        usage:detail.usage??null,nexus:transport?.nexus??null,structure:detail.structure??null,
        visibleResponse:responseText??null,extractedSha256,wireMatchesExtracted:equalsWire,
        rawVisibleResponse:equalsWire===true?responseText:null,rateLimit:transport?.httpStatus===429,terminal:status,
        ...(free?{preset:detail.binding??null,modelRevision:detail.modelRevision??null,
          repairEligible:!!responseText&&!!detail.omp&&!!rewrapNexusContinuity(responseText,detail.omp)}:{})})
      if(wave==='app'&&detail.inspection?.pro){
        const diagnostics=JSON.parse(safeInspectorExport(detail.inspection,detail))
        const visible=JSON.parse(visibleInspectorExport(detail.inspection,detail))
        writeFileSync(join(parent,'app-export-'+serial+'.json'),JSON.stringify({diagnostics,visibleResponse:visible.visibleResponse??responseText},null,2),{mode:0o600})
      }
      console.log(JSON.stringify({serial,wave,model:route.model,status,httpStatus:transport?.httpStatus,nexus:transport?.nexus,
        structure:detail.structure?.structure,visibleBytes:responseText?Buffer.byteLength(responseText):0,wireMatchesExtracted:equalsWire,retryAt}))
      if(status==='accepted'||free)await snapshot(branch,serial,responseText,transport?.requestFingerprint).catch(()=>console.log('Screenshot unavailable for trial '+serial))
      return status
    }catch(error){
      if(recorded)throw error
      const code=fault(error)
      accounting.finish(serial,code)
      append({serial,wave,model:route.model,operation:command.mode,branch,attempt:'op-'+command.key,status:code,
        durationMs:Date.now()-started,delivery:'unknown-after-reservation'})
      console.log(JSON.stringify({serial,wave,model:route.model,status:code}))
      return code
    }
  }
  async function setup(route:TrialRoute,requests:number){
    const profile=prepareProfile(route)
    await json('connections',profile)
    await json('connections/select',profile.id)
    const scope=await json<Access>('access',{profile,provisioned:true,
      settings:{operations:wave==='complete'||wave==='free-complete'?['continue']:parity||free?['normal']:['normal','regenerate','alternative','continue','impersonate'],requests,tokens:32000*requests,
        minutes:40,billing:'free',remember:false,transient:false},consent:'confirmed-free'})
    return {profile,scope}
  }
  async function disarm(){
    await json('access/revoke',{})
    await json('connections/select','demo')
  }
  const stopStatuses=['rate-limit','quota','permission','refused','billing-risk','authorization-required','credential-unavailable','destination','invalid-request','local-failure']
  async function pace(route:TrialRoute){
    const delay=Math.max(0,accounting.nextAllowedAt(route)-Date.now())
    if(delay>180000)throw Error('provider-cooldown-pending')
    if(delay){console.log('Pacing '+route.model+' for '+Math.ceil(delay/1000)+' s');await wait(delay)}
  }
  if(wave==='screen'||wave==='A'||wave==='B'||(phase39&&parity)||free&&wave!=='free-complete'){
    run: for(const scenario of (comparison?['A','B'] as const:[wave])){
      wave=scenario
      for(const route of chosen){
        const remaining=preflight?1:Math.min(runLimit??5,(wave==='screen'||parity||free?3:5)-accounting.count(route,wave))
        if(remaining<=0)continue
        const {profile,scope}=await setup(route,remaining)
        try{
          for(let index=0;index<remaining;index++){
            await pace(route)
            const branch=newTrial(accounting.nextSerial(),profile),guard=(await view(branch)).guard
            const command={key:randomUUID(),mode:'normal' as const,text:copperPrompt,guard}
            const inspection=await json<Inspection>('inspect/preview',command)
            const request=inspection.pro?.request
            const parameters=request?.parameters
            const omp=inspection.pro?.omp
            if(!request?.bodyHash||!parameters||parameters.model!==profile.model||parameters.stream!==true||
              parameters.max_tokens!==profile.maxOutput||parameters.temperature!==.8||parameters.top_p!==.95||
              Object.keys(parameters).some(key=>/^(reason|thinking|stop)/.test(key))||omp?.mode!=='fresh'||!omp.integrity||
              omp.trackers.join(',')!=='obs-T01,obs-T02,obs-T03,obs-T13')throw Error('unexpected-request-projection')
            if(free&&wave==='free-baseline'&&request.messagesHash!=='5a4908903c89313d5bdf285d59edbbe12279e2fd1b969f106fc3f97e2fffaf2e')
              throw Error('unexpected-baseline-messages')
            if(wave==='free-t13'&&(request.messagesHash!=='c536b9daf522c3fcee42b5a3f2e4918201a1fcfa68a95ae747e36f79624ab442'||
              !inspection.messages.at(-1)?.content.includes('Fact: [second established fact]')))
              throw Error('experimental-instruction-not-compiled')
            if(preflight){console.log(JSON.stringify({ready:true,wave,model:profile.model,branch,request,omp}));break}
            const serial=accounting.reserve(route,wave)
            const status=await send(route,profile,serial,branch,scope,command)
            if(stopStatuses.includes(status)){process.exitCode=1;break run}
          }
        }finally{await disarm()}
      }
    }
  }else if(wave==='app'&&target){
    if(preflight||runLimit!==6)throw Error('The application wave requires explicit authorization for up to six requests.')
    if(accounting.count(target,wave))throw Error('The application wave already has a reservation.')
    const {profile,scope}=await setup(target,6)
    try{
      const branch=newTrial(accounting.nextSerial(),profile)
      const mark=(operation:string,details:Record<string,unknown>)=>append({wave,model:target.model,operation,branch,local:true,...details})
      await json('roleplay/default',branch)
      const created=await json<{branch:string}>('chats',{key:randomUUID(),title:'Copper Reach · Verify default'})
      const preset=(await view(created.branch)).session?.configuration.preset
      mark('default-preset',{pinned:preset?.revision===binding.revision&&preset.order===binding.order&&preset.strategy==='native'})
      async function dispatch(mode:Start['mode'],text=''){
        await pace(target!)
        const {guard}=await view(branch)
        const command={key:randomUUID(),guard,mode,text}
        const plan=await json<Inspection>('inspect/preview',command)
        if(plan.status==='blocked'||plan.dispatchEligible===false){mark(mode,{blocked:plan.diagnostics});return 'compilation-blocked'}
        const serial=accounting.reserve(target!,'app')
        return send(target!,profile,serial,branch,scope,command)
      }
      if(await dispatch('normal',copperPrompt)!=='accepted')throw Error('application-normal-incomplete')
      const original=await view(branch)
      if(await dispatch('regenerate')!=='accepted')throw Error('application-regenerate-incomplete')
      const regenerated=await view(branch)
      mark('regenerate-history',{retained:regenerated.alternatives.includes(original.guard.head),
        userMessages:regenerated.history.filter(message=>message.role==='user').length})
      if(await dispatch('alternative')!=='ready')throw Error('application-alternative-incomplete')
      const proposed=await view(branch)
      if(!proposed.candidate)throw Error('application-candidate-missing')
      await json('candidate',{key:randomUUID(),attempt:proposed.candidate.attempt,decision:'discard'})
      const afterDiscard=await view(branch)
      mark('discard',{sameHead:afterDiscard.guard.head===regenerated.guard.head,candidateCleared:!afterDiscard.candidate,
        absentFromHistory:!afterDiscard.history.some(item=>item.text===proposed.candidate!.text)})
      const beforeSwipe=(await json<Access>('access')).remaining
      await json('action',{key:randomUUID(),guard:afterDiscard.guard,op:'select',target:original.guard.head})
      const selected=await view(branch)
      mark('swipe',{selectedOriginal:selected.guard.head===original.guard.head,sameRequestCount:(await json<Access>('access')).remaining===beforeSwipe})
      const tail=selected.history.at(-1)!
      // Preserve the accepted original, and exercise Continue from a controlled interrupted line.
      const passage=tail.omp&&parseOmp(tail.text,tail.omp).elements.find(node=>node.kind==='prose'&&
        tail.text.slice(node.span.start,node.span.end).trim().length>100)
      if(!passage)throw Error('application-continuation-fixture-unavailable')
      const fragment=tail.text.slice(passage.span.start,passage.span.start+100).trimEnd()
      const boundary=fragment.lastIndexOf(' ')
      const shortened=tail.text.slice(0,passage.span.start)+fragment.slice(0,boundary).replace(/[.!?…"”]+$/u,'')
      await json('action',{key:randomUUID(),guard:selected.guard,op:'edit',target:tail.id,text:shortened})
      const continued=await dispatch('continue')
      const continuation=await view(branch)
      mark('continue-prefix',{status:continued,bytePrefix:continued==='accepted'&&continuation.history.at(-1)?.text.startsWith(shortened),
        userMessages:continuation.history.filter(message=>message.role==='user').length})
      if(continued!=='accepted'&&continued!=='compilation-blocked')throw Error('application-continue-incomplete')
      if(await dispatch('impersonate')!=='draft')throw Error('application-draft-incomplete')
      mark('draft',{sameHead:(await view(branch)).guard.head===continuation.guard.head})
      if(await dispatch('normal','I keep my footing on the wet quay. "Where can I wait until the third bell?"')!=='accepted')
        throw Error('application-second-turn-incomplete')
      mark('consecutive-turns',{userMessages:(await view(branch)).history.filter(message=>message.role==='user').length})
    }finally{await disarm()}
}else if((wave==='free-complete'||wave==='complete'&&(phase39||target===routes[0]))&&target&&page&&(preflight||runLimit)){
    const evidence=JSON.parse(readFileSync(resolve('docs/evidence/multi-model-live-validation/results.json'),'utf8')) as
      {attempts:{serial:number;visibleResponse:string;extractedSha256:string;attempt:string}[]}
    const originalMissing=evidence.attempts.find(row=>row.serial===22)!
    if(sha(originalMissing.visibleResponse)!=='c08f8bb54df035fb8b02794e320b74a1995bca08e3e60b864b703ce17637c92f'||
      (!free&&repo.read().attempts[originalMissing.attempt]?.status!=='discarded'))throw Error('invalid-captured-fixture')
    const multiRecord=free?(JSON.parse(readFileSync(resolve('docs/evidence/phase-3.9/experiments.json'),'utf8')) as
      {experiments:{serial:number;visibleResponse:string;transport:{wireVisibleSha256?:string}}[]}).experiments.find(row=>row.serial===31):undefined
    const count=preflight?1:Math.max(0,runLimit!-accounting.count(target,wave))
    if(!count)throw Error('recovery-budget-exhausted')
    const {profile,scope}=await setup(target,count)
    const screenshot=free?'freeinference-complete':phase39?'phase-3.9-complete':'complete-live'
    let successes=0
    try{
      for(let index=0;index<count&&(free||successes<2);index++){
        await pace(target)
        const branch=newTrial(accounting.nextSerial(),profile)
        const initial=prepareGeneration(app,'fixture',{key:randomUUID(),guard:(await view(branch)).guard,mode:'normal',text:copperPrompt},profileSettings(profile))
        const fixtureIndex=free?accounting.count(target,wave):index
        const source=free&&fixtureIndex===2?(multiRecord&&{...multiRecord,extractedSha256:multiRecord.transport.wireVisibleSha256}):
          (phase39||free)&&fixtureIndex===1?evidence.attempts.find(row=>row.serial===1):originalMissing
        if(!source||sha(source.visibleResponse)!==source.extractedSha256)throw Error('invalid-source-digest')
        let seeded=source.visibleResponse
        if(source.serial===1||source.serial===31){
          const contract='omp' in initial.inspection?initial.inspection.omp:undefined
          const nexus=contract&&parseOmp(seeded,contract).elements.find(node=>node.kind==='nexus')
          if(nexus?.kind!=='nexus'||!contract||parseOmp(seeded,contract).structure!=='valid')throw Error('category-source-must-be-valid')
          const continuity=nexus.elements.filter(node=>node.kind==='tracker'&&node.schema.id==='obs-T13')
          if(continuity.length<(source.serial===31?2:1))throw Error('continuity-source-unavailable')
          for(const item of continuity.reverse())seeded=seeded.slice(0,item.span.start)+seeded.slice(item.span.end)
        }
        const sourceSha=sha(seeded)
        const originalAttempt=app.execute('fixture',initial.command)
        if(app.finish('fixture',originalAttempt,seeded,'stop')!=='ready')throw Error('fixture-seed-failed')
        const original=app.execute('fixture',{key:randomUUID(),op:'accept',attempt:originalAttempt})
        const before=await view(branch),prior=before.history.at(-1)
        if(!prior?.omp||prior.text!==seeded||before.repairNexus!=='missing-nexus')throw Error('invalid-seeded-fixture')
        const contract=prior.omp
        const repair=missingNexusPlan(seeded,contract)
        if(!repair||repair.category!==(source.serial===22?undefined:'obs-T13'))throw Error('unexpected-recovery-shape')
        const browserPage=page
        await browserPage.goto(origin+'/#chat')
        await browserPage.evaluate(id=>localStorage.setItem('branch',id),branch)
        await browserPage.reload()
        const action=browserPage.getByRole('button',{name:'Complete Trackers',exact:true})
        await action.scrollIntoViewIfNeeded()
        const previous=headState(repo.read())
        let serial:number|undefined,command:Start|undefined,fingerprint:string|undefined,preflightReady=false,limitRecorded=false
        let failure='local-failure'
        const routePattern='**/api/live/direct'
        const intercept=async(route:Route)=>{
          try{
            const payload=route.request().postDataJSON() as {command:Start;version:string;profileId:string;resume?:string}
            const checked=payload.command
            if(command||checked.guard.branch!==branch||checked.guard.head!==original||checked.guard.epoch!==before.guard.epoch||
              checked.mode!=='continue'||checked.completeTrackers!==true||checked.text!==''||payload.resume||
              payload.version!==scope.version||payload.profileId!==profile.id)throw Error('unexpected-recovery-request')
            command=checked
            const inspection=await json<Inspection>('inspect/preview',command)
            const request=inspection.pro?.request
            const instruction=inspection.messages.at(-1)?.content??''
            fingerprint=request?.bodyHash
            if(!fingerprint||inspection.dispatchEligible===false||request?.parameters.model!==target.model||request?.parameters.stream!==true||
              request.parameters.max_tokens!==profile.maxOutput||!instruction.includes(repair.category?'only the missing obs-T13 <obs_memory> records':'Return only the missing <obs_nexus> block')||
              !instruction.endsWith('Return no closing World State.'))throw Error('unexpected-recovery-projection')
            preflightReady=true
            if(preflight){await route.fulfill({status:400,contentType:'application/json',body:'{"code":"preflight"}'});return}
            serial=accounting.reserve(target,wave)
            await route.continue()
          }catch(error){failure=fault(error);await route.fulfill({status:400,contentType:'application/json',body:'{"code":"recovery-preflight-failed"}'})}
        }
        await browserPage.route(routePattern,intercept)
        const started=Date.now()
        try{
          if(!preflight&&(index===0||free))await browserPage.screenshot({path:join(captureRoot,screenshot+(free?'-'+fixtureIndex:'')+'-before.png'),animations:'disabled'})
          const [response]=await Promise.all([browserPage.waitForResponse(res=>res.url()===origin+'/api/live/direct',{timeout:200000}),action.click()])
          if(preflight&&preflightReady){console.log(JSON.stringify({preflight:true,fixture:sourceSha,fingerprint}));break}
          if(!response.ok()||!command||serial===undefined)throw Error(failure)
          const end=(await response.text()).trim().split('\n').map(line=>JSON.parse(line) as StreamItem).findLast(event=>event.type==='end')
          if(end?.type!=='end')throw Error('interrupted-local-stream')
          const attemptId='op-'+command.key
          const detail=await json<AttemptInspection>('inspect/history/'+branch+'/'+attemptId)
          const after=await view(branch),state=repo.read(),attempt=state.attempts[attemptId]!
          const reply=after.history.at(-1)!,raw=detail.visibleResponse??''
          const transport=detail.transport??end.transport
          const terminal=transport?.httpStatus===402?'billing-risk':end.status==='content-filter'?'refused':end.status
          const published=after.guard.head!==original
          const intact=state.revisions[original]?.text===seeded&&(free||state.attempts[originalMissing.attempt]?.status==='discarded')
          const merged=completeMissingNexus(seeded,raw,contract)
          const proof={originalIntact:intact,originalSelectable:after.alternatives.includes(original),
            exactRequest:transport?.requestFingerprint===fingerprint,wireMatchesExtracted:!!raw&&transport?.wireVisibleSha256===sha(raw),
            existingBytesPreserved:published?reply.text===merged&&reply.text.startsWith(seeded.slice(0,repair.offset))&&
              reply.text.endsWith(seeded.slice(repair.offset)):reply.text===seeded,
            validated:published&&parseOmp(reply.text,contract).structure==='valid',published,
            lineage:published&&state.revisions[reply.id]?.derived===original&&attempt.target===original&&attempt.completeTrackers===true&&attempt.trackerRecoveryRaw===raw,
            worldUnchanged:headState(state)===previous&&after.coins===before.coins}
          const success=terminal==='accepted'&&Object.values(proof).every(Boolean)
          accounting.finish(serial,terminal,terminal==='rate-limit'?transport?.retryAt??Date.now()+120000:transport?.retryAt)
          limitRecorded=true
          append({serial,wave,operation:'complete-trackers',model:target.model,branch,attempt:attemptId,terminal,transport,
            durationMs:Date.now()-started,sourceSerial:source.serial,sourceSha,missingCategory:repair.category??null,sourceRevision:original,success,proof,
            replySha:sha(reply.text),visibleResponse:raw,Inspector:JSON.parse(safeInspectorExport(detail.inspection,detail)),
            ...(free?{usage:detail.usage??null,repairRewrapped:detail.recovery?.rewrapped??false,recovery:detail.recovery??null}:{})})
          console.log(JSON.stringify({serial,terminal,success,proof}))
          if(success){
            successes++
            await browserPage.locator('.ompNexus').last().waitFor()
            if(successes===1||free){
              const prefix=join(captureRoot,screenshot+(free?'-'+fixtureIndex:''))
              await browserPage.screenshot({path:prefix+'-desktop.png',animations:'disabled'})
              await browserPage.setViewportSize({width:390,height:844})
              await browserPage.screenshot({path:prefix+'-mobile.png',animations:'disabled'})
              await browserPage.setViewportSize({width:1920,height:1080})
              await browserPage.getByRole('button',{name:'Inspect prompt'}).click()
              await browserPage.getByText('Actual provider dispatch observed').waitFor({timeout:8000})
              await browserPage.screenshot({path:prefix+'-inspector.png',animations:'disabled'})
            }
          }
          if(!intact||!proof.worldUnchanged||(published&&!success)||stopStatuses.includes(terminal)||!transport?.completed)break
        }catch(error){
          if(serial!==undefined&&!limitRecorded){
            accounting.finish(serial,'delivery-unknown')
            append({serial,wave,operation:'complete-trackers',model:target.model,terminal:'delivery-unknown'})
          }
          throw error
        }finally{await browserPage.unroute(routePattern,intercept)}
      }
    }finally{await disarm()}
  }else if(wave==='recovery'&&target&&preflight){
    const rows=readFileSync(join(parent,'attempts.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
    const completed=new Set(rows.filter(row=>row.wave==='recovery').map(row=>row.sourceSerial))
    const trialRows=rows.filter(row=>row.model===target.model&&row.nexus==='malformed'&&row.operation==='normal'&&
      row.terminal==='accepted'&&row.wireMatchesExtracted&&!completed.has(row.serial))
    const prose=(message:View['history'][number])=>JSON.stringify(message.omp?parseOmp(message.text,message.omp).elements
      .flatMap(item=>item.kind==='prose'?[message.text.slice(item.span.start,item.span.end)]:[]):[])
    let captured=false
    for(const trial of trialRows){
      const before=await view(trial.branch),tail=before.history.at(-1)!
      if(before.repairNexus!=='continuity-wrappers'||sha(tail.text)!==trial.extractedSha256){
        append({model:target.model,wave,operation:'repair-nexus',local:true,sourceSerial:trial.serial,structure:'unavailable',inferenceRequests:0})
        continue
      }
      if(page&&!captured){
        await page.goto(origin+'/#chat')
        await page.evaluate(branch=>localStorage.setItem('branch',branch),trial.branch)
        await page.reload()
        const action=page.getByRole('button',{name:'Repair Nexus'})
        await action.waitFor()
        await action.scrollIntoViewIfNeeded()
        await page.screenshot({path:join(parent,`repair-${trial.serial}-before.png`),animations:'disabled'})
        await action.click()
        await action.waitFor({state:'detached'})
        const nexus=page.locator('.ompNexus').last()
        await nexus.locator('summary').first().click()
        await nexus.scrollIntoViewIfNeeded()
        await page.screenshot({path:join(parent,`repair-${trial.serial}-after.png`),animations:'disabled'})
        captured=true
      }else await json('action',{key:randomUUID(),guard:before.guard,op:'repair-nexus',target:tail.id})
      const after=await view(trial.branch),accepted=after.history.at(-1)!
      const state=repo.read(),revision=state.revisions[accepted.id]!
      append({model:target.model,wave,operation:'repair-nexus',local:true,sourceSerial:trial.serial,
        originalSha256:sha(tail.text),originalIntact:state.revisions[tail.id]?.text===tail.text,narrativeIntact:prose(tail)===prose(accepted),
        originalRecoverable:after.alternatives.includes(tail.id),repairRevision:revision.id,derived:revision.derived,
        balancesUnchanged:after.coins===before.coins,structure:accepted.omp?parseOmp(accepted.text,accepted.omp).structure:null,
        visibleResponse:accepted.text,inferenceRequests:0})
    }
  }else throw Error('The follow-up wave requires a reviewed trial outcome.')
}finally{
  await browser?.close()
  if(host)await host.close()
  else repo?.close()
  unlinkSync(lock)
}
