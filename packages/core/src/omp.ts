import type {Guard} from './index.ts'
import type {CompilationProvenance,SchemaReference} from './presets.ts'
import {inventoryNotes,ompSchema,ompTrackers,ompValueAllowed} from './omp-schema.ts'
import type {OmpSchema} from './omp-schema.ts'

export {inventoryNotes,ompTrackers,ompDiegetic,ompSchemas,ompSchema} from './omp-schema.ts'
export type RawOmpResponse={readonly text:string;readonly provenance:CompilationProvenance}
// Offsets are UTF-16 boundaries into the original visible response, including original CR/LF.
export type OmpSpan={readonly start:number;readonly end:number}
export type OmpField={readonly name:string;readonly value:string;readonly span:OmpSpan}
export type OmpRecord={readonly fields:readonly OmpField[];readonly span:OmpSpan;readonly legacy?:true}
export type OmpContract={
  readonly version:1;readonly revision:string;readonly mode:'fresh'|'continue'
  readonly trackers:readonly string[];readonly diegetic:readonly string[]
  readonly sequence:boolean;readonly integrity:boolean;readonly routing:boolean
  readonly worldEnd:'off'|'adaptive'|'required';readonly prefixLength?:number
  readonly opening:'required'|'allowed'|'off'
}
export type OmpEmpty='None'|'Unknown'|'Inactive'
export type OmpElement=
  | {readonly kind:'prose';readonly span:OmpSpan}
  | OmpPanel
  | {readonly kind:'nexus';readonly span:OmpSpan;readonly elements:readonly OmpElement[];readonly invalid:boolean}
  | {readonly kind:'unknown'|'malformed'|'pending';readonly tag:string;readonly span:OmpSpan}
type OmpPanel={readonly kind:'tracker'|'diegetic';readonly schema:OmpSchema;readonly span:OmpSpan;
  readonly records:readonly OmpRecord[];readonly empty?:OmpEmpty;readonly invalid:boolean}
export type OmpDiagnostic={readonly code:string;readonly span:OmpSpan;readonly tag?:string;readonly field?:string}
export type ParsedOmpResponse={
  readonly elements:readonly OmpElement[]
  readonly structure:'valid'|'incomplete'|'invalid'
  readonly diagnostics:readonly OmpDiagnostic[]
  readonly uncertainty:'roleplay-or-ooc'|'adaptive-world'|null
}
export type RenderedOmpResponse={readonly blocks:readonly OmpElement[]}
export type ProposedOmpChanges={
  readonly base:Guard;readonly configuration:string;readonly evidence:readonly OmpSpan[]
  readonly claims:readonly {readonly schema:SchemaReference;readonly record:OmpRecord}[]
}
export const ompLimits={bytes:128*1024,records:256,nestedDepth:3,fieldLength:4096,diagnostics:64}
export type OmpLimits=Readonly<typeof ompLimits>

type Frame={tag:string;start:number;fields:OmpField[];children:OmpElement[];invalid:boolean}
const emptyValues:readonly string[]=['None','Unknown','Inactive']
const trackerOrder=new Map(ompTrackers.map((schema,index)=>[schema.id,index]))
const delimiter=/^<(\/?)(obs_[a-z0-9_]{1,48})>[ \t]*$/
const delimiterPrefix=/^<\/?obs_[a-z0-9_]{0,48}$/
const fieldLine=/^([A-Za-z][A-Za-z0-9]{0,39}):[ \t]*(.*)$/
const markerStart=/^<\/?obs_/
// The line buffer delays only the possible delimiter, never an entire response.
function partialMarker(value:string){
  return !!value && (markerStart.test(value)||'<obs_'.startsWith(value)||'</obs_'.startsWith(value))
}

export class OmpStream {
  private stack:Frame[]=[]
  private elements:OmpElement[]=[]
  private issues:OmpDiagnostic[]=[]
  private line=''
  private offset=0
  private proseStart:number|null=null
  private proseEnd=0
  private bytes=0
  private surrogate=''
  private records=0
  private damaged=false
  private pendingIssue=false
  private stopped=false
  private result?:ParsedOmpResponse
  private encoder=new TextEncoder()

  constructor(private contract:OmpContract,private limits:OmpLimits=ompLimits){}

  append(chunk:string) {
    if(this.stopped||this.result||!chunk)return
    const available=this.limits.bytes-this.bytes
    // UTF-8 uses at least one byte per code unit. Limit allocation even for an oversized chunk.
    const clipped=chunk.length>available+2
    const unicode=this.surrogate+chunk.slice(0,available+2)
    this.surrogate=!clipped&&/[\uD800-\uDBFF]$/.test(unicode)?unicode.slice(-1):''
    const stable=this.surrogate?unicode.slice(0,-1):unicode
    const size=this.encoder.encode(stable).length
    if(size<=available){
      this.bytes+=size
      this.consume(stable)
    }else{
      let low=0,high=Math.min(stable.length,available)+1
      while(high-low>1){
        const middle=Math.floor((low+high)/2)
        if(this.encoder.encode(stable.slice(0,middle)).length<=available)low=middle
        else high=middle
      }
      if(/[\uD800-\uDBFF]/.test(stable[low-1]??'')&&/[\uDC00-\uDFFF]/.test(stable[low]??''))low--
      this.consume(stable.slice(0,low))
      if(!this.stopped)this.limit('input-limit')
    }
  }
  private consume(chunk:string){
    let start=0
    for(let end=chunk.indexOf('\n');end!==-1&&!this.stopped;end=chunk.indexOf('\n',start)){
      this.readLine(this.line+chunk.slice(start,end),end-start+1+this.line.length)
      this.line=''
      start=end+1
    }
    if(!this.stopped)this.line+=chunk.slice(start)
  }

  snapshot():ParsedOmpResponse {
    if(this.result)return this.result
    const nodes=this.elements.slice()
    const frame=this.stack[0]
    const span={start:this.offset,end:this.offset+this.line.length}
    const pending=!!frame||partialMarker(this.line)
    if(this.proseStart!==null||(!pending&&this.line)){
      nodes.push({kind:'prose',span:{start:this.proseStart??this.offset,end:pending?this.proseEnd:span.end}})
    }
    if(pending)nodes.push({kind:'pending',tag:frame?.tag??this.line,span:{start:frame?.start??span.start,end:span.end}})
    return {elements:nodes,structure:this.damaged?'invalid':'incomplete',diagnostics:this.issues.slice(),uncertainty:null}
  }

  finish():ParsedOmpResponse {
    if(this.result)return this.result
    if(this.surrogate&&!this.stopped){
      if(this.bytes+3>this.limits.bytes)this.limit('input-limit')
      else this.consume(this.surrogate)
    }
    if(this.line&&!this.stopped){
      const cutoff=this.line.replace(/\r$/,'')
      const partialTag=!!cutoff&&(delimiterPrefix.test(cutoff)||'<obs_'.startsWith(cutoff)||'</obs_'.startsWith(cutoff))
      if(partialTag){
        this.flushProse()
        const span={start:this.offset,end:this.offset+this.line.length}
        this.issue('partial-tag',span,undefined,undefined,true)
        if(!this.stack.length)this.elements.push({kind:'malformed',tag:this.line,span})
        this.offset=span.end
      }else if(this.stack.length&&cutoff.trim()&&!fieldLine.test(cutoff)&&
        /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(cutoff)){
        this.issue('partial-field',{start:this.offset,end:this.offset+this.line.length},this.stack.at(-1)?.tag,undefined,true)
        this.offset+=this.line.length
      }else this.readLine(this.line,this.line.length)
    }
    this.flushProse()
    if(this.stack.length&&!this.stopped){
      for(const frame of this.stack)this.issue('missing-close',{start:frame.start,end:this.offset},frame.tag,undefined,true)
      this.elements.push({kind:'malformed',tag:this.stack[0]!.tag,span:{start:this.stack[0]!.start,end:this.offset}})
    }
    if(this.stopped)this.elements.push({kind:'malformed',tag:'',span:{start:this.stack[0]?.start??this.offset,end:this.offset+this.line.length}})
    const uncertainty=this.stopped?null:this.validate()
    if(this.pendingIssue)this.issue('incomplete-output',{start:this.offset,end:this.offset},undefined,undefined,true)
    this.result={elements:this.elements,structure:this.damaged?'invalid':this.pendingIssue?'incomplete':'valid',
      diagnostics:this.issues,uncertainty}
    return this.result
  }

  private issue(code:string,span:OmpSpan,tag?:string,field?:string,incomplete=false) {
    if(incomplete)this.pendingIssue=true
    else this.damaged=true
    if(this.issues.length<this.limits.diagnostics)this.issues.push({code,span,...(tag?{tag}:{}),...(field?{field}:{})})
  }
  private limit(code:string) {
    this.issue(code,{start:this.offset,end:this.offset})
    this.stopped=true
  }
  private flushProse() {
    if(this.proseStart===null)return
    this.elements.push({kind:'prose',span:{start:this.proseStart,end:this.proseEnd}})
    this.proseStart=null
  }
  private readLine(raw:string,length:number) {
    const span={start:this.offset,end:this.offset+length}
    const line=raw.endsWith('\r')?raw.slice(0,-1):raw
    const frame=this.stack.at(-1)
    const tag=delimiter.exec(line)
    if(tag){
      this.flushProse()
      if(tag[1])this.close(tag[2]!,span)
      else this.open(tag[2]!,span)
    }else if(markerStart.test(line.trimStart())){
      this.flushProse()
      if(frame)frame.invalid=true
      this.issue('malformed-tag',span)
      if(!frame)this.elements.push({kind:'malformed',tag:'',span})
    }else if(frame){
      if(line.trim())this.field(frame,line,span)
      else if(frame.tag!=='obs_nexus'&&!frame.children.length&&frame.fields.length){
        frame.invalid=true;this.issue('unexpected-field',span,frame.tag)
      }
    }else{
      this.proseStart??=span.start
      this.proseEnd=span.end
      if(line.trim()){
        if(this.firstContent===undefined)this.firstContent=span.start
        this.lastContent=span.end
        if(this.terminal)this.afterTerminal(span)
      }
    }
    this.offset=span.end
  }
  private field(frame:Frame,line:string,span:OmpSpan){
    if(frame.tag==='obs_nexus'){
      this.issue('unexpected-nesting',span,frame.tag);frame.invalid=true;return
    }
    if(!ompSchema(frame.tag))return
    if(line.length>this.limits.fieldLength+42){
      this.limit('field-limit');return
    }
    const match=fieldLine.exec(line)
    if(!match||frame.fields.length>=24){
      frame.invalid=true;this.issue('unexpected-field',span,frame.tag);return
    }
    if(match[2]!.length>this.limits.fieldLength){
      this.limit('field-limit');return
    }
    frame.fields.push({name:match[1]!,value:match[2]!,span})
  }

  private firstContent:number|undefined
  private lastContent=0
  private terminal=false
  private afterTerminal(span:OmpSpan){this.issue('after-terminal',span)}
  private open(tag:string,span:OmpSpan) {
    if(++this.records>this.limits.records){this.limit('record-limit');return}
    if(this.stack.length>=this.limits.nestedDepth){this.limit('nesting-limit');return}
    const schema=ompSchema(tag),parent=this.stack.at(-1)
    const expected=schema?.placement==='nexus'? 'obs_nexus':schema?.placement==='internal'?'obs_internal':undefined
    const invalid=parent?.tag!==expected&&(schema!==undefined||tag==='obs_nexus')
    if(invalid)this.issue('unexpected-nesting',span,tag)
    if(!schema&&tag!=='obs_nexus'){
      this.issue('unsupported-interface',span,tag)
      if(parent)parent.invalid=true
    }
    if(parent&&invalid)parent.invalid=true
    if(!parent){
      this.firstContent??=span.start
      if(this.terminal&&!(tag==='obs_world_end'&&this.contract.worldEnd!=='off'))this.afterTerminal(span)
    }
    this.stack.push({tag,start:span.start,fields:[],children:[],invalid})
  }

  private close(tag:string,closing:OmpSpan) {
    const match=this.stack.findLastIndex(frame=>frame.tag===tag)
    if(match<0){
      this.issue('unexpected-close',closing,tag)
      if(!this.stack.length)this.elements.push({kind:'malformed',tag,span:closing})
      else this.stack.at(-1)!.invalid=true
      return
    }
    const frame=this.stack[match]!
    const span={start:frame.start,end:closing.end}
    for(const unclosed of this.stack.slice(match+1)){
      this.issue('missing-close',{start:unclosed.start,end:closing.start},unclosed.tag)
      frame.invalid=true
    }
    this.stack.length=match
    const node=this.complete(frame,span)
    const parent=this.stack.at(-1)
    if(parent)parent.children.push(node)
    else{
      this.elements.push(node)
      if(this.contract.sequence&&(tag==='obs_nexus'||tag==='obs_world_end'))this.terminal=true
    }
  }

  private complete(frame:Frame,span:OmpSpan):OmpElement {
    const {tag,fields,children}=frame
    if(tag==='obs_nexus')return {kind:'nexus',span,elements:children,invalid:frame.invalid}
    const schema=ompSchema(tag)
    if(!schema)return {kind:'unknown',tag,span}
    const state=fields[0]?.value.trim()
    const empty=schema.placement==='nexus'&&fields.length===1&&fields[0]?.name==='State'&&state&&emptyValues.includes(state)
      ?state as OmpEmpty:undefined
    if(tag==='obs_internal'){
      if((empty&&children.length)||(!empty&&(fields.length||!children.length))){
        frame.invalid=true;this.issue('internal-shape',span,tag)
      }
      const records=children.flatMap(child=>child.kind==='tracker'&&!child.invalid?child.records:[])
      if(children.some(child=>child.kind!=='tracker'||child.schema.tag!=='obs_mind'||child.invalid))frame.invalid=true
      if(this.duplicates(schema,records,['Name']))frame.invalid=true
      return {kind:'tracker',schema,span,records,invalid:frame.invalid,...(empty?{empty}:{})}
    }
    if(children.length)frame.invalid=true
    const legacy=this.contract.mode==='continue'&&frame.start<(this.contract.prefixLength??0)&&
      ((tag==='obs_relation'&&fields[0]?.name==='Name')||(tag==='obs_inventory'&&fields[0]?.name==='Item'))
    const keys=legacy?tag==='obs_relation'?['Name',...schema.fields.slice(2)]:schema.fields.slice(1):schema.fields
    if(!empty){
      const seen=new Set<string>()
      let previous=-1
      for(const field of fields){
        const index=keys.indexOf(field.name)
        let code:string|undefined
        if(seen.has(field.name)||(index<0&&!schema.optional?.[field.name]))code='unexpected-field'
        else if(index>=0&&index<previous)code='field-order'
        else if(!ompValueAllowed(schema,field.name,field.value.trim()))code='invalid-value'
        if(code){this.issue(code,field.span,tag,field.name);frame.invalid=true}
        if(tag==='obs_inventory'&&field.name==='Notes'){
          for(const attribute of inventoryNotes(field.value).metadata)
            if(!ompValueAllowed(schema,attribute.name,attribute.value)){
              this.issue('invalid-value',field.span,tag,attribute.name);frame.invalid=true
            }
        }
        seen.add(field.name)
        if(index>=0)previous=index
      }
      for(const name of keys)if(!seen.has(name)){
        this.issue('missing-field',span,tag,name);frame.invalid=true
      }
    }
    return {kind:schema.kind,schema,span,records:empty?[]:[{fields,span,...(legacy?{legacy:true as const}:{})}],
      invalid:frame.invalid,...(empty?{empty}:{})}
  }
  private duplicates(schema:OmpSchema,records:readonly OmpRecord[],keys=schema.identity){
    if(!keys)return false
    const seen=new Set<string>()
    let duplicate=false
    for(const record of records){
      const identity=keys.map(key=>record.fields.find(field=>field.name===key)?.value.trim())
      if(identity.some(value=>!value||value==='Unknown'))continue
      const key=JSON.stringify(identity)
      if(seen.has(key)){this.issue('duplicate-record',record.span,schema.tag);duplicate=true}
      seen.add(key)
    }
    return duplicate
  }
  private validate():ParsedOmpResponse['uncertainty'] {
    const contract=this.contract
    const footer=contract.trackers.filter(id=>id!=='obs-T01')
    const wrappers=this.elements.filter(node=>node.kind==='nexus')
    const worlds=this.elements.filter((node):node is OmpPanel=>node.kind==='tracker'&&node.schema.id==='obs-T01')
    const span={start:this.offset,end:this.offset}
    const opening=worlds.filter(node=>node.schema.placement==='opening')
    const closing=worlds.filter(node=>node.schema.placement==='closing')
    for(const duplicate of [...wrappers.slice(1),...opening.slice(1),...closing.slice(1)])
      this.issue('duplicate-wrapper',duplicate.span)
    for(const node of opening){
      if(contract.opening==='off')this.issue('disabled-category',node.span,node.schema.tag)
      if(node.span.start!==this.firstContent||(contract.mode==='continue'&&node.span.start>=(contract.prefixLength??0)))
        this.issue('world-placement',node.span,node.schema.tag)
    }
    for(const node of closing){
      if(contract.worldEnd==='off')this.issue('disabled-category',node.span,node.schema.tag)
      if(node.span.end<this.lastContent||wrappers.some(wrapper=>wrapper.span.start>node.span.start))
        this.issue('world-placement',node.span,node.schema.tag)
    }
    let seenStructure=wrappers.length+worlds.length>0||this.stack.length>0
    for(const node of this.elements) {
      if(node.kind==='tracker'&&node.schema.placement==='nexus'&&!footer.includes(node.schema.id))
        this.issue('disabled-category',node.span,node.schema.tag)
      if(node.kind!=='diegetic')continue
      seenStructure=true
      if(!contract.diegetic.includes(node.schema.id))this.issue('disabled-interface',node.span,node.schema.tag)
    }
    if(!footer.length)for(const wrapper of wrappers)this.issue('unexpected-nexus',wrapper.span)
    for(const wrapper of wrappers){
      const categories=new Map<string,Extract<OmpElement,{kind:'tracker'|'diegetic'}>[]>()
      let previous=-1
      for(const node of wrapper.elements){
        if(node.kind!=='tracker'||node.schema.placement!=='nexus')continue
        const {id,tag}=node.schema,order=trackerOrder.get(id)??-1
        if(!footer.includes(id))this.issue('disabled-category',node.span,tag)
        if(order<previous)this.issue('tracker-order',node.span,tag)
        previous=Math.max(previous,order)
        const items=categories.get(id)??[]
        items.push(node);categories.set(id,items)
      }
      for(const [id,items] of categories){
        if(id==='obs-T02'||items.some(item=>item.empty)){
          for(const item of items.slice(1))this.issue('duplicate-singleton',item.span,item.schema.tag)
        }
        this.duplicates(items[0]!.schema,items.flatMap(item=>item.records))
      }
      if(contract.sequence)for(const id of footer)if(!categories.has(id))
        this.issue('missing-category',wrapper.span,id,undefined,true)
    }
    if(!contract.sequence)return null
    if(!seenStructure&&(footer.length||contract.opening==='required')){
      // Source permits pure OOC. Plain prose cannot settle the applicable branch.
      return 'roleplay-or-ooc'
    }
    if(contract.opening==='required'&&!opening.length&&!this.stack.some(frame=>frame.tag==='obs_world'))
      this.issue('missing-opening',span,'obs_world')
    if(footer.length&&!wrappers.length&&!this.stack.some(frame=>frame.tag==='obs_nexus'))
      this.issue('missing-nexus',span,'obs_nexus',undefined,true)
    if(contract.worldEnd==='required'&&!closing.length&&!this.stack.some(frame=>frame.tag==='obs_world_end'))
      this.issue('missing-world-end',span,'obs_world_end',undefined,true)
    if(contract.worldEnd==='adaptive'&&!closing.length&&seenStructure)return 'adaptive-world'
    return null
  }
}

export function parseOmp(text:string,contract:OmpContract,limits=ompLimits){
  const parser=new OmpStream(contract,limits)
  parser.append(text)
  return parser.finish()
}

// A provider sometimes emits several complete Continuity records inside one wrapper.
// Preserve each field value, and decline ambiguous or unrelated damage.
export function rewrapNexusContinuity(text:string,contract:OmpContract):string|undefined {
  const parsed=parseOmp(text,contract)
  if(parsed.structure!=='invalid'||parsed.diagnostics.length===0)return
  const wrappers=[...text.matchAll(/^<obs_nexus>\r?\n[\s\S]*?^<\/obs_nexus>(?=\r?$)/gmu)]
  if(wrappers.length!==1)return
  const [wrapper]=wrappers
  function validated(candidate:string){
    const repaired=parseOmp(candidate,contract)
    const nexus=repaired.elements.find(node=>node.kind==='nexus')
    if(repaired.structure!=='valid'||!nexus)return
    const facts=nexus.elements.flatMap(node=>node.kind==='tracker'&&node.schema.id==='obs-T13'?
      node.records.flatMap(record=>record.fields.filter(field=>field.name==='Fact').map(field=>field.value.trim())):[])
    // A repeated fact has no unambiguous single record to keep, even when its fields are well formed.
    if(new Set(facts).size===facts.length)return candidate
  }
  const extra=[...wrapper![0].matchAll(/^<obs_memory>\r?\n(?=<obs_memory>\r?$)/gmu)]
  if(extra.length===1&&parsed.diagnostics.some(issue=>issue.tag==='obs_memory'&&issue.code==='unexpected-nesting')){
    const marker=extra[0]!,offset=wrapper!.index+marker.index
    const candidate=text.slice(0,offset)+text.slice(offset+marker[0].length)
    return validated(candidate)
  }
  if(parsed.diagnostics.some(issue=>issue.tag!=='obs_memory'||issue.code!=='unexpected-field'))return
  const nexus=parsed.elements.find(node=>node.kind==='nexus')
  if(nexus?.kind!=='nexus')return
  const blocks=nexus.elements.filter(node=>node.kind==='tracker'&&node.schema.id==='obs-T13'&&node.invalid)
  if(!blocks.length)return
  let repaired=text
  for(const {span} of blocks.reverse()){
    const fragment=text.slice(span.start,span.end)
    const frame=/^<obs_memory>(\r?\n)([\s\S]*?)\r?\n<\/obs_memory>(\r?\n|$)/u.exec(fragment)
    if(!frame||frame[0]!==fragment)return
    const [,line,body,ending]=frame
    const records=body!.split(/\r?\n(?:[ \t]*\r?\n)*(?=Fact: )/u)
    if(records.length<2||records.some(record=>!/^Fact: [^\r\n]+\r?\nSource: [^\r\n]+\r?\nRelevance: [^\r\n]+$/u.test(record)))return
    const wrapped=records.map(record=>`<obs_memory>${line}${record}${line}</obs_memory>`).join(line)
    repaired=repaired.slice(0,span.start)+wrapped+ending+repaired.slice(span.end)
  }
  return validated(repaired)
}

export type NexusRecoveryPlan=Readonly<{offset:number;addClosing:boolean;category?:string}>

export function missingNexusPlan(text:string,contract:OmpContract):NexusRecoveryPlan|undefined {
  if(!contract.sequence||!contract.trackers.some(id=>id!=='obs-T01'))return
  const parsed=parseOmp(text,contract)
  if(parsed.structure!=='incomplete'||
    !parsed.elements.some(node=>node.kind==='prose'&&text.slice(node.span.start,node.span.end).trim()))return
  const defects=parsed.diagnostics.filter(issue=>issue.code!=='incomplete-output')
  const missing=defects[0]
  if(defects.length===1&&missing?.code==='missing-category'&&missing.tag){
    const category=missing.tag,order=trackerOrder.get(category)
    const nexus=parsed.elements.find(node=>node.kind==='nexus')
    if(order===undefined||!contract.trackers.includes(category)||nexus?.kind!=='nexus'||nexus.invalid)return
    const next=nexus.elements.find(node=>node.kind==='tracker'&&(trackerOrder.get(node.schema.id)??-1)>order)
    const close=/<\/obs_nexus>[ \t]*(?:\r?\n)?$/u.exec(text.slice(nexus.span.start,nexus.span.end))
    if(!close)return
    return {offset:next?.span.start??nexus.span.start+close.index,addClosing:false,category}
  }
  if(!defects.some(issue=>issue.code==='missing-nexus')||defects.some(issue=>!['missing-nexus','missing-world-end'].includes(issue.code)))return
  const closing=parsed.elements.find(node=>node.kind==='tracker'&&node.schema.placement==='closing')
  return {offset:closing?.span.start??text.length,addClosing:contract.worldEnd==='required'&&!closing}
}

export function completeMissingNexus(original:string,supplied:string,contract:OmpContract):string|undefined {
  return recoverMissingNexus(original,supplied,contract)?.text
}

export function recoverMissingNexus(original:string,supplied:string,contract:OmpContract){
  const repair=missingNexusPlan(original,contract)
  if(!repair)return
  const patchContract:OmpContract={...contract,...(repair.category?{trackers:[repair.category]}:{}),
    mode:'fresh',opening:'off',diegetic:[],worldEnd:repair.addClosing?'required':'off'}
  const trimmed=supplied.trim(),rewrapped=rewrapNexusContinuity(trimmed,patchContract)
  const text=rewrapped??trimmed
  const parsed=parseOmp(text,patchContract)
  const nexus=parsed.elements.find(node=>node.kind==='nexus')
  if(parsed.structure!=='valid'||!nexus||parsed.elements.some(node=>
    node.kind!=='nexus'&&(node.kind!=='prose'||!!text.slice(node.span.start,node.span.end).trim())&&
    !(repair.addClosing&&node.kind==='tracker'&&node.schema.placement==='closing')))return
  const addition=repair.category?text.slice(nexus.span.start,nexus.span.end).replace(/^<obs_nexus>[ \t]*\r?\n|<\/obs_nexus>[ \t]*(?:\r?\n)?$/gu,'').trimEnd():text
  const before=original.slice(0,repair.offset),after=original.slice(repair.offset)
  const line=original.includes('\r\n')?'\r\n':'\n'
  const joined=before+(before.endsWith('\n')?'':line)+addition+(after?line:'')+after
  return parseOmp(joined,contract).structure==='valid'?{text:joined,rewrapped:rewrapped!==undefined}:undefined
}

export type NexusEvidence='not-required'|'absent'|'missing-required'|'unrecognized'|'malformed'|'recognized'|'interrupted-before-nexus'
export function nexusEvidence(text:string,contract:OmpContract,parsed:ParsedOmpResponse,complete=true):NexusEvidence{
  const wrapper=parsed.elements.find(node=>node.kind==='nexus')
  if(wrapper)return wrapper.invalid||parsed.diagnostics.some(issue=>issue.span.start>=wrapper.span.start&&
    issue.span.start<wrapper.span.end)?'malformed':'recognized'
  if(/<\/?obs_nexus\b/u.test(text))return 'malformed'
  if(/<\/?obs[-_]nexus\b/iu.test(text))return 'unrecognized'
  if(!contract.trackers.some(id=>id!=='obs-T01'))return 'not-required'
  if(!complete)return 'interrupted-before-nexus'
  return parsed.diagnostics.some(issue=>issue.code==='missing-nexus')?'missing-required':'absent'
}

export type OmpContinuation='interrupted-narrative'|'partial-field'|'partial-tag'|'open-record'|'open-nexus'|
  'missing-footer'|'structurally-complete'|'ambiguous'
export function classifyOmpContinuation(text:string,contract:OmpContract):OmpContinuation {
  const parsed=parseOmp(text,contract)
  if(parsed.structure==='invalid')return 'ambiguous'
  const has=(code:string)=>parsed.diagnostics.some(issue=>issue.code===code)
  if(has('partial-tag'))return 'partial-tag'
  if(has('partial-field'))return 'partial-field'
  const open=parsed.diagnostics.filter(issue=>issue.code==='missing-close').at(-1)?.tag
  if(open&&open!=='obs_nexus'){
    const field=text.slice(text.lastIndexOf('\n')+1)
    return fieldLine.test(field)?'partial-field':'open-record'
  }
  if(open)return 'open-nexus'
  if(has('missing-nexus')||has('missing-world-end')||has('missing-category'))return 'missing-footer'
  if(parsed.elements.some(node=>node.kind==='nexus'||node.kind==='tracker'&&node.schema.placement==='closing'))
    return 'structurally-complete'
  if(parsed.structure==='incomplete')return 'ambiguous'
  return /[.!?…]["'”’»)]*$/u.test(text.trimEnd())?'ambiguous':'interrupted-narrative'
}
