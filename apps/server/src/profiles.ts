import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { connection, type Connection, type Catalog } from '@tavern/contracts'
import { ensure } from '@tavern/core'
import { destination } from '@tavern/provider-gateway'
import { hash } from './index.ts'

export function approved(value:unknown) {
  const profile=connection.parse(value)
  if(!/^http:\/\/127\.0\.0\.1:[1-9]\d{3,4}\/v1$/.test(profile.base)) destination(profile.base)
  else {
    const port=Number(new URL(profile.base).port)
    ensure(port>=1024 && port<=65535,'destination')
  }
  return profile
}
export const reference=(p:Connection)=>hash([p.id,p.base])
export class Profiles {
  private readonly path:string
  constructor(private root:string) {this.path=join(root,'connections.json')}
  private read():{selected:string;profiles:Connection[]} {
    if(!existsSync(this.path)) return {selected:'demo',profiles:[]}
    const data=JSON.parse(readFileSync(this.path,'utf8'))
    const profiles:Connection[]=data.profiles.map(approved)
    ensure(data.selected==='demo'||profiles.some(p=>p.id===data.selected),'invalid-profile')
    return {selected:data.selected,profiles}
  }
  private write(data:ReturnType<Profiles['read']>) {
    const tmp=this.path+'.'+randomUUID()
    writeFileSync(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
    renameSync(tmp,this.path)
  }
  catalog():Catalog {
    const data=this.read()
    return {...(existsSync(join(this.root,'practice-v1'))?{practice:true}:{}),selected:data.selected,profiles:data.profiles.map(p=>({...p,credentialRef:reference(p),
      provisioned:existsSync(join(this.root,reference(p)+'.dpapi'))}))}
  }
  save(value:unknown) {
    const p=approved(value), data=this.read()
    const prev=data.profiles.find(v=>v.id===p.id)
    ensure(prev || data.profiles.length<32,'profile-limit')
    if(prev && prev.base!==p.base) ensure(!existsSync(join(this.root,reference(prev)+'.dpapi')),'delete-credential-first')
    data.profiles=[...data.profiles.filter(v=>v.id!==p.id),p]
    this.write(data)
    return this.catalog()
  }
  select(id:string) {
    const data=this.read()
    ensure(id==='demo'||data.profiles.some(p=>p.id===id),'invalid-profile')
    this.write({...data,selected:id})
    return this.catalog()
  }
}
