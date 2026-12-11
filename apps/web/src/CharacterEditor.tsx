import {useEffect,useState} from 'react'
import {characterFields,characterKind,type CharacterEditor as EditorData,type CharacterFields} from '@tavern/contracts'
import {api,uploadCharacterAsset} from './api.ts'
import type {Translator} from './workspace.tsx'

export const assetUrl=(id:string)=>'/api/character-assets/'+id
export const kindLabel=(kind:CharacterFields['kind'],t:Translator)=>({
  character:t('Character','Personagem'),world:t('World','Mundo'),ensemble:t('Ensemble','Elenco'),narrator:t('Narrator','Narrador')
})[kind]
export const characterError=(error:unknown,t:Translator)=>({
  stale:t('This character changed elsewhere. Copy unsaved text before reopening.','O personagem mudou em outra janela. Copie o texto não salvo antes de reabrir.'),
  'invalid-image':t('Choose a valid PNG, JPEG or WebP image.','Escolha uma imagem PNG, JPEG ou WebP válida.'),
  'asset-size':t('Images must be at most 20 MiB.','A imagem deve ter no máximo 20 MiB.'),
  'asset-dimensions':t('Images must fit within 8192 × 8192 pixels.','A imagem deve caber em 8192 × 8192 pixels.'),
  'animated-image':t('Choose a still image.','Escolha uma imagem estática.'),
  'asset-in-use':t('A saved revision still uses this file.','Uma revisão salva ainda usa este arquivo.'),
  'collection-name-taken':t('A collection already has that name.','Uma coleção já tem esse nome.'),
  'too-many-collections':t('Each character can belong to at most 100 collections.','Cada personagem pode pertencer a até 100 coleções.'),
  'character-too-large':t('The character record exceeds 256 KiB.','O registro do personagem excede 256 KiB.')
}[error instanceof Error?error.message:'']??t('The change could not be saved. Check the values and try again.','Não foi possível salvar. Confira os valores e tente novamente.'))

const blank:CharacterFields={
  kind:'character',name:'',description:'',personality:'',scenario:'',firstMessage:'',alternateGreetings:[],
  exampleDialogue:'',systemPrompt:'',postHistoryInstructions:'',creatorNotes:'',privateNotes:'',
  creator:'',characterVersion:'',lorebook:null,extensions:{},avatar:null,cover:null
}
const tabs=['identity','definition','greetings','advanced','lorebook','metadata'] as const
const estimate=(s:string)=>Math.ceil(new TextEncoder().encode(s).length/3)
type TextKey='name'|'creator'|'characterVersion'|'description'|'personality'|'scenario'|'firstMessage'|'exampleDialogue'|'systemPrompt'|'postHistoryInstructions'|'creatorNotes'|'privateNotes'
type AssetKey='avatar'|'cover'

export function CharacterEditor({data,collections,t,language,dirtyChanged,onClose,onSave}:{
  data:EditorData|null;collections:{id:string;name:string}[];t:Translator;language:string
  dirtyChanged:(dirty:boolean)=>void;onClose:()=>void;onSave:(data:EditorData)=>void
}){
  const [tab,setTab]=useState<(typeof tabs)[number]>('identity')
  const [record,setRecord]=useState(data)
  const [fields,setFields]=useState<CharacterFields>(data?.revision.fields??blank)
  const [tags,setTags]=useState(data?.character.tags.join(', ')??'')
  const [membership,setMembership]=useState(data?.character.collections??[])
  const [lore,setLore]=useState(data?.revision.fields.lorebook?JSON.stringify(data.revision.fields.lorebook,null,2):'')
  const [extensions,setExtensions]=useState(JSON.stringify(data?.revision.fields.extensions??{},null,2))
  const [uploads,setUploads]=useState<string[]>([])
  const [reading,setReading]=useState<EditorData['revision']>()
  const [dirty,setDirty]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const labels={identity:t('Identity','Identidade'),definition:t('Definition','Definição'),greetings:t('Greetings','Saudações'),
    advanced:t('Advanced','Avançado'),lorebook:t('Lorebook','Lorebook'),metadata:t('Metadata','Metadados')}
  useEffect(()=>{dirtyChanged(dirty||busy);return()=>dirtyChanged(false)},[dirty,busy,dirtyChanged])
  function mark(){setDirty(true);setSaved(false)}
  function update<K extends keyof CharacterFields>(key:K,value:CharacterFields[K]){
    setFields(before=>({...before,[key]:value}))
    mark()
  }
  function text(key:TextKey,label:string,prompt=false,multiline=true){
    const value=fields[key]
    const max=key==='name'?100:key==='creator'?160:key==='characterVersion'?80:6000
    return <label className="editorField">
      <span>{label}</span>
      {multiline?<textarea aria-label={label} value={value} maxLength={max} onChange={event=>update(key,event.target.value)}/>:
        <input aria-label={label} value={value} maxLength={max} onChange={event=>update(key,event.target.value)}/>}
      {prompt&&<small>{t('Prompt field','Campo do prompt')} · ~{estimate(value)} {t('tokens','tokens')}</small>}
    </label>
  }
  async function save(){
    if(busy)return
    setBusy(true);setError('')
    try{
      let lorebook:unknown,extra:unknown
      try{lorebook=lore.trim()?JSON.parse(lore):null;extra=JSON.parse(extensions)}catch{
        setError(t('Lorebook and extensions must contain valid JSON.','Lorebook e extensões precisam de JSON válido.'));return
      }
      const parsed=characterFields.safeParse({...fields,lorebook,extensions:extra})
      if(!parsed.success){
        setError(t('Enter a name and use JSON objects for lorebook and extensions. Check field limits.','Digite um nome e use objetos JSON para lorebook e extensões. Confira os limites.'));return
      }
      const next=await api<EditorData>('characters',{
        ...(record?{id:record.character.id,expectedRevision:record.character.revision}:{}),
        fields:parsed.data,tags:tags.split(',').map(tag=>tag.trim()).filter(Boolean),collections:membership
      })
      setRecord(next);setFields(next.revision.fields);setTags(next.character.tags.join(', '))
      setUploads([]);setReading(undefined);setDirty(false);setSaved(true);onSave(next)
    }catch(error){setError(characterError(error,t))}
    finally{setBusy(false)}
  }
  async function upload(which:AssetKey,file:File){
    setBusy(true);setError('')
    try {
      if(file.size>20*1024*1024)throw Error('asset-size')
      const {id}=await uploadCharacterAsset(file)
      setUploads(before=>[...before,id])
      update(which,id)
    }catch(error){setError(characterError(error,t))}
    finally{setBusy(false)}
  }
  async function discardUpload(id:string){
    setBusy(true);setError('')
    try{
      await api('character-assets/remove',id)
      setUploads(list=>list.filter(value=>value!==id))
    }catch(error){setError(characterError(error,t))}
    finally{setBusy(false)}
  }
  function image(which:AssetKey,label:string){
    const value=fields[which]
    return <div className="assetField">
      {value&&<img className={'assetPreview '+which} src={assetUrl(value)} alt=""/>}
      <label>{label}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{
        const file=event.currentTarget.files?.[0]
        event.currentTarget.value=''
        if(file)void upload(which,file)
      }}/></label>
      {value&&<button className="outline" type="button" disabled={busy} onClick={()=>update(which,null)}>{t('Remove image','Remover imagem')}</button>}
    </div>
  }
  const possibleDeletes=[...new Set(uploads)].filter(id=>id!==fields.avatar&&id!==fields.cover)
  return <div className="characterEditor">
    <div className="characterHeading">
      <div><h2>{record?.revision.fields.name??t('New character','Novo personagem')}</h2>
        {record&&<p>{t('Revision','Revisão')} {record.revision.number}</p>}</div>
      <div className="libraryActions">
        <button className="outline" disabled={busy} onClick={onClose}>{t('Back to library','Voltar à biblioteca')}</button>
        <button className="primary" disabled={busy||(!dirty&&!!record)} onClick={()=>void save()}>{t('Save character','Salvar personagem')}</button>
      </div>
    </div>
    <div className="editorTabs" role="navigation" aria-label={t('Editor sections','Seções do editor')}>
      {tabs.map(key=><button className="outline" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{labels[key]}</button>)}
    </div>
    {error&&<p className="notice" role="alert">{error}</p>}
    {saved&&<p className="notice" role="status">{t('Character saved','Personagem salvo')}</p>}
    <div className="editorLayout">
      <section className="panel editorFields" aria-label={labels[tab]}>
        {tab==='identity'&&<>
          <div className="fields">{text('name',t('Name','Nome'),true,false)}
            <label className="editorField">{t('Kind · library label','Tipo · etiqueta da biblioteca')}
              <select value={fields.kind} onChange={event=>update('kind',characterKind.parse(event.target.value))}>
                {characterKind.options.map(kind=><option key={kind} value={kind}>{kindLabel(kind,t)}</option>)}
              </select></label></div>
          <div className="assetFields">{image('avatar',t('Avatar','Avatar'))}{image('cover',t('Cover','Capa'))}</div>
          <small>{t('Local image files · PNG, JPEG or WebP · 20 MiB · 8192 × 8192 maximum','Arquivos locais · PNG, JPEG ou WebP · 20 MiB · máximo de 8192 × 8192')}</small>
          {possibleDeletes.map(id=><button key={id} className="outline" disabled={busy} onClick={()=>void discardUpload(id)}>{t('Delete unused upload','Excluir envio sem uso')}</button>)}
        </>}
        {tab==='definition'&&<>
          {text('description',t('Description','Descrição'),true)}
          {text('personality',t('Personality','Personalidade'),true)}
          {text('scenario',t('Scenario','Cenário'),true)}
          {text('exampleDialogue',t('Example dialogue','Diálogo de exemplo'),true)}
        </>}
        {tab==='greetings'&&<>
          {text('firstMessage',t('First message','Primeira mensagem'),true)}
          <h3>{t('Alternate greetings','Saudações alternativas')}</h3>
          <p>{t('Alternate greetings are kept on the card. New chronicles use the first message.','As saudações alternativas ficam no cartão. Novas crônicas usam a primeira mensagem.')}</p>
          {fields.alternateGreetings.map((value,index)=><div key={index} className="greetingField">
            <label className="editorField">{t('Greeting','Saudação')} {index+1}
              <textarea value={value} maxLength={6000} onChange={e=>update('alternateGreetings',fields.alternateGreetings.map((old,i)=>i===index?e.target.value:old))}/>
            </label>
            <button className="outline" onClick={()=>update('alternateGreetings',fields.alternateGreetings.filter((_,i)=>i!==index))}>{t('Remove greeting','Remover saudação')}</button>
          </div>)}
          <button className="outline" disabled={fields.alternateGreetings.length>=16} onClick={()=>update('alternateGreetings',[...fields.alternateGreetings,''])}>{t('Add greeting','Adicionar saudação')}</button>
        </>}
        {tab==='advanced'&&<>
          {record?.revision.source&&<p className="notice">{t('Imported overrides are preserved for export and stay inactive in Tavern.','Instruções importadas são preservadas para exportação e ficam inativas no Tavern.')}</p>}
          {text('systemPrompt',t('System prompt','Prompt de sistema'),true)}
          {text('postHistoryInstructions',t('Post-history instructions','Instruções após o histórico'),true)}
        </>}
        {tab==='lorebook'&&<>
          <p>{t('Embedded lorebook JSON is preserved locally. It is inactive in generation.','O JSON do lorebook incorporado é preservado localmente. Ele fica inativo durante a geração.')}</p>
          <label className="editorField">{t('Embedded lorebook JSON','JSON do lorebook incorporado')}
            <textarea className="jsonEditor" aria-label={t('Embedded lorebook JSON','JSON do lorebook incorporado')} value={lore} maxLength={131072} onChange={event=>{setLore(event.target.value);mark()}}/></label>
        </>}
        {tab==='metadata'&&<>
          <p>{t('These fields stay local and do not enter prompts.','Estes campos ficam no dispositivo e não entram em prompts.')}</p>
          <div className="fields">{text('creator',t('Creator','Criador'),false,false)}
            {text('characterVersion',t('Character version','Versão do personagem'),false,false)}</div>
          <label className="editorField">{t('Tags · separated by commas','Etiquetas · separadas por vírgulas')}
            <input value={tags} maxLength={1200} onChange={event=>{setTags(event.target.value);mark()}}/></label>
          {collections.length>0&&<fieldset className="editorMembership">
            <legend>{t('Collections','Coleções')}</legend>
            {collections.map(collection=><label key={collection.id}>
              <input type="checkbox" checked={membership.includes(collection.id)} onChange={event=>{
                setMembership(event.target.checked?[...membership,collection.id]:membership.filter(id=>id!==collection.id));mark()
              }}/>{collection.name}</label>)}
          </fieldset>}
          {text('creatorNotes',t('Creator notes','Notas do criador'))}
          {text('privateNotes',t('Private notes','Notas privadas'))}
          <label className="editorField">{t('Extension metadata JSON','JSON dos metadados de extensão')}
            <textarea className="jsonEditor" aria-label={t('Extension metadata JSON','JSON dos metadados de extensão')} value={extensions} maxLength={131072} onChange={event=>{setExtensions(event.target.value);mark()}}/></label>
        </>}
      </section>
      <section className="panel revisionHistory" aria-label={t('Revision history','Histórico de revisões')}>
        <h3>{t('Revision history','Histórico de revisões')}</h3>
        {record?<ol>
          {record.history.map(version=><li key={version.id}>
            <button className="outline" disabled={busy} aria-pressed={reading?.id===version.id} onClick={()=>{
              setBusy(true);setError('')
              void api<EditorData>('characters/'+record.character.id+'?revision='+version.id)
                .then(result=>setReading(result.revision)).catch(error=>setError(characterError(error,t))).finally(()=>setBusy(false))
            }}>{t('Revision','Revisão')} {version.number}
              {record.character.revision===version.id?' · '+t('Current','Atual'):''}</button>
            <time>{new Date(version.created).toLocaleString(language)}</time>
          </li>)}
        </ol>:<p>{t('The first revision appears after saving.','A primeira revisão aparece depois de salvar.')}</p>}
        {reading&&<div className="revisionPreview">
          <strong>{reading.fields.name}</strong>
          <p>{t('Read-only revision','Revisão somente para leitura')} {reading.number}</p>
          <pre tabIndex={0}>{JSON.stringify(reading.fields,null,2)}</pre>
        </div>}
      </section>
    </div>
  </div>
}
