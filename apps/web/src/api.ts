import type { Start,StreamItem,Approval,Direct,Inspection } from '@tavern/contracts'

let csrf=''
let sessionToken=''
const headers=()=>({'Content-Type':'application/json','X-CSRF':csrf,...(sessionToken?{'X-Tavern-Session':sessionToken}:{})})
export class RequestError extends Error {
  constructor(code:string,readonly inspection?:Inspection){super(code)}
}
async function checked(r:Response) {
  if(!r.ok) {
    const e=await r.json().catch(()=>null)
    throw new RequestError(e?.code??'failed',e?.inspection)
  }
  return r
}
export async function api<T>(path:string,body?:unknown):Promise<T> {
  const response = await checked(await fetch('/api/'+path,body===undefined?
    (sessionToken?{headers:{'X-Tavern-Session':sessionToken}}:{}):
    {method:'POST',headers:headers(),body:JSON.stringify(body)}))
  return response.json()
}
export async function pair() {
  const code=new URLSearchParams(location.hash.slice(1)).get('pair')
  if(code) {
    history.replaceState(null,'',location.pathname)
    await api('pair',{code})
  }
  const session=await api<{csrf:string;token?:string}>('session')
  csrf=session.csrf
  if(session.token)sessionToken=session.token
}
export async function stream(request:Start|Approval|Direct, receive:(item:StreamItem)=>void,signal:AbortSignal) {
  const response=await checked(await fetch('command' in request?'/api/live/direct':'revision' in request?'/api/live/send':'/api/generate',{signal,method:'POST',headers:headers(),body:JSON.stringify(request)}))
  const reader=response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer='', terminal=false
  while(true) {
    const {done,value}=await reader.read()
    if(done) break
    buffer+=value
    const items=buffer.split('\n')
    buffer=items.pop()!
    for(const line of items) {
      const event=JSON.parse(line) as StreamItem
      if(event.type==='end') terminal=true
      receive(event)
    }
  }
  if(!terminal) throw Error('interrupted')
}

export async function renew() {
  const session=await api<{csrf:string;token?:string}>('renew',{})
  csrf=session.csrf
  if(session.token)sessionToken=session.token
}


export async function uploadCharacterAsset(file:File):Promise<{id:string}>{
  const result=await checked(await fetch('/api/character-assets',{method:'POST',body:file,
    headers:{...headers(),'Content-Type':'application/octet-stream'}}))
  return result.json()
}


export async function previewCardFile(file:File,recoverV2=false):Promise<import('@tavern/contracts').CardImportPreview>{
  const response=await checked(await fetch('/api/cards/import/'+(recoverV2?'recover-v2':'preview'),{
    method:'POST',body:file,headers:{...headers(),'Content-Type':'application/octet-stream'}
  }))
  return response.json()
}

export async function downloadCard(ticket:string){
  const response=await checked(await fetch('/api/cards/export/download',{
    method:'POST',headers:headers(),body:JSON.stringify({ticket})
  }))
  return response.blob()
}


export async function previewPresetFile(file:File):Promise<import('@tavern/contracts').EngineImport>{
  const response=await checked(await fetch('/api/engine/import',{method:'POST',body:file,
    headers:{...headers(),'Content-Type':'application/octet-stream'}}))
  return response.json()
}
