import {ensure,type Json} from '@tavern/core'

export const jsonLimit=256*1024
const maximumDepth=32
const maximumNodes=24000
export type JsonObject={ [key:string]:Json }
const forbiddenKeys=new Set(['__proto__','prototype','constructor'])

export function readJson(bytes:Uint8Array,limit=jsonLimit):Json {
  ensure(bytes.length>0&&bytes.length<=limit,'card-json-size')
  let text:string
  let parsed:Json
  try{
    text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    parsed=JSON.parse(text) as Json
  }catch{throw Error('card-json')}
  // JSON.parse checks grammar. Walk the original token stream before accepting its object keys.
  let index=0,nodes=0
  const skip=()=>{while(index<text.length&&' \r\n\t'.includes(text[index]!))index++}
  function quoted(){
    const start=index++
    while(index<text.length){
      const char=text[index++]
      if(char==='\\')index++
      else if(char==='"')return text.slice(start,index)
    }
    throw Error('card-json')
  }
  function value(depth:number){
    ensure(depth<=maximumDepth&&++nodes<=maximumNodes,'card-json-complexity')
    skip()
    const char=text[index]
    if(char==='{'||char==='['){
      index++;skip()
      const end=char==='{'?'}':']'
      const keys=new Set<string>()
      while(text[index]!==end){
        if(char==='{'){
          skip()
          const key=JSON.parse(quoted()) as string
          ensure(!forbiddenKeys.has(key),'card-json-key')
          ensure(!keys.has(key),'card-json-duplicate')
          keys.add(key);skip();index++
        }
        value(depth+1);skip()
        if(text[index]===',')index++
      }
      index++
    }else if(char==='"')quoted()
    else while(index<text.length&&!',]} \r\n\t'.includes(text[index]!))index++
  }
  value(0)
  return parsed
}
export function isObject(value:unknown):value is JsonObject {
  return !!value&&typeof value==='object'&&!Array.isArray(value)
}
export function object(value:unknown,code='card-shape'):JsonObject {
  ensure(isObject(value),code)
  return value
}

const privateKeys=new Set([
  'privatenotes','private','appdata','localstate','workspace','library','collections','chats','chat','chatmetadata','conversation','conversations','session','sessions',
  'snapshots','attempts','userpersonas','persona','personas','credentials','credential','credentialref','authorization','proxyauthorization',
  'apikey','apikeys','keysecret','accesstoken','refreshtoken','authtoken','token','bearertoken','accesskey','privatekey','password','secret','secrets',
  'headers','xapikey','proxykey','accesstokens','apikeyvalue','bearer','liveaccess','liveauthorization','authorizationgrant','providerauth','providerprofile','providerprofiles','providercredentials',
  'csrf','pairingcode','reasoning','reasoningcontent','chainofthought','sourceid','assetid','favorite','fav'
])
const scriptKeys=new Set(['regexscripts','scripts','script','executable','javascript','lua','commands','shell','autocommands','autorun','jsscripts'])
const secretText=/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._~+/-]{8,}|\b(?:sk-(?:proj-)?|nvapi-|gh[pousr]_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{12,}|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|[?&](?:api[_-]?key|token|access[_-]?token|secret|password)=[^ &#]+|https?:\/\/[^/\s:@]+:[^/\s@]+@)/i
export function safeTree(input:Json,exporting=false){
  let redacted=false,scriptOmitted=false,nodes=0
  function visit(value:Json,depth:number):Json {
    ensure(depth<=maximumDepth&&++nodes<=maximumNodes,'card-json-complexity')
    if(typeof value==='string'){
      if(secretText.test(value)){redacted=true;return '[redacted]'}
      return value
    }
    if(typeof value==='number')ensure(Number.isFinite(value),'card-shape')
    if(Array.isArray(value))return value.map(item=>visit(item,depth+1))
    if(isObject(value)){
      const result=Object.create(null) as JsonObject
      for(const [key,item] of Object.entries(value)){
        const normalized=key.toLowerCase().replace(/[^a-z0-9]/g,'')
        if(forbiddenKeys.has(key)||privateKeys.has(normalized)||secretText.test(key)){
          redacted=true;continue
        }
        if(exporting&&scriptKeys.has(normalized)){scriptOmitted=true;continue}
        result[key]=visit(item,depth+1)
      }
      return result
    }
    return value
  }
  return {value:visit(input,0),redacted,scriptOmitted}
}
