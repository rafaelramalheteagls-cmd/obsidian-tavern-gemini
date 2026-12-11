import {resolve} from 'node:path'
import {MemoryRepository} from '../packages/database/src/index.ts'
import {FakeGateway,ProductionGateway} from '../packages/provider-gateway/src/index.ts'
import {Profiles} from '../apps/server/src/profiles.ts'
import {LiveReviews} from '../apps/server/src/live.ts'
import {Narrative} from '../apps/server/src/index.ts'

const [authorization,provider,...rest]=process.argv.slice(2)
if(process.platform!=='win32'||authorization!=='--approved-existing-connection'||rest.length||
  (provider!==undefined&&provider!=='freeinference'))
  throw Error('Explicit existing-connection discovery authorization is required.')
const root=resolve('.data','phase-3-owner-practice')
const profiles=new Profiles(root),catalog=profiles.catalog()
const base=provider==='freeinference'?'https://freeinference.org/v1':'https://net.beaverai.org/v1'
const profile=catalog.profiles.find(p=>p.id===catalog.selected&&p.base===base&&p.provisioned&&p.discovery&&
  (provider==='freeinference'||p.auth==='required'))
if(!profile)throw Error('The selected protected profile is unavailable for discovery.')
const owner='authorized-inventory',repo=new MemoryRepository()
let gateway:ProductionGateway|undefined
const started=performance.now()
try{
  const review=new LiveReviews(root,profiles,new Narrative(repo,Date.now),new FakeGateway())
  const {key,revision}=review.models(owner,profile.id)
  const approved=review.consume(owner,{key,revision},'models').gateway
  if(!(approved instanceof ProductionGateway))throw Error('authorization-required')
  gateway=approved
  const inventory=await gateway.discoverInventory(new AbortController().signal)
  console.log(JSON.stringify({destination:base,path:'/models',authorized:true,observedAt:new Date().toISOString(),
    ...gateway.transport,elapsedMs:Math.round(performance.now()-started),inventory},null,2))
}catch(error){
  const code=error instanceof Error&&/^(dns|tls|network|protocol|empty|timeout|rate-limit|quota|permission|redirect|upstream|authorization-required|credential-unavailable|destination|invalid-request|unprocessable)$/.test(error.message)?error.message:'blocked'
  console.log(JSON.stringify({destination:base,path:'/models',authorized:true,...(gateway?.transport??{attempts:0,httpStatus:null}),
    elapsedMs:Math.round(performance.now()-started),error:code},null,2))
  process.exitCode=1
}finally{repo.close()}
