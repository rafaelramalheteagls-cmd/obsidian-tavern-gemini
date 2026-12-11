import {useEffect,useState,type ReactNode} from 'react'
import type {EngineBinding,EngineBindings,EngineDraft,EngineEditor,EngineImport,EngineLibraryItem,EngineRevision,EngineTarget} from '@tavern/contracts'
import {api,previewPresetFile} from './api.ts'
import {Icon} from './icons.tsx'
import {ActivationPanel,BindingsPanel,engineError,ImportReview} from './EnginePanels.tsx'
import {AdvancedProtocols,ModuleManager,QuickConfiguration} from './EngineModules.tsx'
import type {Translator} from './workspace.tsx'

const sections=['library','quick','modules','advanced','history'] as const
type Section=(typeof sections)[number]
export type EngineContext={view:string;preset?:string;revision?:number;scope?:string;enabled?:number;dirty?:boolean}
const labels:Record<Section,[string,string]>={
  library:['Preset Library','Biblioteca de presets'],quick:['Quick Configuration','Configuração rápida'],
  modules:['Module Manager','Gerenciador de módulos'],advanced:['Advanced Protocols','Protocolos avançados'],history:['Revision History','Histórico de revisões']
}

export function EngineWorkspace({t,toolbar,canLeave,dirtyChanged,contextChanged}:{
  t:Translator;toolbar:ReactNode;canLeave:()=>boolean;dirtyChanged:(dirty:boolean)=>void;contextChanged:(value:EngineContext)=>void
}){
  const [section,setSection]=useState<Section>('library')
  const [items,setItems]=useState<EngineLibraryItem[]>([])
  const [editor,setEditor]=useState<EngineEditor>()
  const [draft,setDraft]=useState<EngineDraft>()
  const [order,setOrder]=useState('')
  const [selected,setSelected]=useState('')
  const [imported,setImported]=useState<EngineImport>()
  const [importName,setImportName]=useState('')
  const [createName,setCreateName]=useState('')
  const [search,setSearch]=useState('')
  const [showArchived,setShowArchived]=useState(false)
  const [bindings,setBindings]=useState<EngineBindings>({campaigns:[],sessions:[]})
  const [showBindings,setShowBindings]=useState(false)
  const [busy,setBusy]=useState(true)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const [unapplied,setUnapplied]=useState(false)
  const isDirty=!!draft&&!!editor&&draft!==editor.draft
  const readonly=busy||!!editor&&(editor.archived||editor.head!==editor.base.revision)
  const view=t(...labels[section])
  const enabled=draft?.orders.find(scope=>scope.id===order)?.entries.filter(row=>
    row.enabled&&draft.modules.find(module=>module.id===row.module)?.kind!=='separator').length
  useEffect(()=>{dirtyChanged(isDirty||unapplied);return()=>dirtyChanged(false)},[isDirty,unapplied,dirtyChanged])
  useEffect(()=>{
    contextChanged({view,...(editor&&draft?{preset:draft.name,revision:editor.number,scope:order,enabled:enabled??0,dirty:isDirty||unapplied}:{})})
  },[view,editor,draft?.name,order,enabled,isDirty,unapplied,contextChanged])
  useEffect(()=>{
    void api<EngineLibraryItem[]>('engine').then(setItems).catch(e=>setError(engineError(e,t))).finally(()=>setBusy(false))
  },[])
  async function run(action:()=>Promise<void>){
    if(busy)return
    setBusy(true);setNotice('');setError('')
    try{await action()}catch(e){setError(engineError(e,t))}finally{setBusy(false)}
  }
  function show(result:EngineEditor,keep=false){
    setEditor(result);setDraft(result.draft);setImported(undefined);setUnapplied(false)
    setOrder(old=>keep&&result.draft.orders.some(scope=>scope.id===old)?old:result.draft.orders[0]!.id)
    if(!keep){setSelected('');setShowBindings(false)}
  }
  function open(base:EngineRevision,where:Section){
    if(!canLeave())return
    void run(async()=>{
      show(await api<EngineEditor>('engine/editor?'+new URLSearchParams(base)),where==='history')
      setSection(where)
    })
  }
  async function saveOperation(path:string,body:unknown,message:string,keep=true){
    const result=await api<EngineEditor>('engine/'+path,body)
    show(result,keep);setShowArchived(result.archived)
    setItems(await api<EngineLibraryItem[]>('engine'));setNotice(message)
  }
  function choose(next:Section){
    if(section==='advanced'&&next!==section&&unapplied){
      if(!window.confirm(t('Discard conflict rules that have not been applied?','Descartar as regras de conflito ainda não aplicadas?')))return
      setUnapplied(false)
    }
    setSection(next);setError('')
  }
  function openBindings(){
    if(showBindings){setShowBindings(false);return}
    void run(async()=>{setBindings(await api<EngineBindings>('engine/bindings'));setShowBindings(true)})
  }
  function bind(kind:'campaign'|'session',target:EngineTarget,binding:EngineBinding|null){
    void run(async()=>{
      setBindings(await api<EngineBindings>('engine/bind',{kind,target:target.id,expected:target.expected,binding}))
      setNotice(binding?t('Preset revision bound.','Revisão do preset vinculada.'):t('Preset binding removed.','Vínculo do preset removido.'))
    })
  }
  const matches=items.filter(item=>item.archived===showArchived&&item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
  const editing=editor&&draft?{editor,draft,order,t,readonly,change:setDraft}:undefined
  return <main className="workspace characterWorkspace engineWorkspace">
    <header>{toolbar}<h1>{t('Obsidian Engine','Motor Obsidian')}</h1></header>
    <div className="characterScroll engineScroll">
      <div className="engineHero">
        <div className="engineHeroMark"><Icon name="spark"/></div>
        <div><h2>{view}</h2><p>{t('Saved bindings enable supported preset compilation. Activation preview shows only module selection.',
          'Vínculos salvos permitem compilar presets compatíveis. A prévia de ativação mostra apenas a seleção de módulos.')}</p></div>
      </div>
      <div className="engineTabs" role="navigation" aria-label={t('Engine sections','Seções do motor')}>
        {sections.map(next=><button className="outline" key={next} aria-current={section===next?'page':undefined} onClick={()=>choose(next)}>{t(...labels[next])}</button>)}
      </div>
      {error&&<p className="notice" role="alert">{error}</p>}
      {notice&&<p className="notice" role="status">{notice}</p>}
      {section==='library'&&<>
        <section className="panel engineLibrary" aria-label={t('Preset Library','Biblioteca de presets')}>
          <div className="engineInline">
            <label className="editorField">{t('Search presets','Buscar presets')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
            <label className="engineCheck"><input type="checkbox" checked={showArchived} onChange={e=>setShowArchived(e.target.checked)}/>
              {t('Archived presets','Presets arquivados')}</label>
          </div>
          {matches.length?<ul className="enginePresetRows">{matches.map(item=><li key={item.id} className={editor?.base.preset===item.id?'selected':undefined}>
            <div><strong>{item.name}</strong><small>{t('Revision','Revisão')} {item.number} · {item.format?'Obsidian ST':t('Native preset','Preset nativo')}</small></div>
            <button className="outline" disabled={busy} aria-label={t('Open preset','Abrir preset')+' · '+item.name}
              onClick={()=>open({preset:item.id,revision:item.revision},'library')}>{t('Open preset','Abrir preset')}</button>
          </li>)}</ul>:<p>{busy?t('Loading presets…','Carregando presets…'):t('No presets in this view.','Nenhum preset nesta visualização.')}</p>}
          <div className="engineLibraryActions">
            <form className="engineInline" onSubmit={event=>{
              event.preventDefault()
              if(canLeave())void run(async()=>{await saveOperation('create',{name:createName},t('Preset created.','Preset criado.'),false);setCreateName('')})
            }}>
              <label className="editorField">{t('New preset name','Nome do novo preset')}<input required maxLength={120} value={createName} onChange={e=>setCreateName(e.target.value)}/></label>
              <button className="outline" disabled={busy||!createName.trim()}>{t('Create preset','Criar preset')}</button>
            </form>
            <label className="editorField">{t('Import Obsidian preset','Importar preset Obsidian')}
              <input type="file" accept=".json,application/json" disabled={busy} onChange={event=>{
                const file=event.target.files?.[0]
                event.target.value=''
                if(!file||!canLeave())return
                void run(async()=>{
                  setImported(undefined)
                  if(file.size>1024*1024)throw Error('preset-file-limit')
                  setImported(await previewPresetFile(file))
                  setImportName(file.name.replace(/\.json$/i,'').slice(0,120))
                })
              }}/></label>
          </div>
        </section>
        {imported&&<ImportReview preview={imported} name={importName} setName={setImportName} busy={busy} t={t} confirm={()=>{
          if(!canLeave())return
          void run(()=>saveOperation('confirm',{ticket:imported.ticket,name:importName},t('Preset imported and saved.','Preset importado e salvo.'),false))
        }}/>}
      </>}
      {editor&&draft&&(!imported||section!=='library')&&<section className="panel engineSelection" aria-label={t('Selected preset revision','Revisão selecionada do preset')}>
        <div className="characterHeading">
          <div><h3>{editor.draft.name}</h3><p>{t('Revision','Revisão')} {editor.number} · {editor.archived?
            t('Archived','Arquivado'):editor.base.revision!==editor.head?t('Historical · read only','Histórica · somente leitura'):
              isDirty||unapplied?t('Unsaved draft','Rascunho não salvo'):t('Saved','Salvo')}</p></div>
          <div className="libraryActions">
            {!readonly&&<button className="primary" disabled={!isDirty||unapplied}
              onClick={()=>void run(()=>saveOperation('save',{base:editor.base,draft},t('Revision saved.','Revisão salva.')))}>{t('Save Revision','Salvar revisão')}</button>}
            {(isDirty||unapplied)&&<button className="outline" disabled={busy} onClick={()=>{
              if(canLeave()){
                setDraft(editor.draft);setUnapplied(false);setError('');setSelected('')
                if(section==='advanced')setSection('modules')
              }
            }}>{t('Discard draft','Descartar rascunho')}</button>}
          </div>
        </div>
        <div className="fields">
          {section==='library'&&<label className="editorField">{t('Preset name','Nome do preset')}<input disabled={readonly} maxLength={120} value={draft.name}
            onChange={e=>setDraft({...draft,name:e.target.value})}/></label>}
          <label className="editorField">{t('Selected revision','Revisão selecionada')}<select aria-label={t('Selected revision','Revisão selecionada')} disabled={busy}
            value={editor.base.revision} onChange={e=>open({preset:editor.base.preset,revision:e.target.value},'history')}>
            {editor.history.map(revision=><option key={revision.id} value={revision.id}>{t('Revision','Revisão')} {revision.number} · {revision.name}</option>)}</select></label>
          <label className="editorField">{t('Order scope','Escopo da ordem')}<select aria-label={t('Order scope','Escopo da ordem')} value={order} onChange={e=>setOrder(e.target.value)}>
            {draft.orders.map(scope=><option key={scope.id} value={scope.id}>{scope.id}</option>)}</select></label>
        </div>
        {section==='library'&&<div className="libraryActions">
          <button className="outline" disabled={busy||isDirty} onClick={()=>void run(()=>
            saveOperation('duplicate',editor.base,t('Preset duplicated.','Preset duplicado.'),false))}>{t('Duplicate preset','Duplicar preset')}</button>
          {editor.head===editor.base.revision&&<button className="outline" disabled={busy||isDirty} onClick={()=>void run(()=>
            saveOperation('archive',{base:editor.base,archived:!editor.archived},editor.archived?t('Preset restored.','Preset restaurado.'):t('Preset archived.','Preset arquivado.')))}>
            {editor.archived?t('Restore preset','Restaurar preset'):t('Archive preset','Arquivar preset')}</button>}
          <button className="outline" disabled={busy||isDirty} onClick={openBindings}>{t('Manage bindings','Gerenciar vínculos')}</button>
        </div>}
      </section>}
      {section==='library'&&showBindings&&editor&&!imported&&!isDirty&&<BindingsPanel key={editor.base.preset}
        editor={editor} order={order} data={bindings} busy={busy} t={t} bind={bind}/>}
      {section!=='library'&&!editing&&<p className="libraryEmpty">{t('Open a preset in the Library to continue.','Abra um preset na Biblioteca para continuar.')}</p>}
      {editing&&section==='quick'&&<>
        <QuickConfiguration {...editing}/>
        <ActivationPanel editor={editing.editor} draft={editing.draft} order={order} dirty={isDirty} t={t}/>
      </>}
      {editing&&section==='modules'&&<ModuleManager {...editing} selected={selected} select={setSelected} advanced={()=>choose('advanced')}/>}
      {editing&&section==='advanced'&&<>
        <AdvancedProtocols {...editing} selected={selected} select={setSelected} pendingChanged={setUnapplied}/>
        <ActivationPanel editor={editing.editor} draft={editing.draft} order={order} dirty={isDirty} t={t}/>
      </>}
      {editing&&section==='history'&&<section className="panel engineHistory" aria-label={t('Revision history','Histórico de revisões')}>
        <h3>{t('Revision History','Histórico de revisões')}</h3>
        <ol className="enginePresetRows">{editing.editor.history.map(version=><li key={version.id}>
          <div><strong>{t('Revision','Revisão')} {version.number}</strong><small>{version.name} {version.id===editing.editor.head?' · '+t('Current','Atual'):''}</small></div>
          <button className="outline" disabled={busy||version.id===editing.editor.base.revision}
            onClick={()=>open({preset:editing.editor.base.preset,revision:version.id},'history')}>{t('Inspect','Inspecionar')} {version.number}</button>
        </li>)}</ol>
        <p>{t('Use Module Manager and Advanced Protocols to inspect a historical revision. Restoring creates a new revision.',
          'Use o Gerenciador de módulos e os Protocolos avançados para inspecionar uma revisão histórica. Restaurar cria uma nova revisão.')}</p>
        {editing.editor.head!==editing.editor.base.revision&&!editing.editor.archived&&<button className="outline"
          disabled={busy} onClick={()=>void run(()=>saveOperation('restore',{base:{preset:editing.editor.base.preset,revision:editing.editor.head},
            source:editing.editor.base.revision},t('Configuration restored as a new revision.','Configuração restaurada como uma nova revisão.')))}>
          {t('Restore as new revision','Restaurar como nova revisão')}</button>}
      </section>}
    </div>
  </main>
}
