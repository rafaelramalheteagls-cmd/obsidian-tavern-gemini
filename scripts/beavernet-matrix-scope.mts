import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export const routes=[
  {model:'iamroot/Qwen4-35B-A3B-Unbound-FP8',canonical:'iamroot/vllm8002-vision/Qwen4-35B-A3B-Unbound',cooldownMs:10000,limit:36},
  {model:'iamroot/GLM-Steam-320B-A18B-v2',canonical:'iamroot/vllm8000-reasoning/GLM-Steam-320B-A18B-v2',cooldownMs:60000,limit:3},
  {model:'Sheer/Qwen4-35B-A3B-Unbound-Q8',canonical:'Sheer/Qwen4-35B-A3B-Unbound-Q8',cooldownMs:10000,limit:36},
  {model:'Cgg507/qwen4-35b-a3b',canonical:'Cgg507/qwen4-35b-a3b',cooldownMs:10000,limit:12}
] as const
export const freeRoutes=[
  {model:'glm-5.3-flash',canonical:'glm-5.3-flash',cooldownMs:10000,limit:15},
  {model:'deepseek-v4-flash',canonical:'deepseek-v4-flash',cooldownMs:10000,limit:15},
  {model:'qwen3.6-35b',canonical:'qwen3.6-35b',cooldownMs:10000,limit:3}
] as const
export type TrialRoute=(typeof routes)[number]|(typeof freeRoutes)[number]
export type Wave='screen'|'A'|'B'|'C'|'app'|'recovery'|'complete'|'parity-native'|'parity-compat'|'parity-upstream'|
  'free-baseline'|'free-t13'|'free-complete'|'free-compare'
type Receipt={serial:number;model:string;wave:Wave;reservedAt:number;finishedAt?:number;retryAt?:number;result?:string}

export class MatrixScope{
  private readonly path:string
  private rows:Receipt[]
  constructor(root:string,private now=Date.now){
    this.path=join(root,'reservations.jsonl')
    const events=existsSync(this.path)?readFileSync(this.path,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line) as Receipt):[]
    this.rows=events.filter(row=>row.finishedAt===undefined)
    for(const event of events.filter(row=>row.finishedAt!==undefined)){
      const reserved=this.rows[event.serial-1]
      if(!reserved||reserved.finishedAt!==undefined||reserved.model!==event.model)throw Error('invalid-matrix-ledger')
      Object.assign(reserved,event)
    }
    if(this.rows.some(row=>row.finishedAt===undefined))throw Error('unresolved-matrix-reservation')
  }
  count(route:TrialRoute,wave:Wave){return this.rows.filter(row=>row.model===route.model&&row.wave===wave).length}
  countWave(wave:Wave){return this.rows.filter(row=>row.wave===wave).length}
  nextSerial(){return this.rows.length+1}
  nextAllowedAt(route:TrialRoute){
    const free=freeRoutes.some(entry=>entry===route)
    const completed=this.rows.filter(row=>free?row.wave.startsWith('free-'):row.model===route.model).at(-1)?.finishedAt
    return Math.max(completed===undefined?0:completed+route.cooldownMs,...this.rows.map(row=>row.retryAt??0))
  }
  reserve(route:TrialRoute,wave:Wave){
    const known=[...routes,...freeRoutes].some(entry=>entry===route)
    const free=freeRoutes.some(entry=>entry===route),freeWave=wave.startsWith('free-')
    const phase39=route===routes[3]
    const parity=wave.startsWith('parity-')
    const waveLimit=free||wave==='screen'||parity||(phase39&&wave==='complete')?3:wave==='app'?12:wave==='recovery'?3:5
    if(!known||free!==freeWave||(free&&route===freeRoutes[2]&&wave!=='free-compare')||
      (free&&this.rows.filter(row=>row.wave.startsWith('free-')).length>=15)||
      (free&&wave!=='free-baseline'&&this.countWave(wave)>=3)||
      (free&&wave!=='free-baseline'&&this.rows.some(row=>row.wave===wave&&row.model!==route.model))||
      (wave==='complete'&&route!==routes[0]&&!phase39)||((parity||phase39)&&!(phase39&&(parity||wave==='complete')))||
      (!free&&route.limit===3&&wave!=='screen')||this.rows.length>=60||
      this.rows.filter(row=>row.model===route.model).length>=route.limit||this.count(route,wave)>=waveLimit||
      this.rows.some(row=>row.finishedAt===undefined)||this.now()<this.nextAllowedAt(route))throw Error('matrix-reservation-refused')
    if(this.rows.some(row=>(row.model===route.model||free&&row.wave.startsWith('free-')&&['quota','billing-risk'].includes(row.result??''))&&
      ['permission','quota','refused','billing-risk'].includes(row.result??'')))
      throw Error('matrix-route-stopped')
    const row:Receipt={serial:this.rows.length+1,model:route.model,wave,reservedAt:this.now()}
    this.append(row)
    this.rows.push(row)
    return row.serial
  }
  finish(serial:number,result:string,retryAt?:number){
    const row=this.rows[serial-1]
    if(!row||row.finishedAt!==undefined)throw Error('invalid-matrix-receipt')
    const finishedAt=this.now()
    const next={...row,finishedAt,result,...(retryAt!==undefined?{retryAt}:{})}
    this.append(next)
    Object.assign(row,next)
  }
  private append(row:Receipt){writeFileSync(this.path,JSON.stringify(row)+'\n',{flag:'a',flush:true,mode:0o600})}
}
