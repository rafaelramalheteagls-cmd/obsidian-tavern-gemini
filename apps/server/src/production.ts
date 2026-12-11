import type { Connection } from '@tavern/contracts'
import { ProductionGateway, type Permit } from '@tavern/provider-gateway'
import { ensure,type TokenEstimator } from '@tavern/core'
import { Profiles } from './profiles.ts'
import { unlock } from './vault.ts'

// Only the host can mint a permit after consuming a reviewed operation.
export function production(root:string,permit:Permit,check?:(p:Connection)=>void,effective?:Connection,counter?:TokenEstimator) {
  const profiles=new Profiles(root)
  const selected=()=>{
    const catalog=profiles.catalog()
    const p=catalog.profiles.find(p=>p.id===catalog.selected)
    ensure(p && p.id===permit.profileId && p.base===permit.base && p.model===permit.model,'authorization-required')
    check?.(p)
    return p
  }
  const snapshot=selected()
  const projected=effective??snapshot
  ensure(projected.id===snapshot.id&&projected.base===snapshot.base&&projected.model===snapshot.model&&
    projected.contextLimit<=snapshot.contextLimit&&projected.maxOutput<=snapshot.maxOutput&&(!projected.streaming||snapshot.streaming),'stale')
  return new ProductionGateway(projected,()=>{
    ensure(JSON.stringify(selected())===JSON.stringify(snapshot),'authorization-required')
    if(snapshot.auth==='optional' && !snapshot.provisioned) return null
    return unlock(root,snapshot)
  },permit,counter)
}
