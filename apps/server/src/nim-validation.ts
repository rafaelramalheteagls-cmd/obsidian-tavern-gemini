import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { defaults, type Connection } from '@tavern/contracts'
import { ensure, fallback, type Finish, type Usage } from '@tavern/core'
import { Profiles } from './profiles.ts'
import { production } from './production.ts'

// Host only. No startup hook, HTTP route, environment toggle or command-line secret.
const base='https://integrate.api.nvidia.com/v1'
const model='z-ai/glm-5.3-flash'
const prompt='Reply with exactly TAVERN_OK.'
const digest='b19904f19e983e140d0acfe3116711f596eac029cdbd7a64a94b78ff8bb03e74'
const expected=(id:string):Connection=>({...defaults(id),name:'NVIDIA NIM supervised',base,model,
  streaming:false,maxOutput:128,inline:'think',fields:['reasoning','reasoning_content','reasoning_details','thinking']})
const marker='first-nim-attempt.lock'

export function preflight(root:string,id:string) {
  const catalog=new Profiles(root).catalog()
  const p=catalog.profiles[0]
  ensure(p && catalog.profiles.length===1 && catalog.selected===id && p.id===id,'profile-mismatch')
  const {credentialRef,provisioned,...config}=p
  ensure(isDeepStrictEqual(config,expected(id)),'profile-mismatch')
  ensure(createHash('sha256').update(prompt).digest('hex')===digest,'prompt-mismatch')
  const estimatedInput=fallback.input([{role:'user',content:prompt}])
  ensure(estimatedInput<=512,'context-overflow')
  return {base,model,digest,estimatedInput,maxOutput:128,stream:false,provisioned,
    consumed:existsSync(join(root,marker))}
}

// The supervisor must verify free prototype entitlement outside the transport.
// Reserve before any possible network I/O. Even a failed dispatch cannot be replayed.
export async function validateOnce(root:string,id:string,freePrototypeVerified:boolean) {
  const info=preflight(root,id)
  ensure(freePrototypeVerified===true && info.provisioned && !info.consumed,'preflight-blocked')
  const gateway=production(root,{base,model,profileId:id,expires:Date.now()+30000,operation:'chat'},p=>{
    const config=expected(id)
    for(const k of Object.keys(config) as (keyof Connection)[]) ensure(isDeepStrictEqual(p[k],config[k]),'profile-mismatch')
    ensure(p.top_k===undefined && p.reasoning_effort===undefined,'profile-mismatch')
  })
  writeFileSync(join(root,marker),'reserved',{flag:'wx',flush:true,mode:0o600})
  const start=performance.now()
  let visible='',reasoning=false,completed=false,finish:Finish|null=null,usage:Usage|null=null,error:string|null=null
  // The gateway owns the profile deadline. A competing caller deadline looks like manual cancellation.
  for await(const e of gateway.generate({id:'nim-check',model,mode:'normal',stream:false,output:128,
    messages:[{role:'user',content:prompt}],reasoning:'disabled'},new AbortController().signal)) {
    if(e.type==='textDelta') visible+=e.text
    if(e.type==='reasoningDelta') reasoning=true
    if(e.type==='choiceEnd') finish=e.reason
    if(e.type==='usage') usage=e.usage
    if(e.type==='completed') completed=true
    if(e.type==='failed') error=e.code
    if(e.type==='cancelled') error='cancelled'
  }
  const exact=visible==='TAVERN_OK'
  const ok=completed && gateway.transport.httpStatus===200 && finish==='stop' && exact
  return {model,...gateway.transport,durationMs:Math.round(performance.now()-start),estimatedInput:info.estimatedInput,
    estimatedVisibleOutput:fallback.output(visible),usage,reasoning:reasoning || completed ? reasoning : null,finish,ok,error,
    content:exact?'TAVERN_OK':visible?'[withheld]':null}
}
