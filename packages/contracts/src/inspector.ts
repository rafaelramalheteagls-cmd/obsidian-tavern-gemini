import {z} from 'zod'
import type {Inspection,Start} from './index.ts'
import type {OmpContract,ParsedOmpResponse,NexusEvidence} from './omp.ts'
import {modelReference} from './models.ts'

const identity=z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/)
const comparisonSide=z.strictObject({
  preset:z.strictObject({id:identity,revision:identity,order:identity.optional()}).optional(),
  strategy:z.enum(['compatibility','native']).optional(),model:modelReference.optional(),
  mode:z.enum(['normal','alternative','regenerate','continue','impersonate']).optional(),
  budget:z.enum(['strict','history-priority','adaptive']).optional()
})
export const inspectComparison=z.strictObject({
  branch:identity,head:identity,epoch:z.int().nonnegative(),configuration:identity.optional(),
  text:z.string().max(8000),left:comparisonSide,right:comparisonSide
})
export type ComparisonRequest=z.infer<typeof inspectComparison>
export type InspectorSource={id:string;trace:string;category:string;group?:string}
export type InspectorMessage={role:string;content:string}
export type InspectorRequest={
  kind:'http-body'|'local-completion'
  parameters:Record<string,string|number|boolean>
  roles:string[]
  bodyHash?:string
  messagesHash?:string
}
export type InspectorContext={
  session:string;branch:string;configuration:string|null;character:string|null;persona:string|null;
  presetName?:string;provider:string;providerId?:string;model:string
}
export type InspectorProjection={
  canonical?:InspectorMessage[]
  canonicalSources?:InspectorSource[][]
  projectedSources?:InspectorSource[][]
  canonicalCosts?:number[]
  projectedCosts?:number[]
}
export type InspectorArtifact=InspectorProjection&{
  context:InspectorContext;request?:InspectorRequest;omp?:OmpContract;continuation?:string
  kind:'preview'|'review'|'retained'|'activation-only';
}
export type InspectionOptions={
  presets:{id:string;revision:string;label:string;number:number;orders:string[]}[]
  models:{id:string;revision:string;label:string;number:number}[]
}
export type InspectionDifference={
  state:'added'|'removed'|'modified'|'moved';identity:string;
  previous?:InspectorMessage;next?:InspectorMessage;from?:number;to?:number
}
type ComparisonChange={id:string;left:string|null;right:string|null}
export type ComparisonResult={
  left:{mode:Start['mode'];status:'compiled'|'blocked';input:number|null;count:number;canonicalCount:number;digest:string|null;
    selected:number;macroCount:number;budget:Inspection['budget']|null;omp:OmpContract|null;diagnostics:NonNullable<Inspection['diagnostics']>};
  right:ComparisonResult['left'];
  messages:InspectionDifference[];messageChanges:number
  canonicalMessages:InspectionDifference[];canonicalChanges:number
  activation:ComparisonChange[];
  context:ComparisonChange[];
  parameters:ComparisonChange[];
  diagnostics:ComparisonChange[];
  macros:ComparisonChange[];
}
export type AttemptChoice={id:string;mode:Start['mode'];status:string;at:number;revision:string|null}
export type AttemptTransport={
  gateway:boolean;attempts?:number;httpStatus?:number|null;elapsedMs:number;status:string
  requestFingerprint?:string;compilationFingerprint?:string;streaming?:boolean
  termination?:'json'|'done'|'eof'|null;timeoutStage?:'preflight'|'dns'|'connect'|'headers'|'body'|null
  finishReason?:'stop'|'length'|'filtered'|'tool'|'unknown'|null;visible?:boolean;partial?:boolean;reasoning?:boolean;nexus?:NexusEvidence
  canonicalFingerprint?:string;completed?:boolean;returnedModel?:string;settings?:InspectorRequest['parameters']
  retryAt?:number;wireVisibleSha256?:string
  responseLimit?:'body-bytes'|'sse-frame'|'sse-events'|'content-length'
}
export type AttemptInspection={
  attempt:AttemptChoice;context:InspectorContext;binding?:NonNullable<Inspection['binding']>;
  modelRevision?:string;digest?:string;budget?:Inspection['ledger'];effectiveModel?:NonNullable<Inspection['effectiveModel']>;
  omp?:OmpContract;structure?:Pick<ParsedOmpResponse,'structure'|'diagnostics'|'uncertainty'>;
  inspection?:Inspection;usage?:NonNullable<Inspection['usage']>;
  transport?:AttemptTransport;
  recovery?:{kind:'automatic'|'manual'|'completion';sourceRevision:string;resultRevision:string|null;rewrapped?:true};
  visibleResponse?:string;
  responseAvailability?:'retained'|'no-visible-response'|'expired-or-unavailable';
}
