import {randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {expect,test} from 'vitest'
import {defaults,type Catalog} from '@tavern/contracts'
import {MemoryRepository} from '@tavern/database'
import {openLocal} from './src/http.ts'
import {reference} from './src/profiles.ts'
import {unlock} from './src/vault.ts'

test('paired credential changes use DPAPI, invalidate authorization and protect the saved destination',async()=>{
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'credentials-'))
  const repo=new MemoryRepository()
  const host=await openLocal(repo,undefined,false,root)
  const profile={...defaults(randomUUID()),name:'Secure fixture',base:'https://credentials.example.invalid/v1',model:'synthetic-model'}
  const first='synthetic-'+randomUUID(),second='synthetic-'+randomUUID()
  const target={profileId:profile.id,base:profile.base,provisioned:false}
  const save={operation:'save',key:first,...target}
  const headers:Record<string,string>={origin:host.origin,'content-type':'application/json'}
  const api=(path:string,body?:unknown,extra?:Record<string,string>)=>fetch(host.origin+'/api/'+path,{
    headers:{...headers,...extra},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})
  })
  const create=(value:unknown)=>api('connections/credential',value)
  const assertSafe=(value:string)=>{
    expect(value.includes(first)).toBe(false)
    expect(value.includes(second)).toBe(false)
  }
  try{
    expect((await create(save)).status).toBe(401)
    const paired=await api('pair',{code:host.link.split('=')[1]})
    headers.cookie=paired.headers.get('set-cookie')!.split(';')[0]!
    expect((await create(save)).status).toBe(403)
    headers['x-csrf']=(await (await api('session')).json()).csrf
    expect((await api('connections/credential',save,{origin:'http://foreign.invalid'})).status).toBe(403)
    expect((await api('connections/credential')).status).toBe(404)
    expect((await api('connections',profile)).ok).toBe(true)
    expect((await api('connections/select',profile.id)).ok).toBe(true)
    expect((await create({...save,base:'https://different.example.invalid/v1'})).status).toBe(409)
    const invalid=await create({...save,key:first+' '})
    expect(invalid.status).toBe(400)
    assertSafe(await invalid.text())
    const saved=await create(save)
    expect(saved.ok).toBe(true)
    const catalog=await saved.text()
    assertSafe(catalog)
    expect((JSON.parse(catalog) as Catalog).profiles[0]?.provisioned).toBe(true)
    expect(unlock(root,profile)===first).toBe(true)
    const cipher=readFileSync(join(root,reference(profile)+'.dpapi'))
    expect(cipher.includes(Buffer.from(first,'utf16le'))).toBe(false)
    assertSafe(readFileSync(join(root,'connections.json'),'utf8'))

    const activate={profile,provisioned:true,settings:{operations:['normal'],requests:2,tokens:1200,minutes:1,
      remember:true,billing:'free',transient:false},consent:'confirmed-free'}
    expect((await api('access',activate)).ok).toBe(true)
    const pending=await (await api('connections/test/review',profile.id)).json()
    expect((await create({...save,provisioned:true,key:second})).ok).toBe(true)
    expect(unlock(root,profile)===second).toBe(true)
    expect(await (await api('access/status')).json()).toEqual({scope:null,reason:'credential-changed'})
    expect(await (await api('connections/test/confirm',{key:pending.key,revision:pending.revision})).json()).toEqual({code:'authorization-required'})

    const changed={...profile,base:'https://other.example.invalid/v1'}
    expect(await (await api('connections',changed)).json()).toEqual({code:'delete-credential-first'})
    expect(()=>unlock(root,changed)).toThrow('credential-unavailable')
    expect((await create({...target,provisioned:true,operation:'delete'})).ok).toBe(true)
    expect((await api('connections',changed)).ok).toBe(true)
    expect((await create({...save,base:profile.base})).status).toBe(409)
    expect(()=>unlock(root,profile)).toThrow('credential-unavailable')
    assertSafe(await (await api('connections')).text())
    expect((await api('connections',{...changed,auth:'keyless'})).ok).toBe(true)
    expect((await create({...save,base:changed.base})).status).toBe(403)
  }finally{await host.close()}
})
