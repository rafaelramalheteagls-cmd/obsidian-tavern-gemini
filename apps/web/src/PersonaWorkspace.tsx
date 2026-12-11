import {useEffect,useState,type ReactNode} from 'react'
import {personaFields,type PersonaCard,type PersonaEditor,type PersonaFields,type PersonaLibrary} from '@tavern/contracts'
import {api,uploadCharacterAsset} from './api.ts'
import {assetUrl,characterError} from './CharacterEditor.tsx'
import {Icon} from './icons.tsx'
import type {Translator} from './workspace.tsx'

const empty:PersonaLibrary={personas:[],defaultId:null}
const blank:PersonaFields={name:'',avatar:null,description:'',background:'',appearance:'',personality:'',privateNotes:''}

function PersonaForm({initial,t,language,dirtyChanged,onBack,onSaved}:{
  initial:PersonaEditor|null;t:Translator;language:string;dirtyChanged:(value:boolean)=>void
  onBack:()=>void;onSaved:(data:PersonaEditor)=>void
}){
  const [record,setRecord]=useState(initial)
  const [fields,setFields]=useState(initial?.revision.fields??blank)
  const [tags,setTags]=useState(initial?.persona.tags.join(', ')??'')
  const [history,setHistory]=useState<PersonaEditor['revision']>()
  const [dirty,setDirty]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const [uploads,setUploads]=useState<string[]>([])
  useEffect(()=>{dirtyChanged(dirty||busy);return()=>dirtyChanged(false)},[dirty,busy,dirtyChanged])

  function change<K extends keyof PersonaFields>(key:K,value:PersonaFields[K]){
    setFields(prev=>({...prev,[key]:value}))
    setDirty(true);setSaved(false)
  }
  async function run(work:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('')
    try{await work()}catch(e){setError(characterError(e,t))}
    finally{setBusy(false)}
  }
  function save(){
    const parsed=personaFields.safeParse(fields)
    if(!parsed.success){
      setError(t('Enter a name and check the field limits.','Digite um nome e confira os limites dos campos.'))
      return
    }
    void run(async()=>{
      const next=await api<PersonaEditor>('personas',{
        ...(record?{id:record.persona.id,expectedRevision:record.persona.revision}:{}),
        fields:parsed.data,tags:tags.split(',').map(tag=>tag.trim()).filter(Boolean)
      })
      setRecord(next);setFields(next.revision.fields);setTags(next.persona.tags.join(', '))
      setDirty(false);setSaved(true);setHistory(undefined);setUploads([]);onSaved(next)
    })
  }
  function text(key:'description'|'background'|'appearance'|'personality'|'privateNotes',label:string,prompt=true){
    return <label className="editorField"><span>{label}</span>
      <textarea aria-label={label} maxLength={6000} value={fields[key]} onChange={e=>change(key,e.target.value)}/>
      {prompt&&<small>{t('Prompt field','Campo do prompt')}</small>}
    </label>
  }

  return <div className="characterEditor personaEditor">
    <div className="characterHeading">
      <div><h2>{record?.revision.fields.name??t('New persona','Nova persona')}</h2>
        {record&&<p>{t('Revision','Revisão')} {record.revision.number}</p>}</div>
      <div className="libraryActions">
        <button className="outline" disabled={busy} onClick={onBack}>{t('Back to personas','Voltar às personas')}</button>
        <button className="primary" disabled={busy||(!dirty&&!!record)} onClick={save}>{t('Save persona','Salvar persona')}</button>
      </div>
    </div>
    {error&&<p className="notice" role="alert">{error}</p>}
    {saved&&<p className="notice" role="status">{t('Persona saved','Persona salva')}</p>}
    <div className="editorLayout">
      <div className="personaSections">
        <section className="panel editorFields">
          <h3>{t('Identity','Identidade')}</h3>
          <label className="editorField">{t('Name','Nome')}<input maxLength={100} value={fields.name} onChange={e=>change('name',e.target.value)}/></label>
          <div className="personaAvatarEditor">
            {fields.avatar&&<img className="assetPreview avatar" src={assetUrl(fields.avatar)} alt=""/>}
            <label className="editorField">{t('Avatar','Avatar')}
              <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{
                const file=event.currentTarget.files?.[0]
                event.currentTarget.value=''
                if(file)void run(async()=>{
                  if(file.size>20*1024*1024)throw Error('asset-size')
                  const {id}=await uploadCharacterAsset(file)
                  setUploads(items=>[...new Set([...items,id])])
                  change('avatar',id)
                })
              }}/>
            </label>
            {fields.avatar&&<button className="outline" disabled={busy} onClick={()=>change('avatar',null)}>{t('Remove avatar','Remover avatar')}</button>}
          </div>
          {uploads.filter(id=>id!==fields.avatar).map(id=><button className="outline" key={id} disabled={busy} onClick={()=>void run(async()=>{
            await api('character-assets/remove',id)
            setUploads(items=>items.filter(item=>item!==id))
          })}>{t('Delete unused upload','Excluir envio sem uso')}</button>)}
        </section>
        <section className="panel editorFields">
          <h3>{t('Prompt profile','Perfil para o prompt')}</h3>
          {text('description',t('Description','Descrição'))}
          {text('background',t('Background','Histórico'))}
          {text('appearance',t('Appearance','Aparência'))}
          {text('personality',t('Personality','Personalidade'))}
        </section>
        <section className="panel editorFields">
          <h3>{t('Local organization','Organização local')}</h3>
          <p>{t('Tags, notes and the avatar stay out of model prompts.','Etiquetas, notas e o avatar não entram nos prompts do modelo.')}</p>
          <label className="editorField">{t('Tags · separated by commas','Etiquetas · separadas por vírgulas')}
            <input value={tags} maxLength={1200} onChange={e=>{setTags(e.target.value);setDirty(true);setSaved(false)}}/></label>
          {text('privateNotes',t('Private notes','Notas privadas'),false)}
        </section>
      </div>
      <section className="panel revisionHistory" aria-label={t('Revision history','Histórico de revisões')}>
        <h3>{t('Revision history','Histórico de revisões')}</h3>
        {record?<ol>{record.history.map(item=><li key={item.id}>
          <button className="outline" disabled={busy} aria-pressed={history?.id===item.id} onClick={()=>void run(async()=>{
            setHistory((await api<PersonaEditor>('personas/'+record.persona.id+'?revision='+item.id)).revision)
          })}>{t('Revision','Revisão')} {item.number}{item.id===record.persona.revision?' · '+t('Current','Atual'):''}</button>
          <time>{new Date(item.created).toLocaleString(language)}</time>
        </li>)}</ol>:<p>{t('The first revision appears after saving.','A primeira revisão aparece depois de salvar.')}</p>}
        {history&&<div className="revisionPreview">
          <strong>{history.fields.name}</strong>
          <p>{t('Read-only revision','Revisão somente para leitura')} {history.number}</p>
          <pre tabIndex={0}>{JSON.stringify(history.fields,null,2)}</pre>
        </div>}
      </section>
    </div>
  </div>
}

export function PersonaWorkspace({t,language,toolbar,canLeave,dirtyChanged}:{
  t:Translator;language:string;toolbar:ReactNode;canLeave:()=>boolean;dirtyChanged:(value:boolean)=>void
}){
  const [library,setLibrary]=useState(empty)
  const [editor,setEditor]=useState<PersonaEditor|null|undefined>(undefined)
  const [query,setQuery]=useState('')
  const [tag,setTag]=useState('')
  const [archived,setArchived]=useState(false)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function refresh(){setLibrary(await api<PersonaLibrary>('personas'))}
  useEffect(()=>{void refresh().catch(e=>setError(characterError(e,t))).finally(()=>setLoading(false))},[])
  async function run(work:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('')
    try{await work()}catch(e){setError(characterError(e,t))}
    finally{setBusy(false)}
  }
  function act(card:PersonaCard,action:'archive'|'restore'|'duplicate'){
    void run(async()=>{await api('personas/action',{id:card.id,action});await refresh()})
  }
  const lower=(value:string)=>value.toLocaleLowerCase(language)
  const tags=[...new Set(library.personas.flatMap(item=>item.tags))].sort((a,b)=>a.localeCompare(b,language))
  const rows=library.personas.filter(card=>card.archived===archived&&(!tag||card.tags.includes(tag))&&
    [card.name,card.description,...card.tags].some(value=>lower(value).includes(lower(query.trim()))))
    .sort((a,b)=>a.name.localeCompare(b.name,language)||a.id.localeCompare(b.id))
  const active=library.personas.filter(card=>!card.archived).sort((a,b)=>a.name.localeCompare(b.name,language))

  return <main className="workspace characterWorkspace">
    <header>{toolbar}<h1>{t('Personas','Personas')}</h1></header>
    <div className="characterScroll">
      {editor!==undefined?<PersonaForm initial={editor} language={language} t={t} dirtyChanged={dirtyChanged}
        onBack={()=>{if(canLeave()){setEditor(undefined);dirtyChanged(false)}}}
        onSaved={()=>void refresh().catch(e=>setError(characterError(e,t)))}/>:<>
        <div className="characterHeading">
          <div><h2>{t('Persona library','Biblioteca de personas')}</h2><p>{active.length} {t('active','ativas')}</p></div>
          <button className="primary" disabled={busy} onClick={()=>setEditor(null)}><Icon name="plus"/>{t('New persona','Nova persona')}</button>
        </div>
        <section className="personaDefault panel">
          <label className="editorField">{t('Global default persona','Persona padrão global')}
            <select aria-label={t('Global default persona','Persona padrão global')} value={library.defaultId??''} disabled={busy||loading}
              onChange={event=>{
                const id=event.currentTarget.value||null
                void run(async()=>setLibrary(await api<PersonaLibrary>('personas/default',{id})))
              }}>
              <option value="">{t('No persona','Sem persona')}</option>
              {active.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <p>{t('New chronicles use the current revision of this persona. Existing chronicles keep their saved revision.','Novas crônicas usam a revisão atual desta persona. Crônicas existentes mantêm a revisão salva.')}</p>
        </section>
        <section className="libraryFilters personaFilters" aria-label={t('Persona filters','Filtros de personas')}>
          <label>{t('Search personas','Buscar personas')}
            <input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
          <label>{t('Tag','Etiqueta')}<select aria-label={t('Tag','Etiqueta')} value={tag} onChange={event=>setTag(event.target.value)}>
            <option value="">{t('All tags','Todas as etiquetas')}</option>{tags.map(value=><option key={value}>{value}</option>)}
          </select></label>
          <label>{t('Show','Exibir')}<select aria-label={t('Show','Exibir')} value={archived?'archived':'active'}
            onChange={event=>setArchived(event.target.value==='archived')}>
            <option value="active">{t('Active personas','Personas ativas')}</option>
            <option value="archived">{t('Archived','Arquivadas')}</option>
          </select></label>
        </section>
        {error&&<p role="alert" className="notice">{error}</p>}
        {loading?<p>{t('Loading personas…','Carregando personas…')}</p>:rows.length?
          <div className="characterCards personaCards">{rows.map(card=><article className="characterCard personaCard" key={card.id}>
            <div className="characterPortrait">
              {card.avatar?<img src={assetUrl(card.avatar)} alt="" loading="lazy"/>:<span aria-hidden="true">{[...card.name][0]?.toLocaleUpperCase(language)}</span>}
            </div>
            <div className="characterCardBody">
              <div className="characterCardTitle"><h2>{card.name}</h2>
                {library.defaultId===card.id&&<span>{t('Global default','Padrão global')}</span>}</div>
              {card.description&&<p className="cardDescription">{card.description}</p>}
              {!!card.tags.length&&<ul className="characterTags" aria-label={t('Tags','Etiquetas')}>
                {card.tags.map(value=><li key={value}>{value}</li>)}</ul>}
              <div className="characterCardMeta">{t('Revision','Revisão')} {card.number}</div>
              <div className="libraryActions">
                <button className="outline" disabled={busy} onClick={()=>void run(async()=>setEditor(await api<PersonaEditor>('personas/'+card.id)))}>{t('Open editor','Abrir editor')}</button>
                <button className="outline" disabled={busy} onClick={()=>act(card,'duplicate')}>{t('Duplicate','Duplicar')}</button>
                <button className="outline" disabled={busy} onClick={()=>act(card,card.archived?'restore':'archive')}>
                  {card.archived?t('Restore','Restaurar'):t('Archive','Arquivar')}</button>
              </div>
            </div>
          </article>)}</div>:
          <div className="libraryEmpty"><Icon name="people"/><p>{library.personas.length?
            t('No personas match these filters.','Nenhuma persona corresponde aos filtros.'):
            t('Create a persona for your side of a chronicle.','Crie uma persona para representar você em uma crônica.')}</p></div>}
      </>}
    </div>
  </main>
}
