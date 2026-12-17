// Provisional experiment budgets, shared by both consumers.
export const limits=Object.freeze({input:32768,islands:8,tokens:2048,nodes:512,depth:16,rows:20,columns:6,output:65536})
export const bytes=(s:string)=>new TextEncoder().encode(s).length
export type Loss='limit'|'markup'|'style'|'timeout'|'unavailable'
export function check(ok:unknown,reason:Loss='markup'):asserts ok {
  if(!ok)throw reason
}

const inline=['span','strong','b','em','i','small','code','meter','progress'] as const
const blocks=['div','section','article','p','h1','h2','h3','h4','h5','h6','pre','ul','ol','table','details'] as const
const tags=[...inline,...blocks,'li','summary','caption','thead','tbody','tfoot','tr','td','th'] as const
type Tag=typeof tags[number]
type Fields=Readonly<{class?:string;scope?:'row'|'col';open?:'';min?:string;max?:string;value?:string;'aria-label'?:string}>
export type ElementData={readonly tag:Tag;readonly attrs:Fields;readonly children:readonly Passive[]}
export type Passive=string|ElementData
export type Part=Readonly<{start:number;end:number}&({kind:'narrative';text:string}|{kind:'literal';text:string;reason:'markup'|'style'}|{kind:'panel';root:ElementData})>
export type Result=readonly Part[]|Loss
const has=(list:readonly string[],key:string)=>list.includes(key)

export function tagName(name:string):Tag {
  check(name!=='style','style')
  check(has(tags,name))
  return name as Tag
}

export function fields(tag:Tag,input:Record<string,string>,classes?:Map<string,string>):Fields {
  const out:Record<string,string>={}
  for(const [key,value] of Object.entries(input)){
    check(typeof value==='string'&&!/[\x00-\x1f]/.test(value))
    check(key!=='style','style')
    if(key==='class'){
      const names=value.trim().split(/\s+/)
      check(names.length<=8,'limit')
      out.class=names.map(name=>{
        check(name.length<=64,'limit')
        check(/^[a-zA-Z_-][\w-]{0,63}$/.test(name))
        if(!classes){check(/^c\d+$/.test(name));return name}
        if(!classes.has(name))classes.set(name,'c'+classes.size)
        return classes.get(name)!
      }).join(' ')
    }else if(tag==='details'&&key==='open')out.open=''
    else if(tag==='th'&&key==='scope'&&has(['row','col'],value))out.scope=value
    else if(tag==='meter'||tag==='progress'){
      if(key==='aria-label'){check(value.trim());out[key]=value}
      else{
        check(key==='value'||key==='max'||key==='min'&&tag==='meter')
        check(/^-?\d+(\.\d+)?$/.test(value)&&Number.isFinite(Number(value)))
        out[key]=value
      }
    }else check(false)
  }
  if(tag==='th')check(out.scope)
  if(tag==='meter'||tag==='progress'){
    const min=Number(out.min??0),max=Number(out.max??1),value=Number(out.value)
    check(out['aria-label']&&min<max&&min<=value&&value<=max)
  }
  return Object.freeze(out)
}

export function validateTree(root:ElementData,budget:{nodes:number}){
  function visit(node:Passive,depth:number,disclosures:number){
    check(++budget.nodes<=limits.nodes,'limit')
    if(typeof node==='string')return
    check(depth<=limits.depth,'limit')
    const tag=tagName(node.tag)
    fields(tag,node.attrs)
    check(Array.isArray(node.children))
    const children=node.children.filter((n):n is ElementData=>typeof n!=='string')
    const sequence=children.map(c=>c.tag).join(' ')
    const structural=has(['table','thead','tbody','tfoot','tr','ul','ol'],tag)
    if(structural)check(node.children.every(n=>typeof n!=='string'||!/[^ \r\n\t]/.test(n)))
    switch(tag){
      case 'table':
        check(/^(caption )?(thead )?tbody( tbody)*( tfoot)?$/.test(sequence))
        check(children.reduce((count,c)=>count+(c.tag==='caption'?0:c.children.filter(n=>typeof n!=='string').length),0)<=limits.rows,'limit')
        break
      case 'thead':case 'tbody':case 'tfoot':check(/^tr( tr)*$/.test(sequence));break
      case 'tr':
        check(children.length<=limits.columns,'limit')
        check(/^(td|th)( (td|th))*$/.test(sequence));break
      case 'ul':case 'ol':check(/^(li( li)*)?$/.test(sequence));break
      case 'meter':case 'progress':check(!children.length);break
      case 'details':
        check(++disclosures<=2,'limit')
        check(node.children.find(c=>typeof c!=='string'||c.trim())===children[0]&&children[0]?.tag==='summary')
        check(children.slice(1).every(c=>has(inline,c.tag)||has(blocks,c.tag)));break
      case 'div':case 'section':case 'article':case 'li':case 'td':case 'th':
        check(children.every(c=>has(inline,c.tag)||has(blocks,c.tag)));break
      default:check(children.every(c=>has(inline,c.tag)))
    }
    for(const child of node.children)visit(child,depth+1,disclosures)
    Object.freeze(node.attrs);Object.freeze(node.children);Object.freeze(node)
  }
  check(has(blocks,root.tag)||root.tag==='meter'||root.tag==='progress')
  visit(root,1,0)
}

const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\r','&#13;')
export function serialize(node:Passive):string {
  if(typeof node==='string')return escape(node)
  const attrs=Object.entries(node.attrs).map(([key,value])=>' '+key+'="'+escape(value)+'"').join('')
  return '<'+node.tag+attrs+'>'+node.children.map(serialize).join('')+'</'+node.tag+'>'
}
export function envelope(root:ElementData,lang:'en'|'pt-BR'){
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'"></head><body>'+serialize(root)+'</body></html>'
}

// Lines beginning with prose, escapes or inline code cannot start an island.
export function* candidates(source:string){
  let fence=''
  for(const match of source.matchAll(/[^\r\n]+/g)){
    const line=match[0].replace(/^ {0,3}/,'')
    const content=line.replace(/^(?:(?:>|[-+*]|\d{1,9}[.)])[ \t]+)+/,'')
    const run=/^(\x60{3,}|~{3,})/.exec(content)?.[0]
    if(fence){
      if(run?.startsWith(fence)&&!content.slice(run.length).trim())fence=''
    }else if(run)fence=run
    else if(/^<[a-z]/i.test(line))yield match.index+match[0].length-line.length
  }
}

export function receive(source:string,result:Result):Result {
  if(typeof result==='string'){
    check(has(['limit','markup','style','timeout','unavailable'],result))
    return result
  }
  check(Array.isArray(result)&&result.length<=limits.islands*2+1)
  let offset=0,count=0,size=0
  const budget={nodes:0}
  for(const part of result){
    check(part.start===offset&&Number.isInteger(part.end)&&part.end>offset&&part.end<=source.length)
    if(part.kind==='panel'){
      check(++count<=limits.islands,'limit')
      validateTree(part.root,budget)
      size+=bytes(envelope(part.root,'pt-BR'))
      check(size<=limits.output,'limit')
    }else check((part.kind==='narrative'||part.kind==='literal'&&(part.reason==='style'||part.reason==='markup'))&&part.text===source.slice(offset,part.end))
    Object.freeze(part)
    offset=part.end
  }
  check(offset===source.length)
  return Object.freeze(result)
}
