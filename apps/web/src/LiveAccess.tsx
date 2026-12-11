import {useState,type FormEvent} from 'react'
import {operations,type Access,type Catalog} from '@tavern/contracts'
import {api} from './api.ts'
import type {Translator} from './workspace.tsx'

export function LiveAccess({profile,t,access,selected,dirty,busy,setBusy,restricted,supervised,setSupervised,chosen,update,reason,error}:{
  profile:Catalog['profiles'][number];t:Translator;access:Access|null;selected:boolean;dirty:boolean;busy:boolean;setBusy:(value:boolean)=>void;restricted:boolean
  supervised:boolean;setSupervised:(next:boolean)=>void;chosen:()=>Promise<void>;update:(value:Access|null)=>void
  reason:string;error:boolean
}){
  const [remember,setRemember]=useState(false)
  const [requests,setRequests]=useState(false)
  const [tokens,setTokens]=useState(false)
  const [expiry,setExpiry]=useState(false)
  const [limitOperations,setLimitOperations]=useState(false)
  const [problem,setProblem]=useState('')
  const labels={normal:t('Send','Enviar'),continue:t('Continue','Continuar'),regenerate:t('Regenerate','Regenerar'),
    alternative:t('Alternative','Alternativa'),impersonate:t('Draft a user turn','Rascunhar mensagem do usuário'),resume:t('Resume partial','Retomar parcial')}
  const missing=profile.auth==='required'&&!profile.provisioned
  async function connect(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy||dirty||restricted||missing||!profile.model)return
    const form=new FormData(event.currentTarget)
    const billing=form.get('billing')==='free'?'free':'paid'
    const selectedOperations=limitOperations?form.getAll('operations'):operations
    if(!selectedOperations.length){
      setProblem(t('Choose at least one chat operation.','Escolha pelo menos uma operação de conversa.'))
      return
    }
    const consent=billing==='paid'?'approve-charges':'confirmed-free'
    const confirm=billing==='paid'?
      t('Connect to this provider? Each generation you start may incur provider charges.','Conectar a este provedor? Cada geração iniciada pode gerar cobranças do provedor.'):
      t('Connect using the free access you confirmed with this provider?','Conectar com o acesso gratuito que você confirmou com este provedor?')
    if(!window.confirm(confirm+'\n'+profile.name+' · '+profile.model+'\n'+profile.base))return
    setBusy(true);setProblem('')
    try{
      if(!selected)await chosen()
      const {credentialRef,provisioned,...saved}=profile
      const settings={requests:requests?Number(form.get('requests')):null,tokens:tokens?Number(form.get('tokens')):null,
        minutes:expiry?Number(form.get('minutes')):null,operations:selectedOperations,billing,remember}
      update(await api<Access>('access',{profile:saved,provisioned,settings,consent}))
      setSupervised(false)
    }catch(cause){
      const code=cause instanceof Error?cause.message:''
      setProblem(code==='credential-unavailable'?t('Save an API key for this connection.','Salve uma chave de API para esta conexão.'):
        code==='stale'?t('Connection settings changed. Reopen API Connections and try again.','As configurações mudaram. Reabra Conexões de API e tente novamente.'):
          t('Could not connect. Check the saved profile and any advanced limits.','Não foi possível conectar. Confira o perfil salvo e os limites avançados.'))
    }finally{setBusy(false)}
  }
  async function disconnect(){
    setBusy(true);setProblem('')
    try{await api('access/revoke',{});update(null);setSupervised(false)}
    catch{setProblem(t('Could not disconnect. Try again from this paired window.','Não foi possível desconectar. Tente novamente nesta janela emparelhada.'))}
    finally{setBusy(false)}
  }
  return <form id="settings-live" className="panel authorization connectionAccess" aria-label={t('Connection status','Estado da conexão')} onSubmit={connect}>
    <div className="connectionAccessHead">
      <div>
        <h3>{problem||error?t('Connection error','Erro de conexão'):access?t('Connected','Conectado'):t('Disconnected','Desconectado')}</h3>
        <p>{profile.name} · {profile.model||t('Choose a model','Escolha um modelo')}</p>
      </div>
      {access?<button type="button" className="outline" disabled={busy} onClick={()=>void disconnect()}>{t('Disconnect','Desconectar')}</button>:
        <button className="primary" disabled={busy||dirty||missing||!profile.model||restricted}>{t('Connect','Conectar')}</button>}
    </div>
    <p>{profile.auth==='keyless'?t('Keyless profile','Perfil sem chave'):profile.provisioned?
      t('Encrypted API key saved','Chave de API criptografada salva'):missing?t('API key required','Chave de API obrigatória'):t('No optional key saved','Nenhuma chave opcional salva')}</p>
    <p>{access?t('Authorized on this device. Provider availability can be checked with Test connection.','Autorizado neste dispositivo. Verifique a disponibilidade em Testar conexão.'):
      restricted?t('This validation profile uses per-message review.','Este perfil de validação usa revisão por mensagem.'):
      missing?t('Save the required API key before connecting.','Salve a chave de API obrigatória antes de conectar.'):
      !profile.model?t('Save a model ID before connecting.','Salve um ID de modelo antes de conectar.'):
      dirty?t('Save your profile changes before connecting.','Salve as alterações do perfil antes de conectar.'):reason}</p>
    {problem&&<p role="alert">{problem}</p>}
    {access&&error&&reason&&<p>{reason}</p>}
    {!access&&<label className="connectionOption"><input type="checkbox" checked={remember} disabled={busy||restricted}
      onChange={e=>setRemember(e.target.checked)}/>{t('Restore connection after restart','Restaurar conexão após reiniciar')}</label>}
    <details className="advancedConnection">
      <summary>{t('Advanced Connection Controls','Controles avançados de conexão')}</summary>
      {access?<div className="advancedConnectionFields">
        <p>{access.remember?t('Restores after restart','Restaura após reiniciar'):t('This session only','Somente nesta sessão')} · {access.billing==='paid'?
          t('Possible provider charges acknowledged','Possíveis cobranças reconhecidas'):t('Free access declared by owner','Acesso gratuito declarado pelo responsável')}</p>
        <p>{access.remaining===null?t('No request limit','Sem limite de solicitações'):access.remaining+' '+t('requests left','solicitações restantes')} ·
          {' '+(access.available===null?t('No cumulative token limit','Sem limite acumulado de tokens'):access.available+' '+t('estimated tokens left','tokens estimados restantes'))}</p>
        <p>{access.expires===null?t('No expiration','Sem vencimento'):t('Expires','Expira')+' '+new Date(access.expires).toLocaleString(t('en','pt-BR'))}</p>
        <p>{access.operations.map(op=>labels[op]).join(' · ')}</p>
        <p>{t('Disconnect to change these options.','Desconecte para alterar estas opções.')}</p>
      </div>:<fieldset className="advancedConnectionFields" disabled={busy||restricted}>
        <label className="connectionOption"><input type="checkbox" checked={requests} onChange={e=>setRequests(e.target.checked)}/>
          {t('Limit requests','Limitar solicitações')}</label>
        {requests&&<label className="editorField">{t('Maximum requests','Máximo de solicitações')}
          <input name="requests" type="number" required min={1} max={1000} defaultValue={12}/></label>}
        <label className="connectionOption"><input type="checkbox" checked={tokens} onChange={e=>setTokens(e.target.checked)}/>
          {t('Limit cumulative estimated tokens','Limitar tokens estimados acumulados')}</label>
        {tokens&&<label className="editorField">{t('Cumulative token allowance','Limite acumulado de tokens')}
          <input name="tokens" type="number" required min={profile.maxOutput+1} max={100000000} defaultValue={Math.max(24576,profile.contextLimit,profile.maxOutput+1)}/></label>}
        <label className="connectionOption"><input type="checkbox" checked={expiry} onChange={e=>setExpiry(e.target.checked)}/>
          {t('Set an expiration','Definir vencimento')}</label>
        {expiry&&<label className="editorField">{t('Minutes','Minutos')}
          <input name="minutes" type="number" required min={1} max={43200} defaultValue={60}/></label>}
        <label className="connectionOption"><input type="checkbox" checked={limitOperations} onChange={e=>setLimitOperations(e.target.checked)}/>
          {t('Limit chat operations','Limitar operações de conversa')}</label>
        {limitOperations&&<div className="toggles">{operations.map(op=><label key={op}>
          <input type="checkbox" name="operations" value={op} defaultChecked/>{labels[op]}</label>)}</div>}
        <label className="editorField">{t('Billing policy','Política de cobrança')}<select name="billing" defaultValue="paid">
          <option value="paid">{t('Possible or unknown charges','Cobrança possível ou desconhecida')}</option>
          <option value="free">{t('I confirmed free access with the provider','Confirmei acesso gratuito com o provedor')}</option>
        </select></label>
        <p>{t('Optional local limits count estimated usage, separately from each request’s context. They cannot guarantee a spending cap.',
          'Os limites locais opcionais contam o uso estimado separadamente do contexto de cada solicitação. Eles não garantem um teto de gastos.')}</p>
        <label className="connectionOption"><input type="checkbox" checked={supervised} disabled={!selected||dirty}
          onChange={e=>setSupervised(e.target.checked)}/>{t('Use per-message review for diagnostics','Usar revisão por mensagem para diagnóstico')}</label>
      </fieldset>}
    </details>
  </form>
}
