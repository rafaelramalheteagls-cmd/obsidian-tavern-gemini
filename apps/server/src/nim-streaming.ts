import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ensure, fallback, type Finish, type Usage } from '@tavern/core'
import { ProductionGateway, type Milestone } from '@tavern/provider-gateway'
import { Profiles } from './profiles.ts'
import { unlock } from './vault.ts'
import { preflight } from './nim-validation.ts'

const prompt='At a rainbound ferry inn, play the innkeeper. A traveler asks when the last ferry leaves. Reply in two short sentences, in character, without deciding what the traveler does.'
const digest='5e5e39afedee9aa1ecb36cd251dbfac107ffcbb018b1b992255641c60981e299'
const marker='second-nim-streaming.lock'
const timeoutMs=180000
type Event=Milestone|'firstReasoning'|'firstVisible'|'finish'|'streamComplete'

export function streamingPreflight(root:string,id:string) {
  // Validate the unchanged saved destination, model, disabled discovery and parameter policy.
  const original=preflight(root,id)
  ensure(original.consumed && readFileSync(join(root,'first-nim-attempt.lock'),'utf8')==='reserved','first-reservation')
  const estimatedInput=fallback.input([{role:'user',content:prompt}])
  ensure(createHash('sha256').update(prompt).digest('hex')===digest && estimatedInput<=512,'prompt-mismatch')
  return {base:original.base,model:original.model,provisioned:original.provisioned,firstConsumed:true,
    secondConsumed:existsSync(join(root,marker)),digest,estimatedInput,maxOutput:1024,stream:true,timeoutMs}
}

// Dedicated host entry point. No user-supplied body, configurable destination or web route.
export async function streamOnce(root:string,id:string,freePrototypeVerified:boolean) {
  const info=streamingPreflight(root,id)
  ensure(freePrototypeVerified===true && info.provisioned && !info.secondConsumed,'preflight-blocked')
  const profiles=new Profiles(root)
  const saved=profiles.catalog().profiles[0]!
  const {base,model}=info
  const profile={...saved,streaming:true,maxOutput:info.maxOutput,timeoutMs}
  const times:Partial<Record<Event,number>>={}
  let start=0
  const elapsed=()=>Math.round((performance.now()-start)*100)/100
  const mark=(event:Event)=>{times[event]??=elapsed()}
  const gateway=new ProductionGateway(profile,()=>{
    const current=streamingPreflight(root,id)
    ensure(current.secondConsumed && current.provisioned &&
      JSON.stringify(profiles.catalog().profiles[0])===JSON.stringify(saved),'profile-mismatch')
    return unlock(root,saved)
  },{operation:'chat',profileId:id,base,model,expires:Date.now()+timeoutMs},fallback,mark)
  writeFileSync(join(root,marker),'reserved',{flag:'wx',flush:true,mode:0o600})
  let text='',finish:Finish|null=null,usage:Usage|null=null,error:string|null=null
  start=performance.now()
  for await(const e of gateway.generate({id:'nim-stream',mode:'normal',model,stream:true,output:info.maxOutput,
    messages:[{role:'user',content:prompt}],reasoning:'disabled'},new AbortController().signal)) {
    if(e.type==='textDelta') {
      if(e.text.trim()) mark('firstVisible')
      text+=e.text
    }
    if(e.type==='reasoningDelta') mark('firstReasoning')
    if(e.type==='usage') usage=e.usage
    if(e.type==='choiceEnd') {finish=e.reason;mark('finish')}
    if(e.type==='completed') mark('streamComplete')
    if(e.type==='failed') error=e.code
    if(e.type==='cancelled') error='cancelled'
  }
  const durationMs=elapsed()
  const {attempts,httpStatus}=gateway.transport
  const safe=!/nvapi-|authorization\s*:|bearer\s+|<\/?(?:think|reasoning)>/i.test(text) && error!=='unsafe-response'
  const ok=attempts===1 && httpStatus===200 && !error && safe && !!text.trim() && finish==='stop' &&
    times.firstSse!==undefined && times.doneMarker!==undefined && times.streamComplete!==undefined
  // Only bounded, normalized text from the fixed synthetic request can enter the result.
  return {model,attempts,httpStatus,times,durationMs,estimatedInput:info.estimatedInput,
    estimatedVisibleOutput:fallback.output(text),usage,finish,ok,error:safe?error:'unsafe-response',
    content:safe && text.trim()?text:null}
}
