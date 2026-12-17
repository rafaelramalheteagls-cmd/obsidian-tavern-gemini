import {bytes,candidates,limits,receive,type Result} from './model.ts'

export type Snapshot=Readonly<{
  session:string;branch:string;head:string;epoch:number;path:string;audience:string
  revision:string;alternative:string;presetRevision:string;policy:string;consentGeneration:number;expires:number
  locale:'en'|'pt-BR';theme:string;preferences:string;pipeline:string;depth:number
  accepted:boolean;validated:boolean;selected:boolean;visible:boolean;history:boolean;imported:boolean
  html:boolean;omp:boolean;source:string
  display:Readonly<{kind:'original'}|{kind:'regex';text:string;decisionVersion:string;authorized:boolean;combined:boolean}>
}>
export type View=Readonly<{original:string;locale:Snapshot['locale'];result:Result}>
type Job={read:()=>Snapshot|null;publish:(view:View|null)=>void;key:string;source:string;timer:number;priority:'visible'|'overscan'}

function eligible(s:Snapshot|null):s is Snapshot {
  return !!s&&s.accepted&&s.validated&&s.selected&&s.visible&&s.history&&s.imported===false&&
    s.omp===false&&Number.isFinite(s.expires)&&!/<\/?obs_/i.test(s.source)&&s.html===true&&Date.now()<s.expires&&
    (s.display.kind==='original'||s.display.kind==='regex'&&s.display.authorized===true&&s.display.combined===true)
}
const identity=(s:Snapshot)=>JSON.stringify(['parse5@7.1.2','semantic-1',s])

// One controller per host window. Host signals every guard change (including
// remote revocation) synchronously. No application authority enters the worker.
export class ProjectionWindow {
  private jobs=new Set<Job>()
  private pending:Job[]=[]
  private cache=new Map<string,{result:Result;size:number;expiry:number}>()
  private size=0
  private active:Job|undefined
  private worker:Worker|undefined
  private suspended=false
  private watchdog:number|undefined
  constructor(signal:AbortSignal,private create=()=>new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})){
    this.signal=signal
    if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&!this.suspended){
        this.suspended=true
        this.clearWork()
        for(const job of [...this.jobs])if(this.jobs.has(job))job.publish(null)
      }else if(!document.hidden&&this.suspended){
        this.suspended=false
        this.pending=[...this.jobs].sort((a,b)=>Number(a.priority==='overscan')-Number(b.priority==='overscan'))
        this.pump()
      }
    },{signal})
    signal.addEventListener('abort',this.invalidate,{once:true})
  }
  private signal:AbortSignal
  private clearWork(){
    this.stop()
    for(const entry of this.cache.values())clearTimeout(entry.expiry)
    this.cache.clear();this.size=0
    this.pending=[]
  }
  invalidate=()=>{
    this.clearWork()
    const jobs=[...this.jobs]
    this.jobs.clear()
    for(const job of jobs){clearTimeout(job.timer);job.publish(null)}
  }
  private stop(){
    clearTimeout(this.watchdog)
    this.worker?.terminate()
    this.worker=undefined;this.active=undefined
  }
  select(read:Job['read'],publish:Job['publish'],priority:'visible'|'overscan'='visible'){
    let s:Snapshot|null
    try{s=read()}catch{s=null}
    if(this.signal.aborted||typeof document!=='undefined'&&document.hidden||!eligible(s)){publish(null);return ()=>{}}
    const source=s.display.kind==='original'?s.source:s.display.text
    // Only eligible rows may enter either lane. Overload is explicit.
    if(this.jobs.size>=64&&priority==='visible'){
      const extra=[...this.jobs].find(j=>j.priority==='overscan')
      if(extra)this.cancel(extra)
    }
    if(this.jobs.size>=64){publish(null);throw new RangeError('Projection capacity exceeded')}
    if(this.signal.aborted||this.suspended){publish(null);return ()=>{}}
    const job:Job={read,publish,key:identity(s),source,priority,
      timer:window.setTimeout(()=>this.cancel(job),Math.min(2147483647,s.expires-Date.now()))}
    this.jobs.add(job)
    const behind=priority==='visible'?this.pending.findIndex(j=>j.priority==='overscan'):-1
    if(behind<0)this.pending.push(job)
    else this.pending.splice(behind,0,job)
    this.pump()
    return ()=>this.cancel(job)
  }
  private cancel(job:Job){
    if(!this.jobs.delete(job))return
    clearTimeout(job.timer)
    this.pending=this.pending.filter(j=>j!==job)
    if(this.active===job)this.stop()
    job.publish(null)
    this.pump()
  }
  private evict(key:string){
    const entry=this.cache.get(key)
    if(!entry)return
    clearTimeout(entry.expiry)
    this.cache.delete(key)
    this.size-=entry.size
  }
  private fresh(job:Job){
    try{
      const s=job.read()
      if(!this.signal.aborted&&this.jobs.has(job)&&eligible(s)&&identity(s)===job.key)return s
    }catch{/* fail closed for this row */}
    this.cancel(job)
    return null
  }
  private finish(job:Job,result:Result){
    if(this.active!==job)return
    clearTimeout(this.watchdog)
    this.active=undefined
    const s=this.fresh(job)
    if(!s)return
    if(typeof result!=='string'&&!this.cache.has(job.key)){
      const size=bytes(job.key)+bytes(JSON.stringify(result))
      if(size<=1048576){
        while(this.cache.size>=32||this.size+size>1048576){
          const key=this.cache.keys().next().value!
          this.evict(key)
        }
        const expiry=window.setTimeout(()=>this.evict(job.key),Math.min(2147483647,s.expires-Date.now()))
        this.cache.set(job.key,{result,size,expiry});this.size+=size
      }
    }
    job.publish(Object.freeze({original:s.source,locale:s.locale,result}))
    this.pump()
  }
  private pump(){
    if(this.active||this.suspended)return
    const job=this.pending.shift()
    if(!job||!this.fresh(job))return
    this.active=job
    const {source,key}=job
    const hit=this.cache.get(key)
    if(hit){
      this.cache.delete(key)
      this.cache.set(key,hit)
      return this.finish(job,hit.result)
    }
    if(source.length>limits.input||bytes(source)>limits.input)return this.finish(job,'limit')
    if(/<\/?obs_/i.test(source))return this.finish(job,'markup')
    if(candidates(source).next().done)return this.finish(job,receive(source,source?[{kind:'narrative',text:source,start:0,end:source.length}]:[]))
    const fail=(reason:'timeout'|'unavailable')=>{
      if(this.active!==job)return
      this.worker?.terminate();this.worker=undefined
      this.finish(job,reason)
    }
    try{
      const worker=this.worker??=this.create()
      worker.onerror=e=>{e.preventDefault();if(this.worker===worker)fail('unavailable')}
      worker.onmessageerror=()=>{if(this.worker===worker)fail('unavailable')}
      worker.onmessage=e=>{
        if(this.worker!==worker||this.active!==job)return
        let result:Result
        try{result=receive(source,e.data)}catch{return fail('unavailable')}
        this.finish(job,result)
      }
      this.watchdog=window.setTimeout(()=>fail('timeout'),100)
      worker.postMessage(source)
    }catch{fail('unavailable')}
  }
}
