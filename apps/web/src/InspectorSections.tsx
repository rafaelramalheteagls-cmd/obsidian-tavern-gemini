import {useMemo,useState} from 'react'
import type {Inspection,InspectorMessage,InspectorSource} from '@tavern/contracts'
import {diagnosticText} from './CompilationStatus.tsx'
import {redactCopiedText} from './inspector-export.ts'
import type {Translator} from './workspace.tsx'

type Row=Inspection['trace'][number]
export type Copy=(value:string)=>void
const categories:Record<string,[string,string]>={
  context:['Context','Contexto'],foundation:['Foundation','Fundação'],style:['Style','Estilo'],length:['Length','Extensão'],
  character:['Character','Personagem'],world:['World','Mundo'],genre:['Genre','Gênero'],mature:['Mature content','Conteúdo adulto'],
  gameplay:['Gameplay','Jogabilidade'],'special-mode':['Special mode','Modo especial'],protocol:['Protocol','Protocolo'],
  reasoning:['Reasoning','Raciocínio'],compatibility:['Compatibility','Compatibilidade'],creativity:['Creativity','Criatividade'],
  tracker:['Trackers','Rastreadores'],diegetic:['Diegetic interfaces','Interfaces diegéticas'],
  'generation-mode':['Generation mode','Modo de geração'],uncategorized:['Other modules','Outros módulos'],
  modules:['Narrative modules','Módulos narrativos'],history:['History','Histórico'],lorebook:['Lorebook','Livro de contexto'],
  persona:['Persona','Persona'],state:['State','Estado']
}
const reasons:Record<string,[string,string]>={
  included:['Selected','Selecionado'],disabled:['Disabled','Desativado'],clamped:['Depth clamped','Profundidade ajustada'],
  mode:['Excluded by operation','Excluído pela operação'],'output-mode':['Excluded by output mode','Excluído pelo modo de saída'],
  budget:['Removed by budgeting','Removido pelo orçamento'],separator:['Separator','Separador'],
  conflict:['Suppressed by conflict','Suprimido por conflito'],dependency:['Required dependency inactive','Dependência obrigatória inativa'],
  empty:['Empty','Vazio'],unavailable:['Unavailable','Indisponível'],'macro-only':['Macro-only module','Módulo somente de macro'],
  'impersonate-context':['Excluded from player draft','Excluído do rascunho do jogador'],
  'implicit-history':['History anchor','Âncora de histórico']
}
export const categoryName=(value:string,t:Translator)=>categories[value]?t(...categories[value]!):value
export const reasonName=(value:string,t:Translator)=>reasons[value]?t(...reasons[value]!):value
export function roleName(role:string,t:Translator){
  return role==='system'?t('System','Sistema'):role==='developer'?t('Developer','Desenvolvedor'):
    role==='user'?t('User','Usuário'):t('Assistant','Assistente')
}
export function modeName(mode:string,t:Translator){
  const names:Record<string,[string,string]>={normal:['Normal','Normal'],continue:['Continue','Continuar'],
    regenerate:['Regenerate','Regenerar'],alternative:['Generated alternative','Alternativa gerada'],
    impersonate:['Impersonate','Interpretar usuário']}
  return names[mode]?t(...names[mode]!):mode
}
export function Fingerprint({label,value,t,copy}:{label:string;value:string;t:Translator;copy:Copy}){
  return <div className="inspectFingerprint">
    <span>{label} <code title={value}>{value.length>24?value.slice(0,10)+'…'+value.slice(-6):value}</code>
      {value.length>24&&<span className="inspectVisuallyHidden">{value}</span>}</span>
    <button className="outline" type="button" aria-label={t('Copy full fingerprint','Copiar impressão digital completa')+' · '+label}
      onClick={()=>copy(value)}>{t('Copy','Copiar')}</button>
  </div>
}
export function Diagnostics({inspection,t}:{inspection:Inspection;t:Translator}){
  const grouped=new Map<string,NonNullable<Inspection['diagnostics']>>()
  function group(code:string){
    if(code.includes('macro'))return t('Macros','Macros')
    if(code.includes('budget')||code.includes('overflow')||code==='message-limit')return t('Context limits','Limites de contexto')
    if(code.startsWith('omp-')||code.startsWith('missing-continue'))return t('Output contracts','Contratos de saída')
    if(code.startsWith('model-')||code.includes('prefill')||code.includes('role'))return t('Provider compatibility','Compatibilidade do provedor')
    return t('Configuration and activation','Configuração e ativação')
  }
  const unique=new Map<string,NonNullable<Inspection['diagnostics']>>()
  for(const item of inspection.diagnostics??[]){
    const key=[item.severity,item.code].join('/')
    const related=unique.get(key)??[]
    related.push(item);unique.set(key,related)
  }
  for(const row of inspection.trace){
    if(!['dependency','conflict'].includes(row.reason))continue
    const values=grouped.get(row.reason)??[]
    values.push({code:row.rule??row.reason,module:row.name??row.module??row.id,severity:'limited'})
    grouped.set(row.reason,values)
  }
  return <div id="inspect-diagnostics" className="inspectDiagnostics" tabIndex={-1}>
    <h3>{t('Diagnostics','Diagnósticos')}</h3>
    {!unique.size&&!grouped.size&&<p>{t('No compilation diagnostics.','Nenhum diagnóstico de compilação.')}</p>}
    {[...unique.values()].sort((a,b)=>a[0]!.severity.localeCompare(b[0]!.severity)).map(items=>{
      const first=items[0]!
      return <div key={first.severity+'-'+first.code} className="inspectDiagnostic" data-severity={first.severity}>
        <p><strong>{first.severity==='blocked'?t('Blocking','Bloqueante'):t('Notice','Aviso')} · {group(first.code)}</strong></p>
        <p>{diagnosticText(first.code,t)}{items.length>1?' × '+items.length:''}</p>
        <details><summary>{t('Diagnostic details','Detalhes do diagnóstico')}</summary><code>{first.code}</code>
          {items.some(item=>item.module)&&<ul>{items.filter(item=>item.module).map((item,index)=><li key={index}>
            {inspection.trace.find(row=>row.id===item.module)?.name??item.module} · <code>{item.module}</code></li>)}</ul>}
        </details>
      </div>
    })}
    {[...grouped].map(([kind,items])=><details className="inspectDiagnostic" key={kind}>
      <summary>{t('Notice','Aviso')} · {reasonName(kind,t)} · {items.length}</summary>
      <ul>{items.map((item,index)=><li key={index}>{item.module} · <code>{item.code}</code></li>)}</ul>
    </details>)}
  </div>
}
export function MacroTrace({inspection,t,query}:{inspection:Inspection;t:Translator;query:string}){
  const rows=new Map(inspection.trace.map(row=>[row.id,row]))
  const events=inspection.macroEvents??[]
  return <div id="inspect-macros" tabIndex={-1}>
    <h3>{t('Macro Trace','Rastreamento de macros')}</h3>
    {events.length?<details><summary>{t('Macro evaluation','Avaliação de macros')} · {events.length}</summary>
      <p>{t('Template token estimates before / after expansion','Estimativas dos modelos antes / depois da expansão')} · {inspection.rawTemplateTokens} / {inspection.expandedTemplateTokens}</p>
      <p>{t('Variable names and execution metadata','Nomes de variáveis e metadados da execução')}</p>
      <ol className="inspectMacroList">{events.filter(event=>[event.module,rows.get(event.module)?.name,event.type,event.variable].join(' ')
        .toLocaleLowerCase().includes(query)).map(event=>{
        const source=rows.get(event.module)
        return <li key={event.sequence}>
          <strong>{source?.name??event.module}</strong> <code>{event.module}</code>
          <div>{event.sequence} · {event.type} · {event.effect}{event.variable&&<> · <code>{event.variable}</code></>}</div>
          <small>{t('Declaration','Declaração')} {source?.definitionIndex===undefined?'—':source.definitionIndex+1} · {t('Evaluation','Avaliação')} {source?.evaluationIndex??'—'} ·
            {' '+t('Raw / expanded','Bruto / expandido')} {source?.rawTokens??'—'} / {source?.expandedTokens??'—'}{source?.reason==='macro-only'?' · '+reasonName('macro-only',t):''}</small>
        </li>
      })}</ol>
    </details>:<p>{t('No safe macro events are available.','Nenhum evento de macro disponível.')}</p>}
  </div>
}
export type MessageMode='canonical'|'projected'|'parameters'
export function MessageViews({inspection,t,query,mode,setMode,copy}:{inspection:Inspection;t:Translator;query:string;
  mode:MessageMode;setMode:(mode:MessageMode)=>void;copy:Copy}){
  const [role,setRole]=useState(''),[source,setSource]=useState('')
  const [expansion,setExpansion]=useState({version:0,open:false})
  const {pro}=inspection
  const projected=inspection.messages.map((message,index)=>({...message,role:pro?.request?.roles[index]??inspection.projectedRoles?.[index]??message.role}))
  const canonical=pro?.canonical??inspection.messages
  const request=pro?.request
  const rows=mode==='projected'?projected:canonical
  const provenance=mode==='projected'?pro?.projectedSources:pro?.canonicalSources
  const costs=mode==='projected'?pro?.projectedCosts:pro?.canonicalCosts
  const modules=useMemo(()=>new Map(inspection.trace.map(row=>[row.id,row])),[inspection.trace])
  const meta=(items:InspectorSource[])=>items.map(item=>[item.id,categoryName(item.category,t),modules.get(item.trace)?.name].filter(Boolean).join(' ')).join(' ')
  const displayed=rows.flatMap((item,index)=>{
    const sources=provenance?.[index]??[]
    if((role&&item.role!==role)||(source&&!sources.some(row=>row.category===source))||
      (query&&!(item.content+' '+meta(sources)).toLocaleLowerCase().includes(query)))return []
    return [{item,index,sources}]
  })
  const canCopy=inspection.status!=='blocked'&&inspection.pro?.kind!=='activation-only'&&inspection.messages.length>0
  return <section id="inspect-messages" className="inspectSection" tabIndex={-1}>
    <h3>{t('Final Messages','Mensagens finais')}</h3>
    <div className="inspectTabs" role="group" aria-label={t('Message representations','Representações das mensagens')}>
      {([['canonical',t('Canonical messages','Mensagens canônicas')],['projected',t('Projected provider messages','Mensagens projetadas para o provedor')],
        ['parameters',t('Safe request parameters','Parâmetros seguros da solicitação')]] as const).map(([value,label])=>
        <button className="outline" type="button" aria-pressed={mode===value} key={value} onClick={()=>setMode(value)}>{label}</button>)}
    </div>
    {!canCopy?<p>{t('No exact message sequence is available for this artifact.','Este artefato não inclui uma sequência exata de mensagens.')}</p>:<>
      <div className="inspectCopyTools">
        <p>{t('Copies include visible narrative and redact recognized key patterns.','As cópias incluem a narrativa visível e ocultam padrões reconhecidos de chaves.')}</p>
        <button className="outline" type="button" onClick={()=>copy(JSON.stringify(canonical.map(message=>({...message,content:redactCopiedText(message.content)})),null,2))}>{t('Copy compiled message array','Copiar lista de mensagens compiladas')}</button>
        {request&&<button className="outline" type="button" onClick={()=>copy(JSON.stringify({
          ...Object.fromEntries(Object.entries(request.parameters).map(([key,value])=>[key,typeof value==='string'?redactCopiedText(value):value])),
          messages:projected.map(message=>({...message,content:redactCopiedText(message.content)}))
        },null,2))}>
          {t('Copy redacted projected request','Copiar solicitação projetada sem segredos')}</button>}
      </div>
      {mode==='parameters'?request?<div>
        <p>{request.kind==='http-body'?t('Projected HTTP request body.','Corpo HTTP projetado.'):
          t('Local gateway completion parameters.','Parâmetros de geração do gateway local.')}</p>
        <pre>{JSON.stringify(request.parameters,null,2)}</pre>
        {request.bodyHash&&<Fingerprint label={t('Request body','Corpo da solicitação')} value={request.bodyHash} t={t} copy={copy}/>}
        {request.messagesHash&&<Fingerprint label={t('Messages','Mensagens')} value={request.messagesHash} t={t} copy={copy}/>}
      </div>:<p>{t('Exact request parameters are unavailable.','Parâmetros exatos indisponíveis.')}</p>:<>
        <div className="inspectFilters">
          <label>{t('Filter message role','Filtrar papel da mensagem')}<select value={role} onChange={e=>setRole(e.target.value)}>
            <option value="">{t('All roles','Todos os papéis')}</option>
            {[...new Set([...canonical,...projected].map(row=>row.role))].map(value=><option value={value} key={value}>{roleName(value,t)}</option>)}
          </select></label>
          <label>{t('Filter message source','Filtrar origem da mensagem')}<select value={source} onChange={e=>setSource(e.target.value)}>
            <option value="">{t('All sources','Todas as origens')}</option>
            {[...new Set(provenance?.flat().map(row=>row.category))].map(value=><option value={value} key={value}>{categoryName(value,t)}</option>)}
          </select></label>
          <button className="outline" type="button" onClick={()=>setExpansion(prev=>({version:prev.version+1,open:true}))}>{t('Expand messages','Expandir mensagens')}</button>
          <button className="outline" type="button" onClick={()=>setExpansion(prev=>({version:prev.version+1,open:false}))}>{t('Collapse messages','Recolher mensagens')}</button>
        </div>
        {!displayed.length&&<p>{t('No messages match the filters.','Nenhuma mensagem corresponde aos filtros.')}</p>}
        {displayed.map(({item,index,sources})=><MessageCard key={mode+'-'+expansion.version+'-'+index} item={item} index={index}
          sources={sources} modules={modules} cost={costs?.[index]} copy={copy} t={t}
          open={expansion.version?expansion.open:index<3}/>)}
      </>}
    </>}
  </section>
}
function MessageCard({item,index,sources,modules,cost,copy,t,open}:{item:InspectorMessage;index:number;sources:InspectorSource[];
  modules:Map<string,Row>;cost:number|undefined;copy:Copy;t:Translator;open:boolean}){
  const details=[...new Set(sources.map(item=>item.trace))]
  return <details className="block inspectMessage" data-role={item.role} id={'inspect-message-'+index} open={open} tabIndex={-1}>
    <summary><strong>{index+1} · {roleName(item.role,t)}</strong>{cost!==undefined&&<small>{cost} {t('estimated tokens','tokens estimados')}</small>}</summary>
    {!!details.length&&<div className="inspectSources">{details.map(id=>{
      const row=modules.get(id)
      return <div key={id}>{row?.name??categoryName(sources.find(item=>item.trace===id)?.category??id,t)} · <code>{id}</code>
        {row?.placement?' · '+row.placement:''}{row?.depth!==undefined&&row.depth!==null?' · '+t('Depth','Profundidade')+' '+row.depth:''}</div>
    })}</div>}
    <p className="inspectMessageText" dir="auto">{item.content}</p>
    <button className="outline" type="button" onClick={()=>copy(redactCopiedText(item.content))}>{t('Copy message','Copiar mensagem')} {index+1}</button>
  </details>
}
export function Activation({inspection,t,query,jump}:{inspection:Inspection;t:Translator;query:string;jump:(position:number)=>void}){
  const [filter,setFilter]=useState('')
  const grouped=new Map<string,Row[]>()
  for(const row of inspection.trace){
    if(filter&&row.reason!==filter||![row.id,row.name,reasonName(row.reason,t)].join(' ').toLocaleLowerCase().includes(query))continue
    const category=row.category??'uncategorized'
    const items=grouped.get(category)??[]
    items.push(row);grouped.set(category,items)
  }
  const displayReasons=[...new Set(inspection.trace.map(row=>row.reason))].sort()
  return <section id="inspect-activation" className="inspectSection" tabIndex={-1}>
    <h3>{t('Module Activation','Ativação dos módulos')}</h3>
    <p>{t('Module trace','Rastreamento dos módulos')} · {inspection.trace.length}</p>
    <label className="inspectField">{t('Filter activation decision','Filtrar decisão de ativação')}<select value={filter} onChange={e=>setFilter(e.target.value)}>
      <option value="">{t('All decisions','Todas as decisões')}</option>
      {displayReasons.map(value=><option key={value} value={value}>{reasonName(value,t)}</option>)}
    </select></label>
    {!grouped.size&&<p>{t('No modules match the filters.','Nenhum módulo corresponde aos filtros.')}</p>}
    {[...grouped].map(([category,rows],index)=><details className="inspectModuleGroup" key={category} open={index===0||!!query||!!filter}>
      <summary>{categoryName(category,t)} · {rows.length}</summary>
      {rows.map(row=><div className="inspectModuleRow" key={row.id}>
        <div><strong>{row.name??row.id}</strong>{row.name&&<> · <code>{row.id}</code></>}</div>
        <div>{reasonName(row.reason,t)}{row.enabled&&row.reason!=='included'?' · '+t('Enabled in order','Ativado na ordem'):''}
          {row.selected&&row.reason!=='included'?' · '+t('Selected for evaluation','Selecionado para avaliação'):''}
          {row.rule&&<> · <code>{row.rule}</code></>}</div>
        {(row.positions??(row.position===null?[]:[row.position])).map(position=><button type="button" className="outline"
          key={position} onClick={()=>jump(position)}>{t('Show emitted message','Mostrar mensagem emitida')} {position+1}</button>)}
      </div>)}
    </details>)}
  </section>
}
