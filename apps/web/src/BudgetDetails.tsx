import type {Inspection} from '@tavern/contracts'
import type {Translator} from './workspace.tsx'

const sources:Record<string,[string,string]>={
  'connection-or-local-gateway':['Connection or local gateway','Conexão ou gateway local'],
  'model-capability':['Model capability limit','Limite de capacidade do modelo'],'provider-limit':['Provider safety limit','Limite de segurança do provedor'],
  'model-profile':['Model profile','Perfil de modelo'],'capability-clamp':['Capability cap','Limite de capacidade'],
  'provider-profile-default':['Scoped model default','Padrão de modelo com escopo'],'model-default':['Model default','Padrão de modelo'],
  'preset-opt-in':['Preset opt-in','Uso explícito do preset'],session:['Session override','Ajuste da sessão'],
  connection:['Connection','Conexão'],fallback:['Fallback estimator','Estimador alternativo'],
  'local-gateway':['Local gateway','Gateway local']
}
const warnings:Record<string,[string,string]>={
  'configured-capabilities':['Configured capability limits require provider verification.','Os limites de capacidade configurados exigem verificação do provedor.'],
  'tokenizer-fallback':['Requested local tokenizer is unavailable for this exact model. Using the UTF-8 estimate.','O tokenizador local solicitado está indisponível para este modelo. Usando a estimativa de UTF-8.'],
  'prefill-unimplemented':['The adapter has no verified prefill mapping.','O adaptador não tem mapeamento de prefill verificado.'],
  'reasoning-accounting-unknown':['Provider reasoning accounting is unknown.','A contagem de raciocínio do provedor é desconhecida.'],
  'preset-fill-only':['Preset values can fill unset defaults within the allowed parameters.','Os valores do preset podem preencher padrões indefinidos dentro dos parâmetros permitidos.'],
  'preset-invalid-sampling':['Out-of-range or incompatible preset sampling values were omitted.','Os valores incompatíveis ou fora dos limites foram omitidos.']
}
export const modelDiagnostics:Record<string,[string,string]>={
  'model-scope':['The exact model or compatibility scope differs from the selected connection.','O modelo exato ou o escopo difere da conexão selecionada.'],
  'model-profile-required':['Select a model revision before applying session overrides.','Selecione uma revisão antes de aplicar ajustes da sessão.'],
  'unknown-model-profile':['The selected model revision is unavailable.','A revisão do modelo selecionado está indisponível.'],
  'model-role':['A required role is outside the model’s allowed roles.','Um papel obrigatório está fora dos papéis permitidos.'],
  'model-consecutive':['Consecutive messages with the same role are blocked by this profile.','Este perfil bloqueia mensagens consecutivas com o mesmo papel.'],
  'model-intermediate-system':['This profile only allows system instructions before dialogue.','Este perfil permite instruções de sistema apenas antes do diálogo.'],
  'model-protected-role':['Joining would change a protected message boundary.','A união mudaria um limite protegido entre mensagens.'],
  'model-continue':['This model profile blocks Continue requests.','Este perfil de modelo bloqueia solicitações de continuação.'],
  'model-loopback-policy':['The local wire fixture cannot represent this compatibility policy.','A fixture de transporte local não representa esta política.'],
  'context-overflow':['The plan exceeds the available input or output budget. Reduce eligible context or adjust the approved limits.','O plano ultrapassa o orçamento disponível. Reduza o contexto elegível ou ajuste os limites aprovados.']
}
const costLabels={
  protocol:['Mandatory protocol','Protocolo obrigatório'],modules:['Narrative modules','Módulos narrativos'],
  character:['Character','Personagem'],persona:['Persona','Persona'],lorebook:['Lorebook','Livro de contexto'],
  state:['Narrative state','Estado narrativo'],history:['History','Histórico'],overhead:['Message overhead','Sobrecarga das mensagens']
} as const
const valueLabels:Record<string,[string,string]>={
  model:['Exact identifier','Identificador exato'],contextLimit:['Effective context capacity','Capacidade efetiva de contexto'],
  configuredContext:['Model profile context capacity','Capacidade de contexto do perfil'],
  providerContextLimit:['Provider context ceiling','Limite de contexto do provedor'],
  maxOutput:['Maximum output','Saída máxima'],output:['Output reservation','Reserva de saída'],counter:['Estimator','Estimador'],
  reasoningAccounting:['Reasoning accounting','Contagem de raciocínio'],reasoningReservation:['Reasoning reservation','Reserva de raciocínio'],
  margin:['Safety margin','Margem de segurança'],stream:['Streaming','Streaming']
}
export function BudgetDetails({inspection,t}:{inspection:Inspection;t:Translator}){
  const {ledger,effectiveModel,usage}=inspection
  if(!ledger&&!effectiveModel)return null
  const show=(value:number)=>new Intl.NumberFormat(t('en-US','pt-BR')).format(value)
  const grouped=new Map<string,NonNullable<Inspection['ledger']>['removed']>()
  for(const entry of ledger?.removed??[]){
    const key=[entry.policy,entry.category??'context',entry.reason].join('/')
    const rows=grouped.get(key)??[]
    rows.push(entry);grouped.set(key,rows)
  }
  const policy=ledger?.policy==='adaptive'?t('Adaptive Budget','Orçamento adaptativo'):ledger?.policy==='history-priority'?
    t('History Priority','Prioridade para histórico'):t('Strict','Estrita')
  return <section className="budgetDetails" aria-label={t('Context budget','Orçamento de contexto')}>
    {effectiveModel&&<details>
      <summary>{t('Effective model configuration','Configuração efetiva do modelo')}</summary>
      <p><strong>{effectiveModel.label}</strong> · {effectiveModel.evidence==='configured'?t('Configured assumption','Suposição configurada'):
        t('Verified local fixture','Fixture local verificada')}</p>
      {effectiveModel.evidenceNote&&<p>{effectiveModel.evidenceNote}</p>}
      <p>{t('Pinned model revision','Revisão fixa do modelo')} <code>{effectiveModel.profile.revision}</code></p>
      <dl>{Object.entries(effectiveModel.settings).map(([key,value])=>{
        const source=effectiveModel.sources[key]
        return <div key={key}><dt>{valueLabels[key]?t(...valueLabels[key]!):key}</dt>
          <dd>{typeof value==='boolean'?(value?t('On','Ativo'):t('Off','Inativo')):String(value)}
            {source&&<small> · {sources[source]?t(...sources[source]!):source}</small>}</dd></div>
      })}</dl>
      {!!effectiveModel.warnings.length&&<ul>{effectiveModel.warnings.map(warning=><li key={warning}>{warnings[warning]?
        t(...warnings[warning]!):warning.startsWith('parameter-omitted:')?t('Omitted unsupported parameter','Parâmetro incompatível omitido')+' · '+warning.split(':')[1]:warning}</li>)}</ul>}
    </details>}
    {ledger&&<details>
      <summary>{t('Context budget ledger','Detalhamento do orçamento de contexto')} · {policy}</summary>
      <p>{ledger.uncertainty==='local-tokenizer-estimated-framing'?t('Local tokenizer with estimated framing.','Tokenizador local com formato estimado.'):
        t('Estimated tokens. Provider tokenization may differ.','Tokens estimados. A tokenização do provedor pode ser diferente.')}</p>
      <div className="inspectCapacity" aria-hidden="true">{[ledger.projected,ledger.output,ledger.reasoning,ledger.margin].map((count,index)=>
        <span key={index} style={{width:100*count/Math.max(ledger.contextLimit,ledger.projected+ledger.output+ledger.reasoning+ledger.margin)+'%'}}/>)}</div>
      <dl>{([
        [t('Configured context capacity','Capacidade de contexto configurada'),ledger.contextLimit],
        [t('Effective input ceiling','Limite efetivo de entrada'),ledger.inputLimit],
        [t('Compiled input estimate','Estimativa de entrada compilada'),ledger.compiled],
        [t('Projected input estimate','Estimativa de entrada projetada'),ledger.projected],
        [t('Output reservation','Reserva de saída'),ledger.output],[t('Safety margin','Margem de segurança'),ledger.margin],
        [t('Separate reasoning reservation','Reserva separada de raciocínio'),ledger.reasoning],
        [t('Remaining input capacity','Capacidade de entrada restante'),ledger.remaining],
        ...Object.entries(ledger.costs).map(([key,value])=>{
          const [en,pt]=costLabels[key as keyof typeof costLabels]
          return [t(en,pt),value]
        })
      ] as [string,number][]).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{show(value)}</dd></div>)}</dl>
      {ledger.overflow&&<p className="budgetNotice">{t('Budget exceeded. Mandatory content is protected.','Orçamento excedido. O conteúdo obrigatório está protegido.')}</p>}
      {!!ledger.removed.length&&<details className="budgetRemoved"><summary>{t('Removed context','Contexto removido')} · {ledger.removed.length}</summary>
        {[...grouped].map(([key,rows])=>{
          const first=rows[0]!,history=first.reason==='oldest-eligible-turn'
          const batches=new Set(rows.flatMap(row=>row.group?[row.group]:[]))
          const labels:Record<string,[string,string]>={lorebook:['Lorebook','Livro de contexto'],examples:['Example dialogue','Diálogo de exemplo'],
            'optional-modules':['Optional modules','Módulos opcionais']}
          const category=first.category&&labels[first.category]
          return <details key={key}><summary>{policy} · {history?t('Oldest eligible turns','Turnos elegíveis mais antigos'):
            category?t(...category):t('Optional category','Categoria opcional')} · {batches.size||rows.length} · {show(rows.reduce((sum,row)=>sum+row.cost,0))} {t('tokens','tokens')}</summary>
            <p>{history?t('Whole turns were removed together.','Turnos inteiros foram removidos em conjunto.'):
              t('Optional context was removed by this policy.','O contexto opcional foi removido por esta política.')}</p>
            <ul>{rows.map((row,index)=><li key={index}><code>{row.id}</code>{row.group&&<> · <code>{row.group}</code></>} · {show(row.cost)}</li>)}</ul>
          </details>
        })}
      </details>}
      {!!ledger.excluded.length&&<details><summary>{t('Excluded before budgeting','Excluído antes do orçamento')} · {ledger.excluded.length}</summary>
        <ul>{ledger.excluded.map(({id,reason,cost})=><li key={id}><code>{id}</code> · {reason} · {show(cost)}</li>)}</ul>
      </details>}
      {!!ledger.transformations.length&&<details><summary>{t('Wire transformations','Transformações da solicitação')} · {ledger.transformations.length}</summary>
        <ul>{ledger.transformations.map((change,index)=><li key={index}>{change.kind==='join-same-role'?
          t('Joined consecutive messages','Mensagens consecutivas unidas'):'system → developer'} · {change.positions.map(n=>n+1).join(', ')}</li>)}</ul>
      </details>}
      {usage&&<p>{t('Provider-reported input / output / reasoning','Entrada / saída / raciocínio informados pelo provedor')} ·
        {' '+[usage.reportedInput,usage.reportedOutput,usage.reportedReasoning].map(value=>value===null?'—':show(value)).join(' / ')}</p>}
    </details>}
  </section>
}
