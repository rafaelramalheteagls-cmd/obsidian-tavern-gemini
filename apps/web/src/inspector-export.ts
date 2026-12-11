import type {AttemptInspection,Inspection} from '@tavern/contracts'

export function redactCopiedText(text:string){
  return text
    .replace(/#pair=[a-f0-9]{48}\b/gi,'#pair=[redacted]')
    .replace(/\bBearer[ \t]+[A-Za-z0-9._~+/=-]{8,}/gi,'Bearer [redacted]')
    .replace(/\b(?:bn-|sk-|nvapi-|hf_|gh[pousr]_)[A-Za-z0-9_-]{8,}\b/g,'[redacted]')
    .replace(/\b(api[_ -]?key|authorization|access[_ -]?token)([ \t]*[:=][ \t]*)(["']?)[^\s"'<>]{8,}/gi,'$1$2$3[redacted]')
}

function identifier(value:unknown){
  return typeof value==='string'&&value.length<=160&&/^[A-Za-z0-9_.:/-]+$/.test(value)&&
    !/(?:^|[/.:])(?:bn-[\w-]{8,}|sk-[\w-]{8,}|nvapi-[\w-]{8,}|hf_[\w-]{8,}|gh[pousr]_[\w-]{8,}|bearer|credential|authorization|pair)(?:$|[./:_-])/i.test(value)&&
    !/^[a-f0-9]{48}$/i.test(value)?value:undefined
}
const hash=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)?value:undefined
const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value:undefined
const booleans=(value:unknown)=>typeof value==='boolean'?value:undefined
const retained=['compiled','blocked','accepted','cancelled','stale','failed','draft','ready','partial','running','discarded','interrupted']
const diagnostic=(value:{code:string;severity?:string;module?:string;tag?:string;field?:string})=>({
  code:identifier(value.code),severity:['blocked','limited'].includes(value.severity??'')?value.severity:undefined,
  module:identifier(value.module),tag:identifier(value.tag),field:identifier(value.field)
})

/** Allowlist data from the frozen artifact. Free text and request bodies never enter this projection. */
export function safeInspectorExport(inspection?:Inspection,history?:AttemptInspection){
  const plan=history?history.inspection:inspection
  const context=history?.context??plan?.pro?.context
  const binding=history?.binding??plan?.binding
  const ledger=history?.budget??plan?.ledger
  const model=history?.effectiveModel??plan?.effectiveModel
  const normalized={
    schemaVersion:1,
    status:plan?.pro?.kind==='activation-only'?'activation-only':
      retained.includes(history?.attempt.status??plan?.status??'compiled')?(history?.attempt.status??plan?.status??'compiled'):undefined,
    evidence:history?'historical':plan?.pro?.kind??'preview',
    fingerprint:hash(history?.digest??plan?.digest),
    requestFingerprint:hash(history?history.transport?.requestFingerprint:plan?.pro?.request?.bodyHash),
    messageFingerprint:hash(plan?.pro?.request?.messagesHash),
    operation:identifier(history?.attempt.mode??plan?.mode),responseAvailability:history?.responseAvailability??'preview',
    ids:{session:identifier(context?.session),branch:identifier(context?.branch),configuration:identifier(context?.configuration),
      character:identifier(context?.character),persona:identifier(context?.persona),provider:identifier(context?.providerId),
      attempt:identifier(history?.attempt.id),revision:identifier(history?.attempt.revision)},
    preset:binding?{id:identifier(binding.preset),revision:identifier(binding.revision),order:identifier(binding.order),
      strategy:identifier(binding.strategy)}:undefined,
    model:model?{id:identifier(model.profile.id),revision:identifier(model.profile.revision),evidence:identifier(model.evidence),
      contextCapacity:number(model.settings.contextLimit),reasoningAccounting:identifier(model.settings.reasoningAccounting),
      counter:identifier(model.settings.counter),warnings:model.warnings.slice(0,40).map(identifier).filter(Boolean),
      projection:{roles:model.projection.roles.map(identifier).filter(Boolean),normalization:identifier(model.projection.normalization),
        consecutive:identifier(model.projection.consecutive),system:identifier(model.projection.system),continuation:identifier(model.projection.continuation)}}:undefined,
    budget:ledger?{policy:identifier(ledger.policy),input:number(ledger.input),output:number(ledger.output),contextLimit:number(ledger.contextLimit),
      inputLimit:number(ledger.inputLimit),remaining:number(ledger.remaining),margin:number(ledger.margin),reasoning:number(ledger.reasoning),
      compiled:number(ledger.compiled),projected:number(ledger.projected),counter:identifier(ledger.counter),overflow:booleans(ledger.overflow),
      costs:Object.fromEntries(['protocol','modules','character','persona','lorebook','state','history','overhead']
        .map(key=>[key,number(ledger.costs[key as keyof typeof ledger.costs])])),
      removed:ledger.removed.slice(0,300).map(row=>({id:identifier(row.id),policy:identifier(row.policy),cost:number(row.cost),
        category:identifier(row.category),reason:identifier(row.reason),group:identifier(row.group)})),
      removedCount:ledger.removed.length,excludedCount:ledger.excluded.length}:
      plan?.budget?{input:number(plan.budget.input),output:number(plan.budget.output),contextLimit:number(plan.budget.contextLimit),
        margin:number(plan.budget.margin),counter:identifier(plan.budget.counter)}:undefined,
    activation:plan?.trace.slice(0,512).map(row=>({id:identifier(row.id),category:identifier(row.category),reason:identifier(row.reason),
      rule:identifier(row.rule),cost:number(row.cost),enabled:booleans(row.enabled),selected:booleans(row.selected)})),
    macros:plan?.macroEvents?.slice(0,400).map(row=>({module:identifier(row.module),type:identifier(row.type),
      effect:identifier(row.effect),sequence:number(row.sequence),offset:number(row.offset),variable:identifier(row.variable)})),
    macroCount:plan?.macroEvents?.length,
    diagnostics:plan?.diagnostics?.slice(0,128).map(diagnostic),
    structuralAssessment:history?.structure?{structure:identifier(history.structure.structure),
      uncertainty:identifier(history.structure.uncertainty)}:undefined,
    structuralDiagnostics:history?.structure?.diagnostics.slice(0,64).map(diagnostic),
    recovery:history?.recovery?{kind:identifier(history.recovery.kind),sourceRevision:identifier(history.recovery.sourceRevision),
      resultRevision:identifier(history.recovery.resultRevision)??null,rewrapped:history.recovery.rewrapped}:undefined,
    transport:history?.transport?{gateway:booleans(history.transport.gateway),attempts:number(history.transport.attempts),
      httpStatus:history.transport.httpStatus===null?null:number(history.transport.httpStatus),
      elapsedMs:number(history.transport.elapsedMs),status:identifier(history.transport.status),
      streaming:booleans(history.transport.streaming),visible:booleans(history.transport.visible),partial:booleans(history.transport.partial),
      reasoning:booleans(history.transport.reasoning),
      completed:booleans(history.transport.completed),canonicalFingerprint:hash(history.transport.canonicalFingerprint),
      retryAt:number(history.transport.retryAt),wireVisibleSha256:hash(history.transport.wireVisibleSha256),
      responseLimit:identifier(history.transport.responseLimit),
      returnedModel:identifier(history.transport.returnedModel),settings:history.transport.settings&&{
        model:identifier(history.transport.settings.model),stream:booleans(history.transport.settings.stream),
        ...Object.fromEntries(['max_tokens','temperature','top_p','top_k','frequency_penalty','presence_penalty','min_p','repetition_penalty','n','seed']
          .map(key=>[key,number(history.transport?.settings?.[key])])),
        reasoning_effort:identifier(history.transport.settings.reasoning_effort)
      },
      termination:identifier(history.transport.termination)??null,finishReason:identifier(history.transport.finishReason)??null,
      timeoutStage:identifier(history.transport.timeoutStage)??null,nexus:identifier(history.transport.nexus),
      compilationFingerprint:hash(history.transport.compilationFingerprint),requestFingerprint:hash(history.transport.requestFingerprint),
      reportedInput:history.usage?.reportedInput??null,reportedOutput:history.usage?.reportedOutput??null,
      reportedReasoning:history.usage?.reportedReasoning??null}:undefined
  }
  const result=JSON.stringify(normalized,null,2)
  if(new TextEncoder().encode(result).length>256*1024)throw Error('inspector-export-limit')
  return result
}

export function visibleInspectorExport(inspection:Inspection,history?:AttemptInspection){
  const plan=history?history.inspection:inspection
  const clean=(messages:readonly {role:string;content:string}[])=>messages.map(({role,content})=>({role,content:redactCopiedText(content)}))
  const result=JSON.stringify({schemaVersion:1,diagnostics:JSON.parse(safeInspectorExport(inspection,history)),
    responseAvailability:history?.responseAvailability??'preview',
    canonical:plan?clean(plan.pro?.canonical??plan.messages):null,
    projected:plan?clean(plan.messages.map((message,index)=>({...message,role:plan.pro?.request?.roles[index]??message.role}))):null,
    visibleResponse:history?.visibleResponse===undefined?null:redactCopiedText(history.visibleResponse)},null,2)
  if(new TextEncoder().encode(result).length>1024*1024)throw Error('inspector-export-limit')
  return result
}
