import {ensure} from '@tavern/core'

const encoder=new TextEncoder()
const maxTemplate=128*1024
const maxTotal=1024*1024
const maxOperations=8192
const maxVariables=256
const variableName=/^[a-zA-Z_][a-zA-Z0-9_.-]{0,79}$/
type Kind='setvar'|'getvar'|'trim'|'user'|'char'
type Token={kind:'literal';text:string}|{kind:Kind;offset:number;name?:string;text?:string}
export type MacroEvent={module:string;type:Kind;offset:number;sequence:number;
  effect:'initialize'|'replace'|'read'|'undefined'|'trim'|'substitute';variable?:string}
export type MacroIdentity={readonly user:string;readonly char:string}

function tokenize(source:string):Token[]{
  const tokens:Token[]=[]
  const braces=/\{\{|\}\}/g
  let end=0
  for(let match=braces.exec(source);match;match=braces.exec(source)){
    ensure(match[0]==='{{','malformed-macro')
    if(match.index>end)tokens.push({kind:'literal',text:source.slice(end,match.index)})
    const closing=braces.exec(source)
    ensure(closing,'malformed-macro')
    ensure(closing[0]==='}}','unsupported-macro-nesting')
    const body=source.slice(match.index+2,closing.index)
    const offset=match.index
    if(/^(trim|user|char)$/i.test(body))tokens.push({kind:body.toLowerCase() as Kind,offset})
    else {
      const command=/^(setvar|getvar)::/i.exec(body)
      if(!command){
        ensure(!/^(setvar|getvar|trim|user|char)\b/i.test(body),'malformed-macro')
        throw Error('unsupported-macro')
      }
      const kind=command[1]!.toLowerCase() as 'setvar'|'getvar'
      const value=body.slice(command[0].length)
      const split=kind==='setvar'?value.indexOf('::'):-1
      ensure(kind==='getvar'||split>=0,'malformed-macro')
      const name=(split<0?value:value.slice(0,split)).trim()
      ensure(variableName.test(name),'malformed-macro')
      tokens.push({kind,offset,name,...(split<0?{}:{text:value.slice(split+2)})})
    }
    end=braces.lastIndex
    ensure(tokens.length<=maxOperations*2,'macro-limit')
  }
  if(end<source.length)tokens.push({kind:'literal',text:source.slice(end)})
  return tokens
}

/** The audited flat legacy subset. One instance belongs to one frozen compilation. */
export function macroRuntime(identity?:MacroIdentity) {
  const variables=new Map<string,string>()
  const events:MacroEvent[]=[]
  let sourceBytes=0,expandedBytes=0
  function expand(module:string,source:string,identityOnly=false){
    const raw=encoder.encode(source).length
    sourceBytes+=raw
    ensure(raw<=maxTemplate&&sourceBytes<=maxTotal,'macro-limit')
    const tokens=tokenize(source)
    if(identityOnly)ensure(!tokens.some(token=>token.kind==='setvar'||token.kind==='getvar'),'unsupported-mode-macro')
    const operations=tokens.reduce((count,token)=>count+Number(token.kind!=='literal'),0)
    ensure(events.length+operations<=maxOperations,'macro-limit')
    const record=(token:Exclude<Token,{kind:'literal'}>,effect:MacroEvent['effect'])=>{
      events.push({module,type:token.kind,offset:token.offset,sequence:events.length+1,effect,
        ...(token.name?{variable:token.name}:{})})
    }
    // The pinned legacy registry runs setvar over the whole template before getvar.
    for(const token of tokens)if(token.kind==='setvar'){
      const exists=variables.has(token.name!)
      ensure(exists||variables.size<maxVariables,'macro-limit')
      variables.set(token.name!,token.text!)
      record(token,exists?'replace':'initialize')
    }
    const reads=new Map<Token,string>()
    for(const token of tokens)if(token.kind==='getvar'){
      const value=variables.get(token.name!)
      const numeric=Number(value)
      ensure(value===undefined||value.trim()===''||Number.isNaN(numeric)||Number.isFinite(numeric),'unsupported-macro-value')
      reads.set(token,value===undefined?'':value.trim()===''||Number.isNaN(numeric)?value:String(numeric))
      record(token,value===undefined?'undefined':'read')
    }
    for(const token of tokens)if(token.kind==='trim')record(token,'trim')
    for(const type of ['user','char'] as const)
      for(const token of tokens)if(token.kind===type){
        ensure(identity,'unavailable-macro-identity')
        record(token,'substitute')
      }
    let result='',literalRun='',trimLeading=false
    const flush=()=>{
      result+=trimLeading?literalRun.replace(/^(?:\r?\n)+/u,''):literalRun
      literalRun='';trimLeading=false
    }
    let produced=0
    for(const token of tokens){
      let value=''
      if(token.kind==='literal')value=token.text
      else if(token.kind==='getvar')value=reads.get(token)!
      else if(token.kind==='trim'){
        literalRun=literalRun.replace(/(?:\r?\n)+$/u,'')
        flush();trimLeading=true
      }else if(token.kind==='user'||token.kind==='char'){
        flush()
        value=identity![token.kind]
        result+=value
      }
      produced+=value.length
      ensure(produced<=maxTemplate,'macro-limit')
      if(token.kind!=='user'&&token.kind!=='char')literalRun+=value
    }
    flush()
    const bytes=encoder.encode(result).length
    expandedBytes+=bytes
    ensure(bytes<=maxTemplate&&expandedBytes<=maxTotal,'macro-limit')
    return {text:result,rawBytes:raw,expandedBytes:bytes,operations}
  }
  return {expand,events}
}
