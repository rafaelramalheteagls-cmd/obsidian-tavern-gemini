import { expect,test } from 'vitest'
import { spawn, execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'

test('T03 T07 real entry point, process termination, backup and restore into unused root',async()=>{
  const root=process.env.TAVERN_TEST_ROOT!
  const backup=join(root,'verified.sqlite')
  const restored=join(root,'restored')
  const args=['--import','tsx','--import','./test/child-guard.ts','apps/server/src/main.ts']
  const env={...process.env,TAVERN_DATA_ROOT:root}
  const missing=join(root,'missing')
  expect(()=>execFileSync(process.execPath,[...args,'backup',backup],{
    env:{...env,TAVERN_DATA_ROOT:missing},windowsHide:true,stdio:'pipe'
  })).toThrow()
  const child=spawn(process.execPath,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']})
  const exit=once(child,'exit')
  try {
    const url=await new Promise<URL>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('startup deadline')),6000)
      let output=''
      child.stdout.on('data',chunk=>{
        output+=chunk.toString()
        const match=output.match(/http:\/\/127\.0\.0\.1:\d+\/#pair=[a-f0-9]{48}/)
        if(match){clearTimeout(timer);resolve(new URL(match[0]))}
      })
      child.once('exit',()=>{clearTimeout(timer);reject(Error('service exited'))})
    })
    const headers:Record<string,string>={origin:url.origin,'content-type':'application/json'}
    const pair=await fetch(url.origin+'/api/pair',{headers,method:'POST',body:JSON.stringify({code:url.hash.slice(6)})})
    expect(pair.status).toBe(200)
    headers.cookie=pair.headers.get('set-cookie')!.split(';')[0]!
    headers['x-csrf']=(await (await fetch(url.origin+'/api/session',{headers})).json() as {csrf:string}).csrf
    const chat=await fetch(url.origin+'/api/chats',{headers,method:'POST',body:JSON.stringify({key:'test',title:'Reopen'})})
    expect(chat.status).toBe(200)
  } finally { child.kill();await exit }
  execFileSync(process.execPath,[...args,'backup',backup],{env,windowsHide:true})
  execFileSync(process.execPath,[...args,'restore',backup],{env:{...env,TAVERN_DATA_ROOT:restored},windowsHide:true})
  const db=new DatabaseSync(join(restored,'stories.sqlite'),{readOnly:true})
  expect(db.prepare("SELECT json_extract(data,'$.title') AS title FROM stories").get()?.title).toBe('Reopen')
  db.close()
})
