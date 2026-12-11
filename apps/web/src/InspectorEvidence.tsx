import {useEffect,useRef,useState} from 'react'
import type {AttemptChoice,AttemptInspection,ComparisonRequest,ComparisonResult,Inspection,InspectionDifference,InspectionOptions,View} from '@tavern/contracts'
import type {OmpContract} from '@tavern/contracts/omp'
import {api} from './api.ts'
import {diagnosticText} from './CompilationStatus.tsx'
import {BudgetDetails} from './BudgetDetails.tsx'
import {categoryName,Fingerprint,modeName,reasonName,roleName,type Copy} from './InspectorSections.tsx'
import {diagnosticName,schemaName} from './omp-copy.ts'
import {safeInspectorExport,visibleInspectorExport} from './inspector-export.ts'
import {AttemptDetails} from './AttemptDetails.tsx'
import type {Translator} from './workspace.tsx'

type Side=ComparisonRequest['left']
const codeFrom=(error:unknown)=>error instanceof Error?error.message:'invalid-request'
export function Comparison({view,text,bound,t}:{view:View;text:string;bound:boolean;t:Translator}){
  const [options,setOptions]=useState<InspectionOptions>()
  const [left,setLeft]=useState<Side>(bound?{strategy:'compatibility'}:{})
  const [right,setRight]=useState<Side>(bound?{strategy:'native'}:{})
  const [result,setResult]=useState<ComparisonResult>()
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let alive=true
    void api<InspectionOptions>('inspect/options/'+view.guard.branch).then(value=>{if(alive)setOptions(value)})
      .catch(error=>{if(alive)setStatus(codeFrom(error))})
    return()=>{alive=false}
  },[view.guard.branch])
  async function compare(){
    setBusy(true);setStatus('');setResult(undefined)
    try{
      setResult(await api<ComparisonResult>('inspect/compare',{branch:view.guard.branch,head:view.guard.head,epoch:view.guard.epoch,
        configuration:view.session?.configuration.id,text,left,right}))
    }catch(error){setStatus(codeFrom(error))}
    finally{setBusy(false)}
  }
  const edit=(side:Side,update:(next:Side)=>void,name:string)=><fieldset className="inspectComparisonSide"><legend>{name}</legend>
    <label>{t('Preset revision','Revisão do preset')}<select value={side.preset?.revision??''} onChange={event=>{
      const item=options?.presets.find(row=>row.revision===event.target.value)
      update({...side,preset:item?{id:item.id,revision:item.revision}:undefined})
    }}><option value="">{t('Current preset binding','Vínculo atual do preset')}</option>
      {options?.presets.map(row=><option value={row.revision} key={row.revision}>{row.label} · r{row.number}</option>)}</select></label>
    {side.preset&&<label>{t('Prompt-order scope','Escopo da ordem do prompt')}<select value={side.preset.order??''} onChange={event=>
      update({...side,preset:{...side.preset!,order:event.target.value||undefined}})}>
      <option value="">{t('Matching or first scope','Escopo correspondente ou primeiro')}</option>
      {options?.presets.find(row=>row.revision===side.preset!.revision)?.orders.map(order=><option key={order}>{order}</option>)}</select></label>}
    <label>{t('Compilation strategy','Estratégia de compilação')}<select value={side.strategy??''} onChange={event=>
      update({...side,strategy:(event.target.value||undefined) as Side['strategy']})}>
      <option value="">{t('Current strategy','Estratégia atual')}</option><option value="compatibility">{t('Compatibility','Compatibilidade')}</option>
      <option value="native">{t('Native','Nativa')}</option></select></label>
    <label>{t('Model profile revision','Revisão do perfil de modelo')}<select value={side.model?.revision??''} onChange={event=>{
      const row=options?.models.find(item=>item.revision===event.target.value)
      update({...side,model:row?{id:row.id,revision:row.revision}:undefined})
    }}><option value="">{t('Current model selection','Modelo selecionado')}</option>
      {options?.models.map(row=><option key={row.revision} value={row.revision}>{row.label} · r{row.number}</option>)}</select></label>
    <label>{t('Operation','Operação')}<select value={side.mode??'normal'} onChange={event=>update({...side,mode:event.target.value as Side['mode']})}>
      {['normal','continue','regenerate','alternative','impersonate'].map(value=><option key={value} value={value}>{modeName(value,t)}</option>)}
    </select></label>
    <label>{t('Budget policy','Política de orçamento')}<select value={side.budget??''} onChange={event=>
      update({...side,budget:(event.target.value||undefined) as Side['budget']})}>
      <option value="">{t('Current policy','Política atual')}</option><option value="strict">{t('Strict','Estrita')}</option>
      <option value="history-priority">{t('History Priority','Prioridade para histórico')}</option>
      <option value="adaptive">{t('Adaptive Budget','Orçamento adaptativo')}</option></select></label>
  </fieldset>
  const comparisonNames=[t('Left','Esquerda'),t('Right','Direita')]
  return <section id="inspect-compare" className="inspectSection" tabIndex={-1}>
    <h3>{t('Offline Compilation Comparison','Comparação de compilação offline')}</h3>
    <p>{t('Both sides use the same frozen branch and draft. Operation differences use each operation’s normal context rules.',
      'Os dois lados usam a mesma ramificação e o mesmo rascunho congelados. Cada operação aplica suas regras de contexto.')}</p>
    <div className="inspectComparisonGrid">{edit(left,setLeft,comparisonNames[0]!)}{edit(right,setRight,comparisonNames[1]!)}</div>
    <button className="primary" type="button" disabled={busy||!options} onClick={()=>void compare()}>
      {busy?t('Comparing locally…','Comparando localmente…'):t('Compare offline','Comparar offline')}</button>
    {status&&<p role="alert">{diagnosticText(status,t)}</p>}
    {result&&<div className="inspectComparisonResult" aria-label={t('Comparison results','Resultados da comparação')}>
      <h4>{t('Comparison results','Resultados da comparação')}</h4>
      <div className="inspectComparisonGrid">{[result.left,result.right].map((side,index)=><div key={index}>
        <h5>{comparisonNames[index]} · {modeName(side.mode,t)}</h5>
        <p>{side.status==='compiled'?t('Complete compilation','Compilação completa'):t('Compilation blocked','Compilação bloqueada')}</p>
        <p>{t('Estimated input','Entrada estimada')} {side.input??'—'} · {t('Canonical / projected messages','Mensagens canônicas / projetadas')} {side.canonicalCount} / {side.count}</p>
        <p>{t('Selected modules','Módulos selecionados')} {side.selected} · {t('Macro events','Eventos de macro')} {side.macroCount}</p>
        {side.budget&&<p>{t('Output / margin / context limit','Saída / margem / limite de contexto')} {side.budget.output} / {side.budget.margin} / {side.budget.contextLimit}</p>}
        <details><summary>{t('OMP contract','Contrato OMP')}</summary><OmpDetails contract={side.omp??undefined} mode={side.mode} t={t}/></details>
        {side.diagnostics.map((row,index)=><p key={index}><code>{row.code}</code> · {diagnosticText(row.code,t)}</p>)}
      </div>)}</div>
      {result.left.input!==null&&result.right.input!==null&&<p>{t('Right minus left','Direita menos esquerda')} · {result.right.input-result.left.input} {t('estimated tokens','tokens estimados')}</p>}
      {groups(result,t).map(([label,items,reason])=><details key={label}><summary>{label} · {items.length}</summary>
        {items.map(row=><div className="inspectDifference" key={row.id}><code>{row.id}</code><span>
          {row.left?reason(row.left):'—'} → {row.right?reason(row.right):'—'}</span></div>)}
      </details>)}
      <MessageDifferences label={t('Canonical message differences','Diferenças nas mensagens canônicas')}
        rows={result.canonicalMessages} count={result.canonicalChanges} result={result} t={t}/>
      <MessageDifferences label={t('Projected message differences','Diferenças nas mensagens projetadas')}
        rows={result.messages} count={result.messageChanges} result={result} t={t}/>
    </div>}
  </section>
}
function MessageDifferences({label,rows,count,result,t}:{label:string;rows:InspectionDifference[];count:number;result:ComparisonResult;t:Translator}){
  const labels={added:t('Added','Adicionada'),removed:t('Removed','Removida'),modified:t('Modified','Modificada'),moved:t('Moved','Movida')}
  return <details><summary>{label} · {count}</summary>
    {result.left.status==='blocked'||result.right.status==='blocked'?<p>{t('A blocked side has no sequence to compare.','O lado bloqueado não tem sequência para comparar.')}</p>:
      count===0?<p>{t('No literal message changes.','Nenhuma alteração literal nas mensagens.')}</p>:
        rows.map(change=><details key={change.identity}>
          <summary><span className="inspectChange" data-change={change.state}>{labels[change.state]}</span> {change.identity}</summary>
          {change.previous&&<p>{roleName(change.previous.role,t)} · {(change.from??0)+1}</p>}
          {change.previous&&<pre>{change.previous.content}</pre>}
          {change.next&&<p>{roleName(change.next.role,t)} · {(change.to??0)+1}</p>}
          {change.next&&change.state!=='moved'&&<pre>{change.next.content}</pre>}
        </details>)}
    {count>rows.length&&<p>{t('Showing the first 200 changes.','Mostrando as primeiras 200 alterações.')}</p>}
  </details>
}
function groups(result:ComparisonResult,t:Translator):[string,ComparisonResult['activation'],(text:string)=>string][]{
  return [[t('Activation differences','Diferenças na ativação'),result.activation,value=>reasonName(value,t)],
    [t('Context selection differences','Diferenças na seleção de contexto'),result.context,value=>value],
    [t('Effective parameter differences','Diferenças nos parâmetros efetivos'),result.parameters,value=>value],
    [t('Macro event differences','Diferenças nos eventos de macro'),result.macros,value=>value],
    [t('Diagnostic differences','Diferenças nos diagnósticos'),result.diagnostics,value=>value==='blocked'?
      t('Blocking','Bloqueante'):t('Notice','Aviso')]]
}
export function OmpDetails({contract,continuation,mode,t}:{contract:OmpContract|undefined;continuation?:string|undefined;mode:string;t:Translator}){
  return <>
    {mode==='impersonate'?<p>{t('Player draft excludes tracker and diegetic output contracts.','O rascunho do jogador exclui contratos de rastreadores e interfaces diegéticas.')}</p>:
      !contract?<p>{t('No OMP contract is retained for this operation.','Nenhum contrato OMP foi preservado para esta operação.')}</p>:<>
        <p>{t('Contract version','Versão do contrato')} {contract.version} · <code>{contract.revision}</code></p>
        <dl className="inspectFacts">
          <div><dt>{t('Opening World State','Estado inicial do mundo')}</dt><dd>{contract.opening==='required'?t('Required','Obrigatório'):
            contract.opening==='allowed'?t('Allowed','Permitido'):t('Off','Desativado')}</dd></div>
          <div><dt>{t('Closing World State','Estado final do mundo')}</dt><dd>{contract.worldEnd==='required'?t('Required','Obrigatório'):
            contract.worldEnd==='adaptive'?t('Conditional on a world change','Condicional à mudança no mundo'):t('Off','Desativado')}</dd></div>
          <div><dt>Nexus</dt><dd>{contract.sequence&&contract.trackers.some(id=>id!=='obs-T01')?t('Required for structured roleplay','Obrigatório na narrativa estruturada'):
            t('No required Nexus footer','Sem rodapé Nexus obrigatório')}</dd></div>
        </dl>
        <p>{contract.mode==='continue'?t('S01 resumes the locked prefix. Finish the open structure and required footer in place.',
          'S01 retoma o prefixo bloqueado. Complete a estrutura aberta e o rodapé obrigatório no mesmo lugar.'):
          t('When applicable, opening World State precedes prose and inline interfaces. Nexus follows them and World State End comes last.',
            'Quando aplicável, o estado inicial vem antes da narrativa e das interfaces. O Nexus vem depois e o estado final encerra a resposta.')}</p>
        {continuation&&<p>{t('Continue cutoff','Ponto de continuação')} · <code>{continuation}</code></p>}
        <details open><summary>{t('Enabled tracker schemas','Esquemas de rastreadores ativos')} · {contract.trackers.length}</summary>
          <ul>{contract.trackers.map(id=><li key={id}>{schemaName(id,t)} · <code>{id}</code></li>)}</ul></details>
        <details><summary>{t('Enabled diegetic schemas','Esquemas diegéticos ativos')} · {contract.diegetic.length}</summary>
          <ul>{contract.diegetic.map(id=><li key={id}>{schemaName(id,t)} · <code>{id}</code></li>)}</ul></details>
      </>}
    <p>{t('Structural checks cannot establish narrative truth. Pure out-of-character intent and adaptive changes may require interpretation.',
      'A validação estrutural não comprova fatos narrativos. Intenção fora do personagem e mudanças adaptativas podem exigir interpretação.')}</p>
  </>
}
function statusName(status:string,t:Translator){
  return ({accepted:t('Accepted','Aceita'),cancelled:t('Cancelled','Cancelada'),failed:t('Failed','Falhou'),
    stale:t('Stale','Desatualizada'),draft:t('Draft','Rascunho'),partial:t('Partial','Parcial'),ready:t('Candidate','Candidata'),
    discarded:t('Discarded','Descartada'),interrupted:t('Interrupted','Interrompida'),running:t('Running','Em andamento')} as Record<string,string>)[status]??status
}
export function History({view,t,copy,choose,show,initial,viewedDigest}:{view:View;t:Translator;copy:Copy;choose:(value:AttemptInspection|undefined)=>void;
  initial?:AttemptInspection|undefined;
  viewedDigest?:string|undefined;
  show:(inspection:Inspection)=>void}){
  const [items,setItems]=useState<AttemptChoice[]>()
  const [value,setValue]=useState(initial)
  const [status,setStatus]=useState('')
  const [choice,setChoice]=useState('')
  const loadVersion=useRef(0)
  const branch=view.guard.branch
  useEffect(()=>{
    let alive=true
    void api<AttemptChoice[]>('inspect/history/'+branch).then(data=>{if(alive){setItems(data);setChoice(initial?.attempt.id??data[0]?.id??'')}})
      .catch(error=>{if(alive)setStatus(codeFrom(error))})
    return()=>{alive=false;loadVersion.current++}
  },[branch])
  async function load(target=choice){
    const version=++loadVersion.current
    setStatus('');setValue(undefined);choose(undefined)
    try{
      const result=await api<AttemptInspection>('inspect/history/'+branch+'/'+target)
      if(loadVersion.current===version){setValue(result);choose(result)}
    }catch(error){if(loadVersion.current===version)setStatus(codeFrom(error))}
  }
  return <section id="inspect-history" className="inspectSection" tabIndex={-1}>
    <h3>{t('Historical Attempts','Tentativas anteriores')}</h3>
    <p>{t('Stored provenance stays pinned to the original attempt. Exact request content is available only while retained locally in memory.',
      'A proveniência armazenada permanece vinculada à tentativa original. O conteúdo exato só está disponível enquanto retido em memória local.')}</p>
    {items?.length?<div className="inspectFilters">
      <label>{t('Historical attempt','Tentativa anterior')}<select value={choice} onChange={event=>{
        setChoice(event.target.value);void load(event.target.value)
      }}>
        {items.map(item=><option value={item.id} key={item.id}>{modeName(item.mode,t)} · {statusName(item.status,t)} · {item.id.slice(-8)}</option>)}</select></label>
      <button className="outline" type="button" onClick={()=>void load()}>{t('Inspect attempt','Inspecionar tentativa')}</button>
    </div>:<p>{items?t('No retained attempts for this branch.','Nenhuma tentativa retida nesta ramificação.'):
      t('Loading attempt history…','Carregando histórico de tentativas…')}</p>}
    {status&&<p role="alert">{diagnosticText(status,t)}</p>}
    {value&&<div className="inspectHistoricalRecord">
      <h4>{modeName(value.attempt.mode,t)} · {statusName(value.attempt.status,t)}</h4>
      {!!value.transport?.attempts&&<p>{t('Actual provider dispatch observed','Envio real ao provedor observado')}</p>}
      <dl className="inspectFacts">
        <div><dt>{t('Attempt','Tentativa')}</dt><dd><code>{value.attempt.id}</code></dd></div>
        <div><dt>{t('Reply revision','Revisão da resposta')}</dt><dd><code>{value.attempt.revision??'—'}</code></dd></div>
        <div><dt>{t('Preset revision','Revisão do preset')}</dt><dd>{value.context.presetName??''} <code>{value.binding?.revision??'—'}</code></dd></div>
        <div><dt>{t('Model profile revision','Revisão do perfil de modelo')}</dt><dd><code>{value.modelRevision??'—'}</code></dd></div>
        <div><dt>{t('Provider / model','Provedor / modelo')}</dt><dd>{value.context.provider} · {value.context.model||'—'}</dd></div>
        <div><dt>{t('Session configuration','Configuração da sessão')}</dt><dd><code>{value.context.configuration??'—'}</code></dd></div>
      </dl>
      {value.digest&&<Fingerprint label="SHA-256" value={value.digest} t={t} copy={copy}/>}
      {value.inspection?<button className="outline" type="button" onClick={()=>show(value.inspection!)}>{t('View exact retained artifact','Ver artefato exato retido')}</button>:
        <p>{t('Exact historical messages and request body are unavailable.','As mensagens e o corpo exatos da solicitação anterior estão indisponíveis.')}</p>}
      {value.budget&&!value.inspection&&<details><summary>{t('Stored model and budget evidence','Evidência armazenada do modelo e orçamento')}</summary>
        <BudgetDetails t={t} inspection={{messages:[],trace:[],mode:value.attempt.mode,digest:value.digest??'',
          ledger:value.budget,budget:value.budget,effectiveModel:value.effectiveModel}}/>
      </details>}
      {viewedDigest&&viewedDigest===value.inspection?.digest&&value.inspection?.ledger&&value.usage?null:value.usage?<p>{t('Provider-reported input / output / reasoning','Entrada / saída / raciocínio informados pelo provedor')} ·
        {' '+[value.usage.reportedInput,value.usage.reportedOutput,value.usage.reportedReasoning].map(n=>n??'—').join(' / ')}</p>:
        <p>{t('No retained usage evidence.','Nenhuma evidência de uso retida.')}</p>}
      {value.transport?<p>{value.transport.gateway?t('Gateway invocation observed','Chamada ao gateway observada'):
        t('No gateway invocation observed','Nenhuma chamada ao gateway observada')} · {value.transport.elapsedMs} ms
        {value.transport.attempts!==undefined?' · '+t('Transport attempts','Tentativas de transporte')+' '+value.transport.attempts:''}
        {value.transport.httpStatus?' · HTTP '+value.transport.httpStatus:''}</p>:
        <p>{t('Transport evidence unavailable.','Evidência de transporte indisponível.')}</p>}
      {value.transport&&<details open={!!initial}><summary>{t('Transport details','Detalhes do transporte')}</summary>
        <AttemptDetails transport={value.transport} t={t}/></details>}
      {value.recovery&&<dl className="inspectFacts">
        <div><dt>{t('Tracker recovery','Recuperação de rastreadores')}</dt><dd>{value.recovery.kind==='completion'?
          t('Complete Trackers','Completar rastreadores'):value.recovery.kind==='automatic'?
            t('Automatic local repair','Reparo local automático'):t('Manual local repair','Reparo local manual')}</dd></div>
        <div><dt>{t('Original revision','Revisão original')}</dt><dd><code>{value.recovery.sourceRevision}</code></dd></div>
        <div><dt>{t('Recovery revision','Revisão da recuperação')}</dt><dd><code>{value.recovery.resultRevision??'—'}</code></dd></div>
        {value.recovery.rewrapped&&<div><dt>{t('Local formatting repair','Reparo local de formatação')}</dt><dd>{t('Continuity wrappers repaired','Delimitadores de continuidade reparados')}</dd></div>}
      </dl>}
      {value.responseAvailability==='retained'?<details><summary>{t('Extracted visible response','Resposta visível extraída')}</summary>
        <pre className="rawReply" dir="auto">{value.visibleResponse}</pre></details>:
        <p>{value.responseAvailability==='no-visible-response'?t('No visible response was received.','Nenhuma resposta visível foi recebida.'):
          t('Extracted response evidence expired or is unavailable.','A evidência da resposta extraída expirou ou está indisponível.')}</p>}
      {value.structure&&<details><summary>{t('OMP structural diagnostics','Diagnóstico estrutural OMP')} · {value.structure.diagnostics.length}</summary>
        <p>{t('Interpretation of the saved visible reply using its pinned contract.','Interpretação da resposta visível salva com o contrato vinculado.')}</p>
        <p>{value.structure.uncertainty==='roleplay-or-ooc'?t('No OMP blocks found. Roleplay compliance is unverified.',
          'Nenhum bloco OMP encontrado. A conformidade narrativa não foi verificada.'):
          value.structure.structure==='valid'?t('Structurally valid','Estruturalmente válida'):
          value.structure.structure==='incomplete'?t('Structurally incomplete','Estruturalmente incompleta'):
            t('Structural errors found','Erros estruturais encontrados')}
          {value.structure.uncertainty==='adaptive-world'?' · '+t('The World State ending depends on whether a world field changed.',
            'O estado final do mundo depende de mudanças nos campos.'):''}</p>
        <ul>{value.structure.diagnostics.map((row,index)=><li key={index}>{diagnosticName(row.code,t)} · <code>{row.code}</code></li>)}</ul>
      </details>}
    </div>}
  </section>
}
export function ExportPanel({inspection,history,t,copy}:{inspection:Inspection;history:AttemptInspection|undefined;t:Translator;copy:Copy}){
  const [artifact,setArtifact]=useState('')
  const [error,setError]=useState(false)
  const [includeVisible,setIncludeVisible]=useState(false)
  const [full,setFull]=useState(false)
  useEffect(()=>{setArtifact('');setError(false);setIncludeVisible(false);setFull(false)},[inspection.digest,history?.attempt.id])
  function prepare(visible=false){
    try{setArtifact(visible?visibleInspectorExport(inspection,history):safeInspectorExport(inspection,history));setFull(visible);setError(false)}
    catch{setError(true);setArtifact('')}
  }
  function download(){
    const url=URL.createObjectURL(new Blob([artifact],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url;link.download=full?'tavern-visible-response.json':'tavern-inspector-diagnostics-v1.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),0)
  }
  return <section id="inspect-export" className="inspectSection" tabIndex={-1}>
    <h3>{t('Safe Diagnostic Export','Exportação segura de diagnóstico')}</h3>
    <p>{t('The local JSON summary includes identifiers, budget and diagnostic metadata. Visible messages are available separately through explicit copy controls.',
      'O resumo JSON local inclui identificadores, orçamento e metadados de diagnóstico. As mensagens visíveis são copiadas separadamente.')}</p>
    {history?<p>{t('Export target','Alvo da exportação')} · <code>{history.attempt.id}</code> · {modeName(history.attempt.mode,t)} · {statusName(history.attempt.status,t)}</p>:
      <p>{t('Compilation preview. Select an attempt in History to export a response and its transport evidence.',
        'Prévia da compilação. Selecione uma tentativa no Histórico para exportar a resposta e a evidência do transporte.')}</p>}
    <button className="outline" onClick={()=>prepare()} type="button">{t('Prepare redacted export','Preparar exportação sem segredos')}</button>
    <details><summary>{t('Export visible content','Exportar conteúdo visível')}</summary>
      <p>{t('This export can contain private narrative, compiled prompts, projected messages and visible response text.','Esta exportação pode conter narrativa privada, prompts compilados, mensagens projetadas e resposta visível.')}</p>
      <label className="fieldToggle"><input type="checkbox" checked={includeVisible} onChange={event=>setIncludeVisible(event.target.checked)}/>
        {t('Include visible messages and response','Incluir mensagens e resposta visíveis')}</label>
      <button className="outline" type="button" disabled={!includeVisible} onClick={()=>prepare(true)}>{t('Prepare visible export','Preparar exportação de conteúdo')}</button>
    </details>
    {error&&<p role="alert">{t('The summary exceeds the export limit.','O resumo excede o limite de exportação.')}</p>}
    {artifact&&<div className="inspectExportPreview">
      <div className="inspectTabs"><button type="button" className="primary" onClick={download}>{t('Download JSON','Baixar JSON')}</button>
        <button type="button" className="outline" onClick={()=>copy(artifact)}>{t('Copy diagnostic JSON','Copiar JSON de diagnóstico')}</button></div>
      <pre>{artifact}</pre>
    </div>}
  </section>
}
