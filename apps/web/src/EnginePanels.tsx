import {useState} from 'react'
import {engineModes,engineStrategies,type EngineBinding,type EngineBindings,type EngineDraft,type EngineEditor,type EngineImport,
  type EnginePreview,type EngineTarget} from '@tavern/contracts'
import {api} from './api.ts'
import type {Translator} from './workspace.tsx'

export const strategyLabel=(value:EngineBinding['strategy'],t:Translator)=>
  value==='native'?t('Native Mode','Modo nativo'):t('Compatibility Mode','Modo de compatibilidade')
const modeLabels:Record<(typeof engineModes)[number],[string,string]>={
  normal:['Normal','Normal'],continue:['Continue','Continuar'],regenerate:['Regenerate','Regenerar'],
  alternative:['Generated alternative','Alternativa gerada'],impersonate:['Impersonate','Interpretar usuário']
}
export function engineError(error:unknown,t:Translator){
  const code=error instanceof Error?error.message:'invalid-request'
  const messages:Record<string,[string,string]>={
    stale:['The saved revision or binding changed. Discard or reopen before saving again.','A revisão ou o vínculo mudou. Descarte ou reabra antes de salvar novamente.'],
    'dependency-cycle':['Dependencies form a cycle. Remove a dependency in Advanced Protocols.','As dependências formam um ciclo. Remova uma dependência em Protocolos avançados.'],
    'invalid-dependency-order':['An “after” dependency must precede its module in every scope.','Uma dependência de ordem deve vir antes do módulo em todos os escopos.'],
    'invalid-dependency':['A dependency refers to a missing module.','Uma dependência aponta para um módulo ausente.'],
    'duplicate-dependency':['A module lists the same dependency twice.','Um módulo lista a mesma dependência duas vezes.'],
    'invalid-conflict':['Check conflict rule targets for missing or repeated module IDs.','Verifique se há IDs de módulos ausentes ou repetidos nas regras de conflito.'],
    'duplicate-rule':['Conflict rule IDs must be unique.','Os IDs das regras de conflito devem ser únicos.'],
    'invalid-placement':['Choose a supported position, depth and injection order.','Escolha uma posição, profundidade e ordem de inserção válidas.'],
    'invalid-output-contract':['Keep structural output modules as templates.','Mantenha os módulos estruturais de saída como modelos.'],
    'invalid-schema-reference':['Choose a verified schema reference that is not already assigned.','Escolha uma referência de esquema verificada que ainda não esteja atribuída.'],
    'duplicate-module':['Module IDs must be unique.','Os IDs dos módulos devem ser únicos.'],
    'session-busy':['Wait for the current generation before updating its binding.','Aguarde a geração atual para alterar o vínculo.'],
    'archived-preset':['Restore this preset before editing or binding it.','Restaure o preset antes de editá-lo ou vinculá-lo.'],
    'preset-stage-expired':['The preview expired. Select the reference file again.','A prévia expirou. Selecione o arquivo de referência novamente.'],
    'invalid-preset-binding':['Choose a saved revision and a valid scope.','Escolha uma revisão salva e um escopo válido.'],
    'preset-file-limit':['The preset file exceeds the 1 MiB limit.','O arquivo de preset ultrapassa o limite de 1 MiB.']
  }
  return messages[code]?t(...messages[code]):t(
    'Tavern could not validate this change. Check the file, required fields and supported values.',
    'O Tavern não conseguiu validar a alteração. Confira o arquivo, os campos obrigatórios e os valores aceitos.')
}

export function ImportReview({preview,name,setName,confirm,t,busy}:{
  preview:EngineImport;name:string;setName:(v:string)=>void;confirm:()=>void;t:Translator;busy:boolean
}){
  const warning=t('Imported settings, macros, regex scripts and HTML stay inactive. Provider profiles are untouched.',
    'Configurações, macros, scripts regex e HTML importados ficam inativos. Os perfis de provedores são preservados.')
  return <section className="panel engineImport" aria-label={t('Import preview','Prévia da importação')}>
    <h3>{t('Import preview','Prévia da importação')}</h3>
    <div className="engineMetrics">
      <div><strong>{preview.modules}</strong><span>{t('definitions','definições')}</span></div>
      <div><strong>{preview.categories.length}</strong><span>{t('categories','categorias')}</span></div>
      <div><strong>{preview.trackers.length} / {preview.diegetic.length}</strong><span>{t('trackers / interfaces','rastreadores / interfaces')}</span></div>
    </div>
    <p>{preview.format} · {preview.separators} {t('decorative separators','separadores decorativos')}</p>
    <label className="editorField">SHA-256<code>{preview.hash}</code></label>
    <p>{t('Order scopes','Escopos de ordem')} · {preview.orders.map(order=>order.id+' ('+order.enabled+'/'+order.total+')').join(' · ')}</p>
    <p>{t('Macro vocabulary','Vocabulário de macros')} · {preview.macros.join(', ')||'—'}</p>
    <p className="notice">{warning} {preview.scripts} {t('regex scripts preserved as data.','scripts regex preservados como dados.')}</p>
    {preview.warnings.includes('private-material-filtered')&&<p role="status">{t('Private or credential-like content was filtered.','Conteúdo privado ou semelhante a credenciais foi filtrado.')}</p>}
    <div className="engineSupplement">
      <details><summary>{t('Generation settings','Configurações de geração')}</summary><dl>
        {Object.entries(preview.settings).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{typeof value==='boolean'?(value?t('On','Ativo'):t('Off','Inativo')):value}</dd></div>)}
      </dl></details>
      <details><summary>{t('Category inventory','Inventário de categorias')}</summary><ul>{preview.categories.map((item,index)=>
        <li key={index}>{item.name} · {item.count}</li>)}</ul></details>
      <details><summary>{t('Trackers and diegetic schemas','Rastreadores e esquemas diegéticos')}</summary>
        <ul>{[...preview.trackers,...preview.diegetic].map(item=><li key={item.id}>{item.name} · <code>{item.tag}</code></li>)}</ul></details>
    </div>
    <form className="engineInline" onSubmit={e=>{e.preventDefault();confirm()}}>
      <label className="editorField">{t('Imported preset name','Nome do preset importado')}
        <input value={name} maxLength={120} required onChange={e=>setName(e.target.value)}/></label>
      <button className="primary" disabled={busy||!name.trim()}>{t('Confirm import','Confirmar importação')}</button>
    </form>
  </section>
}

export function ActivationPanel({editor,draft,order,dirty,t}:{
  editor:EngineEditor;draft:EngineDraft;order:string;dirty:boolean;t:Translator
}){
  const [strategy,setStrategy]=useState<EngineBinding['strategy']>('native')
  const [mode,setMode]=useState<(typeof engineModes)[number]>('normal')
  const [group,setGroup]=useState(false)
  const [result,setResult]=useState<{key:string;draft:EngineDraft;value:EnginePreview}>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [filter,setFilter]=useState('diagnostics')
  const names=new Map(draft.modules.map(module=>[module.id,module.name]))
  const key=JSON.stringify([editor.base,order,strategy,mode,group])
  const visible=result?.key===key&&result.draft===draft?result.value:undefined
  const reasons:Record<string,[string,string]>={
    included:['Selected','Selecionado'],disabled:['Disabled in scope','Desativado no escopo'],separator:['Decorative separator','Separador decorativo'],
    mode:['Excluded by trigger','Excluído pelo gatilho'],'output-mode':['Excluded by output mode','Excluído pelo modo de saída'],
    conflict:['Suppressed by conflict','Suprimido por conflito'],dependency:['Required module inactive','Módulo exigido inativo']
  }
  const rules:Record<string,[string,string]>={
    'adaptive-over-lean':['Adaptive supersedes Lean','Adaptativo tem precedência sobre Enxuto'],
    'shortest-length':['Shortest active length wins','A menor extensão ativa prevalece'],
    'world-state-required':['World State is disabled','Estado do mundo está desativado'],
    'opening-and-end-over-opening':['Opening + End supersedes Opening Only','Abertura + fim prevalece sobre Somente abertura']
  }
  async function run(){
    setBusy(true);setError('')
    try{setResult({key,draft,value:await api<EnginePreview>('engine/preview',{
      base:editor.base,...(dirty?{draft}:{}),order,strategy,mode,group
    })})}catch(e){setError(engineError(e,t));setResult(undefined)}finally{setBusy(false)}
  }
  const diagnostics=visible?.trace.filter(item=>item.reason==='conflict'||item.reason==='dependency')??[]
  return <section className="panel engineActivation" aria-label={t('Activation preview','Prévia de ativação')}>
    <h3>{t('Activation preview','Prévia de ativação')}</h3>
    <p>{dirty?t('Unsaved draft','Rascunho não salvo'):t('Revision','Revisão')+' '+editor.number} · {order}. {t('Shows module selection before prompt compilation.','Mostra a seleção de módulos antes da compilação do prompt.')}</p>
    <div className="engineInline">
      <label className="editorField">{t('Compilation strategy','Estratégia de compilação')}
        <select aria-label={t('Compilation strategy','Estratégia de compilação')} value={strategy} onChange={e=>setStrategy(e.target.value as typeof strategy)}>
          {engineStrategies.map(item=><option key={item} value={item}>{strategyLabel(item,t)}</option>)}
        </select></label>
      <label className="editorField">{t('Preview generation mode','Modo de geração da prévia')}
        <select aria-label={t('Preview generation mode','Modo de geração da prévia')} value={mode} onChange={e=>setMode(e.target.value as typeof mode)}>
          {engineModes.map(item=><option key={item} value={item}>{t(...modeLabels[item])}</option>)}
        </select></label>
      <label className="engineCheck"><input type="checkbox" checked={group} disabled={mode==='continue'||mode==='impersonate'} onChange={e=>setGroup(e.target.checked)}/>{t('Group context','Contexto de grupo')}</label>
      <button className="primary" disabled={busy} onClick={()=>void run()}>{t('Run activation preview','Gerar prévia de ativação')}</button>
    </div>
    {error&&<p role="alert" className="notice">{error}</p>}
    {result&&!visible&&<p role="status">{t('Inputs changed. Run the preview again.','As entradas mudaram. Gere a prévia novamente.')}</p>}
    {visible&&<>
      <div className="engineMetrics" aria-live="polite">
        <div><strong>{visible.ordered.length}</strong><span>{t('selected','selecionados')}</span></div>
        <div><strong>{visible.trace.length-visible.ordered.length}</strong><span>{t('excluded','excluídos')}</span></div>
        <div><strong>{diagnostics.length}</strong><span>{t('conflicts and dependencies','conflitos e dependências')}</span></div>
      </div>
      {visible.review.length>0&&<p>{t('Some preferences require scene interpretation and stay unresolved.','Algumas preferências exigem interpretação da cena e permanecem sem resolução.')}</p>}
      <div className="engineTabs" role="group" aria-label={t('Preview result','Resultado da prévia')}>
        {[['diagnostics',t('Conflict diagnostics','Diagnósticos de conflito')],['order',t('Effective order','Ordem efetiva')],['all',t('Excluded modules','Módulos excluídos')]].map(([value,label])=>
          <button className="outline" key={value} aria-pressed={filter===value} onClick={()=>setFilter(value!)}>{label}</button>)}
      </div>
      {filter==='order'?<ol className="engineTrace">{visible.ordered.map(id=><li key={id}>{names.get(id)??id}</li>)}</ol>:
        <ul className="engineTrace">{(filter==='all'?visible.trace.filter(item=>item.reason!=='included'):diagnostics).map(item=><li key={item.module}>
          <strong>{names.get(item.module)??item.module}</strong><span>{t(...(reasons[item.reason]??['Excluded','Excluído']))}
            {item.rule?' · '+(rules[item.rule]?t(...rules[item.rule]!):item.rule.endsWith('-over-balanced')?
              t('Explicit creativity supersedes Balanced','A criatividade explícita prevalece sobre Equilibrada'):names.get(item.rule)??item.rule):''}</span></li>)}</ul>}
    </>}
  </section>
}

export function BindingsPanel({editor,order,data,t,busy,bind}:{
  editor:EngineEditor;order:string;data:EngineBindings;t:Translator;busy:boolean
  bind:(kind:'campaign'|'session',target:EngineTarget,value:EngineBinding|null)=>void
}){
  const [kind,setKind]=useState<'campaign'|'session'>('session')
  const [target,setTarget]=useState('')
  const [strategy,setStrategy]=useState<EngineBinding['strategy']>('native')
  const items=kind==='session'?data.sessions:data.campaigns
  const current=items.find(item=>item.id===target)
  const binding=current?.binding
  return <section className="panel engineBindings" aria-label={t('Preset bindings','Vínculos do preset')}>
    <h3>{t('Preset bindings','Vínculos do preset')}</h3>
    <p>{t('A campaign default applies to new sessions. Existing sessions keep their pinned revision until explicitly changed.',
      'O padrão da campanha vale para novas sessões. As sessões existentes mantêm a revisão fixada até uma alteração explícita.')}</p>
    <p><strong>{editor.draft.name} · {t('Revision','Revisão')} {editor.number} · {order}</strong></p>
    <div className="engineInline">
      <label className="editorField">{t('Binding type','Tipo de vínculo')}<select aria-label={t('Binding type','Tipo de vínculo')}
        value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setTarget('')}}>
        <option value="session">{t('Session','Sessão')}</option><option value="campaign">{t('Campaign default','Padrão da campanha')}</option></select></label>
      <label className="editorField">{t('Binding target','Destino do vínculo')}<select aria-label={t('Binding target','Destino do vínculo')}
        value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="">{t('Select a target','Selecione um destino')}</option>
        {items.map(item=><option key={item.id} disabled={item.archived} value={item.id}>{item.name}{item.campaign?' · '+item.campaign:''}</option>)}
      </select></label>
      <label className="editorField">{t('Binding strategy','Estratégia do vínculo')}<select aria-label={t('Binding strategy','Estratégia do vínculo')}
        value={strategy} onChange={e=>setStrategy(e.target.value as typeof strategy)}>
        {engineStrategies.map(item=><option key={item} value={item}>{strategyLabel(item,t)}</option>)}</select></label>
    </div>
    {current&&<p>{binding?t('Pinned revision','Revisão fixada')+' · '+(current.presetName?current.presetName+' · '+current.revisionNumber:binding.revision)+' · '+binding.order:t('No preset bound','Nenhum preset vinculado')}</p>}
    <div className="libraryActions">
      <button className="primary" disabled={!current||editor.archived||busy} onClick={()=>{
        if(current)bind(kind,current,{...editor.base,order,strategy})
      }}>{t('Bind selected revision','Vincular revisão selecionada')}</button>
      <button className="outline" disabled={!current||!binding||busy} onClick={()=>{if(current)bind(kind,current,null)}}>
        {t('Remove binding','Remover vínculo')}</button>
    </div>
  </section>
}
