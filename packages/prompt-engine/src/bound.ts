import {budgetOptionalModule,classifyOmpContinuation,fallback,ompTrackers,type BudgetConfig,type BudgetLedger,type Message,type Mode,type NexusRecoveryPlan,type OmpContract,type OmpContinuation,type PresetBinding,type PresetRevision,type PresetTrigger,type TokenEstimator,type NarrativePreferenceProfile} from '@tavern/core'
import {resolvePresetPlan} from './preset-plan.ts'
import {macroRuntime,type MacroEvent,type MacroIdentity} from './macros.ts'
import {ompContract,sameOmpShape} from './omp-contract.ts'
import {allocateBudget,historyBudgetUnits,type BudgetUnit} from './budget.ts'

export const contextSlots=['worldInfoBefore','personaDescription','charDescription','charPersonality','scenario',
  'worldInfoAfter','dialogueExamples','chatHistory'] as const
export type ContextSlot=(typeof contextSlots)[number]
export type ContextProjection={readonly state:'available'|'empty'|'unavailable';readonly messages:readonly Message[]}
export type BoundDiagnostic={code:string;severity:'blocked'|'limited';module?:string}
export type BoundTrace={
  id:string;reason:string;cost:number;position:number|null;depth:number|null
  module?:string;definitionIndex?:number;sourceIndex?:number;source?:string;sourceRole?:Message['role']|null;effectiveRole?:Message['role']|null
  rawTokens?:number;expandedTokens?:number;evaluationIndex?:number;
  name?:string;category?:string;enabled?:boolean;selected?:boolean
  placement?:'relative'|'depth';injectionOrder?:number;boundary?:number;positions?:number[];rule?:string;forbidOverrides?:boolean
}
export type BoundResult={
  messages:Message[];trace:BoundTrace[];mode:Mode;trigger:PresetTrigger;status:'compiled'|'blocked'
  budget:{input:number;output:number;margin:number;contextLimit:number;counter:string}
  diagnostics:BoundDiagnostic[];preferences:NarrativePreferenceProfile;macroEvents:MacroEvent[];contracts:string[]
  rawTemplateTokens:number;expandedTemplateTokens:number;continueSeparator:string
  omp?:OmpContract;ompContinuation?:OmpContinuation
  ledger:BudgetLedger;projectedRoles:string[]
  projection?:ReturnType<typeof allocateBudget>['projection']
}
type Request={
  readonly revision:PresetRevision;readonly binding:PresetBinding;readonly mode:Mode;readonly group?:boolean
  readonly markers:Readonly<Record<ContextSlot,ContextProjection>>;readonly prefix:string
  readonly estimator?:TokenEstimator;readonly contextLimit:number;readonly output:number;readonly margin:number
  readonly inputCeiling?:number;readonly maxOutput?:number;readonly identity?:MacroIdentity
  readonly prefixContract?:OmpContract
  readonly trackerRepair?:NexusRecoveryPlan
  readonly historyIds?:readonly string[];readonly budgetConfig?:BudgetConfig
}

/** Shared macro materialization and placement for the two preset activation strategies. */
export function compileBound(request:Request):BoundResult {
  const {revision,binding,mode,group,markers,prefix,contextLimit,output,margin}=request
  const activation=resolvePresetPlan(revision,binding,mode,group)
  const definitions=new Map(revision.modules.map((module,index)=>[module.id,{module,index}]))
  const trace:BoundTrace[]=activation.trace.map(item=>{
    const {module,index}=definitions.get(item.module)!
    return {id:item.module,module:item.module,reason:item.reason,cost:0,sourceIndex:item.index,definitionIndex:index,position:null,
      name:module.name,category:module.category,enabled:item.reason!=='disabled',selected:item.reason==='included',
      depth:module.placement?.position==='depth'?module.placement.depth:null,placement:module.placement?.position??'relative',
      source:module.marker?.slot??(module.kind==='separator'?'separator':'preset-template'),
      sourceRole:module.role??null,effectiveRole:null,injectionOrder:module.placement?.order??100,
      ...(module.forbidOverrides===undefined?{}:{forbidOverrides:module.forbidOverrides}),...(item.rule?{rule:item.rule}:{})}
  })
  const byId=new Map(trace.map(line=>[line.id,line]))
  const counter=request.estimator??fallback
  const diagnostics:BoundDiagnostic[]=[]
  const report=(code:string,severity:BoundDiagnostic['severity'],module?:string)=>{
    diagnostics.push({code,severity,...(module?{module}:{})})
  }
  function reject(line:BoundTrace,code:string){
    line.reason=code
    report(code,'blocked',line.module??line.id)
  }
  const scripts=revision.source.extensions
  if(scripts&&typeof scripts==='object'&&!Array.isArray(scripts)&&Array.isArray(scripts.regex_scripts)&&
    scripts.regex_scripts.some(script=>script&&typeof script==='object'&&!Array.isArray(script)&&
      script.disabled!==true&&(script.promptOnly===true||script.markdownOnly!==true))){
    report('unsupported-prompt-regex','blocked')
  }
  const runtime=macroRuntime(request.identity)
  let evaluated=0
  function expand(line:BoundTrace,template:string,identityOnly=false){
    line.rawTokens=counter.output(template)
    line.evaluationIndex=++evaluated
    try{
      const expanded=runtime.expand(line.id,template,identityOnly)
      line.expandedTokens=counter.output(expanded.text)
      if(expanded.operations&&!expanded.text.trim())line.reason='macro-only'
      return expanded.text
    }catch(error){
      reject(line,error instanceof Error?error.message:'malformed-macro')
      return null
    }
  }
  function modeText(key:'continue_nudge_prompt'|'impersonation_prompt'){
    const template=revision.source[key]
    if(template===undefined||template==='')return undefined
    const line:BoundTrace={id:'protocol/'+key,reason:'included',source:key,cost:0,position:null,depth:null,
      sourceRole:'system',effectiveRole:'system'}
    trace.push(line)
    if(typeof template!=='string'){reject(line,'unsupported-mode-control');return undefined}
    const content=expand(line,template,true)
    if(!content?.trim()){
      if(content!==null&&line.reason==='included')line.reason='empty'
      return undefined
    }
    return {line,content}
  }
  const impersonation=mode==='impersonate'?modeText('impersonation_prompt'):undefined
  const postfix=mode==='continue'?revision.source.continue_postfix:undefined
  if((mode==='continue'&&revision.source.continue_prefill!==undefined&&revision.source.continue_prefill!==false)||
    hasPrefill(mode==='impersonate'?revision.source.assistant_impersonation:revision.source.assistant_prefill)){
    report('unsupported-provider-prefill','blocked')
  }
  if(postfix!==undefined&&(typeof postfix!=='string'||!['',' ','\n','\n\n'].includes(postfix))){
    report('unsupported-continue-postfix','blocked')
  }
  if(mode==='continue'&&!prefix)report('missing-continue-prefix','blocked')
  const omp=ompContract(revision,activation,mode,prefix,request.prefixContract)
  const nativeContinuation=mode==='continue'&&binding.strategy==='native'&&omp?.sequence
  const ompContinuation=nativeContinuation&&prefix?classifyOmpContinuation(prefix,omp):undefined
  if(nativeContinuation&&request.prefixContract&&!sameOmpShape(request.prefixContract,omp))
    report('omp-continuation-contract-changed','blocked')
  if(ompContinuation==='structurally-complete')report('omp-continuation-complete','blocked')
  if(ompContinuation==='ambiguous')report('omp-continuation-ambiguous','blocked')
  const continueSeparator=!nativeContinuation&&mode==='continue'&&prefix&&!prefix.endsWith(' ')&&typeof postfix==='string'&&
    [' ','\n','\n\n'].includes(postfix)?postfix:''
  const wirePrefix=prefix+continueSeparator
  const activeOutputs=new Map(activation.outputs.map(item=>[item.module,item.stage]))
  const relative:{line:BoundTrace;messages:readonly Message[]}[]=[]
  const depth:{line:BoundTrace;message:Message;boundary:number;order:number;index:number}[]=[]
  const history=markers.chatHistory.messages
  const n=history.length+Number(!!prefix)
  const consumed=new Set<ContextSlot>()
  let anchor:BoundTrace|undefined
  for(const module of activation.ordered){
    const line=byId.get(module.id)!
    const placement=module.placement?.position??'relative'
    line.sourceRole=module.role??null
    line.effectiveRole=module.kind==='marker'?null:module.role??'system'
    line.placement=placement
    line.injectionOrder=module.placement?.order??100
    if(module.forbidOverrides!==undefined)line.forbidOverrides=module.forbidOverrides
    if(placement==='depth'){
      line.depth=module.placement?.depth??0
      line.boundary=Math.max(0,n-line.depth)
    }
    // Compatibility preserves source selection. Unsafe protocol combinations cannot dispatch.
    const stage=activeOutputs.get(module.id)
    if((mode==='impersonate'&&(module.tracker||module.diegetic||stage))||
      (mode==='continue'&&stage==='fresh')||(mode!=='continue'&&stage==='continuation')){
      reject(line,'unsupported-output-mode')
      continue
    }
    const template=module.template??''
    if(module.kind==='marker'){
      const slot=contextSlots.find(value=>value===module.marker?.slot)
      line.source=slot??'unknown-marker'
      if(!slot){reject(line,'unknown-context-marker');continue}
      if(consumed.has(slot)){reject(line,'duplicate-context-marker');continue}
      consumed.add(slot)
      if(placement==='depth'||template.trim()){reject(line,'unsupported-marker-placement');continue}
      if(slot==='chatHistory'){anchor=line;relative.push({line,messages:[]});continue}
      if(mode==='impersonate'&&slot!=='personaDescription'){line.reason='impersonate-context';continue}
      const projection=markers[slot]
      if(projection.state!=='available'){line.reason=projection.state;continue}
      if(projection.messages.length===1)line.effectiveRole=projection.messages[0]!.role
      relative.push({line,messages:projection.messages})
    }else{
      line.source='preset-template'
      if(!template.trim()){line.reason='empty';continue}
      const content=expand(line,template)
      if(!content?.trim())continue
      const message={role:module.role??'system',content} as const
      if(placement==='relative')relative.push({line,messages:[message]})
      else {
        if(line.depth!>n)line.reason='clamped'
        depth.push({line,message,boundary:line.boundary!,order:line.injectionOrder,index:line.sourceIndex!})
      }
    }
  }
  if(!anchor){
    anchor={id:'context/chatHistory',reason:'implicit-history',source:'chatHistory',cost:0,position:null,depth:null,placement:'relative'}
    trace.push(anchor);relative.push({line:anchor,messages:[]})
  }
  const nudge=mode==='continue'&&prefix&&!request.trackerRepair&&revision.source.continue_prefill!==true?modeText('continue_nudge_prompt'):undefined
  const missingTracker=ompTrackers.find(schema=>schema.id===request.trackerRepair?.category)
  const modeControl=request.trackerRepair?
    'The accepted narrative is locked. '+(missingTracker?
      'Return an <obs_nexus> block containing only the missing '+missingTracker.id+' <'+missingTracker.tag+'> records. Do not return any existing category.':
      'Return only the missing <obs_nexus> block with the required enabled categories in order.')+
    ' Use the recorded scene as evidence and use the supported Unknown or None form when warranted. Do not invent facts.'+
    ' Wrap each Continuity record separately. Do not repeat or extend the narrative, add commentary, or emit an opening World State.'+
    (request.trackerRepair.addClosing?' After the Nexus, include the required closing World State.':' Return no closing World State.'):
    mode==='continue'&&!nudge&&!activation.outputs.some(item=>item.stage==='continuation')?
    'Continue the final reply without repeating it.':mode==='impersonate'&&!impersonation&&!activation.ordered.some(module=>module.id==='obs-X01')?
      'Draft only the next message in the user persona’s voice.':null
  // A depth boundary is measured in original turns plus the locked prefix. Injections never shift its index.
  depth.sort((a,b)=>a.boundary-b.boundary||a.order-b.order||a.index-b.index)
  if(binding.strategy==='compatibility'&&depth.some((item,index)=>index>0&&depth[index-1]?.boundary===item.boundary)){
    report('compatibility-depth-ties','limited')
  }
  const messages:Message[]=[]
  const units:BudgetUnit[]=[]
  const historyUnits=historyBudgetUnits(history,request.historyIds??[])
  function unit(line:BoundTrace):BudgetUnit{
    const module=line.module?definitions.get(line.module)?.module:undefined
    const slot=line.source
    if(line.id==='locked-prefix')return {id:line.id,category:'history',locked:true}
    if(activeOutputs.has(line.id)||module?.tracker||module?.diegetic||module?.category==='generation-mode'||line.id.startsWith('protocol/'))
      return {id:line.id,category:'protocol'}
    if(slot==='personaDescription')return {id:line.id,category:'persona'}
    if(slot==='worldInfoBefore'||slot==='worldInfoAfter')return {id:line.id,category:'lorebook',optional:'lorebook'}
    if(slot==='dialogueExamples')return {id:line.id,category:'character',optional:'examples'}
    if(slot==='charDescription'||slot==='charPersonality'||slot==='scenario')return {id:line.id,category:'character'}
    const eligible=module?.budgetOptional===true&&budgetOptionalModule(revision,module)
    return {id:line.id,category:'modules',...(eligible?{optional:'optional-modules'}:{})}
  }
  function emit(line:BoundTrace,value:Message,budgetUnit=unit(line)){
    line.position??=messages.length
    ;(line.positions??=[]).push(messages.length)
    line.cost+=counter.message(value)
    messages.push(value)
    units.push({...budgetUnit,trace:line.id})
  }
  function emitPrefix(){
    const line:BoundTrace={id:'locked-prefix',reason:'included',source:'continue-prefix',cost:0,position:null,depth:null,
      sourceRole:'assistant',effectiveRole:'assistant'}
    trace.push(line);emit(line,{role:'assistant',content:wirePrefix})
  }
  for(const block of relative){
    if(block.line!==anchor){for(const message of block.messages)emit(block.line,message);continue}
    let next=0
    for(let index=0;index<=n;index++){
      while(depth[next]?.boundary===index){const entry=depth[next++]!;emit(entry.line,entry.message)}
      if(index<history.length)emit(anchor,history[index]!,historyUnits[index]!)
      else if(index===history.length&&prefix&&!nudge)emitPrefix()
    }
    if(!n&&anchor.reason==='included')anchor.reason=markers.chatHistory.state
  }
  if(nudge){emitPrefix();emit(nudge.line,{role:'system',content:nudge.content})}
  if(impersonation)emit(impersonation.line,{role:'system',content:impersonation.content})
  if(modeControl){
    const line:BoundTrace={id:'context/mode-control',reason:'included',source:'mode-control',cost:0,position:null,depth:null,
      sourceRole:'system',effectiveRole:'system'}
    trace.push(line);emit(line,{role:'system',content:modeControl})
  }
  const budget=allocateBudget(messages,units,counter,request,mode,request.budgetConfig)
  const input=budget.ledger.input
  for(const code of budget.diagnostics)report(code,'blocked')
  budget.ledger.excluded=trace.filter(line=>line.position===null&&line.reason!=='included')
    .map(line=>({id:line.id,reason:line.reason,cost:line.expandedTokens??0}))
  if(budget.ledger.removed.length||budget.ledger.transformations.length)for(const line of trace){
    if(!line.positions)continue
    const positions=[...new Set(line.positions.flatMap(position=>budget.positions.get(position)??[]))]
    line.position=positions[0]??null
    line.positions=positions
    if(!positions.length)line.reason='budget'
  }
  if(!budget.messages.length)report('empty-prompt','blocked')
  if(messages.length>2048||budget.messages.some(message=>message.content.length>32000))report('message-limit','blocked')
  if(![contextLimit,output,margin].every(value=>Number.isSafeInteger(value)&&value>=0)||output<1||
    budget.ledger.overflow)report('context-overflow','blocked')
  const blocked=diagnostics.some(item=>item.severity==='blocked')
  if(blocked)for(const line of trace){line.position=null;delete line.positions}
  return {messages:blocked?[]:budget.messages,trace,mode,trigger:activation.trigger,status:blocked?'blocked':'compiled',
    ledger:budget.ledger,projectedRoles:blocked?[]:budget.roles,
    ...(blocked?{}:{projection:budget.projection}),
    budget:{input,output,margin,contextLimit,counter:counter.id},diagnostics,preferences:activation.preferences,
    macroEvents:runtime.events,contracts:[...activation.outputs.map(item=>item.module),
      ...activation.ordered.filter(item=>item.id==='obs-X01'||item.id==='obs-X02').map(item=>item.id),
      ...(nudge?[nudge.line.id]:[]),...(impersonation?[impersonation.line.id]:[])],
    rawTemplateTokens:trace.reduce((sum,line)=>sum+(line.rawTokens??0),0),
    expandedTemplateTokens:trace.reduce((sum,line)=>sum+(line.expandedTokens??0),0),continueSeparator,
    ...(omp?{omp}:{}),...(ompContinuation?{ompContinuation}:{})}
}
function hasPrefill(value:unknown){return value!==undefined&&value!==''}
