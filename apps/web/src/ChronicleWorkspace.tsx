import {useEffect,useState,type FormEvent,type ReactNode} from 'react'
import type {CampaignCard,Catalog,Chronicles,SessionCard} from '@tavern/contracts'
import {api,uploadCharacterAsset} from './api.ts'
import {assetUrl,characterError} from './CharacterEditor.tsx'
import {Icon} from './icons.tsx'
import type {Translator} from './workspace.tsx'

const empty:Chronicles={campaigns:[],sessions:[],characters:[],personas:[]}
const inherit='inherit'
type CampaignDraft={title:string;description:string;cover:string|null;character:string;defaultCharacterRevision:string;defaultPersonaRevision:string}
type SessionDraft={title:string;campaign:string;characterRevision:string;personaRevision:string;provider:string;opening:string;presetFree?:boolean}
type Editor={type:'campaign';id?:string}|{type:'session';session?:SessionCard}

export function ChronicleWorkspace({home,toolbar,t,language,catalog,campaignId,setCampaign,onResume,current,onQuickResume,onQuickNew,dirtyChanged,canLeave}:{
  home?:boolean;toolbar:ReactNode;t:Translator;language:string;catalog:Catalog
  campaignId?:string|undefined;setCampaign:(id?:string)=>void;onResume:(id:string,branch:string)=>void
  current?:{title:string;messages:number}|undefined;onQuickResume:()=>void;onQuickNew:()=>void
  dirtyChanged:(dirty:boolean)=>void;canLeave:()=>boolean
}){
  const [data,setData]=useState(empty)
  const [editing,setEditing]=useState<Editor>()
  const [campaignDraft,setCampaignDraft]=useState<CampaignDraft>({
    title:'',description:'',cover:null,character:'',defaultCharacterRevision:'',defaultPersonaRevision:''
  })
  const [sessionDraft,setSessionDraft]=useState<SessionDraft>({
    title:'',campaign:'',characterRevision:inherit,personaRevision:inherit,provider:'',opening:'empty'
  })
  const [search,setSearch]=useState('')
  const [sort,setSort]=useState('recent')
  const [archived,setArchived]=useState(false)
  const [busy,setBusy]=useState(false)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [dirty,setDirty]=useState(false)
  const [requestKey,setRequestKey]=useState('')

  const campaign=data.campaigns.find(c=>c.id===campaignId)
  const date=(timestamp:number)=>new Date(timestamp).toLocaleDateString(language)
  const active=data.campaigns.filter(c=>!c.archived)
  const recent=[...active].sort((a,b)=>b.recent-a.recent).slice(0,4)
  const members=data.sessions.filter(s=>s.campaign===campaignId).sort((a,b)=>b.lastOpened-a.lastOpened)
  const characterOptions=data.characters.flatMap(c=>c.revisions.map(r=>({...r,archived:c.archived})))
  const personaOptions=data.personas.flatMap(c=>c.revisions.map(r=>({...r,archived:c.archived})))
  const version=(name:string,number:number)=>name+' · '+t('revision','revisão')+' '+number
  const branchName=(name:string)=>({Branch:t('Branch','Ramificação'),Recovery:t('Recovery','Recuperação'),
    Edit:t('Edit','Edição')} as Record<string,string>)[name]??name
  const characterName=(revision:string|null)=>{
    const card=characterOptions.find(r=>r.id===revision)
    return card?version(card.name,card.number):t('Built-in character','Personagem padrão')
  }
  const personaName=(revision:string|null)=>{
    const card=personaOptions.find(r=>r.id===revision)
    return card?version(card.name,card.number):t('No pinned persona','Sem persona fixada')
  }
  const read=async()=>setData(await api<Chronicles>('chronicles'))
  useEffect(()=>{
    void read().catch(e=>setError(characterError(e,t))).finally(()=>setLoading(false))
  },[])
  useEffect(()=>{dirtyChanged(dirty||busy);return()=>dirtyChanged(false)},[dirty,busy,dirtyChanged])
  async function run(action:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('');setNotice('')
    try{await action()}catch(e){
      const code=e instanceof Error?e.message:''
      setError(code==='campaign-unavailable'||code==='campaign-archived'?t('This campaign is archived or unavailable.','Esta campanha está arquivada ou indisponível.'):
        code==='session-busy'?t('Wait for generation to finish before changing this session.','Aguarde o fim da geração antes de alterar a sessão.'):
        code==='invalid-opening'?t('Choose an available greeting.','Escolha uma saudação disponível.'):characterError(e,t))
    }finally{setBusy(false)}
  }
  function openCampaignForm(existing?:CampaignCard){
    setCampaignDraft({title:existing?.title??'',description:existing?.description??'',cover:existing?.cover??null,
      character:existing?.character??'',defaultCharacterRevision:existing?.defaultCharacterRevision??'',
      defaultPersonaRevision:existing?.defaultPersonaRevision??''})
    setEditing(existing?{type:'campaign',id:existing.id}:{type:'campaign'})
    setError('');setNotice('');setDirty(false)
  }
  function openSessionForm(existing?:SessionCard){
    setSessionDraft({title:existing?.title??'',campaign:existing?.campaign??campaignId??'',
      characterRevision:existing?existing.configuration.characterRevision??'':inherit,
      personaRevision:existing&&existing.configuration.personaMode!=='legacy'?existing.configuration.personaRevision??'':inherit,
      provider:existing?.provider??'',opening:'empty'})
    setRequestKey(crypto.randomUUID())
    setEditing(existing?{type:'session',session:existing}:{type:'session'})
    setError('');setNotice('');setDirty(false)
  }
  function saveCampaign(event:FormEvent){
    event.preventDefault()
    if(editing?.type!=='campaign')return
    void run(async()=>{
      const result=await api<{id:string}>('campaigns',{
        ...(editing.id?{id:editing.id}:{}),title:campaignDraft.title,description:campaignDraft.description,
        cover:campaignDraft.cover,character:campaignDraft.character||null,
        defaultCharacterRevision:campaignDraft.defaultCharacterRevision||null,
        defaultPersonaRevision:campaignDraft.defaultPersonaRevision||null
      })
      await read()
      setDirty(false);setEditing(undefined);setCampaign(result.id)
    })
  }
  function saveSession(event:FormEvent){
    event.preventDefault()
    if(editing?.type!=='session')return
    const old=editing.session
    const {title,campaign,characterRevision,personaRevision,provider,opening}=sessionDraft
    void run(async()=>{
      if(old)await api('sessions/update',{id:old.id,expectedConfiguration:old.configuration.id,title,campaign,
        characterRevision:characterRevision||null,...(personaRevision===inherit?{}:{personaRevision:personaRevision||null}),provider:provider||null})
      else await api('sessions',{
        key:requestKey,title,campaign,provider:provider||null,
        ...(sessionDraft.presetFree?{presetFree:true}:{}),
        ...(characterRevision===inherit?{}:{characterRevision:characterRevision||null}),
        ...(personaRevision===inherit?{}:{personaRevision:personaRevision||null}),
        opening:opening==='empty'||opening==='first'?{kind:opening}:{kind:'alternate',index:Number(opening)}
      })
      await read()
      setDirty(false);setEditing(undefined);setCampaign(campaign)
      setNotice(t('Session saved.','Sessão salva.'))
    })
  }
  function cancelForm(){
    if(canLeave()){setEditing(undefined);setDirty(false);setError('')}
  }
  function upload(file:File){
    void run(async()=>{
      if(file.size>20*1024*1024)throw Error('asset-size')
      const {id}=await uploadCharacterAsset(file)
      setCampaignDraft(old=>({...old,cover:id}))
      setDirty(true)
    })
  }
  function campaignCard(card:CampaignCard){
    return <article className="campaignCard characterCard" key={card.id}>
      <div className="campaignArtwork">
        {card.cover&&<img src={assetUrl(card.cover)} alt="" loading="lazy"/>}
        {!card.cover&&<Icon name="book"/>}
      </div>
      <div className="characterCardBody">
        <h3>{card.title}</h3>
        {card.description&&<p className="cardDescription">{card.description}</p>}
        <p className="characterCardMeta">{card.sessionCount} {card.sessionCount===1?t('session','sessão'):t('sessions','sessões')} · {date(card.recent)}</p>
        <button className="outline" onClick={()=>{setEditing(undefined);setCampaign(card.id)}}>{t('Open campaign','Abrir campanha')}</button>
      </div>
    </article>
  }
  const chosenCharacter=characterOptions.find(r=>r.id===(sessionDraft.characterRevision===inherit?
    data.campaigns.find(c=>c.id===sessionDraft.campaign)?.defaultCharacterRevision:sessionDraft.characterRevision))
  const available=data.campaigns.filter(card=>(archived?card.archived:!card.archived)&&
    (card.title+' '+card.description).toLocaleLowerCase(language).includes(search.trim().toLocaleLowerCase(language)))
    .sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,language):b.recent-a.recent)
  return <main className={'workspace characterWorkspace chronicleWorkspace'+(home?' homeWorkspace':'')}>
    <header>{toolbar}<h1>{home?t('Home','Início'):t('Chronicles','Crônicas')}</h1></header>
    <div className="characterScroll">
      {error&&<p className="notice" role="alert">{error}</p>}
      {notice&&<p className="notice" role="status">{notice}</p>}
      {home?<><section className="scene"><div><h2>Obsidian Tavern</h2><p>{t('Return to a campaign or open your current chronicle.','Retome uma campanha ou abra sua crônica atual.')}</p></div></section>
        {current&&<section className="homeChronicle"><h2>{t('Current chronicle','Crônica atual')}</h2>
          <p>{current.title}</p><p className="count">{current.messages} {current.messages===1?t('message','mensagem'):t('messages','mensagens')}</p>
          <div className="homeActions"><button className="primary" onClick={onQuickResume}>{t('Open chronicle','Abrir crônica')}<Icon name="arrow"/></button>
            <button className="outline" onClick={onQuickNew}>{t('New chat','Nova conversa')}</button></div>
        </section>}
        <div className="characterHeading"><h2>{t('Recent campaigns','Campanhas recentes')}</h2>
          <button className="outline" onClick={()=>setCampaign()}>{t('Browse campaigns','Explorar campanhas')}</button></div>
        <div className="characterCards campaignCards">{recent.map(campaignCard)}</div></>:
      editing?.type==='campaign'?<form className="campaignForm" onSubmit={saveCampaign} onChange={()=>setDirty(true)}>
        <div className="characterHeading"><h2>{editing.id?t('Edit campaign','Editar campanha'):t('New campaign','Nova campanha')}</h2>
          <div className="libraryActions"><button type="button" className="outline" onClick={cancelForm}>{t('Cancel','Cancelar')}</button>
            <button className="primary" disabled={busy}>{t('Save campaign','Salvar campanha')}</button></div></div>
        <div className="panel editorFields">
          <label className="editorField">{t('Campaign title','Título da campanha')}<input required maxLength={120} value={campaignDraft.title}
            onChange={e=>setCampaignDraft(old=>({...old,title:e.target.value}))}/></label>
          <label className="editorField">{t('Description','Descrição')}<textarea maxLength={4000} value={campaignDraft.description}
            onChange={e=>setCampaignDraft(old=>({...old,description:e.target.value}))}/></label>
          <label className="editorField">{t('Cover image','Imagem de capa')}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
            onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)upload(file)}}/></label>
          {campaignDraft.cover&&<div className="campaignCoverPreview"><img src={assetUrl(campaignDraft.cover)} alt=""/>
            <button className="outline" type="button" onClick={()=>{setCampaignDraft(old=>({...old,cover:null}));setDirty(true)}}>{t('Remove cover','Remover capa')}</button></div>}
          <div className="fields">
            <label className="editorField">{t('Associated character','Personagem associado')}
              <select aria-label={t('Associated character','Personagem associado')} value={campaignDraft.character}
                onChange={e=>{
                  const picked=data.characters.find(card=>card.id===e.target.value)
                  setCampaignDraft(old=>({...old,character:picked?.id??'',defaultCharacterRevision:picked?.revisions[0]?.id??''}))
                }}>
                <option value="">{t('No associated character','Sem personagem associado')}</option>
                {data.characters.filter(card=>!card.archived||card.id===campaignDraft.character).map(card=><option value={card.id} key={card.id}>{card.name}</option>)}
              </select></label>
            <label className="editorField">{t('Default character revision','Revisão padrão do personagem')}
              <select aria-label={t('Default character revision','Revisão padrão do personagem')} value={campaignDraft.defaultCharacterRevision}
                onChange={e=>setCampaignDraft(old=>({...old,defaultCharacterRevision:e.target.value}))}>
                <option value="">{t('Built-in character','Personagem padrão')}</option>
                {data.characters.find(card=>card.id===campaignDraft.character)?.revisions.map(rev=><option value={rev.id} key={rev.id}>{version(rev.name,rev.number)}</option>)}
              </select></label>
          </div>
          <label className="editorField">{t('Default persona revision','Revisão padrão da persona')}
            <select aria-label={t('Default persona revision','Revisão padrão da persona')} value={campaignDraft.defaultPersonaRevision}
              onChange={e=>setCampaignDraft(old=>({...old,defaultPersonaRevision:e.target.value}))}>
              <option value="">{t('Use global default when starting a session','Usar o padrão global ao iniciar uma sessão')}</option>
              {personaOptions.filter(rev=>!rev.archived||rev.id===campaignDraft.defaultPersonaRevision).map(rev=><option value={rev.id} key={rev.id}>{version(rev.name,rev.number)}</option>)}
            </select></label>
        </div>
      </form>:
      editing?.type==='session'?<form className="campaignForm" onSubmit={saveSession} onChange={()=>setDirty(true)}>
        <div className="characterHeading"><h2>{editing.session?t('Edit session configuration','Editar configuração da sessão'):t('New session','Nova sessão')}</h2>
          <div className="libraryActions"><button type="button" className="outline" onClick={cancelForm}>{t('Cancel','Cancelar')}</button>
            <button className="primary" disabled={busy}>{t('Save session','Salvar sessão')}</button></div></div>
        <div className="panel editorFields">
          <label className="editorField">{t('Session title','Título da sessão')}<input required maxLength={120} value={sessionDraft.title}
            onChange={e=>setSessionDraft(old=>({...old,title:e.target.value}))}/></label>
          <label className="editorField">{t('Campaign','Campanha')}<select aria-label={t('Campaign','Campanha')} value={sessionDraft.campaign}
            onChange={e=>setSessionDraft(old=>({...old,campaign:e.target.value,opening:'empty'}))}>
            {active.map(card=><option value={card.id} key={card.id}>{card.title}</option>)}</select></label>
          <div className="fields">
            <label className="editorField">{t('Character revision','Revisão do personagem')}
              <select aria-label={t('Character revision','Revisão do personagem')} value={sessionDraft.characterRevision}
                onChange={e=>setSessionDraft(old=>({...old,characterRevision:e.target.value,opening:'empty'}))}>
                {!editing.session&&<option value={inherit}>{t('Use campaign default','Usar padrão da campanha')}</option>}
                <option value="">{t('Built-in character','Personagem padrão')}</option>
                {characterOptions.filter(rev=>!rev.archived||rev.id===sessionDraft.characterRevision).map(rev=><option value={rev.id} key={rev.id}>{version(rev.name,rev.number)}</option>)}
              </select></label>
            <label className="editorField">{t('Persona revision','Revisão da persona')}
              <select aria-label={t('Persona revision','Revisão da persona')} value={sessionDraft.personaRevision}
                onChange={e=>setSessionDraft(old=>({...old,personaRevision:e.target.value}))}>
                {!editing.session?<option value={inherit}>{t('Use campaign or global default','Usar padrão da campanha ou global')}</option>:
                  editing.session.configuration.personaMode==='legacy'&&<option value={inherit}>{t('Keep original persona behavior','Manter comportamento original da persona')}</option>}
                <option value="">{t('No persona','Sem persona')}</option>
                {personaOptions.filter(rev=>!rev.archived||rev.id===sessionDraft.personaRevision).map(rev=><option value={rev.id} key={rev.id}>{version(rev.name,rev.number)}</option>)}
              </select></label>
          </div>
          <label className="editorField">{t('Preferred provider','Provedor preferido')}<select aria-label={t('Preferred provider','Provedor preferido')} value={sessionDraft.provider}
            onChange={e=>setSessionDraft(old=>({...old,provider:e.target.value}))}>
            <option value="">{t('No preference','Sem preferência')}</option>
            {sessionDraft.provider&&!catalog.profiles.some(p=>p.id===sessionDraft.provider)&&<option value={sessionDraft.provider}>{t('Unavailable profile','Perfil indisponível')}</option>}
            {catalog.profiles.map(profile=><option value={profile.id} key={profile.id}>{profile.name}</option>)}</select></label>
          {editing.session?<p>{t('Changes apply to future generations in this session. Previous turns and the opening keep their original configuration.','As alterações valem para futuras gerações desta sessão. Turnos anteriores e a abertura mantêm a configuração original.')}</p>:
            <label className="editorField">{t('Opening greeting','Saudação de abertura')}<select aria-label={t('Opening greeting','Saudação de abertura')} value={sessionDraft.opening}
              onChange={e=>setSessionDraft(old=>({...old,opening:e.target.value}))}>
              <option value="empty">{t('Empty conversation','Conversa vazia')}</option>
              {!!chosenCharacter?.firstMessage.trim()&&<option value="first">{t('First message','Primeira mensagem')}</option>}
              {chosenCharacter?.alternateGreetings.map((text,index)=>text.trim()&&<option key={index} value={index}>{t('Alternate greeting','Saudação alternativa')} {index+1}</option>)}
            </select></label>}
          {!editing.session&&sessionDraft.opening!=='empty'&&<p className="prose">{sessionDraft.opening==='first'?chosenCharacter?.firstMessage:chosenCharacter?.alternateGreetings[Number(sessionDraft.opening)]}</p>}
          {!editing.session&&<label className="fieldToggle"><input type="checkbox" checked={!!sessionDraft.presetFree}
            onChange={e=>setSessionDraft(old=>({...old,presetFree:e.target.checked}))}/>{t('Start without a preset','Iniciar sem preset')}</label>}
        </div>
        {editing.session&&<section className="panel">
          <h3>{t('Configuration history','Histórico de configurações')}</h3>
          <ol className="configurationHistory">{editing.session.configurations.map(config=><li key={config.id}>
            <strong>{t('Configuration','Configuração')} {config.number}</strong> · {date(config.created)}
            <span>{characterName(config.characterRevision)} · {personaName(config.personaRevision)}</span>
          </li>)}</ol>
        </section>}
      </form>:
      campaign?<><div className="characterHeading">
        <div><button className="outline chronicleBack" onClick={()=>setCampaign()}>{t('All campaigns','Todas as campanhas')}</button>
          <h2>{campaign.title}</h2></div>
        <div className="libraryActions">
          {!campaign.archived&&<><button className="outline" onClick={()=>openCampaignForm(campaign)}>{t('Edit campaign','Editar campanha')}</button>
            <button className="primary" onClick={()=>openSessionForm()}><Icon name="plus"/>{t('New session','Nova sessão')}</button></>}
          <button className="outline" disabled={busy} onClick={()=>void run(async()=>{
            await api('campaigns/archive',{id:campaign.id,archived:!campaign.archived})
            await read()
          })}>{campaign.archived?t('Restore campaign','Restaurar campanha'):t('Archive campaign','Arquivar campanha')}</button>
        </div>
      </div>
      {campaign.cover&&<img className="campaignBanner" src={assetUrl(campaign.cover)} alt=""/>}
      {campaign.description&&<p className="campaignDescription">{campaign.description}</p>}
      {campaign.archived&&<p className="notice">{t('Archived campaign · Sessions are read-only.','Campanha arquivada · Sessões somente para leitura.')}</p>}
      <section className="campaignDefaults" aria-label={t('Campaign defaults','Padrões da campanha')}>
        <p>{t('Default character','Personagem padrão')} · {characterName(campaign.defaultCharacterRevision)}</p>
        <p>{t('Default persona','Persona padrão')} · {campaign.defaultPersonaRevision?personaName(campaign.defaultPersonaRevision):t('Global fallback','Padrão global')}</p>
      </section>
      <h3 className="sessionListHeading">{t('Sessions','Sessões')}</h3>
      {members.length?members.map(session=><article className="sessionCard" key={session.id}>
        <div><h3>{session.title}</h3><p>{t('Configuration','Configuração')} {session.configuration.number} · {characterName(session.configuration.characterRevision)} · {personaName(session.configuration.personaRevision)}</p></div>
        <div className="libraryActions">
          {!campaign.archived&&<button className="outline" onClick={()=>openSessionForm(session)}>{t('Edit session','Editar sessão')}</button>}
          {session.branches.map(branch=><button className={branch.id===session.id?'primary':'outline'} key={branch.id} disabled={busy} onClick={()=>onResume(session.id,branch.id)}>
            {branch.id===session.id?t('Resume conversation','Retomar conversa'):t('Open branch','Abrir ramificação')+' · '+branchName(branch.name)}
          </button>)}
        </div>
      </article>):<p className="libraryEmpty">{t('No sessions yet.','Ainda não há sessões.')}</p>}</>:
      <><div className="characterHeading"><h2>{t('Campaigns','Campanhas')}</h2><button className="primary" onClick={()=>openCampaignForm()}><Icon name="plus"/>{t('New campaign','Nova campanha')}</button></div>
        <section className="libraryFilters campaignFilters" aria-label={t('Campaign filters','Filtros de campanhas')}>
          <label>{t('Search campaigns','Buscar campanhas')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
          <label>{t('Sort campaigns','Ordenar campanhas')}<select aria-label={t('Sort campaigns','Ordenar campanhas')} value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="recent">{t('Recently opened','Abertas recentemente')}</option><option value="name">{t('Name','Nome')}</option></select></label>
          <label>{t('Show campaigns','Exibir campanhas')}<select aria-label={t('Show campaigns','Exibir campanhas')} value={archived?'archived':'active'} onChange={e=>setArchived(e.target.value==='archived')}>
            <option value="active">{t('Active','Ativas')}</option><option value="archived">{t('Archived','Arquivadas')}</option></select></label>
        </section>
        {loading?<p>{t('Loading campaigns…','Carregando campanhas…')}</p>:available.length?
          <div className="characterCards campaignCards">{available.map(campaignCard)}</div>:<p className="libraryEmpty">{t('No campaigns match these filters.','Nenhuma campanha corresponde aos filtros.')}</p>}</>}
    </div>
  </main>
}
