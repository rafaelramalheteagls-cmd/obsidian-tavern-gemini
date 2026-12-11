import {useEffect,useState,type ReactNode} from 'react'
import {characterKind,type CharacterCard,type CharacterEditor as EditorData,type CharacterLibrary as LibraryData} from '@tavern/contracts'
import {api} from './api.ts'
import {assetUrl,CharacterEditor,characterError,kindLabel} from './CharacterEditor.tsx'
import type {Translator} from './workspace.tsx'
import {CardTransferPanel} from './CardTransferPanel.tsx'
import {Icon} from './icons.tsx'

const empty:LibraryData={characters:[],collections:[]}
const viewKey='tavern.characters.layout'
type LibraryView='grid'|'list'
type Operation='archive'|'restore'|'favorite'|'unfavorite'|'duplicate'|'collect'|'uncollect'
export function CharacterLibrary({t,language,toolbar,canLeave,dirtyChanged,onPlay}:{
  t:Translator;language:string;toolbar:ReactNode;canLeave:()=>boolean
  dirtyChanged:(value:boolean)=>void;onPlay:(branch:string)=>Promise<void>
}){
  const [library,setLibrary]=useState<LibraryData>(empty)
  const [loading,setLoading]=useState(true)
  const [transfer,setTransfer]=useState<{character?:CharacterCard}>()
  const [editor,setEditor]=useState<EditorData|null|undefined>(undefined)
  const [view,setView]=useState<LibraryView>(()=>localStorage.getItem(viewKey)==='list'?'list':'grid')
  const [search,setSearch]=useState('')
  const [kind,setKind]=useState('')
  const [tag,setTag]=useState('')
  const [collection,setCollection]=useState('')
  const [group,setGroup]=useState('active')
  const [sort,setSort]=useState('updated')
  const [selection,setSelection]=useState<string[]>([])
  const [targetCollection,setTargetCollection]=useState('')
  const [collectionEdit,setCollectionEdit]=useState<string|false>(false)
  const [collectionName,setCollectionName]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function reload(){
    setLibrary(await api<LibraryData>('characters'))
  }
  useEffect(()=>{
    void reload().catch(e=>setError(characterError(e,t))).finally(()=>setLoading(false))
  },[])
  const locale=language==='pt-BR'?'pt-BR':'en'
  const searchTerm=search.trim().toLocaleLowerCase(locale)
  const tags=[...new Set(library.characters.flatMap(item=>item.tags))].sort((a,b)=>a.localeCompare(b,locale))
  const visible=library.characters.filter(item=>{
    if(group==='archived'?!item.archived:item.archived)return false
    if(group==='favorites'&&!item.favorite)return false
    if(group==='recent'&&item.lastPlayed===null)return false
    if(kind&&item.kind!==kind)return false
    if(tag&&!item.tags.includes(tag))return false
    if(collection&&!item.collections.includes(collection))return false
    return !searchTerm||[item.name,item.description,...item.tags].some(value=>value.toLocaleLowerCase(locale).includes(searchTerm))
  }).sort((a,b)=>{
    if(sort==='name')return a.name.localeCompare(b.name,locale)
    if(sort==='recent'||group==='recent')return (b.lastPlayed??-1)-(a.lastPlayed??-1)||b.updated-a.updated
    if(sort==='new')return b.created-a.created
    return b.updated-a.updated
  })
  const selected=visible.filter(item=>selection.includes(item.id)).map(item=>item.id)
  function check(id:string,checked:boolean){
    setSelection(list=>checked?[...new Set([...list,id])]:list.filter(value=>value!==id))
  }
  async function run(fn:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('')
    try{await fn()}catch(e){setError(characterError(e,t))}
    finally{setBusy(false)}
  }
  async function batch(ids:string[],operation:Operation){
    await run(async()=>{
      await api('characters/selection',{ids,operation,...(['collect','uncollect'].includes(operation)?{collection:targetCollection}:{})})
      if(operation==='archive'||operation==='restore')setSelection([])
      await reload()
    })
  }
  function edit(id:string){
    void run(async()=>setEditor(await api<EditorData>('characters/'+id)))
  }
  function card(item:CharacterCard){
    const initial=[...item.name][0]?.toLocaleUpperCase(locale)
    return <article className="characterCard" aria-label={item.name} key={item.id}>
      <div className="characterArtwork">
        {item.cover&&<img className="characterCover" src={assetUrl(item.cover)} alt="" loading="lazy"/>}
        <div className="characterPortrait">
          {item.avatar?<img src={assetUrl(item.avatar)} alt="" loading="lazy"/>:<span aria-hidden="true">{initial}</span>}
        </div>
        <label className="characterSelect"><input aria-label={t('Select','Selecionar')+' '+item.name} type="checkbox" checked={selection.includes(item.id)}
          onChange={event=>check(item.id,event.target.checked)}/></label>
        <button className="outline characterFavorite" type="button" disabled={busy}
          aria-label={(item.favorite?t('Remove favorite','Remover favorito'):t('Favorite','Favoritar'))+' '+item.name}
          aria-pressed={item.favorite} onClick={()=>void batch([item.id],item.favorite?'unfavorite':'favorite')}>
          <span aria-hidden="true">{item.favorite?'★':'☆'}</span>
        </button>
      </div>
      <div className="characterCardBody">
        <div className="characterCardTitle"><h2>{item.name}</h2><span>{kindLabel(item.kind,t)}</span></div>
        {item.description&&<p className="cardDescription">{item.description}</p>}
        {!!item.tags.length&&<ul className="characterTags" aria-label={t('Tags','Etiquetas')}>
          {item.tags.slice(0,6).map(tag=><li key={tag}>{tag}</li>)}
        </ul>}
        <div className="characterCardMeta">
          <span>{t('Revision','Revisão')} {item.number}</span>
          {item.lastPlayed!==null&&<span>{t('Played','Usado')} {new Date(item.lastPlayed).toLocaleDateString(locale)}</span>}
        </div>
        <div className="libraryActions">
          <button className="outline" disabled={busy} onClick={()=>edit(item.id)}>{t('Open editor','Abrir editor')}</button>
          <button className="outline" aria-label={t('Export','Exportar')+' '+item.name} disabled={busy}
            onClick={()=>setTransfer({character:item})}>{t('Export','Exportar')}</button>
          {item.archived?<button className="outline" disabled={busy} onClick={()=>void batch([item.id],'restore')}>{t('Restore','Restaurar')}</button>:
            <button className="primary" disabled={busy} onClick={()=>void run(async()=>{
              const result=await api<{branch:string}>('characters/play',{id:item.id,key:crypto.randomUUID()})
              await onPlay(result.branch)
            })}>{t('Start chronicle','Iniciar crônica')}</button>}
        </div>
      </div>
    </article>
  }
  return <main className="workspace characterWorkspace">
    <header>{toolbar}<h1>{t('Characters','Personagens')}</h1></header>
    <div className="characterScroll">
      {transfer?<CardTransferPanel character={transfer.character} t={t} onBack={()=>setTransfer(undefined)}
        onImported={async archived=>{await reload();setGroup(archived?'archived':'active');setCollection('');setTag('');setSearch('');setKind('')}}/>:
      editor!==undefined?<CharacterEditor data={editor} collections={library.collections} t={t} language={language}
        dirtyChanged={dirtyChanged} onSave={()=>void reload().catch(e=>setError(characterError(e,t)))}
        onClose={()=>{if(canLeave()){setEditor(undefined);dirtyChanged(false)}}}/>:<>
        <div className="characterHeading">
          <div><h2>{t('Character library','Biblioteca de personagens')}</h2>
            <p>{library.characters.filter(item=>!item.archived).length} {t('active','ativos')}</p></div>
          <div className="libraryActions"><button className="outline" disabled={busy} onClick={()=>setTransfer({})}>{t('Import card','Importar cartão')}</button>
          <button className="primary" disabled={busy} onClick={()=>setEditor(null)}><Icon name="plus"/>{t('New character','Novo personagem')}</button></div>
        </div>
        <section className="libraryFilters" aria-label={t('Character filters','Filtros de personagens')}>
          <label className="librarySearch">{t('Search characters','Buscar personagens')}
            <input type="search" placeholder={t('Name, description or tag','Nome, descrição ou etiqueta')}
              value={search} onChange={event=>setSearch(event.target.value)}/></label>
          <label>{t('Show','Exibir')}<select aria-label={t('Show','Exibir')} value={group} onChange={event=>setGroup(event.target.value)}>
            <option value="active">{t('Active characters','Personagens ativos')}</option><option value="favorites">{t('Favorites','Favoritos')}</option>
            <option value="recent">{t('Recently played','Usados recentemente')}</option><option value="archived">{t('Archived','Arquivados')}</option>
          </select></label>
          <label>{t('Kind','Tipo')}<select aria-label={t('Kind','Tipo')} value={kind} onChange={event=>setKind(event.target.value)}>
            <option value="">{t('All kinds','Todos os tipos')}</option>
            {characterKind.options.map(option=><option key={option} value={option}>{kindLabel(option,t)}</option>)}
          </select></label>
          <label>{t('Tag','Etiqueta')}<select aria-label={t('Tag','Etiqueta')} value={tag} onChange={event=>setTag(event.target.value)}>
            <option value="">{t('All tags','Todas as etiquetas')}</option>{tags.map(tag=><option key={tag}>{tag}</option>)}
          </select></label>
          <label>{t('Collection','Coleção')}<select aria-label={t('Collection','Coleção')} value={collection} onChange={event=>setCollection(event.target.value)}>
            <option value="">{t('All collections','Todas as coleções')}</option>
            {library.collections.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>{t('Sort','Ordenar')}<select aria-label={t('Sort','Ordenar')} value={sort} onChange={event=>setSort(event.target.value)}>
            <option value="updated">{t('Recently edited','Editados recentemente')}</option><option value="name">{t('Name','Nome')}</option>
            <option value="new">{t('Newest','Mais novos')}</option><option value="recent">{t('Last played','Último uso')}</option>
          </select></label>
        </section>
        <div className="characterListBar">
          <div className="libraryActions">
            <button className="outline" onClick={()=>{setCollectionName('');setCollectionEdit(collectionEdit==='new'?false:'new')}}>{t('New collection','Nova coleção')}</button>
            {collection&&<button className="outline" onClick={()=>{
              setCollectionName(library.collections.find(item=>item.id===collection)?.name??'')
              setCollectionEdit(collection)
            }}>{t('Rename collection','Renomear coleção')}</button>}
          </div>
          <div className="libraryActions" role="group" aria-label={t('Library view','Visualização da biblioteca')}>
            {(['grid','list'] as const).map(mode=><button key={mode} className="outline" aria-pressed={mode===view} onClick={()=>{
              setView(mode);localStorage.setItem(viewKey,mode)
            }}>{mode==='grid'?t('Grid','Grade'):t('List','Lista')}</button>)}
          </div>
        </div>
        {collectionEdit&&<form className="libraryCollectionForm" onSubmit={event=>{
          event.preventDefault()
          void run(async()=>{
            const result=await api<{id:string}>('characters/collections',{
              ...(collectionEdit!=='new'?{id:collectionEdit}:{}),name:collectionName
            })
            await reload()
            setCollection(result.id);setCollectionEdit(false);setCollectionName('')
          })
        }}>
          <label>{t('Collection name','Nome da coleção')}<input value={collectionName} maxLength={80}
            required onChange={event=>setCollectionName(event.target.value)}/></label>
          <button className="primary" disabled={busy}>{t('Save collection','Salvar coleção')}</button>
          <button className="outline" type="button" onClick={()=>setCollectionEdit(false)}>{t('Cancel','Cancelar')}</button>
        </form>}
        {error&&<p role="alert" className="notice">{error}</p>}
        {!!visible.length&&<div className="librarySelection">
          <label><input type="checkbox" checked={selected.length===visible.length} onChange={event=>{
            setSelection(event.target.checked?visible.map(item=>item.id).slice(0,100):[])
          }}/>{t('Select visible','Selecionar visíveis')}{visible.length>100?' (100)':''}</label>
          {selected.length>0&&<><span>{selected.length} {t('selected','selecionados')}</span>
            <div className="libraryActions">
              <button className="outline" disabled={busy||selected.length>100} onClick={()=>void batch(selected,group==='archived'?'restore':'archive')}>
                {group==='archived'?t('Restore selected','Restaurar seleção'):t('Archive selected','Arquivar seleção')}</button>
              <button className="outline" disabled={busy||selected.length>100} onClick={()=>void batch(selected,'duplicate')}>{t('Duplicate selected','Duplicar seleção')}</button>
              <button className="outline" disabled={busy||selected.length>100} onClick={()=>void batch(selected,group==='favorites'?'unfavorite':'favorite')}>
                {group==='favorites'?t('Unfavorite selected','Remover favoritos da seleção'):t('Favorite selected','Favoritar seleção')}</button>
              {!!library.collections.length&&<>
                <label>{t('Target collection','Coleção de destino')}<select aria-label={t('Target collection','Coleção de destino')} value={targetCollection} onChange={event=>setTargetCollection(event.target.value)}>
                  <option value="">{t('Choose collection','Escolher coleção')}</option>
                  {library.collections.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
                </select></label>
                <button className="outline" disabled={busy||!targetCollection||selected.length>100} onClick={()=>void batch(selected,'collect')}>{t('Add to collection','Adicionar à coleção')}</button>
                <button className="outline" disabled={busy||!targetCollection||selected.length>100} onClick={()=>void batch(selected,'uncollect')}>{t('Remove from collection','Retirar da coleção')}</button>
              </>}
            </div>
          </>}
        </div>}
        {loading?<p>{t('Loading characters…','Carregando personagens…')}</p>:visible.length?
          <div className="characterCards" data-view={view}>{visible.map(card)}</div>:
          <div className="libraryEmpty"><Icon name="people"/><p>{library.characters.length?t('No characters match these filters.','Nenhum personagem corresponde aos filtros.'):
            t('Create a character to begin your library.','Crie um personagem para iniciar a biblioteca.')}</p></div>}
      </>}
    </div>
  </main>
}
