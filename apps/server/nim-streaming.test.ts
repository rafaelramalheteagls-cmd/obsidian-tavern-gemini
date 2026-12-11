import { expect, test, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { defaults } from '@tavern/contracts'
import { Profiles } from './src/profiles.ts'
import { streamOnce, streamingPreflight } from './src/nim-streaming.ts'

const io=vi.hoisted(()=>({lookup:vi.fn(),request:vi.fn(),unlock:vi.fn()}))
vi.mock('node:dns/promises',()=>({lookup:io.lookup}))
vi.mock('node:https',()=>({request:io.request}))
vi.mock('./src/vault.ts',()=>({unlock:io.unlock}))

function fixture() {
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'stream-'))
  const db=new Profiles(root),id=randomUUID()
  db.save({...defaults(id),name:'NVIDIA NIM supervised',base:'https://integrate.api.nvidia.com/v1',
    model:'z-ai/glm-5.3-flash',streaming:false,maxOutput:128,inline:'think',
    fields:['reasoning','reasoning_content','reasoning_details','thinking']})
  const p=db.select(id).profiles[0]!
  writeFileSync(join(root,p.credentialRef+'.dpapi'),'mock')
  const first=join(root,'first-nim-attempt.lock')
  writeFileSync(first,'reserved')
  return {root,id,first}
}
test('unverified eligibility leaves both reservations unchanged',async()=>{
  const {root,id}=fixture()
  await expect(streamOnce(root,id,false)).rejects.toThrow('preflight-blocked')
  expect(streamingPreflight(root,id)).toMatchObject({firstConsumed:true,secondConsumed:false})
})
test.each(['valid','timeout','reasoning-only','incomplete','length','invalid-utf8','tls','rate-limit','echo'])(
  'supervised mocked stream %s',async scenario=>{
    const {root,id,first}=fixture()
    const key='synthetic-'+randomUUID()
    const timer=new AbortController()
    const deadline=vi.spyOn(AbortSignal,'timeout').mockReturnValue(timer.signal)
    const sent:unknown[]=[]
    io.unlock.mockReturnValue(key)
    io.lookup.mockResolvedValue([{address:'8.8.8.8'}])
    io.request.mockImplementation((opts,reply)=>{
      const req=new EventEmitter(),socket=new EventEmitter()
      return Object.assign(req,{end(body:string){
        sent.push([opts.servername,opts.path,opts.method,JSON.parse(body)])
        req.emit('socket',socket)
        socket.emit('connect')
        if(scenario==='tls') return req.emit('error',Object.assign(Error(key),{code:'ERR_TLS_CERT_ALTNAME_INVALID'}))
        socket.emit('secureConnect')
        req.emit('finish')
        if(scenario==='timeout'){timer.abort();req.emit('error',Error(key));return}
        const data=(delta:object,finish_reason:string|null=null)=>'data: '+JSON.stringify({choices:[{index:0,delta,finish_reason}]})+'\n\n'
        const visible=scenario==='reasoning-only'?'':scenario==='echo'?key:'Café.'
        const raw=data({reasoning_content:key})+data({content:visible})+data({},scenario==='length'?'length':'stop')+
          (scenario==='incomplete'?'':'data: [DONE]\n\n')
        const b=Buffer.from(raw),pos=b.indexOf(0xc3)+1
        const chunks=scenario==='invalid-utf8'?[Buffer.from([0xff])]:[b.subarray(0,pos),b.subarray(pos)]
        reply(Object.assign(Readable.from(chunks),{statusCode:scenario==='rate-limit'?429:200,headers:{}}))
      }})
    })
    try {
      const r=await streamOnce(root,id,true)
      expect(deadline).toHaveBeenCalledExactlyOnceWith(180000)
      expect(r.ok).toBe(scenario==='valid')
      expect(r.attempts).toBe(1)
      expect(JSON.stringify(r).includes(key)).toBe(false)
      expect(sent).toEqual([['integrate.api.nvidia.com','/v1/chat/completions','POST',{
        model:'z-ai/glm-5.3-flash',stream:true,max_tokens:1024,messages:[{role:'user',content:'At a rainbound ferry inn, play the innkeeper. A traveler asks when the last ferry leaves. Reply in two short sentences, in character, without deciding what the traveler does.'}]}]])
      if(scenario==='valid'){
        expect(r.content).toBe('Café.')
        expect(Object.keys(r.times)).toEqual(['dnsStart','dnsResolved','tcpConnected','tlsSecure','bodyWritten',
          'headers','firstBodyByte','firstSse','firstReasoning','firstVisible','finish','doneMarker','streamComplete'])
        const values=Object.values(r.times)
        expect(values).toEqual([...values].sort((a,b)=>a-b))
      }
      if(scenario==='timeout'){
        expect(r).toMatchObject({error:'timeout',httpStatus:null})
        expect(Object.keys(r.times).at(-1)).toBe('bodyWritten')
      }
      if(scenario==='reasoning-only') expect(r).toMatchObject({error:'reasoning-only',content:null})
      if(scenario==='incomplete') expect(r).toMatchObject({error:'interrupted',finish:'stop'})
      if(scenario==='length') expect(r.finish).toBe('length')
      if(scenario==='invalid-utf8') expect(r.error).toBe('protocol')
      if(scenario==='tls'||scenario==='rate-limit') expect(r.error).toBe(scenario)
      if(scenario==='echo') expect(r.error).toBe('unsafe-response')
      await expect(streamOnce(root,id,true)).rejects.toThrow('preflight-blocked')
      expect(readFileSync(first,'utf8')).toBe('reserved')
      expect(sent).toHaveLength(1)
    } finally {deadline.mockRestore()}
  })
