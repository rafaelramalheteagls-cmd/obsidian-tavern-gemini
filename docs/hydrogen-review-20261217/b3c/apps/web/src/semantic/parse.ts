import {Tokenizer,parseFragment,type Token,type DefaultTreeAdapterMap} from 'parse5'
import {bytes,candidates,check,fields,limits,receive,serialize,tagName,validateTree,type ElementData,type Part,type Passive,type Result} from './model.ts'

const reject=():never=>{throw 'markup'}

// The accepted grammar contains no raw text, foreign content or optional ends.
// Build directly from located tokens so recovery cannot consume surrounding prose.
function island(input:string,budget:{nodes:number;tokens:number},classes:Map<string,string>){
  const token=()=>check(++budget.tokens<=limits.tokens,'limit')
  const node=()=>check(++budget.nodes<=limits.nodes,'limit')
  const stack:Array<ElementData & {children:Passive[]}>=[]
  let root:ElementData|undefined,end=0
  function characters({chars}:Token.CharacterToken){
    token()
    const parent=stack.at(-1)??reject()
    const last=parent.children.at(-1)
    if(typeof last==='string')parent.children[parent.children.length-1]=last+chars
    else{node();parent.children.push(chars)}
  }
  const tokenizer=new Tokenizer({sourceCodeLocationInfo:true},{
    onParseError:reject,onComment:reject,onDoctype:reject,onNullCharacter:reject,
    onCharacter:characters,onWhitespaceCharacter:characters,onEof:reject,
    onStartTag(t){
      token();node()
      check(stack.length<limits.depth,'limit')
      check(!t.selfClosing)
      const tag=tagName(t.tagName)
      const attrs=fields(tag,Object.fromEntries(t.attrs.map(a=>[a.name,a.value])),classes)
      const item={tag,attrs,children:[] as Passive[]}
      if(!stack.length)root=item
      else stack.at(-1)!.children.push(item)
      stack.push(item)
    },
    onEndTag(t){
      token()
      check(stack.pop()?.tag===t.tagName&&t.location)
      if(!stack.length){end=t.location.endOffset;tokenizer.pause()}
    }
  })
  tokenizer.write(input,true)
  check(root&&end&&/^[ \t]*(?:\r|\n|$)/.test(input.slice(end)))
  return {root,end}
}

function normalized(node:DefaultTreeAdapterMap['childNode']):Passive {
  if('value' in node)return node.value
  check('tagName' in node&&node.namespaceURI==='http://www.w3.org/1999/xhtml')
  return {tag:tagName(node.tagName),attrs:Object.fromEntries(node.attrs.map(a=>[a.name,a.value])),
    children:node.childNodes.map(normalized)}
}

export function project(source:string):Result {
  try{
    check(typeof source==='string'&&source.length<=limits.input&&bytes(source)<=limits.input,'limit')
    const parts:Part[]=[],classes=new Map<string,string>(),budget={nodes:0,tokens:0}
    let cursor=0,count=0
    function narrative(end:number){
      if(cursor<end)parts.push({kind:'narrative',start:cursor,end,text:source.slice(cursor,end)})
    }
    for(const start of candidates(source)){
      if(start<cursor)continue
      const input=source.slice(start)
      const line=/^[^\r\n]*/.exec(input)![0]
      // A bare role-play marker is prose. Never skip an HTML container.
      if(/^<(?:texto|action|thought|fala|pensamento)>[^<>]*$/i.test(line))continue
      check(++count<=limits.islands,'limit')
      try{
        const {root,end}=island(input,budget,classes)
        check(!/(?:\r|\n)[ \t]*(?:`{3}|~{3})/.test(input.slice(0,end)))
        validateTree(root,{nodes:0})
        const parsed=parseFragment(serialize(root),{onParseError:reject})
        check(parsed.childNodes.length===1&&JSON.stringify(normalized(parsed.childNodes[0]!))===JSON.stringify(root))
        narrative(start)
        cursor=start+end
        parts.push({kind:'panel',start,end:cursor,root})
      }catch(error){
        // Independent boundary proof for one simple, complete passive line.
        // No nested markup, quoted delimiters, raw text or parser recovery.
        if((error!=='markup'&&error!=='style')||
          !/^<(div|p|section|article|meter|progress)(?: +[a-z-]+="[^"<>]*")*>[^<>]*<\/\1> *$/i.test(line)||
          !start&&!input.slice(line.length).trim())throw error
        narrative(start)
        cursor=start+line.length
        parts.push({kind:'literal',start,end:cursor,text:line,reason:error})
      }
    }
    narrative(source.length)
    receive(source,parts)
    return parts
  }catch(error){return error==='limit'||error==='style'?error:'markup'}
}
