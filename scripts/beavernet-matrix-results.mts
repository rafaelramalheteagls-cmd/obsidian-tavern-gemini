import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import type {AttemptTransport} from '../packages/contracts/src/index.ts'
import {routes} from './beavernet-matrix-scope.mts'

const root=resolve('.data','multi-model-validation')
const output=process.argv[2]
const read=(name:string)=>readFileSync(join(root,name),'utf8')
function lines<T>(name:string):T[]{
  return existsSync(join(root,name))?read(name).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line) as T):[]
}

type Row={serial?:number;wave:string;model:string;operation:string;terminal?:string;status?:string;transport?:AttemptTransport;
  durationMs?:number;structure?:{structure:string};nexus?:string;wireMatchesExtracted?:boolean;rateLimit?:boolean}
type Reservation={serial:number;model:string;reservedAt:number;finishedAt?:number;retryAt?:number}
type Rendering={serial:number;narrative:boolean;opening:boolean;nexus:boolean;unparsedBlocks:number}
const reservations=lines<Reservation>('reservations.jsonl')
const rows=lines<Row>('attempts.jsonl')
const renderings=lines<Rendering>('renderings.jsonl')
const attempts=rows.flatMap(({serial,...row})=>{
  if(serial===undefined)return []
  const reservation=reservations.find(item=>item.serial===serial&&item.finishedAt!==undefined)
  const rendering=renderings.find(item=>item.serial===serial)
  return [{serial,...row,startedUtc:reservation?new Date(reservation.reservedAt).toISOString():null,
    endedUtc:reservation?.finishedAt?new Date(reservation.finishedAt).toISOString():null,
    rendering:rendering??(existsSync(join(root,`trial-${serial}-chat.png`))?'captured':null)}]
})
const collections=Object.groupBy(attempts,item=>item.wave+' · '+item.model)
const passedTransport=(row:Row)=>row.transport?.httpStatus===200&&row.transport.completed===true&&
  row.transport.finishReason==='stop'&&row.transport.termination==='done'&&row.transport.visible===true
const cohorts=Object.fromEntries(Object.entries(collections).map(([name,sample])=>{
  const rows=sample??[]
  const complete=rows.filter(passedTransport)
  const valid=complete.filter(row=>row.nexus==='recognized'&&row.structure?.structure==='valid')
  const durations=complete.flatMap(row=>row.durationMs===undefined?[]:[row.durationMs]).sort((a,b)=>a-b)
  const middle=Math.floor(durations.length/2)
  const median=durations.length===0?null:durations.length%2===1?durations[middle]:(durations[middle-1]!+durations[middle]!)/2
  return [name,{requests:rows.reduce((total,row)=>total+(row.transport?.attempts??0),0),reservations:rows.length,
    http200:rows.filter(row=>row.transport?.httpStatus===200).length,transportComplete:complete.length,
    firstPassStructure:rows.every(row=>row.wave==='screen'||row.wave==='A'||row.wave==='B'||row.wave==='C')?valid.length:null,
    protocolAndTransportFailures:rows.filter(row=>!passedTransport(row)).map(row=>row.serial),
    exactWireMatches:rows.filter(row=>row.wireMatchesExtracted).length,medianCompleteMs:median}]
}))
const result={schemaVersion:1,source:'authorized live synthetic BeaverNet roleplay',budget:{context:32000,output:4096,ceiling:60,
  retries:0,maxConcurrent:1,costCeilingUsd:0},routes,
  discoveryRequests:JSON.parse(read('discovery.json')).attempts,
  accountedRequests:attempts.reduce((total,row)=>total+(row.transport?.attempts??0),0),
  reservations:reservations.filter(row=>row.finishedAt===undefined).length,
  unresolved:reservations.filter(slot=>!reservations.some(row=>row.serial===slot.serial&&row.finishedAt!==undefined)).map(row=>row.serial),
  cohorts,attempts,localChecks:rows.filter(row=>row.serial===undefined),upstreamLiveRequests:0}
if(output){
  if(result.unresolved.length>0||result.reservations!==attempts.length)throw Error('Unresolved or missing attempt evidence.')
  writeFileSync(resolve(output),JSON.stringify(result,null,2)+'\n')
}else console.log(JSON.stringify({requests:result.accountedRequests,reservations:result.reservations,
  unresolved:result.unresolved,cohorts},null,2))
