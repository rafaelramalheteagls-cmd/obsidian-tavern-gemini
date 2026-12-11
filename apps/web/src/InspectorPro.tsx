import {useEffect,useState} from 'react'
import type {AttemptInspection,Inspection,Review,Start,View} from '@tavern/contracts'
import {BudgetDetails} from './BudgetDetails.tsx'
import {CompilationStatus,diagnosticText} from './CompilationStatus.tsx'
import {Activation,Diagnostics,Fingerprint,MacroTrace,MessageViews,modeName,type MessageMode} from './InspectorSections.tsx'
import {Comparison,ExportPanel,History,OmpDetails} from './InspectorEvidence.tsx'
import type {Translator} from './workspace.tsx'
import './inspector.css'

const operations=['normal','continue','regenerate','alternative','impersonate'] as const
export default function InspectorPro({inspection,review,view,text,t,last,close,compile,activate,authorize,busy,locked,problem,initialAttempt}:{
  inspection:Inspection;review:Review|undefined;view:View;text:string;t:Translator;last:boolean;close:()=>void;
  compile:(mode:Start['mode'])=>void;activate:(mode:Start['mode'])=>void;authorize:()=>void;busy:boolean;locked:boolean;problem:string;
  initialAttempt?:AttemptInspection|undefined
}){
  const [full,setFull]=useState(false),[search,setSearch]=useState(''),[status,setStatus]=useState('')
  const [section,setSection]=useState(initialAttempt?'history':'overview')
  const [openCompare,setOpenCompare]=useState(false),[openHistory,setOpenHistory]=useState(!!initialAttempt)
  const [mode,setMode]=useState<MessageMode>('canonical')
  const [messageReset,setMessageReset]=useState(0)
  const [history,setHistory]=useState(initialAttempt)
  const [retained,setRetained]=useState(initialAttempt?.inspection)
  const current=retained&&history?.usage?{...retained,usage:history.usage}:retained??inspection
  const {pro,binding,budget,ledger}=current
  const ctx=pro?.context
  const eligible=pro?.kind==='activation-only'?false:current.dispatchEligible??current.status!=='blocked'
  const historical=!!retained||last||pro?.kind==='retained'
  const query=search.trim().toLocaleLowerCase()
  const heading=(id:string)=>document.getElementById('inspect-'+id)
  function focusInPane(target:HTMLElement|undefined|null,center=false){
    const pane=target?.closest<HTMLElement>('.inspectScroll')
    if(!pane||!target)return
    const searchHeight=pane.querySelector('.inspectSearch')?.getBoundingClientRect().height??0
    const offset=center?Math.max(searchHeight+8,(pane.clientHeight-target.offsetHeight)/2):searchHeight+8
    pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top-offset
    target.focus({preventScroll:true})
  }
  function reveal(id:string){
    setSection(id)
    if(id==='compare')setOpenCompare(true)
    if(id==='history')setOpenHistory(true)
    let destination:HTMLElement|undefined
    if(id==='model'||id==='budget'){
      const entries=document.querySelectorAll<HTMLDetailsElement>('#inspect-budget .budgetDetails>details')
      const detail=id==='model'&&current.effectiveModel?entries[0]:id==='budget'?entries[current.effectiveModel?1:0]:undefined
      if(detail){
        for(const entry of entries)entry.open=entry===detail
        destination=detail.querySelector('summary')??undefined
      }
    }
    requestAnimationFrame(()=>focusInPane(destination??heading(id==='model'?'budget':id)))
  }
  useEffect(()=>{if(initialAttempt)reveal('history')},[])
  function copy(value:string){
    void navigator.clipboard.writeText(value).then(()=>setStatus(t('Copied','Copiado')),
      ()=>setStatus(t('Clipboard unavailable','Área de transferência indisponível')))
  }
  function jump(position:number){
    setMode('projected');setSearch('');setSection('messages');setMessageReset(previous=>previous+1)
    requestAnimationFrame(()=>{
      const target=heading('message-'+position)
      if(target instanceof HTMLDetailsElement)target.open=true
      focusInPane(target,true)
    })
  }
  const sections=[
    ['overview',t('Overview','Visão geral')],['messages',t('Messages','Mensagens')],['activation',t('Activation','Ativação')],
    ['macros',t('Macro Trace','Macros')],['budget',t('Budget','Orçamento')],['model',t('Model','Modelo')],
    ['omp',t('OMP Contracts','Contratos OMP')],['diagnostics',t('Diagnostics','Diagnósticos')],
    ...(review?[]:[['compare',t('Compare','Comparar')],['history',t('History','Histórico')]]),
    ['export',t('Export','Exportar')]
  ] as const
  const number=(value:number)=>new Intl.NumberFormat(t('en-US','pt-BR')).format(value)
  const missing=!!review&&review.profile.auth==='required'&&!review.profile.provisioned&&review.profile.base.startsWith('https:')
  const credential=review?.profile.base.startsWith('http:')?t('Synthetic mock','Simulação local'):
    review?.profile.auth==='keyless'||review?.profile.auth==='optional'&&!review?.profile.provisioned?
      t('No credential','Sem credencial'):review?.profile.provisioned?t('Bound credential','Credencial vinculada'):
        t('Credential required','Credencial necessária')
  const statusText=review?t('Waiting for authorization','Aguardando autorização'):historical?t('Last request · retained evidence','Última solicitação · evidência retida'):
    pro?.kind==='activation-only'?t('Activation-only preview','Prévia apenas da ativação'):t('Next prompt preview','Prévia do próximo prompt')
  const stats:[string,string][]=[
    [t('Operation','Operação'),modeName(current.mode,t)],
    [t('Strategy','Estratégia'),binding?(binding.strategy==='native'?t('Native','Nativa'):t('Compatibility','Compatibilidade')):'—'],
    [t('Preset revision','Revisão do preset'),binding?[(ctx?.presetName??binding.preset),binding.revision].join(' · '):'—'],
    [t('Prompt-order scope','Escopo da ordem do prompt'),binding?.order??'—'],
    [t('Character revision','Revisão do personagem'),ctx?.character??'—'],
    [t('Persona revision','Revisão da persona'),ctx?.persona??'—'],
    [t('Session / branch','Sessão / ramificação'),ctx?.session?ctx.session+' / '+ctx.branch:view.guard.branch],
    [t('Model profile revision','Revisão do perfil de modelo'),current.effectiveModel?.profile.revision??'—'],
    [t('Provider / model','Provedor / modelo'),ctx?[ctx.provider==='offline'?t('Offline demo','Demonstração offline'):ctx.provider,ctx.model].join(' · '):'—'],
    [t('Dispatch eligibility','Elegibilidade de envio'),historical?t('Historical evidence','Evidência anterior'):eligible?t('Plan eligible','Plano elegível'):t('Blocked or unavailable','Bloqueado ou indisponível')],
    [t('Estimated input','Entrada estimada'),pro?.kind==='activation-only'?'—':number(budget.input)],
    [t('Output reservation','Reserva de saída'),pro?.kind==='activation-only'?'—':number(budget.output)],
    [t('Safety margin','Margem de segurança'),pro?.kind==='activation-only'?'—':number(budget.margin)],
    [t('Separate reasoning reserve','Reserva separada de raciocínio'),pro?.kind==='activation-only'?'—':number(ledger?.reasoning??0)],
    [t('Remaining input capacity','Capacidade de entrada restante'),pro?.kind==='activation-only'?'—':
      number(ledger?.remaining??(budget.contextLimit-budget.input-budget.margin-budget.output))],
    [t('Messages / modules','Mensagens / módulos'),current.messages.length+' / '+current.trace.length],
    [t('Blocking / notice diagnostics','Bloqueios / avisos'),(current.diagnostics?.filter(row=>row.severity==='blocked').length??0)+' / '+
      (current.diagnostics?.filter(row=>row.severity==='limited').length??0)]
  ]
  return <div className="inspectorWorkspace" data-fullscreen={full}>
    <header className="inspectHeader">
      <div><h2>Prompt Inspector Pro</h2><p>{statusText}</p></div>
      <div className="inspectHeaderActions">
        <button type="button" className="outline inspectFullscreen" aria-pressed={full} onClick={()=>setFull(!full)}>
          {full?t('Exit fullscreen','Sair da tela cheia'):t('Fullscreen','Tela cheia')}</button>
        <button type="button" className="outline" autoFocus onClick={close} aria-label={t('Close','Fechar')}>{t('Close','Fechar')}</button>
      </div>
    </header>
    <div className="inspectWorkspaceBody">
      <nav className="inspectNav" aria-label={t('Inspector sections','Seções do inspetor')}>
        <div className="inspectDesktopNav">{sections.map(([id,label])=><button key={id} type="button" aria-current={section===id?'location':undefined} onClick={()=>reveal(id)}>{label}</button>)}</div>
        <label className="inspectMobileNav">{t('Inspector section','Seção do inspetor')}<select aria-label={t('Inspector section','Seção do inspetor')}
          value={section} onChange={e=>reveal(e.target.value)}>
          {sections.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      </nav>
      <div className="inspectScroll">
        <label className="inspectSearch">{t('Search inspection','Buscar na inspeção')}<input type="search" value={search}
          onChange={event=>setSearch(event.target.value)} placeholder={t('Message content, module or macro','Mensagem, módulo ou macro')}/></label>
        <section id="inspect-overview" className="inspectSection" tabIndex={-1}>
          <h3>{t('Overview','Visão geral')}</h3>
          {retained&&<button className="outline" type="button" onClick={()=>{setRetained(undefined);setHistory(undefined)}}>{t('Return to current preview','Voltar à prévia atual')}</button>}
          {review&&<div className="reviewBox">
            <p>{review.profile.base}/chat/completions · {review.profile.model}</p>
            <p>{review.profile.timeoutMs/1000}s · {credential} · {t('No retries','Sem tentativas extras')}</p>
            <p>{t('Review expires','A revisão expira')} {new Date(review.expires).toLocaleTimeString(t('en-US','pt-BR'))}
              {review.profile.inputCeiling?' · '+t('Input ceiling','Limite de entrada')+' '+review.profile.inputCeiling:''}</p>
            <p>{budget.input} / {budget.contextLimit} {t('tokens','tokens')}</p>
          </div>}
          <dl className="inspectFacts">{stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <Fingerprint label="SHA-256" value={current.digest} t={t} copy={copy}/>
          {historical?<p>{t('This is retained application evidence. Check attempt history for recorded transport or usage.',
            'Esta é uma evidência retida pelo aplicativo. Consulte a tentativa para ver transporte ou uso registrado.')}</p>:
            <p>{t('A preview provides no evidence of provider receipt.','Uma prévia não comprova recebimento pelo provedor.')}</p>}
          {!review&&!retained&&(binding||current.effectiveModel)&&<form className="compileOperation" onSubmit={event=>{
            event.preventDefault()
            const choice=String(new FormData(event.currentTarget).get('mode')) as Start['mode']
            if((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='activation')activate(choice)
            else compile(choice)
          }}><label>{t('Inspect operation','Inspecionar operação')}<select name="mode" key={current.mode} defaultValue={current.mode}>
            {operations.map(option=><option key={option} value={option}>{modeName(option,t)}</option>)}
          </select></label><button className="outline" type="submit" disabled={busy}>{t('Compile preview','Compilar prévia')}</button>
          {binding&&<button className="outline" type="submit" value="activation" disabled={busy}>{t('Preview activation','Prévia da ativação')}</button>}</form>}
          {review&&<>
            <Fingerprint label={t('Messages','Mensagens')} value={review.messagesHash} t={t} copy={copy}/>
            <Fingerprint label={t('Request body','Corpo da solicitação')} value={review.bodyHash} t={t} copy={copy}/>
          </>}
          {problem&&<p role="alert" className="inspectDiagnostic">{diagnosticText(problem,t)}</p>}
          <CompilationStatus inspection={current} t={t}>
            <Diagnostics inspection={current} t={t}/>
            <MacroTrace inspection={current} t={t} query={query}/>
          </CompilationStatus>
        </section>
        <MessageViews key={current.digest+'-'+messageReset} inspection={current} t={t} query={query} mode={mode} setMode={setMode} copy={copy}/>
        <Activation inspection={current} t={t} query={query} jump={jump}/>
        <section id="inspect-budget" className="inspectSection" tabIndex={-1}>
          <h3>{t('Context Budget','Orçamento de contexto')}</h3>
          <BudgetDetails inspection={current} t={t}/>
          {!ledger&&<p>{t('Detailed budget ledger unavailable for this artifact.','O detalhamento do orçamento está indisponível para este artefato.')}</p>}
        </section>
        <section id="inspect-omp" className="inspectSection" tabIndex={-1}>
          <h3>{t('OMP Contracts','Contratos OMP')}</h3>
          <OmpDetails contract={pro?.omp} continuation={pro?.continuation} mode={current.mode} t={t}/>
        </section>
        {!review&&(openCompare?<Comparison view={view} text={text} bound={!!inspection.binding} t={t}/>:
          <section id="inspect-compare" className="inspectSection" tabIndex={-1}><h3>{t('Offline Compilation Comparison','Comparação de compilação offline')}</h3>
            <button className="outline" type="button" onClick={()=>reveal('compare')}>{t('Open comparison','Abrir comparação')}</button></section>)}
        {!review&&(openHistory?<History view={view} t={t} copy={copy} initial={initialAttempt} viewedDigest={retained?.digest}
          choose={value=>{setHistory(value);setRetained(undefined)}} show={artifact=>{setRetained(artifact);reveal('messages')}}/>:
          <section id="inspect-history" className="inspectSection" tabIndex={-1}><h3>{t('Historical Attempts','Tentativas anteriores')}</h3>
            <button className="outline" type="button" onClick={()=>reveal('history')}>{t('Open attempt history','Abrir histórico de tentativas')}</button></section>)}
        <ExportPanel key={current.digest+':'+(history?.attempt.id??'')} inspection={current} history={history} t={t} copy={copy}/>
      </div>
    </div>
    <p role="status" className="inspectFeedback">{status}</p>
    {review&&<footer className="inspectApproval">
      <p>{missing?t('Save a Windows credential in API Connections to continue.','Configure a credencial do Windows em Conexões de API.'):
        t('Approve one request with the reviewed messages. Provider charges may apply.','Aprove um envio com as mensagens revisadas. Pode haver cobrança.')}</p>
      <button type="button" onClick={close}>{t('Cancel','Cancelar')}</button>
      <button type="button" className="primary" disabled={locked||missing} onClick={authorize}>
        {t('Authorize & send once','Autorizar e enviar uma vez')}</button>
    </footer>}
  </div>
}
