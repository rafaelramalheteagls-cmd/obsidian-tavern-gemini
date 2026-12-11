import {useEffect,useState,type FormEvent} from 'react'
import {budgetCategories,modelDefaults,modelFamilies,modelFields,parameters,type Catalog,type Models,type ModelFields,type ModelRevision,type View} from '@tavern/contracts'
import {api} from './api.ts'
import type {Translator} from './workspace.tsx'
import './model-profiles.css'

type Budget=ModelFields['budget']
const tokenLimits={context:[512,2000000],maxOutput:[1,131072],defaultOutput:[1,131072],margin:[128,8192],reasoningReserve:[0,131072]} as const
const samplingLimits={temperature:[0,2,.01],top_p:[0,1,.01],top_k:[1,1000,1],frequency_penalty:[-2,2,.01],
  presence_penalty:[-2,2,.01],min_p:[0,1,.01],repetition_penalty:[.1,3,.01]} as const
const roleKeys=['system','assistant','user','developer'] as const

export function BudgetChoice({value,change,t}:{value:Budget;change:(value:Budget)=>void;t:Translator}){
  const names:Record<Budget['priorities'][number],string>={history:t('History','Histórico'),lorebook:t('Lorebook','Livro de contexto'),
    examples:t('Example dialogue','Diálogo de exemplo'),'optional-modules':t('Optional modules','Módulos opcionais')}
  function move(key:Budget['priorities'][number],difference:number){
    const position=value.priorities.indexOf(key),next=value.priorities.slice(),neighbor=next[position+difference]
    if(neighbor===undefined)return
    next[position+difference]=key;next[position]=neighbor
    change({...value,priorities:next})
  }
  return <>
    <div className="fields">
      <label>{t('Budget policy','Política de orçamento')}<select value={value.kind} onChange={e=>change({...value,kind:e.target.value as Budget['kind']})}>
        <option value="strict">{t('Strict','Estrita')}</option><option value="history-priority">{t('History Priority','Prioridade para histórico')}</option>
        <option value="adaptive">{t('Adaptive Budget','Orçamento adaptativo')}</option>
      </select></label>
      <label>{t('Protected recent turns','Turnos recentes protegidos')}<input type="number" min={1} max={50} value={value.protect}
        onChange={e=>change({...value,protect:Number(e.target.value)})}/></label>
    </div>
    {value.kind==='adaptive'&&<div>
      <p>{t('Optional categories are reduced in this order.','As categorias opcionais são reduzidas nesta ordem.')}</p>
      {[...value.priorities,...budgetCategories.filter(category=>!value.priorities.includes(category))].map(key=>{
        const index=value.priorities.indexOf(key)
        return <div className="budgetPriority" key={key}>
          <label><input type="checkbox" checked={index>=0} onChange={e=>change({...value,priorities:e.target.checked?
            [...value.priorities,key]:value.priorities.filter(item=>item!==key)})}/>{names[key]}</label>
          {index>=0&&<><button className="outline" type="button" disabled={index===0} onClick={()=>move(key,-1)}
            aria-label={t('Move earlier','Mover para antes')+' · '+names[key]}>↑</button>
            <button className="outline" type="button" disabled={index===value.priorities.length-1} onClick={()=>move(key,1)}
              aria-label={t('Move later','Mover para depois')+' · '+names[key]}>↓</button></>}
        </div>
      })}
    </div>}
  </>
}

export default function ModelProfiles({t,view,catalog,applyCatalog,changed}:{
  t:Translator;view:View|undefined;catalog:Catalog;applyCatalog:(catalog:Catalog)=>void;changed:()=>void
}){
  const [list,setList]=useState<Models>({heads:[],revisions:[]})
  const [editing,setEditing]=useState<ModelRevision>()
  const [fields,setFields]=useState<ModelFields>()
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  const [assignment,setAssignment]=useState('')
  const [output,setOutput]=useState('')
  const [temperature,setTemperature]=useState('')
  const [usePreset,setUsePreset]=useState(false)
  const [sessionBudget,setSessionBudget]=useState<Budget>()
  const connection=catalog.profiles.find(item=>item.id===catalog.selected)
  const canOverride=!!(assignment||connection?.modelProfile)
  const refresh=()=>api<Models>('model-profiles').then(setList)
  useEffect(()=>{void refresh().catch(()=>setStatus(t('Model profiles unavailable.','Perfis de modelo indisponíveis.')))},[])
  useEffect(()=>{
    setAssignment(view?.model?.profile?.revision??'')
    setOutput(view?.model?.output?.toString()??'');setTemperature(view?.model?.temperature?.toString()??'')
    setUsePreset(!!view?.model?.usePreset);setSessionBudget(view?.model?.budget)
  },[view?.session?.configuration.id])
  function update<K extends keyof ModelFields>(key:K,value:ModelFields[K]){
    setFields(prev=>prev?{...prev,[key]:value}:prev)
  }
  async function perform(work:()=>Promise<void>){
    setStatus('');setBusy(true)
    try{await work()}catch(e){setStatus(e instanceof Error&&e.message==='stale'
      ?t('This revision changed. Reopen the latest version.','Esta revisão mudou. Reabra a versão mais recente.')
      :t('Action refused. Check the profile, scope and limits.','Ação recusada. Confira o perfil, o escopo e os limites.'))}
    finally{setBusy(false)}
  }
  function save(event:FormEvent){
    event.preventDefault()
    if(!fields)return
    const checked=modelFields.safeParse(fields)
    if(!checked.success){
      setStatus(t('Review required fields, context and output limits, role mapping and reasoning reserve.',
        'Revise os campos obrigatórios, os limites de contexto e saída, o mapeamento de papéis e a reserva de raciocínio.'))
      return
    }
    void perform(async()=>{
      const result=await api<ModelRevision>('model-profiles',{id:editing?.id??crypto.randomUUID(),expected:editing?.revision??null,fields:checked.data})
      await refresh();setEditing(result);setFields(result.fields)
      setStatus(t('Model revision saved.','Revisão do modelo salva.'))
    })
  }
  function bindSession(clear=false){
    if(!view?.session)return
    const item=list.revisions.find(row=>row.revision===assignment)
    const profile=item?{id:item.id,revision:item.revision}:undefined
    const model=clear?null:{profile,output:output?Number(output):undefined,budget:sessionBudget,usePreset,
      temperature:temperature?Number(temperature):undefined}
    void perform(async()=>{
      await api('model-profiles/bind',{branch:view.guard.branch,configuration:view.session!.configuration.id,model})
      changed();setStatus(t('Session configuration saved.','Configuração da sessão salva.'))
    })
  }
  async function bindConnection(revision:string){
    if(!connection)return
    const {credentialRef:_reference,provisioned:_present,...safe}=connection
    const item=list.revisions.find(value=>value.revision===revision)
    if(item&&(item.fields.model!==safe.model||![safe.id,'compatible'].includes(item.fields.scope))){
      setStatus(t('The selected model or scope differs from this connection.','O modelo ou o escopo difere desta conexão.'))
      return
    }
    await perform(async()=>{
      applyCatalog(await api<Catalog>('connections',{...safe,modelProfile:item?{id:item.id,revision:item.revision}:undefined}))
      changed();setStatus(t('Connection binding saved.','Vínculo da conexão salvo.'))
    })
  }
  const options=list.revisions.map(item=><option key={item.revision} value={item.revision}>{item.fields.name} · r{item.number} · {item.fields.model}</option>)
  const check=(key:'streaming'|'prefill',label:string)=><label><input type="checkbox" checked={fields?.[key]??false} onChange={e=>update(key,e.target.checked)}/>{label}</label>
  function pick<K extends keyof ModelFields>(key:K,label:string,choices:readonly (readonly [string,string])[]){
    return <label>{label}<select value={String(fields?.[key]??'')} onChange={e=>update(key,e.target.value as ModelFields[K])}>
      {choices.map(([value,text])=><option value={value} key={value}>{text}</option>)}</select></label>
  }
  function number(key:keyof typeof tokenLimits,label:string){
    return <label>{label}<input type="number" min={tokenLimits[key][0]} max={tokenLimits[key][1]} value={fields?.[key]??''}
      onChange={e=>key==='defaultOutput'?update(key,e.target.value?Number(e.target.value):undefined):update(key,Number(e.target.value))}/></label>
  }
  const label=(key:string)=>key==='reasoning_effort'?t('Reasoning effort','Esforço de raciocínio'):key==='temperature'?t('Temperature','Temperatura'):key
  function sampling(key:'sampling'|'overrides'){
    if(!fields)return null
    return <fieldset><legend>{key==='sampling'?t('Sampling defaults','Padrões de amostragem'):t('Provider-specific defaults','Padrões específicos do provedor')}</legend>
      {key==='overrides'&&<p>{t('Applies only to the exact scoped connection.','Aplica-se apenas à conexão vinculada ao escopo.')}</p>}
      <div className="fields">{(Object.keys(samplingLimits) as (keyof typeof samplingLimits)[]).map(field=>{
        const [min,max,step]=samplingLimits[field]
        return <label key={field}>{label(field)}<input type="number" min={min} max={max} step={step} value={fields[key][field]??''}
          onChange={e=>update(key,{...fields[key],[field]:e.target.value?Number(e.target.value):undefined})}/></label>
      })}
      <label>{label('reasoning_effort')}<select value={fields[key].reasoning_effort??''}
        onChange={e=>update(key,{...fields[key],reasoning_effort:(e.target.value||undefined) as ModelFields['sampling']['reasoning_effort']})}>
        <option value="">{t('Omit','Omitir')}</option>{['low','medium','high'].map(value=><option key={value}>{value}</option>)}
      </select></label></div>
    </fieldset>
  }
  return <>
    <h3>{t('Model profiles','Perfis de modelo')}</h3>
    <p>{t('Saved revisions are reusable across compatible connections. Configured limits are local assumptions.',
      'Revisões salvas podem ser reutilizadas entre conexões compatíveis. Limites configurados são suposições locais.')}</p>
    <button type="button" className="outline" onClick={()=>{setEditing(undefined);setFields(modelDefaults());setStatus('')}}>{t('New model profile','Novo perfil de modelo')}</button>
    <ul className="modelList" aria-label={t('Model profile library','Biblioteca de perfis de modelo')}>{list.heads.map(item=>
      <li key={item.id}><button className="outline" type="button" aria-pressed={editing?.id===item.id} onClick={()=>{
        setEditing(item);setFields(item.fields);setStatus('')
      }}>{item.fields.name} · r{item.number}</button><code>{item.fields.model}</code></li>)}</ul>
    {status&&<p className="modelStatus" role="status">{status}</p>}
    {fields&&<form className="modelEditor" onSubmit={save} aria-label={t('Model profile editor','Editor de perfil de modelo')}>
      <fieldset><legend>{t('Identity and evidence','Identidade e evidências')}</legend>
        <div className="fields">
          <label>{t('Model profile name','Nome do perfil de modelo')}<input required maxLength={120} value={fields.name} onChange={e=>update('name',e.target.value)}/></label>
          <label>{t('Exact model identifier','Identificador exato do modelo')}<input required maxLength={128} value={fields.model} onChange={e=>update('model',e.target.value)}/></label>
          {pick('family',t('Family template','Modelo de família'),modelFamilies.map(value=>[value,value==='generic'?t('Generic OpenAI-compatible','Genérico compatível com OpenAI'):value]))}
          {pick('scope',t('Compatibility scope','Escopo de compatibilidade'),[['compatible',t('Compatible route','Rota compatível')],['offline',t('Offline only','Apenas offline')],
            ...catalog.profiles.map(item=>[item.id,item.name] as const)])}
          {pick('evidence',t('Capability evidence','Evidência de capacidade'),[['configured',t('Configured assumption','Suposição configurada')],['verified-local',t('Verified local fixture','Fixture local verificada')]])}
          <label>{t('Evidence note','Nota de evidência')}<input value={fields.evidenceNote} maxLength={240} onChange={e=>update('evidenceNote',e.target.value)}/></label>
        </div>
      </fieldset>
      <fieldset id="model-capabilities"><legend>{t('Model capabilities','Capacidades do modelo')}</legend>
        <div className="fields">{number('context',t('Configured context capacity','Capacidade de contexto configurada'))}
          {number('maxOutput',t('Maximum supported output','Saída máxima suportada'))}
          {number('defaultOutput',t('Default output reservation','Reserva de saída padrão'))}
          {number('margin',t('Safety margin','Margem de segurança'))}
          <label>{t('Local tokenizer strategy','Estratégia de tokenização local')}<input value={fields.estimator} onChange={e=>update('estimator',e.target.value)}/></label>
          {pick('overhead',t('Message overhead','Sobrecarga das mensagens'),[['standard',t('Standard estimate','Estimativa padrão')],['conservative',t('Conservative estimate','Estimativa conservadora')]])}
        </div>
        <div className="toggles">{check('streaming',t('Streaming supported','Streaming suportado'))}{check('prefill',t('Assistant prefill claimed','Prefill do assistente declarado'))}</div>
      </fieldset>
      <fieldset><legend>{t('Provider message compatibility','Compatibilidade de mensagens')}</legend>
        <div className="toggles">{roleKeys.map(role=><label key={role}><input type="checkbox" checked={fields.roles.includes(role)}
          onChange={e=>update('roles',e.target.checked?[...fields.roles,role]:fields.roles.filter(value=>value!==role))}/>{role}</label>)}</div>
        <div className="fields">
          {pick('system',t('System placement','Posição de instruções'),[['allow',t('Allow intermediate system messages','Permitir mensagens de sistema intermediárias')],['leading-only',t('Leading system messages only','Apenas mensagens de sistema iniciais')]])}
          {pick('consecutive',t('Consecutive same-role messages','Mensagens consecutivas com o mesmo papel'),[['allow',t('Keep separate','Manter separadas')],['block',t('Block','Bloquear')],['merge',t('Join with a blank line','Unir com uma linha em branco')]])}
          {pick('normalization',t('Role normalization','Normalização de papéis'),[['exact',t('Keep roles','Manter papéis')],['system-as-developer','system → developer']])}
          {pick('continuation','Continue',[['allow',t('Allow nudge','Permitir instrução de continuação')],['block',t('Block','Bloquear')]])}
        </div>
      </fieldset>
      <fieldset><legend>{t('Reasoning and supported parameters','Raciocínio e parâmetros suportados')}</legend>
        <div className="fields">
          {pick('reasoning',t('Reasoning capability','Capacidade de raciocínio'),[['unknown',t('Unknown','Desconhecida')],['none',t('None','Nenhuma')],['available',t('Available','Disponível')]])}
          {pick('reasoningMapping',t('Reasoning parameter','Parâmetro de raciocínio'),[['none',t('Omit','Omitir')],['reasoning_effort','reasoning_effort']])}
          {pick('reasoningAccounting',t('Reasoning token accounting','Contagem de tokens de raciocínio'),[['unknown',t('Unknown','Desconhecida')],['included',t('Included in output','Incluídos na saída')],['separate',t('Separate reservation','Reserva separada')]])}
          {number('reasoningReserve',t('Reasoning reservation','Reserva de raciocínio'))}
        </div>
        <div className="toggles">{parameters.map(key=><label key={key}><input type="checkbox" checked={fields.supported.includes(key)}
          onChange={e=>update('supported',e.target.checked?[...fields.supported,key]:fields.supported.filter(value=>value!==key))}/>{label(key)}</label>)}</div>
      </fieldset>
      <details><summary>{t('Sampling defaults and provider overrides','Padrões de amostragem e ajustes do provedor')}</summary>{sampling('sampling')}{sampling('overrides')}</details>
      <fieldset><legend>{t('Context allocation','Alocação de contexto')}</legend>
        <BudgetChoice value={fields.budget} change={value=>update('budget',value)} t={t}/>
      </fieldset>
      <button className="primary" disabled={busy}>{t('Save model revision','Salvar revisão do modelo')}</button>
    </form>}
    <fieldset className="modelAssignment"><legend>{t('Active session','Sessão ativa')}</legend>
      {view?.session?<><div className="fields">
        <label>{t('Session model revision','Revisão de modelo da sessão')}<select value={assignment} onChange={e=>setAssignment(e.target.value)}>
          <option value="">{t('Inherit connection selection','Herdar seleção da conexão')}</option>{options}</select></label>
        {canOverride&&<><label>{t('Session output override','Limite de saída da sessão')}<input type="number" min={1} max={131072} value={output} onChange={e=>setOutput(e.target.value)}/></label>
        <label>{t('Session temperature override','Temperatura da sessão')}<input type="number" min={0} max={2} step=".01" value={temperature} onChange={e=>setTemperature(e.target.value)}/></label></>}
      </div>
      {canOverride&&<><div className="toggles"><label><input type="checkbox" checked={usePreset} onChange={e=>setUsePreset(e.target.checked)}/>
        {t('Allow preset values to fill unset defaults','Permitir que o preset preencha padrões indefinidos')}</label>
        <label><input type="checkbox" checked={!!sessionBudget} onChange={e=>setSessionBudget(e.target.checked?modelDefaults().budget:undefined)}/>
          {t('Override session budget policy','Alterar a política de orçamento da sessão')}</label></div>
      {sessionBudget&&<BudgetChoice value={sessionBudget} change={setSessionBudget} t={t}/>}</>}
      <div className="modelAssignmentActions">
        <button className="outline" type="button" disabled={busy||!assignment&&!connection?.modelProfile}
          onClick={()=>bindSession()}>{t('Apply to current session','Aplicar à sessão atual')}</button>
        <button className="outline" type="button" disabled={busy||!view.model} onClick={()=>bindSession(true)}>{t('Clear session override','Limpar ajuste da sessão')}</button>
      </div></>:<p>{t('Open a session to configure its model override.','Abra uma sessão para configurar seu modelo.')}</p>}
    </fieldset>
    {connection&&<label>{t('Selected connection model revision','Revisão de modelo da conexão selecionada')}<select disabled={busy}
      value={connection.modelProfile?.revision??''} onChange={e=>void bindConnection(e.target.value)}>
      <option value="">{t('Legacy connection settings','Configurações anteriores da conexão')}</option>{options}
    </select></label>}
  </>
}
