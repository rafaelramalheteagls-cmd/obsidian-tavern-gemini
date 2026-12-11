import {randomUUID} from 'node:crypto'
import type {AttemptChoice,AttemptInspection,ComparisonRequest,ComparisonResult,Inspection,InspectionDifference,InspectionOptions,InspectorContext} from '@tavern/contracts'
import {ensure,matches,parseOmp,type Attempt,type SessionConfiguration,type State} from '@tavern/core'
import {resolvePresetPlan,strictBudget} from '@tavern/prompt-engine'
import {Narrative,hash} from './index.ts'
import {historicalOmp} from './omp-history.ts'
import {inspectArtifact,type InspectionTarget} from './inspection-artifact.ts'
import {prepareGeneration} from './prepare-generation.ts'
import type {PlanSettings} from './bound-planner.ts'
import type {ModelLibrary} from './models.ts'

const comparisonErrors=new Set(['stale','assistant-required','invalid-preset-binding','context-overflow','invalid-budget',
  'unknown-model-profile','model-profile-required','invalid-request'])
type Choice=ComparisonRequest['left']

function changed(left:Map<string,string>,right:Map<string,string>){
  return [...new Set([...left.keys(),...right.keys()])].sort().flatMap(id=>{
    const a=left.get(id)??null,b=right.get(id)??null
    return a===b?[]:[{id,left:a,right:b}]
  })
}
function messageArray(plan:Inspection|undefined,canonical:boolean){
  return (canonical?plan?.pro?.canonical:undefined)??plan?.messages??[]
}
function mapMessages(plan:Inspection|undefined,canonical:boolean){
  const repeats=new Map<string,number>()
  const sources=canonical?plan?.pro?.canonicalSources:plan?.pro?.projectedSources
  return new Map(messageArray(plan,canonical).map(({role,content},index)=>{
    const mapped=sources?.[index]
    const stable=mapped?.length?mapped.map(item=>item.id).join(' + '):'position/'+(index+1)
    const count=(repeats.get(stable)??0)+1
    repeats.set(stable,count)
    return [stable+' #'+count,{index,message:{role:canonical?role:plan?.pro?.request?.roles[index]??role,content}}] as const
  }))
}
function excerpts(message:{role:string;content:string}){
  return {...message,content:message.content.length>400?message.content.slice(0,399)+'…':message.content}
}
function difference(left:Inspection|undefined,right:Inspection|undefined,canonical=false){
  // Missing or blocked requests carry no original message sequence to compare.
  if(!left?.messages.length||!right?.messages.length)return {messages:[],messageChanges:0}
  const a=mapMessages(left,canonical),b=mapMessages(right,canonical)
  const messages=[...new Set([...a.keys(),...b.keys()])].flatMap((identity):InspectionDifference[]=>{
    const previous=a.get(identity),next=b.get(identity)
    if(!previous)return [{state:'added',identity,next:excerpts(next!.message),to:next!.index}]
    if(!next)return [{state:'removed',identity,previous:excerpts(previous.message),from:previous.index}]
    const same=previous.message.role===next.message.role&&previous.message.content===next.message.content
    if(same&&previous.index===next.index)return []
    return [{state:same?'moved':'modified',identity,previous:excerpts(previous.message),next:excerpts(next.message),from:previous.index,to:next.index}]
  })
  return {messages:messages.slice(0,200),messageChanges:messages.length}
}
export function compareInspections(left:Inspection|undefined,right:Inspection|undefined,
  modes:ComparisonRequest['left']['mode'][],failures:string[]=[]):ComparisonResult{
  const side=(plan:Inspection|undefined,index:number):ComparisonResult['left']=>({
    mode:modes[index]??'normal',status:plan?.status??(plan?'compiled':'blocked'),input:plan?.budget.input??null,
    count:plan?.messages.length??0,canonicalCount:messageArray(plan,true).length,digest:plan?.digest??null,
    selected:plan?.trace.filter(row=>row.selected).length??0,macroCount:plan?.macroEvents?.length??0,
    budget:plan?.budget??null,omp:plan?.pro?.omp??null,
    diagnostics:plan?.diagnostics??(failures[index]?[{code:failures[index]!,severity:'blocked'}]:[])
  })
  const activation=(plan:Inspection|undefined)=>new Map((plan?.trace??[]).map(row=>[row.id,row.reason]))
  const contextTypes=new Set(['history','lorebook','persona','character','state'])
  const selection=(plan:Inspection|undefined)=>new Map([
    ...(plan?.pro?.canonicalSources??[]).flat().filter(row=>contextTypes.has(row.category)).map(row=>[row.id,'included'] as const),
    ...(plan?.ledger?.removed??[]).map(row=>[row.id,row.reason] as const)
  ])
  const parameters=(plan:Inspection|undefined)=>new Map(Object.entries(plan?.pro?.request?.parameters??plan?.effectiveModel?.settings??{})
    .map(([key,value])=>[key,JSON.stringify(value)]))
  const macros=(plan:Inspection|undefined)=>new Map((plan?.macroEvents??[]).map(event=>
    [event.module+' @ '+event.offset+' #'+event.sequence,[event.type,event.effect,event.variable].filter(Boolean).join(' · ')]))
  const leftSide=side(left,0),rightSide=side(right,1)
  const issues=(value:ComparisonResult['left'])=>new Map(value.diagnostics.map(item=>
    [item.code+(item.module?' / '+item.module:''),item.severity]))
  const canonical=difference(left,right,true)
  return {left:leftSide,right:rightSide,...difference(left,right),canonicalMessages:canonical.messages,canonicalChanges:canonical.messageChanges,
    activation:changed(activation(left),activation(right)),context:changed(selection(left),selection(right)),
    parameters:changed(parameters(left),parameters(right)),diagnostics:changed(issues(leftSide),issues(rightSide)),macros:changed(macros(left),macros(right))}
}

export function compareCompilation(app:Narrative,owner:string,input:ComparisonRequest,settings:PlanSettings,target:InspectionTarget,key=randomUUID()){
  const original=app.repo.read()
  const branch=original.branches[input.branch]
  const session=branch&&original.sessions[branch.story]
  ensure(branch&&session&&matches(branch,{branch:input.branch,head:input.head,epoch:input.epoch})&&
    (!input.configuration||input.configuration===session.configuration),'stale')
  const presets=app.repo.readPresets?.()
  const library=app.repo.readLibrary?.(),personas=app.repo.readPersonas?.()
  const failures:string[]=[]
  function compile(choice:Choice,index:number){
    try{
      const state=structuredClone(original)
      const config=state.sessionConfigurations[session!.configuration]!
      const active=config.preset
      if(choice.preset||choice.strategy){
        const preference=choice.preset??(active?{id:active.preset,revision:active.revision}:undefined)
        const revision=preference&&presets?.presetRevisions[preference.revision]
        ensure(preference&&revision?.preset===preference.id,'invalid-preset-binding')
        const requested=choice.preset?.order??active?.order
        if(choice.preset?.order)ensure(revision.orders.some(order=>order.id===choice.preset!.order),'invalid-preset-binding')
        const order=revision.orders.find(value=>value.id===requested)??revision.orders[0]!
        config.preset={preset:revision.preset,revision:revision.id,order:order.id,strategy:choice.strategy??active?.strategy??'native'}
      }
      if(choice.model)config.model={...config.model,profile:choice.model}
      const adjusted={...settings,resolve:(context:ReturnType<Narrative['context']>)=>{
        const effective=settings.resolve?.(context)??settings
        if(!choice.budget)return effective
        const budget=effective.budgetConfig??strictBudget
        const policy={...budget.policy,kind:choice.budget,priorities:budget.policy.priorities.length?budget.policy.priorities:
          ['history','lorebook','examples','optional-modules'] as typeof budget.policy.priorities}
        const model=effective.effective
        return {...effective,budgetConfig:{...budget,policy},...(model?{effective:{...model,budget:policy}}:{})}
      }}
      const scratch=new Narrative({read:()=>state,write:mutate=>mutate(state),
        ...(presets?{readPresets:()=>presets}:{}),...(library?{readLibrary:()=>library}:{}),
        ...(personas?{readPersonas:()=>personas}:{}),close(){}},()=>0)
      const mode=choice.mode??'normal'
      const prepared=prepareGeneration(scratch,owner,{key,guard:branch!,configuration:config.id,mode,text:mode==='normal'?input.text:''},
        adjusted,target.connection?.id)
      return inspectArtifact(prepared.inspection,prepared.context,prepared.settings,target,'op-'+key)
    }catch(error){
      const code=error instanceof Error?error.message:'invalid-request'
      failures[index]=comparisonErrors.has(code)?code:'invalid-request'
      return undefined
    }
  }
  const left=compile(input.left,0),right=compile(input.right,1)
  return compareInspections(left,right,[input.left.mode,input.right.mode],failures)
}

export function comparisonOptions(app:Narrative,models:ModelLibrary|undefined,branch:string):InspectionOptions{
  const view=app.view(branch)
  const revisions=Object.values(app.repo.readPresets?.().presetRevisions??{})
  const modelRows=models?.list().revisions??[]
  const preferred=view.configuration?.preset?.revision
  const chosen=view.configuration?.model?.profile?.revision
  return {presets:revisions.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||b.number-a.number).slice(0,128)
    .map(item=>({id:item.preset,revision:item.id,label:item.name??item.preset,number:item.number,orders:item.orders.map(order=>order.id)})),
    models:modelRows.sort((a,b)=>Number(b.revision===chosen)-Number(a.revision===chosen)||b.number-a.number).slice(0,128)
      .map(item=>({id:item.id,revision:item.revision,label:item.fields.name,number:item.number}))}
}
export function activationInspection(app:Narrative,command:import('@tavern/contracts').Start,settings:PlanSettings,
  target:InspectionTarget):Inspection{
  const state=app.repo.read(),branch=state.branches[command.guard.branch]
  const view=app.view(command.guard.branch),binding=view.configuration?.preset
  ensure(branch&&matches(branch,command.guard)&&(!command.configuration||view.configuration?.id===command.configuration),'stale')
  ensure(binding&&view.preset,'invalid-preset-binding')
  const activation=resolvePresetPlan(view.preset,binding,command.mode)
  const definitions=new Map(view.preset.modules.map(module=>[module.id,module]))
  const trace=activation.trace.map(item=>{
    const module=definitions.get(item.module)!
    return {id:module.id,name:module.name,category:module.category,module:module.id,reason:item.reason,
      ...(item.rule?{rule:item.rule}:{}),sourceIndex:item.index,enabled:item.reason!=='disabled',selected:item.reason==='included',
      cost:0,position:null,depth:module.placement?.depth??null}
  })
  const context:InspectorContext={session:view.story,branch:branch.branch,configuration:view.configuration?.id??null,
    character:view.character?.id??null,persona:view.persona?.revision.id??null,...(view.preset.name?{presetName:view.preset.name}:{}),
    provider:target.connection?.name??'offline',...(target.connection?{providerId:target.connection.id}:{}),
    model:target.connection?.model??target.gateway.capabilities.model}
  return {binding,trace,messages:[],mode:command.mode,trigger:activation.trigger,digest:hash(['activation-only',binding,activation.trace]),
    budget:{input:0,output:settings.output,margin:settings.margin??128,contextLimit:settings.contextLimit,counter:settings.estimator.id},
    dispatchEligible:false,pro:{kind:'activation-only',context}}
}

type CacheEntry={owner:string;transport:NonNullable<AttemptInspection['transport']>;inspection?:Inspection;
  usage?:NonNullable<Inspection['usage']>;visibleResponse?:string;structure?:NonNullable<AttemptInspection['structure']>}
export class InspectorHistory{
  private readonly cache=new Map<string,CacheEntry>()
  record(id:string,entry:CacheEntry){
    const inspection=entry.inspection
    // Preserve bounded local evidence in memory only. Metadata remains available if content is large.
    const {inspection:_content,visibleResponse,...metadata}=entry
    const response=visibleResponse!==undefined?{...metadata,visibleResponse}:metadata
    const combined={...response,inspection}
    this.cache.set(id,inspection&&Buffer.byteLength(JSON.stringify(combined))<=512*1024?combined:response)
    if(this.cache.size>12)this.cache.delete(this.cache.keys().next().value!)
  }
  private belongs(state:State,branch:string,attempt:Attempt){
    if(attempt.branch===branch)return true
    const chat=state.branches[branch]
    const outcome=state.candidates[attempt.id]?.revision
    return !!(outcome&&chat&&state.revisions[outcome]?.story===chat.story)
  }
  private choice(state:State,attempt:Attempt):AttemptChoice{
    return {id:attempt.id,mode:attempt.resumedFrom?'continue':attempt.mode,status:attempt.status,at:attempt.created,
      revision:state.candidates[attempt.id]?.revision??null}
  }
  choices(app:Narrative,branch:string){
    app.view(branch)
    const state=app.repo.read()
    return Object.values(state.attempts).filter(attempt=>this.belongs(state,branch,attempt))
      .sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id)).slice(0,120).map(attempt=>this.choice(state,attempt))
  }
  detail(app:Narrative,branch:string,owner:string,id:string):AttemptInspection{
    app.view(branch)
    const state=app.repo.read(),attempt=state.attempts[id]
    ensure(attempt&&this.belongs(state,branch,attempt),'invalid-request')
    const plan=attempt.compilation,model=attempt.modelPlan
    const config:SessionConfiguration|undefined=attempt.configuration?state.sessionConfigurations[attempt.configuration]:undefined
    const presets=app.repo.readPresets?.()
    const storedRevision=plan?.binding.revision?presets?.presetRevisions[plan.binding.revision]:undefined
    const recorded=this.cache.get(id)
    const retained=recorded?.owner===owner?recorded:undefined
    const context=retained?.inspection?.pro?.context??{
      session:state.branches[attempt.branch]!.story,branch:attempt.branch,configuration:attempt.configuration??null,
      character:plan?.context?.character??config?.characterRevision??null,persona:plan?.context?.persona??config?.persona?.revision??null,
      ...(storedRevision?.name?{presetName:storedRevision.name}:{}),provider:attempt.profile,
      model:String(model?.effective.settings.model??plan?.effectiveSettings.model??'')
    }
    const omp=historicalOmp(attempt,presets)
    const choice=this.choice(state,attempt)
    const response=choice.revision?state.revisions[choice.revision]?.text:undefined
    const localRepair=choice.revision?Object.values(state.revisions).find(revision=>
      revision.kind==='repair-nexus'&&revision.derived===choice.revision):undefined
    const recovery:AttemptInspection['recovery']=attempt.completeTrackers&&attempt.target?
      {kind:'completion',sourceRevision:attempt.target,resultRevision:choice.revision,
        ...(attempt.trackerRecoveryRewrapped?{rewrapped:true}:{})}:
      localRepair&&choice.revision?{kind:localRepair.automaticRepair?'automatic':'manual',sourceRevision:choice.revision,resultRevision:localRepair.id}:undefined
    const visible=retained?.visibleResponse??(attempt.completeTrackers?attempt.trackerRecoveryRaw:
      localRepair&&attempt.compilation?.binding.strategy==='native'?response?.slice(attempt.prefix.length):undefined)
    const parsed=omp&&response!==undefined?parseOmp(response,omp):undefined
    const structure=retained?.structure??(parsed?{structure:parsed.structure,diagnostics:parsed.diagnostics,uncertainty:parsed.uncertainty}:undefined)
    return {attempt:choice,context,...(plan?{binding:plan.binding}:{}),...(model||plan?{digest:model?.digest??plan!.planDigest}:{}),
      ...(model?{modelRevision:model.profile.revision,budget:model.budget,effectiveModel:model.effective}:{}),
      ...(omp?{omp}:{}),...(structure?{structure}:{}),...(recovery?{recovery}:{}),...(visible!==undefined?{visibleResponse:visible}:{}),
      responseAvailability:visible?.trim()?'retained':retained?.transport.visible===false?
        'no-visible-response':'expired-or-unavailable',...(retained?{
        transport:retained.transport,...(retained.inspection?{inspection:retained.inspection}:{}),...(retained.usage?{usage:retained.usage}:{})
      }:{})}
  }
}
