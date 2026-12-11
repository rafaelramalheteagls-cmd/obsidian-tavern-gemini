import { useRef,useState, type FormEvent, type ReactNode } from 'react'
import { defaults, parameters, type Catalog, type Connection, type CredentialChange, type Review } from '@tavern/contracts'
import { api, renew } from './api.ts'
import { LiveAccess } from './LiveAccess.tsx'
import type { Access, AccessReason } from '@tavern/contracts'
import { Icon } from './icons.tsx'

export function Connections({initial,language,onChange,back,access,setAccess,personalSettings,modelSettings,toolbar,
  supervised,setSupervised,restricted,connectionReason,connectionError,exposedReasoning,setExposedReasoning}:{
  personalSettings:ReactNode;modelSettings:(apply:(catalog:Catalog)=>void)=>ReactNode;toolbar:ReactNode;access:Access|null;setAccess:(value:Access|null,reason?:AccessReason)=>void
  supervised:boolean;setSupervised:(value:boolean)=>void;restricted:boolean;connectionReason:string;connectionError:string
  exposedReasoning:boolean;setExposedReasoning:(value:boolean)=>void
  initial:Catalog;language:string;onChange:(data:Catalog)=>void;back:()=>void
}) {
  const t=(a:string,b:string)=>language==='en'?a:b
  const [dirty,setDirty]=useState(false)
  const [catalog,setCatalog]=useState(initial)
  const [selected,setSelected]=useState(initial.selected)
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  const [probeError,setProbeError]=useState(false)
  const keyInput=useRef<HTMLInputElement>(null)
  const manualModel=useRef<HTMLInputElement>(null)
  const [showKey,setShowKey]=useState(false)
  const [draft,setDraft]=useState<Pick<Connection,'base'|'auth'>>()
  const saved=catalog.profiles.find(p=>p.id===selected)
  const demo=selected==='demo'
  const p=saved??{...defaults(selected),timeoutMs:180000}
  const {base,auth}=draft??p
  const credentialAllowed=auth!=='keyless'&&!base.startsWith('http:')
  const canProbe=!!saved&&!dirty&&catalog.selected===selected&&(saved.auth!=='required'||saved.provisioned||saved.base.startsWith('http:'))
  const [models,setModels]=useState<string[]>([])
  const probe=(operation:'models'|'test')=>void perform(async()=>{
    const path=operation==='models'?'live/models':'connections/test'
    const {key,revision,profile}=await api<Pick<Review,'key'|'revision'|'profile'>>(path+'/review',selected)
    const credential=profile.auth==='keyless'||(profile.auth==='optional'&&!profile.provisioned)
      ?t('No credential','Sem credencial'):t('Bound credential','Credencial vinculada')
    const confirm=operation==='models'?t('Authorize one model listing?','Autorizar uma consulta de modelos?'):
      t('Authorize one connection test? This checks the models endpoint without running inference.','Autorizar um teste de conexão? A consulta verifica o endpoint de modelos sem fazer inferência.')
    if(!window.confirm(confirm+'\nGET '+profile.base+'/models\n'+credential)){
      await api('live/dismiss',{key,revision})
      return
    }
    if(operation==='models'){
      const ids=await api<string[]>(path+'/confirm',{key,revision})
      setModels(ids)
      setStatus(t('Models found','Modelos encontrados')+' · '+ids.length)
    }else{
      const result=await api<{status:number}>(path+'/confirm',{key,revision})
      setStatus(t('Models endpoint responded','O endpoint de modelos respondeu')+' · HTTP '+result.status)
    }
    setProbeError(false)
  },true)
  const title=t('Settings','Configurações')
  const offline=t('Offline demo','Demonstração offline')
  const label:Record<string,string>={
    temperature:t('Temperature','Temperatura'),top_p:'Top P',top_k:'Top K',
    frequency_penalty:t('Frequency penalty','Penalidade de frequência'),
    presence_penalty:t('Presence penalty','Penalidade de presença'),
    reasoning_effort:t('Reasoning effort','Esforço de raciocínio'),min_p:'Min P',
    repetition_penalty:t('Repetition penalty','Penalidade de repetição')
  }
  const update=(data:Catalog)=>{setCatalog(data);onChange(data)}
  async function perform(fn:()=>Promise<void>,probed=false){
    setBusy(true);setStatus('')
    try{await fn()}catch(error){
      if(probed)setProbeError(true)
      const issues:Record<string,string>={
        'delete-credential-first':t('Delete the bound credential before changing destination.','Exclua a credencial vinculada antes de mudar o destino.'),
        'credential-storage':t('Windows could not update the encrypted credential.','O Windows não conseguiu atualizar a credencial criptografada.'),
        'credential-unavailable':t('Save or replace the encrypted credential for this destination.','Salve ou substitua a credencial criptografada deste destino.'),
        'authorization-required':t('The approval expired or the connection changed. Review the saved profile and try again.','A aprovação expirou ou a conexão mudou. Revise o perfil salvo e tente novamente.'),
        'stale':t('The saved connection changed. Refresh the page before trying again.','A conexão salva mudou. Atualize a página antes de tentar novamente.'),
        'permission':t('The endpoint rejected authentication or access. Check the API key and account permissions.','O endpoint recusou a autenticação ou o acesso. Confira a chave e as permissões da conta.'),
        'upstream':t('The provider rejected the models request. You can still enter a model ID manually.','O provedor recusou a consulta de modelos. Ainda é possível informar o ID do modelo manualmente.'),
        'protocol':t('The provider returned an unsupported model list. Enter a model ID manually.','O provedor retornou uma lista incompatível. Informe o ID do modelo manualmente.'),
        'timeout':t('The endpoint did not respond before the timeout.','O endpoint não respondeu dentro do prazo.'),
        'rate-limit':t('The provider limited the request.','O provedor limitou a solicitação.'),
        'quota':t('The provider reported an exhausted quota.','O provedor indicou que a cota se esgotou.'),
        'tls':t('The secure connection could not be verified.','Não foi possível verificar a conexão segura.'),
        'redirect':t('The provider redirected the request. Check the saved endpoint.','O provedor redirecionou a solicitação. Confira o endpoint salvo.'),
        'dns':t('The provider address could not be resolved.','Não foi possível resolver o endereço do provedor.'),
        'network':t('The network connection failed.','A conexão de rede falhou.')
      }
      setStatus((error instanceof Error?issues[error.message]:undefined)??
        t('Action refused. Check the URL, parameter ranges and profile.','Ação recusada. Confira a URL, os valores e o perfil.'))
    }finally{setBusy(false)}
  }
  function clearKey(){
    if(keyInput.current)keyInput.current.value=''
    setShowKey(false)
  }
  function approvedKey(value:string,target:string,replacing:boolean){
    if(!/^[!-~]{8,1024}$/.test(value)){
      setStatus(t('Enter an API key of 8–1,024 characters without spaces.','Informe uma chave de API de 8 a 1.024 caracteres, sem espaços.'))
      return false
    }
    return window.confirm((replacing?t('Replace the credential for this saved destination?','Substituir a credencial deste destino salvo?'):
      t('Save an encrypted credential for this destination?','Salvar uma credencial criptografada para este destino?'))+'\n'+target)
  }
  async function changeCredential(data:Catalog,profile:Catalog['profiles'][number],value?:string){
    const target={profileId:profile.id,base:profile.base,provisioned:profile.provisioned}
    const change:CredentialChange=value===undefined?{...target,operation:'delete'}:{...target,operation:'save',key:value}
    update(await api<Catalog>('connections/credential',change))
    if(data.selected===profile.id)setAccess(null,'credential-changed')
    clearKey()
    setStatus(value===undefined?t('Credential deleted.','Credencial excluída.'):profile.provisioned?
      t('Credential replaced.','Credencial substituída.'):t('Credential saved.','Credencial salva.'))
  }
  function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f=new FormData(e.currentTarget)
    const number=(k:string)=>f.get(k)===''?undefined:Number(f.get(k))
    const supported=f.getAll('supported')
    const model=String(f.get('model'))
    const data={id:p.id,name:f.get('name'),base,model,modelProfile:model===p.model?p.modelProfile:undefined,
      auth:f.get('auth'),inputCeiling:number('inputCeiling'),discovery:f.has('discovery'),streaming:f.has('streaming'),supported,fields:f.getAll('fields'),
      inline:f.get('inline'),terminal:f.get('terminal'),contextLimit:number('contextLimit'),maxOutput:number('maxOutput'),
      timeoutMs:number('timeoutMs'),temperature:number('temperature'),top_p:number('top_p'),top_k:number('top_k'),
      frequency_penalty:number('frequency_penalty'),presence_penalty:number('presence_penalty'),
      reasoning_effort:f.get('reasoning_effort')||undefined,custom:{
        min_p:supported.includes('min_p')?number('min_p'):undefined,
        repetition_penalty:supported.includes('repetition_penalty')?number('repetition_penalty'):undefined}}
    if(saved?.provisioned&&saved.base!==base){
      setStatus(t('Delete the bound credential before changing destination.','Exclua a credencial vinculada antes de mudar o destino.'))
      return
    }
    const value=credentialAllowed?keyInput.current?.value:''
    if(value&&!approvedKey(value,base,!!saved?.provisioned))return
    void perform(async()=>{
      const updated=await api<Catalog>('connections',data)
      update(updated);setAccess(null,'profile-changed');setDirty(false);setProbeError(false)
      if(saved?.base!==base)setModels([])
      if(value){
        const target=updated.profiles.find(item=>item.id===p.id)
        if(target)await changeCredential(updated,target,value)
      }else setStatus(t('Profile saved locally.','Perfil salvo localmente.'))
    })
  }
  function choose(value:string){
    if(value===selected)return
    clearKey();setDraft(undefined);setDirty(false);setSelected(value);setStatus('');setModels([]);setProbeError(false)
  }
  async function selectProfile(){
    update(await api<Catalog>('connections/select',selected))
    setAccess(null,'profile-changed')
  }
  const input=(name:string,text:string,value:string|number|undefined,min?:number,max?:number,step=1)=>
    <label>{text}<input name={name} type={min===undefined?'text':'number'} min={min} max={max} step={step}
      required={name!=='inputCeiling'&&value!==undefined} defaultValue={value} autoComplete="off"/></label>
  const sections=[
    ['connections',t('Connections','Conexões')],['generation',t('Generation','Geração')],
    ['appearance',t('Appearance','Aparência')],
    ['workspace',t('Workspace','Espaço de trabalho')],['language',t('Language','Idioma')],['models',t('Model Profiles','Perfis de modelo')],
    ['advanced',t('Advanced','Avançado')]
  ]
  return <main className="connections">
    <header>{toolbar}<h1>{title}</h1>
      <button className="icon settingsBack" onClick={back} aria-label={t('Back to chat','Voltar à conversa')}><Icon name="left"/></button>
    </header>
    <div className="settingsSections" role="navigation" aria-label={t('Settings sections','Seções de configurações')}>
      {sections.map(([id,label])=><button className="outline" key={id} onClick={()=>{
        const section=document.getElementById('settings-'+id)
        section?.scrollIntoView({block:'start'})
        section?.focus({preventScroll:true})
      }}>{label}</button>)}
    </div>
    <div className="settings">
      <section className="profiles" aria-label={t('Provider profiles','Perfis de provedores')}>
        <button className="new" disabled={busy} onClick={()=>choose(crypto.randomUUID())}><Icon name="plus"/>{t('New profile','Novo perfil')}</button>
        {[{id:'demo',name:offline},...catalog.profiles].map(item=>
          <button key={item.id} disabled={busy} aria-current={selected===item.id?'page':undefined} onClick={()=>choose(item.id)}>
            <span className="truncate">{item.name}</span>{item.id===catalog.selected&&<i aria-label={t('Selected','Selecionado')}/>}
          </button>)}

      </section>
      <div className="editor">
        <div id="settings-connections" tabIndex={-1} className="connectionTitle"><h2>{demo?offline:saved?.name??t('New profile','Novo perfil')}</h2>
          {(demo||saved)&&<button className="outline" disabled={busy||dirty||catalog.selected===selected}
            onClick={()=>void perform(async()=>{await selectProfile()
              setStatus(demo?offline:t('Profile selected. Connect when ready.','Perfil selecionado. Conecte quando estiver pronto.'))})}>{catalog.selected===selected?t('Selected','Selecionado'):t('Select profile','Selecionar perfil')}</button>}</div>
        {saved&&<LiveAccess key={saved.id} profile={saved} t={t} selected={catalog.selected===selected}
          access={access?.profileId===saved.id?access:null} dirty={dirty} busy={busy} setBusy={setBusy} restricted={restricted}
          supervised={catalog.selected===selected&&supervised} setSupervised={setSupervised} chosen={selectProfile}
          reason={catalog.selected===selected?connectionError||connectionReason:t('Connect to use this saved profile.','Conecte para usar este perfil salvo.')}
          error={probeError||catalog.selected===selected&&!!connectionError} update={value=>{
            setStatus('');setProbeError(false);setAccess(value)
          }}/>}
        <div role="status">{status}</div>
        {demo?<section id="settings-generation" className="panel" tabIndex={-1}><h3>{t('River demo','Demonstração do rio')}</h3><button className="outline" disabled={busy} onClick={()=>void perform(async()=>{
          const models=await api<string[]>('connections/models','demo')
          setStatus(offline+' · '+models.join(', '))
        })}>{t('List demo models','Listar modelos de demonstração')}</button></section>:
        <form key={selected} onChange={event=>{if(!keyInput.current?.isSameNode(event.target))setDirty(true)}} onSubmit={save}>
          <section className="panel connectionSetup" aria-label={t('Connection setup','Configuração da conexão')}>
            <h3>{t('Connection setup','Configuração da conexão')}</h3>
            <div className="fields">
              {input('name',t('Display name','Nome de exibição'),p.name)}
              <div className="connectionType"><span>{t('API type','Tipo de API')}</span><strong>{t('OpenAI-compatible','Compatível com OpenAI')}</strong></div>
              <label>{t('API base URL','URL base da API')}<input required name="base" maxLength={256} value={base} autoComplete="off"
                onChange={e=>setDraft({auth,base:e.target.value})}/></label>
              <label>{t('Authentication','Autenticação')}<select name="auth" value={auth} onChange={e=>{
                const auth=e.target.value as Connection['auth']
                if(auth==='keyless')clearKey()
                setDraft({base,auth})
              }}>
                <option value="required">{t('Bearer key required','Chave obrigatória')}</option>
                <option value="optional">{t('Use key if saved','Usar chave se salva')}</option>
                <option value="keyless">{t('No credential','Sem credencial')}</option>
              </select></label>

            </div>
            <fieldset className="credentialControls">
              <legend>{t('API Key','Chave de API')}</legend>
              <p>{saved?.provisioned?t('Encrypted record present','Registro criptografado presente'):t('No encrypted record','Sem registro criptografado')}</p>
              {credentialAllowed?<div className="credentialInput">
                <input ref={keyInput} aria-label={t('API Key','Chave de API')} type={showKey?'text':'password'} maxLength={1024}
                  autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy}
                  onKeyDown={event=>{if(event.key==='Enter')event.preventDefault()}}/>
                <button type="button" className="outline" disabled={busy} aria-pressed={showKey} onClick={()=>setShowKey(!showKey)}>
                  {showKey?t('Hide key','Ocultar chave'):t('Show key','Mostrar chave')}</button>
              </div>:<p>{auth==='keyless'?t('Keyless requests omit authorization.','Solicitações sem chave omitem a autorização.'):
                t('The local test profile uses a synthetic connection.','O perfil de teste local usa uma conexão sintética.')}</p>}
              {credentialAllowed&&!saved&&<p>{t('Save the connection to store the key for this URL.','Salve a conexão para guardar a chave desta URL.')}</p>}
              {(saved?.provisioned||saved&&credentialAllowed)&&<div className="connectionActions">
                {credentialAllowed&&<button type="button" className="outline" disabled={busy||saved!.base!==base||saved!.auth!==auth} onClick={()=>{
                  const value=keyInput.current?.value??''
                  if(saved&&approvedKey(value,saved.base,saved.provisioned))void perform(()=>changeCredential(catalog,saved,value))
                }}>{saved?.provisioned?t('Replace credential','Substituir credencial'):t('Save credential','Salvar credencial')}</button>}
                {saved?.provisioned&&<button type="button" className="outline" disabled={busy} onClick={()=>{
                  if(window.confirm(t('Delete the credential for this saved destination?','Excluir a credencial deste destino salvo?')+'\n'+saved.base))
                    void perform(()=>changeCredential(catalog,saved))
                }}>{t('Delete credential','Excluir credencial')}</button>}
              </div>}
            </fieldset>
            <div className="fields">
              <label>{t('Manual model ID','ID manual do modelo')}<input ref={manualModel} name="model" defaultValue={p.model} maxLength={128} autoComplete="off"/></label>
              {models.length>0&&<label>{t('Model selection','Seleção de modelo')}<select value="" onChange={event=>{
                if(manualModel.current)manualModel.current.value=event.target.value
                setDirty(true)
              }}><option value="" disabled>{t('Choose a fetched model','Escolha um modelo consultado')}</option>
                {models.map(model=><option key={model} value={model}>{model}</option>)}</select></label>}
            </div>
            <div className="toggles">
              <label><input type="checkbox" name="discovery" defaultChecked={p.discovery}/>{t('Allow discovery after approval','Permitir descoberta após aprovação')}</label>
            </div>
            <p>{!saved||dirty?t('Save connection settings before testing or fetching models.','Salve as configurações da conexão antes de testar ou consultar modelos.'):
              catalog.selected!==selected?t('Select this profile to test or fetch models.','Selecione este perfil para testar ou consultar modelos.'):
              !canProbe?t('Save the required API key to test or fetch models.','Salve a chave de API obrigatória para testar ou consultar modelos.'):
              t('Test Connection checks the models endpoint. Fetch Models also reads its list. Both require approval and neither sends a chat request.',
                'Testar conexão verifica o endpoint de modelos. Buscar modelos também lê a lista. Ambas exigem aprovação e nenhuma envia uma mensagem de chat.')}</p>
            <div className="connectionActions">
              <button type="button" className="outline" disabled={busy||!canProbe||!saved?.discovery} onClick={()=>probe('models')}>{t('Fetch models','Buscar modelos')}</button>
              <button type="button" className="outline" disabled={busy||!canProbe} onClick={()=>probe('test')}>{t('Test connection','Testar conexão')}</button>
              <button className="primary" disabled={busy}>{t('Save connection','Salvar conexão')}</button>
            </div>
          </section>
          <section id="settings-generation" className="panel" tabIndex={-1}>
            <h3>{t('Generation parameters','Parâmetros de geração')}</h3>
            <div className="fields">
              {input('contextLimit',t('Context limit','Limite de contexto'),p.contextLimit,512,2000000)}
              {input('maxOutput',t('Response limit','Limite da resposta'),p.maxOutput,1,131072)}
            </div>
            <div className="toggles"><label><input type="checkbox" name="streaming" defaultChecked={p.streaming}/>Streaming</label></div>
            <div className="toggles"><label><input type="checkbox" checked={exposedReasoning} onChange={event=>{
              event.stopPropagation()
              setExposedReasoning(event.target.checked)
            }}/>{t('Show provider-exposed reasoning during streaming','Mostrar raciocínio fornecido pelo provedor durante a transmissão')}</label></div>
            <p>{t('Only checked options can be sent. Min P and repetition penalty are optional extensions.','Somente opções marcadas podem ser enviadas. Min P e penalidade de repetição são extensões opcionais.')}</p>
            <div className="fields">{parameters.map(k=><div key={k}>
              <label className="param"><input name="supported" type="checkbox" value={k} defaultChecked={p.supported.includes(k)}/>{label[k]}</label>
              {k==='reasoning_effort'?<select aria-label={label[k]} name={k} defaultValue={p[k]??''}>
                <option value="">—</option><option value="low">{t('Low','Baixo')}</option><option value="medium">{t('Medium','Médio')}</option><option value="high">{t('High','Alto')}</option>
              </select>:<input name={k} aria-label={label[k]} type="number" step={k==='top_k'?1:'any'}
                required={!['top_k','min_p','repetition_penalty'].includes(k)}
                defaultValue={k==='min_p'||k==='repetition_penalty'?p.custom[k]:p[k]}/>}
            </div>)}</div>
          </section>
          <section id="settings-advanced-profile" className="panel">
            <h3>{t('Response handling','Tratamento da resposta')}</h3>
            <div className="fields">
              {input('inputCeiling',t('Input ceiling (optional)','Limite de entrada (opcional)'),p.inputCeiling,1,2000000)}
              {input('timeoutMs',t('Timeout (ms)','Tempo limite (ms)'),p.timeoutMs,1000,180000)}
              <label>{t('Stream ending','Fim do fluxo')}<select name="terminal" defaultValue={p.terminal}><option value="done">[DONE]</option><option value="finish-eof">finish_reason + EOF</option></select></label>
              <label>{t('Inline reasoning filter','Filtro de raciocínio embutido')}<select name="inline" defaultValue={p.inline}><option value="none">{t('None','Nenhum')}</option><option value="think">&lt;think&gt;</option><option value="reasoning">&lt;reasoning&gt;</option></select></label>
            </div>
            <p>{t('Reasoning storage is off. Detect signals in these fields. Optional live display lasts only during generation.','O raciocínio não é armazenado. Detectar sinais nestes campos. A exibição opcional dura apenas durante a geração.')}</p>
            <div className="toggles">{(['reasoning','reasoning_content','reasoning_details','thinking'] as const).map(k=>
              <label key={k}><input name="fields" type="checkbox" value={k} defaultChecked={p.fields.includes(k)}/>{k}</label>)}</div>
          </section>
        </form>}
        <section id="settings-models" className="panel modelSettings" tabIndex={-1}>{modelSettings(update)}</section>
        {personalSettings}
        <section id="settings-advanced" className="panel" tabIndex={-1}>
          <h3>{t('Advanced','Avançado')}</h3>
          <button className="outline" disabled={busy} onClick={()=>void perform(async()=>{
            await renew()
            setStatus(t('Session renewed','Sessão renovada'))
          })}>{t('Renew session','Renovar sessão')}</button>
          {!demo&&<button className="outline" onClick={()=>document.getElementById('settings-advanced-profile')?.scrollIntoView({block:'start'})}>{t('Response handling','Tratamento da resposta')}</button>}
        </section>
      </div>
    </div>
  </main>
}
