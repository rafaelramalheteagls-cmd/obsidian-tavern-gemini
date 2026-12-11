import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { destination,remoteRequest,type Observe,type Permit } from './destination.ts'
import { ensure, fallback, projectRoles,type TokenEstimator, type Completion, type Finish, type Gateway, type Progress, type ProviderEvent, type ProviderDelivery } from '@tavern/core'

const cap = (model:string,maxChoices:number) => Object.freeze({model, maxChoices, contextLimit:8192, maxOutput:1024, streaming:true})
const errors = new Set(['unsupported','invalid-request','context-overflow','rate-limit','quota','permission',
  'busy','upstream','unprocessable','protocol','limit','interrupted','empty','reasoning-only','timeout','redirect','unsafe-response','authorization-required','credential-unavailable','destination','dns','tls','network'])
const safe = (err:unknown) => err instanceof Error && errors.has(err.message) ? err.message : 'protocol'
const failure = (code:string,retryAt:number|null=null):Progress=>({type:'failed',code,retryAt})
function check(r:Completion,c:Gateway['capabilities'],counter:TokenEstimator) {
  ensure(Object.keys(r).every(k=>['id','mode','model','messages','stream','output','reasoning','choices','temperature','seed','normalization'].includes(k))&&
    [undefined,'exact','system-as-developer'].includes(r.normalization), 'unsupported')
  ensure(r.model===c.model && r.reasoning==='disabled' && (!r.stream || c.streaming),'unsupported')
  ensure(Number.isInteger(r.choices??1) && (r.choices??1)>=1 && (r.choices??1)<=c.maxChoices,'unsupported')
  ensure(Number.isSafeInteger(r.output) && r.output>0 && r.output<=c.maxOutput,'invalid-request')
  ensure(r.temperature===undefined || (Number.isFinite(r.temperature) && r.temperature>=0 && r.temperature<=2),'invalid-request')
  ensure(r.seed===undefined || Number.isSafeInteger(r.seed),'invalid-request')
  ensure(r.messages.length>0 && r.messages.length<=2048 && r.messages.every(m=>
    ['system','user','assistant'].includes(m.role) && typeof m.content==='string' && m.content.length<=32000),'invalid-request')
  ensure(counter.input(r.messages)+r.output<=c.contextLimit,'context-overflow')
}

abstract class Base implements Gateway {
  abstract readonly capabilities:Gateway['capabilities']
  abstract discoverModels(signal:AbortSignal):Promise<string[]>
  protected abstract run(r:Completion,signal:AbortSignal):AsyncGenerator<Progress>
  protected resetDelivery(_request:Completion){}
  estimator:TokenEstimator=fallback
  protected cooldown = 0
  private busy = false
  constructor(protected now:()=>number, private timeout:number) {}
  async *generate(r:Completion,signal:AbortSignal):AsyncGenerator<ProviderEvent> {
    let seq = 0
    const event = (p:Progress):ProviderEvent=>({...p,seq:++seq,version:1,id:r.id})
    this.resetDelivery(r)
    const deadline = AbortSignal.timeout(this.timeout)
    const scope = new AbortController()
    const combined = AbortSignal.any([signal, deadline, scope.signal])
    let acquired = false
    try {
      check(r,this.capabilities,this.estimator)
      combined.throwIfAborted()
      ensure(this.now()>=this.cooldown,'rate-limit')
      ensure(!this.busy,'busy')
      acquired = this.busy = true
      yield event({type:'started',estimate:this.estimator.input(r.messages)})
      combined.throwIfAborted()
      for await(const progress of this.run(r,combined)) {
        combined.throwIfAborted()
        yield event(progress)
      }
      combined.throwIfAborted()
      yield event({type:'completed'})
    } catch(err) {
      const code = deadline.aborted?'timeout':safe(err)
      yield event(signal.aborted ? {type:'cancelled'} : failure(code,code==='rate-limit'?this.cooldown:null))
    } finally {
      scope.abort()
      if (acquired) this.busy = false
    }
  }
}
export class FakeGateway extends Base {
  readonly capabilities = cap('river-demo',1)
  constructor(private delay=45) { super(()=>0,15000) }
  async discoverModels(signal:AbortSignal) { signal.throwIfAborted(); return [this.capabilities.model] }
  protected async *run(r:Completion, signal:AbortSignal):AsyncGenerator<Progress> {
    const last = r.messages.findLast(m=>m.role==='user')?.content ?? ''
    const text = r.mode==='impersonate' ? 'I step onto the ferry and ask about the crossing.' :
      r.mode==='continue' ? ' Beyond the reeds, a second light answers.' :
      r.mode==='alternative' || r.mode==='regenerate' ?
        'Mira lowers the gangplank. “Take the long way with me. The river looks different past the bend.”' :
      /lantern/i.test(last) ? 'Mira holds the blue lantern over the water. “One flash for the ferry, two for the far bank.”' :
        'Mira ties a silver rope to the dock. “The last ferry leaves at dusk. Where are you headed?”'
    for (const part of r.stream ? text.match(/.{1,5}/gs)! : [text]) {
      if(this.delay) await wait(this.delay,undefined,{signal})
      yield {type:'textDelta',choice:0,text:part}
    }
    yield {type:'choiceEnd',choice:0,reason:'stop'}
  }
}

function object(value:unknown): Record<string,unknown> {
  ensure(value && typeof value==='object' && !Array.isArray(value),'protocol')
  return value as Record<string,unknown>
}
const parse = (s:string) => object(JSON.parse(s))
const count = (x:unknown) => typeof x==='number' && x>=0 && Number.isSafeInteger(x) ? x : null
function reason(value:unknown):Finish {
  if(value==='length'||value==='stop') return value
  return value==='content_filter'?'filtered':value==='tool_calls'?'tool':'unknown'
}
type ResponseLimit=NonNullable<ProviderDelivery['responseLimit']>
type LimitObserved=(limit:ResponseLimit)=>void
const jsonBodyLimit=1024*1024
// SSE repeats an envelope around each token, including tokens that never become visible.
// The independent frame, event and choice-content ceilings still apply.
const sseBodyLimit=4*1024*1024
function withinLimit(ok:boolean,limit:ResponseLimit,observe?:LimitObserved):void {
  if(ok)return
  observe?.(limit)
  throw Error('limit')
}
async function* chunks(response:Response,observe?:LimitObserved,maxBytes=jsonBodyLimit) {
  ensure(response.body,'empty')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8',{fatal:true})
  let bytes = 0
  try {
    while(true) {
      const {done,value} = await reader.read().catch(()=>{throw Error('interrupted')})
      if(done) break
      bytes += value.byteLength
      withinLimit(bytes<=maxBytes,'body-bytes',observe)
      yield decoder.decode(value,{stream:true})
    }
    yield decoder.decode()
  } finally { await reader.cancel().catch(()=>{}) }
}
async function json(response:Response,observe?:LimitObserved) {
  let raw = ''
  for await (const chunk of chunks(response,observe)) raw+=chunk
  ensure(raw.trim(),'empty')
  return parse(raw)
}
async function* frames(response:Response,stream:boolean,allowEOF:boolean,mark:Observe,
  end:(value:NonNullable<ProviderDelivery['termination']>)=>void,observe:LimitObserved) {
  if (!stream) { const value=await json(response,observe);end('json');yield value;return }
  let pending = '', events = 0
  for await(const piece of chunks(response,observe,sseBodyLimit)) {
    pending += piece
    let match
    while ((match=/\r?\n\r?\n/.exec(pending))) {
      const frame = pending.slice(0,match.index)
      pending = pending.slice(match.index+match[0].length)
      withinLimit(frame.length<=65536,'sse-frame',observe)
      withinLimit(++events<=8192,'sse-events',observe)
      const data = frame.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n')
      if(!data) continue
      if(data.trim()==='[DONE]') { mark('doneMarker');end('done');return }
      const parsed=parse(data)
      mark('firstSse')
      yield parsed
    }
    withinLimit(pending.length<=65536,'sse-frame',observe)
  }
  end('eof')
  if(allowEOF && events && !pending.trim()) return
  throw Error(!events && !pending ? 'empty' : 'interrupted')
}

// Keep any possible split credential prefix private until it is disambiguated.
function redact(buffer:string, secret:string|null) {
  if(secret===null) return [buffer,''] as const
  ensure(!buffer.includes(secret),'unsafe-response')
  let n = Math.min(buffer.length,secret.length-1)
  while(n && !buffer.endsWith(secret.slice(0,n))) n--
  return [buffer.slice(0,buffer.length-n),buffer.slice(buffer.length-n)] as const
}

export type StreamPolicy = {terminal:'done'|'finish-eof';inline:'none'|'think'|'reasoning';fields:readonly string[]}
const standard:StreamPolicy={terminal:'done',inline:'none',fields:['reasoning_content','reasoning','reasoning_details','thinking']}

// Withhold partial delimiters across network events. Only the selected literal pair is special.
class InlineFilter {
  private buffer=''
  hidden=false
  seen=false
  constructor(private tag:StreamPolicy['inline']) {}
  feed(text:string) {
    if(this.tag==='none') return text
    this.buffer+=text
    let visible=''
    while(this.buffer) {
      const marker=(this.hidden?'</':'<')+this.tag+'>'
      const pos=this.buffer.indexOf(marker)
      if(pos>=0) {
        if(!this.hidden) visible+=this.buffer.slice(0,pos)
        this.seen=true
        this.hidden=!this.hidden
        this.buffer=this.buffer.slice(pos+marker.length)
        continue
      }
      let keep=Math.min(marker.length-1,this.buffer.length)
      while(keep && !this.buffer.endsWith(marker.slice(0,keep))) keep--
      if(!this.hidden) visible+=this.buffer.slice(0,this.buffer.length-keep)
      this.buffer=this.buffer.slice(this.buffer.length-keep)
      break
    }
    return visible
  }
  flush() {
    ensure(!this.hidden,'reasoning-only')
    return this.buffer
  }
}

type Path='/models'|'/chat/completions'
abstract class Compatible extends Base {
  protected mark:Observe|undefined
  protected transient=false
  private evidence:ProviderDelivery|undefined
  get delivery(){return this.evidence?{...this.evidence}:undefined}
  protected override resetDelivery(r:Completion){
    this.evidence={streaming:r.stream,attempts:0,httpStatus:null,stage:'preflight',termination:null}
  }
  protected observed(status:number|null){
    if(!this.evidence)return
    if(status===null){this.evidence.attempts++;this.evidence.stage='connect'}
    else {this.evidence.httpStatus=status;this.evidence.stage='body'}
  }
  protected waitingForHeaders(){if(this.evidence)this.evidence.stage='headers'}
  protected milestone(event:Parameters<Observe>[0]){
    if(this.evidence){
      if(event==='dnsStart')this.evidence.stage='dns'
      if(event==='tlsSecure')this.waitingForHeaders()
      if(event==='headers')this.evidence.stage='body'
    }
    this.mark?.(event)
  }
  protected abstract policy:StreamPolicy
  protected abstract open(path:Path,signal:AbortSignal,body?:object,test?:boolean):Promise<{response:Response;key:string|null}>
  protected abstract payload(r:Completion):object
  constructor(now:()=>number,private discoveryTimeout:number) { super(now,discoveryTimeout) }
  private async request(path:Path,signal:AbortSignal,body?:object,test=false) {
    ensure(this.now()>=this.cooldown,'rate-limit')
    const {response,key}=await this.open(path,signal,body,test)
    if (response.ok) return {response,key}
    const retry=response.headers.get('retry-after')??''
    const until=/^\d+$/.test(retry)?this.now()+Number(retry)*1000:Date.parse(retry)
    const retryAt=Number.isSafeInteger(until)&&until>this.now()?until:undefined
    if(this.evidence&&retryAt!==undefined)this.evidence.retryAt=retryAt
    if (response.status===429) {
      this.cooldown=Math.max(this.cooldown,retryAt??this.now()+30000)
      const err=await json(response).catch(()=>null)
      if(err?.error && object(err.error).type==='insufficient_quota') throw Error('quota')
      throw Error('rate-limit')
    }
    await response.body?.cancel()
    if(response.status>=300&&response.status<400) throw Error('redirect')
    throw Error([401,403].includes(response.status)?'permission':
      response.status===400?'invalid-request':response.status===422?'unprocessable':'upstream')
  }
  private async readInventory<T>(signal:AbortSignal, project:(rows:unknown[],key:string|null)=>T) {
    const deadline=AbortSignal.timeout(this.discoveryTimeout)
    try {
      const {response:res,key}=await this.request('/models',AbortSignal.any([signal,deadline]))
      const {data}=await json(res)
      ensure(Array.isArray(data)&&data.length<=256,'protocol')
      return project(data,key)
    } catch(e) { throw Error(signal.aborted?'cancelled':deadline.aborted?'timeout':safe(e)) }
  }
  async discoverModels(signal:AbortSignal) {
    return this.readInventory(signal,(rows,key)=>[...new Set(rows.map(row=>{
        const id=object(row).id
        ensure(typeof id==='string' && /^[a-zA-Z0-9_.:/-]{1,128}$/.test(id) && (key===null||!id.includes(key)),'protocol')
        return id
      }))])
  }
  // Host validation uses safe public metadata. Narrative, note text and arbitrary provider fields stay on the wire.
  async discoverInventory(signal:AbortSignal){
    return this.readInventory(signal,(rows,key)=>{
      const models=rows.flatMap(raw=>{
        if(!raw||typeof raw!=='object'||Array.isArray(raw))return []
        const row=object(raw),id=row.id
        if(typeof id!=='string'||!/^[A-Za-z0-9_.:/ -]{1,128}$/.test(id)||id.trim()!==id||
          /(?:^|[/.: ])(?:bn-|sk-|nvapi-|hf_|gh[pousr]_)/i.test(id)||(key!==null&&id.includes(key)))return []
        const record=(value:unknown)=>value&&typeof value==='object'&&!Array.isArray(value)?object(value):{}
        const limits=record(row.limits),anon=record(row.anonymous),reasoning=record(row.reasoning)
        const bounded=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:undefined
        const advertisedEfforts=reasoning.supported_efforts
        const efforts=Array.isArray(advertisedEfforts)?['none','minimal','low','medium','high','xhigh','max']
          .filter(effort=>advertisedEfforts.includes(effort)):undefined
        const pricing=Object.fromEntries(Object.entries(record(row.pricing)).filter(([name,value])=>
          /^(?:(?:input|prompt|output|completion)(?:_cache_(?:hit|miss))?(?:_per_million(?:_tokens)?)?|cached_input|cache_read|cache_write|cache_hit|cache_miss|reasoning)$/.test(name)&&
          typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1000000))
        const rates=Object.fromEntries(Object.entries(record(row.rate_limits)).filter(([name,value])=>
          /^(?:r(?:pm|ph|pd)|concurrency|(?:requests_)?per_(?:minute|hour|day)|max_concurrent(?:_requests)?|concurrent(?:_requests)?)$/.test(name)&&bounded(value)!==undefined))
        return [{id,compatibleId:/^[a-zA-Z0-9_.:/-]+$/.test(id),unstable:typeof row.unstable==='boolean'?row.unstable:undefined,
          allowAnonymous:typeof row.allow_anonymous==='boolean'?row.allow_anonymous:undefined,
          context:bounded(limits.context_length??row.context_length??row.context_window),
          maxOutput:limits.max_tokens===null?null:bounded(limits.max_tokens??row.max_output_tokens),anonymousMaxOutput:bounded(anon.max_tokens),rateLimits:rates,
          ...(efforts?{reasoningEfforts:efforts}:{}),...(Object.keys(pricing).length?{pricing}:{})}]
      })
      return {rowsReceived:rows.length,rowsOmitted:rows.length-models.length,models}
    })
  }
  async testConnection(signal:AbortSignal) {
    const deadline=AbortSignal.timeout(this.discoveryTimeout)
    try {
      const {response}=await this.request('/models',AbortSignal.any([signal,deadline]),undefined,true)
      await response.body?.cancel()
      return {status:response.status}
    } catch(e) { throw Error(signal.aborted?'cancelled':deadline.aborted?'timeout':safe(e)) }
  }
  protected async *run(r:Completion, signal:AbortSignal):AsyncGenerator<Progress> {
    const evidence=this.evidence!
    const n=r.choices??1
    const reachedLimit:LimitObserved=limit=>{evidence.responseLimit=limit}
    const {response,key}=await this.request('/chat/completions',signal,this.payload(r))
    const states=Array.from({length:n},()=>({filter:new InlineFilter(this.policy.inline),pending:'',signalHold:'',wire:'',exposedSize:0,size:0,visible:false,thought:false,ended:false}))
    for await(const frame of frames(response,r.stream,this.policy.terminal==='finish-eof',event=>this.milestone(event),
      end=>{evidence.termination=end},reachedLimit)) {
      ensure(!frame.error && Array.isArray(frame.choices),'protocol')
      if(!evidence.returnedModel&&typeof frame.model==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(frame.model)&&
        !/(?:^|[/.:])(?:bn-|sk-|nvapi-|hf_|gh[pousr]_)/i.test(frame.model)&&(!key||!frame.model.includes(key)))
        evidence.returnedModel=frame.model
      if(frame.usage) {
        const u=object(frame.usage)
        yield {type:'usage',usage:{source:'provider',input:count(u.prompt_tokens),output:count(u.completion_tokens),
          reasoning:count(u.completion_tokens_details ? object(u.completion_tokens_details).reasoning_tokens : null),
          total:count(u.total_tokens)}}
      }
      for(const raw of frame.choices) {
        const item=object(raw)
        const choice=count(item.index)
        ensure(choice!==null && choice<n,'protocol')
        const state=states[choice]!
        ensure(!state.ended,'protocol')
        // A terminal-only SSE record can carry finish_reason without a delta.
        const m=r.stream&&item.delta==null&&typeof item.finish_reason==='string'?{}:object(r.stream?item.delta:item.message)
        if (this.policy.fields.some(field=>m[field]) || m.signature) {
          state.thought=true
          // Expose only opted-in textual fields. Never expose signatures or structured state.
          const field=this.policy.fields.find(k=>(k==='reasoning'||k==='reasoning_content'||k==='thinking') && typeof m[k]==='string')
          if(this.transient && field && state.exposedSize<4096){
            const [exposed,hold]=redact(state.signalHold+(m[field] as string).slice(0,4096-state.exposedSize),key)
            state.signalHold=hold
            state.exposedSize+=exposed.length
            yield {type:'reasoningDelta',choice,exposed}
          } else yield {type:'reasoningDelta',choice}
        }
        if(m.content!==null && m.content!==undefined) {
          ensure(typeof m.content==='string','protocol')
          state.size+=m.content.length
          withinLimit(state.size<=32000,'content-length',reachedLimit)
          state.wire+=m.content
          const [text,hold]=redact(state.pending+state.filter.feed(m.content),key)
          if(state.filter.seen && !state.thought){state.thought=true;yield {type:'reasoningDelta',choice}}
          state.pending=hold
          if(text.trim()) state.visible=true
          if(text) yield {type:'textDelta',choice,text}
        }
        if(item.finish_reason!=null) {
          state.pending+=state.filter.flush()
          ensure(key===null||!state.pending.includes(key),'unsafe-response')
          if(state.pending) {
            if(state.pending.trim())state.visible=true
            yield {type:'textDelta',choice,text:state.pending}
          }
          if(!state.visible) yield {type:'choiceEnd',choice,reason:reason(item.finish_reason)}
          ensure(state.visible,state.thought?'reasoning-only':'empty')
          // Compare exact provider content with the extracted stream without storing a second response.
          if(n===1&&!state.filter.seen&&(key===null||!state.wire.includes(key)))
            evidence.wireVisibleSha256=createHash('sha256').update(state.wire).digest('hex')
          if(r.stream && this.policy.terminal==='finish-eof') ensure(reason(item.finish_reason)!=='unknown','interrupted')
          state.ended=true
          yield {type:'choiceEnd',choice,reason:reason(item.finish_reason)}
        }
      }
    }
    ensure(states.some(c=>c.visible),'empty')
    ensure(states.every(c=>c.ended),'interrupted')
  }
}

export { destination, publicAddress, type Permit, type Milestone } from './destination.ts'

export type MockProfile = { base:string; approvedPort:number; syntheticKey:string; timeoutMs?:number; now?:()=>number; policy?:StreamPolicy }
export class LoopbackGateway extends Compatible {
  readonly capabilities = cap('mock-chat',2)
  protected policy:StreamPolicy
  readonly #base:string
  readonly #key:string
  constructor(p:MockProfile) {
    super(p.now??Date.now,p.timeoutMs??5000)
    ensure(Number.isInteger(p.approvedPort) && p.approvedPort>=1024 && p.approvedPort<=65535 &&
      p.base==='http://127.0.0.1:'+p.approvedPort+'/v1','unapproved-destination')
    ensure(/^synthetic-[a-zA-Z0-9-]{8,80}$/.test(p.syntheticKey),'synthetic-only')
    this.#base=p.base
    this.#key=p.syntheticKey
    this.policy=p.policy??standard
  }
  matches(base:string){return base===this.#base}
  wire(r:Completion) {
    return {model:r.model,stream:r.stream,max_tokens:r.output,temperature:r.temperature,seed:r.seed,n:r.choices??1,
      messages:projectRoles(r.messages,r.normalization)}
  }
  protected payload(r:Completion){return this.wire(r)}
  protected async open(path:Path,signal:AbortSignal,body?:object) {
    if(path==='/chat/completions'){this.observed(null);this.waitingForHeaders()}
    const response=await fetch(this.#base+path,{signal,redirect:'manual',method:body?'POST':'GET',
      headers:{Authorization:'Bearer '+this.#key,'Content-Type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{})
    }).catch(()=>{throw Error('upstream')})
    if(path==='/chat/completions')this.observed(response.status)
    return {response,key:this.#key}
  }
}

export type RemoteProfile = StreamPolicy & {
  auth?:'required'|'optional'|'keyless'
  id:string; base:string; model:string; contextLimit:number; maxOutput:number; timeoutMs:number
  discovery:boolean; streaming:boolean; supported:readonly string[]
  temperature:number; top_p:number; top_k?:number|undefined; frequency_penalty:number; presence_penalty:number
  reasoning_effort?:string|undefined; custom:{min_p?:number|undefined;repetition_penalty?:number|undefined}
}
export function projectRequest(p:RemoteProfile,r:Completion) {
  ensure(r.model===p.model && r.seed===undefined && r.temperature===undefined && r.output<=p.maxOutput,'unsupported')
  const params:Record<string,string|number>={}
  const allowed={temperature:p.temperature,top_p:p.top_p,top_k:p.top_k,frequency_penalty:p.frequency_penalty,
    presence_penalty:p.presence_penalty,reasoning_effort:p.reasoning_effort,
    min_p:p.custom.min_p,repetition_penalty:p.custom.repetition_penalty}
  for(const [k,v] of Object.entries(allowed)) if(v!==undefined && p.supported.includes(k)) params[k]=v
  return {...params,model:p.model,stream:r.stream,max_tokens:r.output,
    messages:projectRoles(r.messages,r.normalization)}
}

// No browser-facing API creates permits. One operation consumes the host grant.
export class ProductionGateway extends Compatible {
  readonly capabilities:Gateway['capabilities']
  readonly responseTokens:number
  protected policy:StreamPolicy
  // Host diagnostics contain only dispatch count and status, never wire data.
  #attempts=0
  #httpStatus:number|null=null
  get transport(){return {attempts:this.#attempts,httpStatus:this.#httpStatus}}
  readonly #profile:RemoteProfile
  #permit:Permit|undefined
  readonly #resolve:()=>string|null
  constructor(p:RemoteProfile,resolve:()=>string|null,permit?:Permit,override:TokenEstimator=fallback,mark?:Observe) {
    super(Date.now,p.timeoutMs)
    destination(p.base)
    this.#profile=structuredClone(p)
    this.policy=this.#profile
    this.#resolve=resolve
    this.transient=permit?.transient===true
    this.#permit=permit?{...permit}:undefined
    this.capabilities=Object.freeze({model:p.model,contextLimit:p.contextLimit,maxOutput:p.maxOutput,streaming:p.streaming,maxChoices:1})
    this.responseTokens=p.maxOutput
    this.estimator=override
    this.mark=mark
  }
  protected payload(r:Completion){return projectRequest(this.#profile,r)}
  protected async open(path:Path,signal:AbortSignal,body?:object,test=false) {
    const p=this.#profile,grant=this.#permit
    ensure(grant && grant.expires>this.now() && grant.profileId===p.id && grant.model===p.model &&
      grant.base===p.base && (path==='/models'?(test?grant.operation==='test':p.discovery&&grant.operation==='models'):
        !!p.model&&grant.operation==='chat'),'authorization-required')
    this.#permit=undefined
    if(grant.bodyHash) ensure(body && createHash('sha256').update(JSON.stringify(body)).digest('hex')===grant.bodyHash,'authorization-required')
    const key=p.auth==='keyless'?null:this.#resolve()
    ensure(key===null ? p.auth==='optional'||p.auth==='keyless' : /^[!-~]{8,1024}$/.test(key),'credential-unavailable')
    const response=await remoteRequest(p.base,path,key,signal,body,status=>{
      if(status===null) this.#attempts++
      else this.#httpStatus=status
      if(path==='/chat/completions')this.observed(status)
    },path==='/chat/completions'||this.mark?event=>this.milestone(event):undefined)
    return {response,key}
  }
}
