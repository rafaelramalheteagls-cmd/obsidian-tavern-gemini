import { lazy,Suspense,useCallback,useEffect,useRef,useState,type ComponentProps,type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Catalog, ChatItem, View, Start, Inspection, Review, Access, AccessState, AttemptTransport,AttemptInspection } from '@tavern/contracts'
import {OmpStream,type OmpContract,type ParsedOmpResponse} from '@tavern/contracts/omp'
import { api, pair, RequestError, stream } from './api.ts'
import { Icon, Brand } from './icons.tsx'
import { en, pt } from './copy.ts'
import type {EngineContext} from './EngineWorkspace.tsx'
import {PanelResize,PrimaryRoutes,ShellSwitch,WorkspaceSettings,readRoute,useWorkspacePreferences,type Route,type StudioRoute} from './workspace.tsx'
import {ChronicleWorkspace} from './ChronicleWorkspace.tsx'
import {PersonaWorkspace} from './PersonaWorkspace.tsx'
import {CharacterLibrary} from './CharacterLibrary.tsx'
import {assetUrl} from './CharacterEditor.tsx'
import {continueNote} from './omp-copy.ts'
import {AttemptDetails,attemptExplanation} from './AttemptDetails.tsx'
import { QuickConnectionPicker } from './QuickConnectionPicker.tsx'
import './style.css'

const key=()=>crypto.randomUUID()
const StructuredResponse=lazy(()=>import('./OmpResponse.tsx'))
const InspectorPro=lazy(()=>import('./InspectorPro.tsx'))
const ModelProfiles=lazy(()=>import('./ModelProfiles.tsx'))
const Connections=lazy(()=>import('./Connections.tsx').then(module=>({default:module.Connections})))
const EngineWorkspace=lazy(()=>import('./EngineWorkspace.tsx').then(module=>({default:module.EngineWorkspace})))
function OmpResponse(props:ComponentProps<typeof StructuredResponse>){
  return <Suspense fallback={<p role="status">{props.t('Loading response…','Carregando resposta…')}</p>}>
    <StructuredResponse {...props}/>
  </Suspense>
}
type StreamedOmp={contract:OmpContract;text:string;parsed:ParsedOmpResponse}
function Modal({title,close,children,workspace=false,busy=false}:{title:string;close:()=>void;children:ReactNode;workspace?:boolean;busy?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!;d.showModal();return()=>d.close()},[])
  return <dialog ref={ref} className={workspace?'inspectorDialog':undefined} aria-label={title}
    onCancel={e=>{if(busy)e.preventDefault();else close()}}
    onClick={e=>{if(!busy&&e.target===ref.current)close()}}>
    {workspace?children:<div className="modalBody"><h2>{title}</h2>{children}</div>}
  </dialog>
}
function App(){
  const {prefs,update,reset,load:loadWorkspace}=useWorkspacePreferences()
  const language=prefs.language
  const setLanguage=(value:string)=>update('language',value==='pt-BR'?'pt-BR':'en')
  const t=language==='en'?en:pt
  const [route,setRoute]=useState(readRoute)
  const [lastStudioRoute,setLastStudioRoute]=useState<StudioRoute>(()=>route==='chat'?'home':route)
  const mode=route==='chat'?'tavern':'studio'
  const [campaignId,setCampaignId]=useState<string>()
  const libraryDirty=useRef(false)
  const dirtyChanged=useCallback((value:boolean)=>{libraryDirty.current=value},[])
  const [detailsDrawer,setDetailsDrawer]=useState(false)
  const navClose=useRef<HTMLButtonElement>(null)
  const detailsClose=useRef<HTMLButtonElement>(null)
  const drawerTrigger=useRef<HTMLButtonElement|null>(null)
  const chatScroll=useRef<{branch:string;top:number}|null>(null)
  const prevRoute=useRef<Route>(route)
  const prevBranch=useRef<string|undefined>(undefined)
  const prevHistoryLen=useRef(0)
  const nearBottom=useRef(true)
  const [catalog,setCatalog]=useState<Catalog>({selected:'demo',profiles:[]})
  const remote=catalog.selected!=='demo'
  const profile=catalog.profiles.find(p=>p.id===catalog.selected)
  const missingModel=!!profile&&!profile.model
  const tr=(a:string,b:string)=>language==='en'?a:b
  const [access,setAccess]=useState<Access|null>(null)
  const [accessReason,setAccessReason]=useState<AccessState['reason']>('not-enabled')
  const [reviewProfile,setReviewProfile]=useState<string>()
  const [connectionError,setConnectionError]=useState('')
  const [continuing,setContinuing]=useState<string>()
  const [exposed,setExposed]=useState('')
  const [drafting,setDrafting]=useState(false)
  const live=access && access.profileId===profile?.id ? access:null
  const supervised=remote&&(accessReason==='restricted'||!!profile&&reviewProfile===profile.id)
  const exposedReasoning=prefs.exposedReasoning??live?.transient??false
  const hasRestrictions=!!live&&(live.remaining!==null||live.available!==null||live.expires!==null||live.operations.length<6)
  const insufficientAllowance=!!(live&&profile&&live.available!==null&&live.available<=profile.maxOutput)
  const allowed=(mode:Access['operations'][number])=>!remote||(!insufficientAllowance&&live?.operations.includes(mode))
  const operationNames:Record<Access['operations'][number],string>={
    normal:t.send,continue:t.more,regenerate:tr('Regenerate','Regenerar'),alternative:t.alt,
    impersonate:tr('Draft a user turn','Rascunhar mensagem do usuário'),resume:tr('Resume partial','Retomar parcial')
  }
  const inactiveReasons:Record<NonNullable<AccessState['reason']>,string>={
    'not-enabled':tr('Connect this profile to chat.','Conecte este perfil para conversar.'),
    expired:tr('The connection expired. Reconnect to chat.','A conexão expirou. Reconecte para conversar.'),
    revoked:tr('Disconnected. Reconnect to chat.','Desconectado. Reconecte para conversar.'),
    'requests-exhausted':tr('Request allowance exhausted.','Limite de solicitações esgotado.'),
    'tokens-exhausted':tr('Estimated token allowance exhausted.','Limite estimado de tokens esgotado.'),
    'profile-changed':tr('Profile changed. Reconnect to use the saved settings.','O perfil mudou. Reconecte para usar as configurações salvas.'),
    'credential-changed':tr('Credential changed or is unavailable. Review the profile.','A credencial mudou ou está indisponível. Revise o perfil.'),
    restricted:tr('This validation profile uses per-message review.','Este perfil de validação usa revisão por mensagem.')
  }
  const missingCredential=profile?.auth==='required'&&!profile.provisioned&&profile.base.startsWith('https:')
  const inactiveReason=missingCredential?tr('Save the required API key in API Connections.','Salve a chave de API obrigatória em Conexões de API.'):inactiveReasons[accessReason??'not-enabled']
  const connectionLabel=!remote?tr('Demo','Demonstração'):connectionError?tr('Connection error','Erro de conexão'):
    live?tr('Connected','Conectado'):supervised?tr('Per-message review','Revisão por mensagem'):tr('Disconnected','Desconectado')
  const denied=(mode:Access['operations'][number])=>!remote||allowed(mode)?undefined:
    insufficientAllowance?tr('Estimated tokens remaining cannot cover the configured output limit.','Os tokens estimados restantes não cobrem o limite de saída.'):live?tr('This operation is outside the authorization.','Esta operação não faz parte da autorização.') : inactiveReason
  function showConnections(){navigate('settings')}
  async function refreshAccess(){
    const state=await api<AccessState>('access/status')
    setAccess(state.scope)
    setAccessReason(state.reason)
  }
  const [review,setReview]=useState<Review>()
  const [phase,setPhase]=useState('')
  const [seconds,setSeconds]=useState(0)
  const controller=useRef<AbortController|null>(null)
  const [reviewing,setReviewing]=useState(false)
  const labels:Record<string,string>={
    ready:tr('Review the candidate before adding it to the story.','Revise a opção antes de incluí-la na história.'),
    draft:tr('Draft ready · Edit before sending','Rascunho pronto · Edite antes de enviar'),
    'operation-not-authorized':tr('This operation is outside the authorization.','Esta operação não faz parte da autorização.'),
    'budget-exhausted':tr('Token allowance exhausted. Check the connection limits.','Limite de tokens esgotado. Confira os limites da conexão.'),
    partial:tr('Partial reply · Not published','Resposta parcial · Não publicada'),
    connecting:tr('Connecting','Conectando'),waiting:tr('Waiting for provider','Aguardando provedor'),
    reasoning:tr('Reasoning signal received','Sinal de raciocínio recebido'),
    streaming:tr('Receiving narrative','Recebendo narrativa'),accepted:tr('Completed','Concluído'),
    cancelled:tr('Cancelled','Cancelado'),timeout:tr('Request timed out','Tempo esgotado'),
    length:tr('Output limit reached. Reply discarded.','Limite atingido. Resposta descartada.'),
    interrupted:tr('Incomplete stream. Reply discarded.','Fluxo incompleto. Resposta descartada.'),
    'authorization-required':supervised?tr('Review expired or already used. Review again.','Revisão expirada ou já usada. Revise de novo.'):
      tr('Reconnect in API Connections before sending.','Reconecte em Conexões de API antes de enviar.'),
    'credential-unavailable':tr('Check the saved credential.','Verifique a credencial salva.'),
    'compilation-blocked':tr('Compilation blocked. Check the Prompt Inspector.','Compilação bloqueada. Confira o Inspetor de prompt.'),
    'reasoning-only':tr('No visible narrative received.','Nenhuma narrativa visível recebida.'),
    'rate-limit':tr('Provider rate limit reached','Limite de requisições atingido'),
    tls:tr('TLS verification failed. Check the saved provider URL.','A verificação TLS falhou. Confira a URL salva do provedor.'),
    dns:tr('The provider address could not be resolved.','Não foi possível resolver o endereço do provedor.'),
    network:tr('The network connection failed.','A conexão de rede falhou.'),
    'campaign-unavailable':tr('This campaign is unavailable or archived.','Esta campanha está indisponível ou arquivada.'),
    'campaign-archived':tr('Restore the campaign before changing the conversation.','Restaure a campanha antes de alterar a conversa.'),
    permission:tr('Provider denied access','Acesso negado pelo provedor'),stale:t.stale,'context-overflow':t.limit
  }
  const connectionTitle=language==='en'?'API Connections':'Conexões de API'
  const [chats,setChats]=useState<ChatItem[]>([])
  const [view,setView]=useState<View>()
  const [blocked,setBlocked]=useState(false)
  const [engineContext,setEngineContext]=useState<EngineContext>()
  const [menu,setMenu]=useState(false)
  const [dialog,setDialog]=useState<'new'|'prompt'|'edit'|'raw'|'picker'|null>(null)
  const [selectingProfile,setSelectingProfile]=useState(false)
  const [pickerError,setPickerError]=useState('')
  const selectSeq=useRef(0)
  const pickerTrigger=useRef<HTMLButtonElement|null>(null)
  const wasPickerOpen=useRef(false)
  const [title,setTitle]=useState('')
  const [presetFree,setPresetFree]=useState(false)
  const [roleplayDefault,setRoleplayDefault]=useState<{name:string;binding:NonNullable<Inspection['binding']>}|null>(null)
  const [edit,setEdit]=useState({target:'',text:''})
  const [text,setText]=useState('')
  const [preview,setPreview]=useState('')
  const [ompPreview,setOmpPreview]=useState<StreamedOmp>()
  const [pending,setPending]=useState('')
  const [run,setRun]=useState('')
  const [message,setMessage]=useState('')
  const [inspection,setInspection]=useState<Inspection>()
  const [failed,setFailed]=useState<{id:string;transport:AttemptTransport}>()
  const [completedAttempt,setCompletedAttempt]=useState<string>()
  const [initialAttempt,setInitialAttempt]=useState<AttemptInspection>()
  const [raw,setRaw]=useState('')
  const [budgetSummary,setBudgetSummary]=useState<Inspection['budget']|null>(null)
  const [quick,setQuick]=useState(false)
  const [quickData,setQuickData]=useState<{budget:Inspection['budget'];last:boolean;status:string;messages:number;diagnostics:number;remaining?:number;reasoning?:number}>()
  const [inspectorProblem,setInspectorProblem]=useState('')
  const [lastPlan,setLastPlan]=useState(false)
  const inspectedDraft=useRef<{command:Start;digest:string}|undefined>(undefined)
  const input=useRef<HTMLTextAreaElement>(null)
  const feed=useRef<HTMLDivElement>(null)
  const current=chats.find(c=>c.branch===view?.guard.branch)
  const tail=view?.history.at(-1)
  const continuationStatus=continueNote(view?.ompContinue,tr)
  const continuationBlocked=view?.ompContinue==='ambiguous'||view?.ompContinue==='structurally-complete'
  const choices=view?.alternatives??[]
  const index=choices.indexOf(view?.guard.head??'')
  const locked=!!run||reviewing
  const profileSwitchBlocked=locked||!!review||selectingProfile
  const archived=!!view?.session?.archived
  const generationLocked=locked||archived||selectingProfile
  const configuration=view?.session?.configuration.id
  function canLeaveLibrary(){
    return !libraryDirty.current||window.confirm(tr('Discard unsaved changes?','Descartar alterações não salvas?'))
  }
  function navigate(next:Route){
    if(reviewing||(next!==route&&!canLeaveLibrary()))return false
    if(route==='chat'&&next!=='chat'&&feed.current){
      chatScroll.current={branch:view?.guard.branch??'',top:feed.current.scrollTop}
    }
    if(next!=='chat')setLastStudioRoute(next)
    if(route!==next)history.pushState(null,'','#'+next)
    setRoute(next)
    setMenu(false)
    setDetailsDrawer(false)
    if(menu)requestAnimationFrame(()=>{
      const heading=document.querySelector<HTMLElement>('.workspaceCenter main>header h1')
      heading?.setAttribute('tabindex','-1')
      heading?.focus({preventScroll:true})
    })
    return true
  }
  const close=()=>{
    if(review)void api('live/dismiss',{key:review.key,revision:review.revision}).catch(report)
    setDialog(null);setReview(undefined);setInitialAttempt(undefined);setRaw('');setPickerError('')
  }
  useEffect(()=>{
    if(dialog==='picker'){
      wasPickerOpen.current=true
      return
    }
    if(wasPickerOpen.current){
      wasPickerOpen.current=false
      if(route==='chat')requestAnimationFrame(()=>pickerTrigger.current?.focus({preventScroll:true}))
    }
  },[dialog,route])
  useEffect(()=>{
    if(!access||access.expires===null)return
    const timer=setTimeout(()=>void refreshAccess().catch(report),Math.min(2147483647,Math.max(0,access.expires-Date.now())))
    return ()=>clearTimeout(timer)
  },[access])
  useEffect(()=>{
    if(!run)return
    const start=Date.now()
    const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-start)/1000)),500)
    return ()=>clearInterval(timer)
  },[run])
  function report(e:unknown){
    const code=e instanceof Error?e.message:''
    if(code==='unauthorized')setBlocked(true)
    setMessage(labels[code]??(remote?tr('Request refused. Check the profile and review again.','Solicitação recusada. Confira o perfil e revise novamente.'):t.fail))
  }
  async function refresh(branch:string){
    const [items,v]=await Promise.all([api<ChatItem[]>('chats'),api<View>('chats/'+branch)])
    setChats(items);setView(v)
    localStorage.setItem('branch',branch)
    return v
  }
  async function change(branch:string) {
    setMenu(false);setMessage('');setFailed(undefined);setCompletedAttempt(undefined);setInspection(undefined);setLastPlan(false);setText('');setQuick(false)
    try {await refresh(branch)}catch(e){report(e)}
  }
  async function create(value:string,sample=false,withoutPreset=false){
    const {branch}=await api<{branch:string}>('chats',{key:key(),title:value,...(sample?{sample:true}:{}),...(withoutPreset?{presetFree:true}:{})})
    await change(branch)
    navigate('chat')
    close()
    requestAnimationFrame(()=>input.current?.focus())
  }
  useEffect(()=>{
    void (async()=>{
      await pair()
      await loadWorkspace()
      setCatalog(await api<Catalog>('connections'))
      await refreshAccess()
      setRoleplayDefault(await api<typeof roleplayDefault>('roleplay/default'))
      const items=await api<ChatItem[]>('chats')
      const saved=localStorage.getItem('branch')
      const selected=items.find(c=>c.branch===saved)??items[0]
      if(selected) await refresh(selected.branch)
      else await create(t.title,true)
    })().catch(()=>setBlocked(true))
  },[])
  useEffect(()=>{document.documentElement.lang=language;localStorage.setItem('locale',language)},[language])
  useEffect(()=>{
    let alive=true
    setBudgetSummary(null)
    if(view&&(view.model||view.session?.configuration.preset||profile?.modelProfile))
      void api<Inspection['budget']|null>('budget/'+view.guard.branch).then(value=>{if(alive)setBudgetSummary(value)}).catch(()=>{})
    return ()=>{alive=false}
  },[view,profile?.id,profile?.modelProfile?.revision])
  useEffect(()=>{
    if(route!=='chat'||!feed.current){
      prevRoute.current=route
      return
    }
    const el=feed.current
    const currentBranch=view?.guard.branch
    const returned=prevRoute.current!=='chat'
    const branchChanged=prevBranch.current!==currentBranch
    const historyLen=view?.history.length??0
    const grew=historyLen>prevHistoryLen.current
    if(returned&&!branchChanged&&chatScroll.current&&chatScroll.current.branch===currentBranch){
      el.scrollTop=chatScroll.current.top
    }else if(branchChanged||preview||pending||(grew&&nearBottom.current)){
      el.scrollTop=el.scrollHeight
      if(currentBranch)chatScroll.current={branch:currentBranch,top:el.scrollTop}
      nearBottom.current=true
    }
    prevRoute.current=route
    prevBranch.current=currentBranch
    prevHistoryLen.current=historyLen
  },[view,preview,pending,route])
  function closeDrawer(){
    const toggle=drawerTrigger.current??document.querySelector<HTMLButtonElement>(menu?'.navToggle':'.detailsToggle')
    drawerTrigger.current=null
    setMenu(false)
    setDetailsDrawer(false)
    requestAnimationFrame(()=>toggle?.focus())
  }
  useEffect(()=>{
    if(menu)navClose.current?.focus()
    if(detailsDrawer)detailsClose.current?.focus()
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&(menu||detailsDrawer))closeDrawer()}
    const width=matchMedia('(max-width: 900px)')
    const closeOnDesktop=()=>{if(mode==='studio'&&!width.matches){setMenu(false);setDetailsDrawer(false)}}
    window.addEventListener('keydown',escape)
    width.addEventListener('change',closeOnDesktop)
    return()=>{
      window.removeEventListener('keydown',escape)
      width.removeEventListener('change',closeOnDesktop)
    }
  },[menu,detailsDrawer,mode])
  useEffect(()=>{
    const pop=()=>{
      const next=readRoute()
      if(next===route)return
      if(reviewing||!canLeaveLibrary()){history.replaceState(null,'','#'+route);return}
      if(route==='chat'&&next!=='chat'&&feed.current){
        chatScroll.current={branch:view?.guard.branch??'',top:feed.current.scrollTop}
      }
      if(next!=='chat')setLastStudioRoute(next)
      setRoute(next)
      setMenu(false)
      setDetailsDrawer(false)
    }
    const unload=(event:BeforeUnloadEvent)=>{if(libraryDirty.current)event.preventDefault()}
    window.addEventListener('beforeunload',unload)
    window.addEventListener('popstate',pop)
    window.addEventListener('hashchange',pop)
    return()=>{window.removeEventListener('beforeunload',unload);window.removeEventListener('popstate',pop);window.removeEventListener('hashchange',pop)}
  },[route,reviewing,language,view?.guard.branch])
  async function action(op:'edit'|'fork'|'rollback'|'select'|'repair-nexus',target:string,content=''){
    if(!view||generationLocked)return
    try {
      const {branch}=await api<{branch:string}>('action',{op,key:key(),guard:view.guard,target,text:content})
      await change(branch);close()
    }catch(e){report(e);await refresh(view.guard.branch)}
  }
  function showBlocked(error:unknown){
    if(error instanceof RequestError&&error.inspection?.status==='blocked'){
      setReview(undefined);setInspection(error.inspection);setLastPlan(false);setDialog('prompt')
    }
  }
  async function prepare(retryTurn?:string){
    if(!view||!profile||!supervised||missingModel||(!retryTurn&&!text.trim())||generationLocked)return
    setReviewing(true);setMessage('')
    try {
      const result=await api<Review>('live/review',{profileId:profile.id,command:{guard:view.guard,key:key(),mode:'normal',
        text:retryTurn?'':text,...(retryTurn?{retryTurn}:{}),configuration}})
      if(live)await api('live/dismiss',{key:result.key,revision:result.revision})
      else setReview(result)
      setInspection(result.inspection);setLastPlan(false);setDialog('prompt')
    } catch(e){report(e);showBlocked(e);await refresh(view.guard.branch)}
    finally{setReviewing(false)}
  }
  async function decide(decision:'accept'|'discard'){
    if(!view?.candidate||generationLocked)return
    setReviewing(true)
    try{
      await api('candidate',{key:key(),attempt:view.candidate.attempt,decision})
      setMessage(decision==='accept'?'accepted':tr('Discarded','Descartado'))
      await refresh(view.guard.branch)
    }catch(e){report(e)}finally{setReviewing(false)}
  }
  async function send(mode:Start['mode']='normal',body=text,approved?:Review,resume?:string,retryTurn?:string,completeTrackers?:true){
    if(!view||missingModel||view.presetStatus?.available===false||generationLocked||controller.current||
      (mode==='normal'&&!body.trim()&&!retryTurn&&!approved))return
    if(remote&&!approved&&!live){if(supervised&&mode==='normal')await prepare(retryTurn);return}
    if(!approved&&live&&!allowed(resume?'resume':mode))return
    if(mode==='continue'&&!resume&&!completeTrackers&&continuationBlocked)return
    const sent=mode==='normal'?body:''
    const prior=inspectedDraft.current
    const checked=!remote&&!resume&&!completeTrackers&&prior?.command.mode===mode&&prior.command.text===sent&&prior.command.configuration===configuration&&
      prior.command.guard.branch===view.guard.branch&&prior.command.guard.head===view.guard.head&&prior.command.guard.epoch===view.guard.epoch?prior:undefined
    const token=approved?.key??checked?.command.key??key()
    inspectedDraft.current=undefined
    const control=new AbortController()
    controller.current=control
    setExposed('');setConnectionError('');setFailed(undefined);setCompletedAttempt(undefined);setDrafting(mode==='impersonate')
    setDialog(null);setReview(undefined);setSeconds(0);setPhase('connecting')
    setContinuing(mode==='continue'&&!resume&&!completeTrackers&&tail?.role==='assistant'?tail.id:undefined)
    setRun('op-'+token);setMessage('');setPreview('');setOmpPreview(undefined);setPending(sent)
    if(sent)setText('')
    let draft=''
    let recoverDraft=false
    let structured:{parser:OmpStream;contract:OmpContract;prefix:string}|undefined
    try {
      const command={key:token,guard:view.guard,mode,text:sent,configuration,...(retryTurn?{retryTurn}:{}),
        ...(checked?{inspectionDigest:checked.digest}:{}),...(completeTrackers?{completeTrackers}:{})}
      await stream(approved?{key:token,revision:approved.revision}:live?{version:live.version,profileId:live.profileId,command,resume,exposedReasoning}:command,item=>{
        if(item.type==='exposed'){if(exposedReasoning)setExposed(prev=>prev+item.text);return}
        if(item.type==='phase'){setPhase(item.phase);return}
        if(item.type==='omp'){
          const parser=new OmpStream(item.contract)
          parser.append(item.prefix)
          structured={parser,contract:item.contract,prefix:item.prefix}
          setOmpPreview({contract:item.contract,text:item.prefix,parsed:parser.snapshot()})
          return
        }
        if(item.type==='text'){
          setPhase('streaming')
          draft+=item.text
          if(completeTrackers)return
          if(mode==='impersonate')setText(draft)
          else {
            if(structured){
              structured.parser.append(item.text)
              setOmpPreview({contract:structured.contract,text:structured.prefix+draft,parsed:structured.parser.snapshot()})
            }
            setPreview(draft)
          }
        }else{
          setInspection(undefined);setLastPlan(false)
          if(item.transport&&!['accepted','draft','ready','cancelled'].includes(item.status))
            setFailed({id:'op-'+token,transport:item.transport})
          else if(item.hasInspection)setCompletedAttempt('op-'+token)
          if(remote&&['timeout','permission','rate-limit','quota','tls','dns','network','redirect','destination','upstream','failed'].includes(item.status))
            setConnectionError(labels[item.status]??tr('Provider error. Check the saved connection.','Erro do provedor. Confira a conexão salva.'))
          if(mode==='impersonate'&&item.status!=='draft')setText('')
          if(approved||live)setMessage(live&&mode!=='impersonate'&&['length','interrupted','timeout'].includes(item.status)&&draft?({length:tr('Output limit','Limite de saída'),interrupted:tr('Interrupted','Interrompido'),timeout:labels.timeout} as Record<string,string>)[item.status]+' · '+labels.partial:
            labels[item.status]?item.status:attemptExplanation(item.status,tr,item.transport?.httpStatus)??tr('Provider error. No reply saved.','Erro do provedor. Nenhuma resposta salva.'))
          else if(item.status==='cancelled')setMessage(t.stopped)
          else if(!['accepted','draft'].includes(item.status))report(Error(item.status))
        }
      },control.signal)
    }catch(e){
      recoverDraft=!!sent
      if(control.signal.aborted)setMessage(approved?labels.cancelled!:t.stopped)
      else {report(e);showBlocked(e)
        if(remote&&e instanceof Error&&['credential-unavailable','network','tls','dns','permission'].includes(e.message))
          setConnectionError(labels[e.message]??tr('Check the saved connection.','Confira a conexão salva.'))}
    }
    finally{
      setExposed('');setDrafting(false)
      try{
        const saved=await refresh(view.guard.branch)
        if(recoverDraft&&!saved.history.some(item=>item.id==='u-op-'+token))setText(sent)
        if(remote){await refreshAccess();setCatalog(await api<Catalog>('connections'))}
      }catch(e){report(e)}
      controller.current=null;setContinuing(undefined);setPending('');setPreview('');setOmpPreview(undefined);setRun('')
      requestAnimationFrame(()=>input.current?.focus())
    }
  }
  async function inspect(){
    if(!view)return
    setInspectorProblem('')
    try{
      const command:Start|undefined=text.trim()?
        {key:key(),guard:view.guard,mode:'normal',text,configuration}:undefined
      const result=command?await api<Inspection & {last?:boolean;attempt?:string}>('inspect/preview',command):
        await api<Inspection & {last?:boolean;attempt?:string}>('inspect/'+view.guard.branch)
      const detail=result.attempt?await api<AttemptInspection>('inspect/history/'+view.guard.branch+'/'+result.attempt):undefined
      inspectedDraft.current=!remote&&command&&result.status!=='blocked'&&result.dispatchEligible!==false?{command,digest:result.digest}:undefined
      setLastPlan(!!result.last)
      setInitialAttempt(detail)
      setInspection(result)
      setDialog('prompt')
    }catch(e){report(e)}
  }
  async function inspectFailure(copy=false){
    await inspectAttempt(failed?.id,copy)
  }
  async function inspectAttempt(attempt:string|undefined,copy=false){
    if(!view||!attempt||locked)return
    try{
      const detail=await api<AttemptInspection>('inspect/history/'+view.guard.branch+'/'+attempt)
      if(copy){
        const {safeInspectorExport}=await import('./inspector-export.ts')
        await navigator.clipboard.writeText(safeInspectorExport(undefined,detail))
        setMessage(tr('Diagnostic copied','Diagnóstico copiado'))
        return
      }
      setInspection(detail.inspection??await api<Inspection>('inspect/'+view.guard.branch))
      setInitialAttempt(detail);setLastPlan(false);setInspectorProblem('');setDialog('prompt')
    }catch(e){report(e)}
  }
  async function inspectOperation(mode:Start['mode'],activation=false){
    if(!view||generationLocked||review)return
    setReviewing(true)
    setInspectorProblem('')
    const command:Start={key:key(),guard:view.guard,mode,text:mode==='normal'?text:'',configuration}
    try{
      const result=await api<Inspection>(activation?'inspect/activation':'inspect/preview',command)
      inspectedDraft.current=!activation&&!remote&&result.status!=='blocked'&&result.dispatchEligible!==false?{command,digest:result.digest}:undefined
      setInspection(result);setLastPlan(false)
    }catch(e){setInspectorProblem(e instanceof Error?e.message:'invalid-request');showBlocked(e)}
    finally{setReviewing(false)}
  }
  async function toggleQuick(){
    if(!view)return
    setQuick(!quick)
    if(quick)return
    setQuickData(undefined)
    try{setQuickData(await api<NonNullable<typeof quickData>>('inspect/quick/'+view.guard.branch))}
    catch(e){report(e)}
  }
  function branchName(item:ChatItem){
    return ({Branch:t.branch,Recovery:t.recovery,Edit:t.edited} as Record<string,string>)[item.branchName]
  }
  if(blocked)return <main className="blocked"><Brand/><h1>Obsidian Tavern</h1><p>{t.blocked}</p></main>
  if(!view)return <main className="blocked" aria-busy="true"><Brand/>Obsidian Tavern</main>
  const messages=view.history
  const persona=view.persona
  const userName=persona?.name??t.me
  const userAvatar=persona?.avatar?<img className="avatarImage" src={assetUrl(persona.avatar)} alt=""/>:(persona?[...persona.name][0]:persona===null?'•':'R')
  const draftLabel=persona?tr('Draft as ','Rascunho como ')+persona.name:persona===null?tr('Draft a message','Rascunhar mensagem'):t.draft
  const character=view.character
  const speaker=character?.name??'Mira'
  const managedOpening=view.session?.configuration.opening!=='original'&&!!view.session
  const greeting=managedOpening?view.session?.openingText:character?.firstMessage??t.greet
  const openingSpeaker=view.session?.openingSpeaker
  const portrait=character?.avatar?<img className="avatarImage" src={assetUrl(character.avatar)} alt=""/>:<Icon name="anchor"/>
  const showIntro=!messages.length&&!pending&&!preview
  const detailsTitle=route==='engine'?tr('Engine details','Detalhes do motor'):tr('Session details','Detalhes da sessão')
  const focusLabel=prefs.focus?tr('Exit focus mode','Sair do modo foco'):tr('Focus mode','Modo foco')
  const drawerOpen=menu||detailsDrawer
  const navigationControls=prefs.focus?null:mode==='tavern'?
    <button type="button" className="icon navToggle" aria-label={t.open} title={t.chats} aria-expanded={menu} aria-controls="workspace-navigation"
      onClick={e=>{drawerTrigger.current=e.currentTarget;setDetailsDrawer(false);setMenu(v=>!v)}}><Icon name="menu"/></button>:
    <>
      <button type="button" className="mobile icon navToggle" aria-label={t.open} aria-expanded={menu} aria-controls="workspace-navigation"
        onClick={e=>{drawerTrigger.current=e.currentTarget;setDetailsDrawer(false);setMenu(true)}}><Icon name="menu"/></button>
      <button type="button" className="desktop icon" aria-label={prefs.leftOpen?tr('Collapse navigation','Recolher navegação'):tr('Expand navigation','Expandir navegação')}
        title={tr('Toggle navigation','Alternar navegação')} aria-controls="workspace-navigation" aria-expanded={prefs.leftOpen}
        onClick={()=>update('leftOpen',!prefs.leftOpen)}><Icon name="menu"/></button>
    </>
  const viewControls=<div className="workspaceControls">
    <ShellSwitch mode={mode} onTavern={()=>navigate('chat')} onStudio={()=>navigate(lastStudioRoute)}
      t={tr} generating={!!run} disabled={reviewing}/>
    <button type="button" className="icon focusToggle" aria-label={focusLabel} title={focusLabel} aria-pressed={prefs.focus} onClick={()=>{
      update('focus',!prefs.focus);setDetailsDrawer(false);setMenu(false)
    }}><Icon name="focus"/></button>
    {!prefs.focus&&(mode==='tavern'?
      <button type="button" className="icon detailsToggle" aria-label={detailsTitle} title={detailsTitle} aria-expanded={detailsDrawer}
        aria-controls="workspace-details" onClick={e=>{drawerTrigger.current=e.currentTarget;setMenu(false);setDetailsDrawer(v=>!v)}}><Icon name="details"/></button>:
      <>
        <button type="button" className="desktop icon" aria-label={route==='engine'?(prefs.rightOpen?tr('Hide engine details','Ocultar detalhes do motor'):tr('Show engine details','Mostrar detalhes do motor')):
            prefs.rightOpen?tr('Hide session details','Ocultar detalhes da sessão'):tr('Show session details','Mostrar detalhes da sessão')}
          title={detailsTitle} aria-expanded={prefs.rightOpen} aria-controls="workspace-details" onClick={()=>update('rightOpen',!prefs.rightOpen)}><Icon name="details"/></button>
        <button type="button" className="mobile icon detailsToggle" aria-label={detailsTitle} aria-expanded={detailsDrawer} aria-controls="workspace-details"
          onClick={e=>{drawerTrigger.current=e.currentTarget;setMenu(false);setDetailsDrawer(true)}}><Icon name="details"/></button>
      </>)}
  </div>
  const backToChat=()=>{navigate('chat');void refreshAccess().catch(report)}
  function openCampaign(id?:string){
    if(navigate('chronicles'))setCampaignId(id)
  }
  async function resumeSession(id:string,branch:string){
    try{
      const result=await api<{branch:string}>('sessions/resume',{id,branch})
      if(navigate('chat'))await change(result.branch)
    }catch(error){report(error)}
  }
  const preferred=catalog.profiles.find(p=>p.id===view.session?.provider)
  async function selectConnection(nextId:string){
    if(profileSwitchBlocked)return false
    if(nextId===catalog.selected){
      setDialog(null);setPickerError('')
      return true
    }
    const seq=++selectSeq.current
    setSelectingProfile(true)
    setPickerError('')
    try{
      const updated=await api<Catalog>('connections/select',nextId)
      if(seq!==selectSeq.current)return false
      inspectedDraft.current=undefined
      setCatalog(updated)
      setAccess(null)
      setAccessReason(nextId==='demo'?'not-enabled':'profile-changed')
      setReviewProfile(undefined)
      setConnectionError('')
      setInspection(undefined)
      setLastPlan(false)
      await refreshAccess()
      if(seq!==selectSeq.current)return false
      setDialog(null)
      return true
    }catch(error){
      if(seq===selectSeq.current){
        const code=error instanceof Error?error.message:''
        setPickerError(code==='invalid-profile'
          ?tr('That saved profile is no longer available. Refresh or check Settings.','Esse perfil salvo não está mais disponível. Atualize ou confira as Configurações.')
          :tr('Could not switch profile. Existing selection kept.','Não foi possível trocar o perfil. Seleção atual mantida.'))
        report(error)
      }
      return false
    }finally{
      if(seq===selectSeq.current)setSelectingProfile(false)
    }
  }
  async function usePreferred(){
    if(!preferred||profileSwitchBlocked)return
    try{
      setCatalog(await api<Catalog>('connections/select',preferred.id))
      setReviewProfile(undefined);setConnectionError('')
      await refreshAccess()
    }catch(error){report(error)}
  }
  async function saveRoleplayDefault(branch:string|null){
    try{
      await api('roleplay/default',branch===null?{clear:true}:branch)
      setRoleplayDefault(await api<typeof roleplayDefault>('roleplay/default'))
      setMessage(tr('New-chat default updated','Padrão de novas conversas atualizado'))
    }catch(error){report(error)}
  }
  function openNew(){setTitle('');setPresetFree(false);setDialog('new')}
  return <div className="shell" data-mode={mode} data-menu={menu} data-details={detailsDrawer}
    data-focus={prefs.focus} data-left={prefs.leftOpen} data-right={prefs.rightOpen}
    data-left-width={prefs.left} data-right-width={prefs.right} data-narrative={prefs.narrative}
    data-font={prefs.narrativeFont} data-font-size={prefs.narrativeSize} data-line-height={prefs.narrativeSpacing}
    data-avatars={prefs.showAvatars} data-covers={prefs.showCampaignCovers}>
    {drawerOpen&&<button aria-hidden="true" tabIndex={-1} className="scrim" onClick={closeDrawer}/>}
    <aside id="workspace-navigation" className={'workspaceNav'+(menu?' open':'')} aria-label={t.chats} inert={detailsDrawer}>
      <div className="brand"><Brand/><span>Obsidian Tavern</span>
        <button ref={navClose} type="button" className={(mode==='tavern'?'drawerClose ':'mobile ')+'icon'} aria-label={t.close} onClick={closeDrawer}><Icon name="close"/></button>
      </div>
      <PrimaryRoutes route={route} choose={next=>{if(next==='chronicles')openCampaign();else navigate(next)}} t={tr} locked={reviewing}/>
      <div className="chronicleNav">
      <button disabled={locked} className="new" onClick={()=>{if(navigate('chat'))openNew()}}><Icon name="plus"/>{t.newChat}</button>
      <div className="eyebrow">{t.chats}</div>
      <nav>{chats.map(c=><button disabled={locked} aria-current={current===c?'page':undefined} key={c.branch} onClick={()=>{if(navigate('chat'))void change(c.branch)}}>
        <Icon name={branchName(c)?'branch':'chat'}/><span className="truncate">{c.title}{branchName(c)&&' · '+branchName(c)}</span>
      </button>)}</nav>
      <div className="sidebarFoot"><button className="connectionsButton" disabled={reviewing} onClick={()=>{setMenu(false);showConnections()}}><Icon name="globe"/>{connectionTitle}</button>{route!=='settings'&&<label><Icon name="globe"/>{t.language}
        <select value={language} aria-label={t.language} onChange={e=>setLanguage(e.target.value)}>
          <option value="en">English</option><option value="pt-BR">Português (BR)</option>
        </select></label>}<div className="local"><i/>{remote?tr('Local server','Servidor local'):t.local}</div></div>
      </div>
      <PanelResize side="left" value={prefs.left} onChange={value=>update('left',value)} label={tr('Resize navigation','Redimensionar navegação')} controls="workspace-navigation"/>
    </aside>
    <div className="workspaceCenter" inert={drawerOpen} aria-hidden={drawerOpen||undefined}>
    {route==='settings'?<Suspense fallback={<p role="status">{tr('Loading Settings…','Carregando configurações…')}</p>}><Connections access={live} setAccess={(value,reason='revoked')=>{
        setAccess(value);setAccessReason(before=>value?null:before==='restricted'?before:reason);setConnectionError('')
      }} initial={catalog} language={language}
      onChange={data=>{setCatalog(data);setReviewProfile(undefined);setConnectionError('')}} back={backToChat}
      supervised={supervised} setSupervised={next=>setReviewProfile(next?profile?.id:undefined)} restricted={accessReason==='restricted'}
      connectionReason={inactiveReason} connectionError={connectionError} exposedReasoning={exposedReasoning}
      setExposedReasoning={value=>update('exposedReasoning',value)}
      toolbar={<>{navigationControls}{viewControls}</>}
      modelSettings={apply=><Suspense fallback={<p>{tr('Loading model profiles…','Carregando perfis de modelo…')}</p>}>
        <ModelProfiles t={tr} view={view} catalog={catalog} applyCatalog={apply} changed={()=>{
          inspectedDraft.current=undefined;setAccess(null);setInspection(undefined)
          if(view)void refresh(view.guard.branch).catch(report)
        }}/></Suspense>}
      personalSettings={<WorkspaceSettings prefs={prefs} update={update} reset={reset} t={tr} language={language} setLanguage={setLanguage}/>}/></Suspense>:
    route==='engine'?<Suspense fallback={<p role="status">{tr('Loading Obsidian Engine…','Carregando Obsidian Engine…')}</p>}>
      <EngineWorkspace t={tr} toolbar={<>{navigationControls}{viewControls}</>}
        canLeave={canLeaveLibrary} dirtyChanged={dirtyChanged} contextChanged={setEngineContext}/></Suspense>:
    route==='personas'?<PersonaWorkspace t={tr} language={language} toolbar={<>{navigationControls}{viewControls}</>}
      canLeave={canLeaveLibrary} dirtyChanged={dirtyChanged}/>:
    route==='characters'?<CharacterLibrary t={tr} language={language} toolbar={<>{navigationControls}{viewControls}</>}
      canLeave={canLeaveLibrary} dirtyChanged={dirtyChanged} onPlay={async branch=>{
        if(navigate('chat'))await change(branch)
      }}/>:route==='home'||route==='chronicles'?<ChronicleWorkspace
      key={route} home={route==='home'} toolbar={<>{navigationControls}{viewControls}</>} t={tr} language={language} catalog={catalog}
      campaignId={route==='home'?undefined:campaignId} setCampaign={openCampaign} onResume={(id,branch)=>void resumeSession(id,branch)}
      current={current?{title:current.title,messages:messages.length}:undefined} onQuickResume={backToChat}
      onQuickNew={openNew} dirtyChanged={dirtyChanged} canLeave={canLeaveLibrary}/>:
    <main className="workspace">
      <header className="tavernHeader">{navigationControls}
        <h1 className="truncate">{current?.title}</h1>
        <span className="count">{messages.length} {messages.length===1?t.one:t.many}</span>
        <button type="button" className="outline promptBtn" disabled={locked} aria-label={t.inspect} onClick={()=>void inspect()}><Icon name="prompt"/>{t.prompt}</button>
        {viewControls}
      </header>
      {!prefs.focus&&<nav className="tavernToolStrip" aria-label={t.tavernTools}>
        <button type="button" className="modePill" data-connected={!!live&&!connectionError} disabled={reviewing||selectingProfile}
          title={profile&&profile.name+' · '+profile.model} onClick={showConnections}><i/><span className="truncate">{connectionLabel}</span></button>
        <button ref={pickerTrigger} type="button" className="toolButton quickProfileTrigger"
          disabled={profileSwitchBlocked} aria-haspopup="dialog" aria-expanded={dialog==='picker'}
          aria-label={t.quickPicker+': '+(profile?profile.name:t.online)+(profile?' · '+(profile.model||tr('No model ID','Sem ID do modelo')):'')}
          title={(profile?profile.name:t.online)+(profile?' · '+(profile.model||tr('No model ID','Sem ID do modelo')):'')}
          onClick={()=>{setPickerError('');setDialog('picker')}}>
          <Icon name="globe"/>
          <span className="quickProfileName truncate">{profile?profile.name:t.online}</span>
          {profile&&<span className="quickProfileModel truncate">{profile.model||tr('No model ID','Sem ID do modelo')}</span>}
        </button>
        <button type="button" className="toolButton" disabled={reviewing} onClick={e=>{drawerTrigger.current=e.currentTarget;setDetailsDrawer(false);setMenu(true)}}>
          <Icon name="chat"/><span>{t.chats}</span>
        </button>
        <button type="button" className="toolButton toolNewChat" disabled={locked} onClick={()=>openNew()}>
          <Icon name="plus"/><span>{t.newChat}</span>
        </button>
        <button type="button" className="toolButton" disabled={reviewing} onClick={e=>{drawerTrigger.current=e.currentTarget;setMenu(false);setDetailsDrawer(true)}}>
          <Icon name="details"/><span>{tr('Details','Detalhes')}</span>
        </button>
        <span className="toolDivider" aria-hidden="true"/>
        <button type="button" className="toolButton" disabled={reviewing} onClick={()=>openCampaign()}>
          <Icon name="book"/><span>{tr('Chronicles','Crônicas')}</span>
        </button>
        <button type="button" className="toolButton" disabled={reviewing} onClick={()=>navigate('characters')}>
          <Icon name="people"/><span>{tr('Characters','Personagens')}</span>
        </button>
        <button type="button" className="toolButton" disabled={reviewing} onClick={()=>navigate('personas')}>
          <Icon name="people"/><span>{tr('Personas','Personas')}</span>
        </button>
        <button type="button" className="toolButton" disabled={reviewing} aria-label={tr('Obsidian Engine','Motor Obsidian')} onClick={()=>navigate('engine')}>
          <Icon name="spark"/><span>{t.engineShort}</span>
        </button>
        <button type="button" className="toolButton" disabled={reviewing} onClick={()=>navigate('settings')}>
          <Icon name="sliders"/><span>{tr('Settings','Configurações')}</span>
        </button>
      </nav>}
      <div className="feed" ref={feed} onScroll={e=>{
        const el=e.currentTarget
        nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<120
        if(view)chatScroll.current={branch:view.guard.branch,top:el.scrollTop}
      }}>
        <div className="inner">
          <section className={'scene'+(showIntro?'':' compact')}><div><div className="eyebrow">{t.scene}</div>
            <h2>{managedOpening?(character?.name??view.session?.campaignTitle??t.title):character?.name??t.title}</h2>{showIntro&&!character&&!managedOpening&&<p>{t.intro}</p>}</div></section>
          {greeting&&<article className="row"><span className="avatar">{openingSpeaker?.avatar?<img className="avatarImage" src={assetUrl(openingSpeaker.avatar)} alt=""/>:managedOpening?<Icon name="anchor"/>:portrait}</span><div>
            <h3>{openingSpeaker?.name??speaker} <small>{managedOpening?tr('Opening greeting','Saudação de abertura'):character?tr('Revision','Revisão')+' '+character.revision:t.role}</small></h3><p className="prose">{greeting}</p>
            {showIntro&&!character&&!managedOpening&&<div className="suggest"><button disabled={generationLocked} onClick={()=>remote?setText(t.lantern):void send('normal',t.lantern)}>{t.ask}<Icon name="arrow"/></button>
              <button disabled={generationLocked} onClick={()=>remote?setText(t.step):void send('normal',t.step)}>{t.board}<Icon name="arrow"/></button></div>}
          </div></article>}
          {messages.map(m=><article className="row" key={m.id}>
            <span className={'avatar '+m.role}>{m.speaker?.avatar?<img className="avatarImage" src={assetUrl(m.speaker.avatar)} alt=""/>:
              m.role==='user'?(m.speaker?[...m.speaker.name][0]:'R'):<Icon name="anchor"/>}</span>
            <div><h3>{m.speaker?.name??(m.role==='user'?t.me:'Mira')}<div className="tools" role="group" aria-label={t.actions}>
              {m.role==='assistant'&&<button title={tr('Copy response','Copiar resposta')} aria-label={tr('Copy response','Copiar resposta')}
                onClick={()=>void navigator.clipboard.writeText(m.text).then(()=>setMessage(tr('Copied','Copiado'))).catch(report)}><Icon name="copy"/></button>}
              {m.role==='assistant'&&<button title={tr('Raw Response','Resposta bruta')} aria-label={tr('Raw Response','Resposta bruta')}
                disabled={locked} onClick={()=>{setRaw(m.text);setDialog('raw')}}><Icon name="prompt"/></button>}
              <button disabled={generationLocked} title={t.edit} aria-label={t.edit} onClick={()=>{setEdit({target:m.id,text:m.text});setDialog('edit')}}><Icon name="edit"/></button>
              <button disabled={generationLocked} title={t.fork} aria-label={t.fork} onClick={()=>void action('fork',m.id)}><Icon name="branch"/></button>
              {m!==tail&&<button disabled={generationLocked} title={t.undo} aria-label={t.undo} onClick={()=>void action('rollback',m.id)}><Icon name="undo"/></button>}
            </div></h3>
            {m.id===continuing&&run&&ompPreview?<div className="continuation" aria-label={tr('Streaming continuation','Continuação em andamento')}>
              <OmpResponse text={ompPreview.text} contract={ompPreview.contract} projection={ompPreview.parsed} streaming prefs={prefs} t={tr}/></div>:
              m.omp?<OmpResponse text={m.text} contract={m.omp} prefs={prefs} t={tr}/>:
              <p dir="auto" className="prose">{m.text}{m.id===continuing&&run&&preview&&<span className="continuation writing" aria-label={tr('Streaming continuation','Continuação em andamento')}>{preview}</span>}</p>}
            {m.repair&&<div className="alternatives"><small>{m.repair.automatic?tr('Tracker formatting repaired automatically','Formatação dos rastreadores reparada automaticamente'):
              tr('Tracker formatting repaired locally','Formatação dos rastreadores reparada no dispositivo')}</small>
              <button disabled={locked} onClick={()=>{setRaw(m.repair!.originalText);setDialog('raw')}}>{tr('View original response','Ver resposta original')}</button></div>}
            {m===tail && m.role==='assistant' && <div className="alternatives">
              {choices.length>0&&<div className="pager">
                <button aria-label={t.prev} disabled={generationLocked||index<=0} onClick={()=>void action('select',choices[index-1]!)}><Icon name="left"/></button>
                <span>{index+1} / {choices.length}</span>
                <button aria-label={t.next} disabled={generationLocked||index===choices.length-1} onClick={()=>void action('select',choices[index+1]!)}><Icon name="right"/></button>
              </div>}
              <button title={denied('regenerate')??tr('Create and select another response immediately. Keeps the previous swipe.','Cria e seleciona outra resposta. Preserva a resposta anterior.')} disabled={generationLocked||!allowed('regenerate')} onClick={()=>void send('regenerate')}><Icon name="refresh"/>{tr('Regenerate','Regenerar')}</button>
              <button title={denied('alternative')??tr('In live mode, review the proposal before selecting it.','No modo ao vivo, revise a proposta antes de selecioná-la.')} disabled={generationLocked||!allowed('alternative')} onClick={()=>void send('alternative')}><Icon name="swap"/>{t.alt}</button>
              <button title={denied('continue')??continuationStatus} disabled={generationLocked||!allowed('continue')||continuationBlocked}
                aria-describedby={continuationStatus?'omp-continue-note':undefined} onClick={()=>void send('continue')}><Icon name="arrow"/>{t.more}</button>
              {view.repairNexus==='continuity-wrappers'&&<button disabled={generationLocked}
                title={tr('Separate the existing Continuity records into valid wrappers. Keeps the original swipe and uses no inference.','Separa os registros de Continuidade existentes em blocos válidos. Preserva a versão anterior e não usa inferência.')}
                onClick={()=>void action('repair-nexus',m.id)}>{tr('Repair Nexus','Reparar Nexus')}</button>}
              {view.repairNexus==='missing-nexus'&&<button disabled={generationLocked||!allowed('continue')}
                title={denied('continue')??tr('Request only the missing trackers. Uses one generation and keeps the original reply.','Solicita apenas os rastreadores ausentes. Usa uma geração e preserva a resposta anterior.')}
                onClick={()=>void send('continue','',undefined,undefined,undefined,true)}>{tr('Complete Trackers','Completar rastreadores')}</button>}
            </div>}
            {m===tail&&continuationStatus&&<p className="ompContinueNote" id="omp-continue-note">{view.repairCategory?
              tr('Complete Trackers requests only the missing category.','Completar rastreadores solicita apenas a categoria ausente.'):continuationStatus}</p>}
            </div></article>)}
          {view.candidate&&!run&&<section className="candidate">
            <div className="eyebrow">{view.candidate.partial?tr('Partial response','Resposta parcial'):tr('Proposed response','Resposta proposta')}</div>
            {view.candidate.omp?<OmpResponse text={view.candidate.text} contract={view.candidate.omp} prefs={prefs} t={tr}/>:
              <p className="prose">{view.candidate.text}</p>}
            <div className="alternatives"><button className="primary" disabled={generationLocked} onClick={()=>void decide('accept')}>{tr('Accept response','Aceitar resposta')}</button>
              <button className="outline" onClick={()=>{setRaw(view.candidate!.text);setDialog('raw')}}>{tr('Raw Response','Resposta bruta')}</button>
              {view.candidate.partial&&<button className="outline" disabled={generationLocked||!live||!allowed('resume')||view.candidate.profile!==live.profileId}
                onClick={()=>void send('continue','',undefined,view.candidate!.attempt)}>{tr('Resume partial','Retomar parcial')}</button>}
              <button disabled={generationLocked} onClick={()=>void decide('discard')}>{tr('Discard response','Descartar resposta')}</button></div>
          </section>}
          {pending&&<article className="row"><span className="avatar user">{userAvatar}</span><div><h3>{userName}</h3><p dir="auto" className="prose">{pending}</p></div></article>}
          {exposed&&<details className="exposed"><summary>{tr('Provider-exposed reasoning · temporary','Raciocínio fornecido · temporário')}</summary><p>{exposed}</p></details>}
          {!!run&&!drafting&&!continuing&&<article className="row" aria-busy="true"><span className="avatar">{portrait}</span><div><h3>{speaker}</h3>
            {ompPreview?.text?<OmpResponse text={ompPreview.text} contract={ompPreview.contract} projection={ompPreview.parsed} streaming prefs={prefs} t={tr}/>:
              <p className="prose writing">{preview||(remote?labels[phase]:t.working)}</p>}</div></article>}
        </div>
      </div>
      <footer className="inner">
        <div className="quickInspectorBar">
        <button className="outline budgetSummary" type="button" aria-expanded={quick} aria-controls="quick-inspector"
          onClick={()=>void toggleQuick()}>{tr('Quick Inspector','Inspetor rápido')}</button>
        {budgetSummary&&<button className="budgetSummary outline" disabled={locked} onClick={()=>void toggleQuick()}>
          {tr('Context estimate','Estimativa de contexto')} · {budgetSummary.input.toLocaleString(language)} / {budgetSummary.contextLimit.toLocaleString(language)}
          {' · '}{budgetSummary.output.toLocaleString(language)} {tr('output reserved','reservados para saída')}</button>}
        </div>
        {quick&&<section id="quick-inspector" className="quickInspector" aria-label={tr('Quick Inspector','Inspetor rápido')}>
          {quickData?<><p><strong>{quickData.status==='blocked'?tr('Compilation blocked','Compilação bloqueada'):
            quickData.last?tr('Last request · retained evidence','Última solicitação · evidência retida'):
            tr('Next prompt preview','Prévia do próximo prompt')}</strong></p>
            <p>{tr('Estimated input','Entrada estimada')} {quickData.budget.input.toLocaleString(language)} / {quickData.budget.contextLimit.toLocaleString(language)}
              {' · '}{tr('Output','Saída')} {quickData.budget.output.toLocaleString(language)} · {tr('Margin','Margem')} {quickData.budget.margin}</p>
            <p>{tr('Messages','Mensagens')} {quickData.messages} · {tr('Diagnostics','Diagnósticos')} {quickData.diagnostics}
              {quickData.reasoning?' · '+tr('Reasoning reserve','Reserva de raciocínio')+' '+quickData.reasoning:''}</p></>:
            <p role="status">{tr('Reading local artifact…','Lendo artefato local…')}</p>}
          <button className="outline" type="button" disabled={locked} onClick={()=>void inspect()}>
            {tr('Open Prompt Inspector Pro','Abrir Prompt Inspector Pro')}</button>
        </section>}
        {profile&&run&&<div className="liveBar">
          <div><strong>{profile.name}</strong><span>{profile.model}</span></div>
          <span role="status"><i/> {labels[phase]} · {seconds}s</span>
        </div>}
        {profile&&!run&&hasRestrictions&&live&&<details className="accessDetails" open={prefs.accessExpanded} onToggle={event=>update('accessExpanded',event.currentTarget.open)}>
          <summary>{tr('Connection limits','Limites da conexão')}</summary>
          <section className="accessSummary" aria-label={tr('Live authorization status','Status da autorização ao vivo')}>
            <span>{[
              live.remaining===null?'':live.remaining+' '+tr('requests left','solicitações restantes'),
              live.available===null?'':live.available+' '+tr('estimated tokens left','tokens estimados restantes'),
              live.expires===null?'':tr('Expires','Expira')+' '+new Date(live.expires).toLocaleString(language)
            ].filter(Boolean).join(' · ')}</span>
            <span>{tr('Authorized','Autorizado')} · {live.operations.map(op=>operationNames[op]).join(', ')}</span>
            {insufficientAllowance?<span>{denied('normal')}</span>:live.operations.length<6&&<span>{tr('Unavailable operations','Operações indisponíveis')} · {(Object.keys(operationNames) as Access['operations']).filter(op=>!allowed(op)).map(op=>operationNames[op]).join(', ')}</span>}
        </section></details>}
        {completedAttempt&&!run&&<button className="outline" type="button" onClick={()=>void inspectAttempt(completedAttempt)}>
          {tr('Inspect last attempt','Inspecionar última tentativa')}</button>}
        {message&&<div role="status" className="notice">{labels[message]??message}<button aria-label={t.discard}
          onClick={()=>{setMessage('');setFailed(undefined)}}><Icon name="close"/></button></div>}
        {failed&&!run&&<details className="providerFailure" open={!!failed.transport.responseLimit}>
          <summary>{tr('Provider error details','Detalhes do erro do provedor')}</summary>
          <AttemptDetails transport={failed.transport} t={tr}/>
          <div className="libraryActions">
            <button type="button" className="outline" onClick={()=>void inspectFailure()}>{tr('Inspect failed attempt','Inspecionar tentativa com falha')}</button>
            <button type="button" className="outline" onClick={()=>void inspectFailure(true)}>{tr('Copy Diagnostic','Copiar diagnóstico')}</button>
          </div>
        </details>}
        {!run&&view.retryTurn&&<button className="outline" type="button" disabled={generationLocked||!!text.trim()||
          view.presetStatus?.available===false||(remote&&(live?!allowed('normal'):!supervised))}
          onClick={()=>void send('normal','',undefined,undefined,view.retryTurn)}>
          {tr('Retry response to last message','Tentar responder à última mensagem novamente')}</button>}
        {view.presetStatus?.available===false&&<p role="alert" className="notice">{tr('The pinned preset is unavailable. Select a valid session preset before generating.','O preset fixado está indisponível. Selecione um preset válido para a sessão antes de gerar.')}</p>}
        {archived&&<p className="notice">{tr('Archived campaign · Conversation is read-only.','Campanha arquivada · Conversa somente para leitura.')}</p>}
        {missingModel&&<p className="notice">{tr('Save a model ID in API Connections to use this profile.','Salve um ID de modelo em Conexões de API para usar este perfil.')}</p>}
        {profile&&!missingModel&&!live&&!supervised&&<p className="notice">{inactiveReason}</p>}
        <div className="composer">
          <textarea ref={input} aria-label={t.input} dir="auto" placeholder={t.input} maxLength={8000} disabled={generationLocked}
            value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{
              if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}
            }}/>
          <div className="composerRow">
            <button title={denied('impersonate')} disabled={generationLocked||!allowed('impersonate')||!!text} className="draft" onClick={()=>void send('impersonate')}><Icon name="spark"/>{draftLabel}</button>
            {run?<button className="primary stop" onClick={()=>{
              const current=controller.current
              void api('cancel',{attempt:run}).catch(()=>current?.abort())
            }}><Icon name="stop"/>{t.stop}</button>:
              <button className="primary" disabled={generationLocked||missingModel||view.presetStatus?.available===false||!text.trim()||
                remote&&(live?!allowed('normal'):!supervised)} onClick={()=>void send()}>{!live&&supervised?tr('Review prompt','Revisar prompt'):t.send}<Icon name="send"/></button>}
          </div>
        </div>
        <div className="hint"><span><i/>{profile?profile.name+' · '+profile.model:t.online}</span><span>{!live&&supervised?tr('Enter to review','Enter para revisar'):t.hint}</span></div>
      </footer>
    </main>}
    </div>
    <aside id="workspace-details" className={'workspaceDetails'+(detailsDrawer?' open':'')} aria-label={detailsTitle} inert={menu}>
      <PanelResize side="right" value={prefs.right} onChange={value=>update('right',value)} label={tr('Resize session details','Redimensionar detalhes da sessão')} controls="workspace-details"/>
      <div className="detailHeading"><Icon name="details"/><h2>{detailsTitle}</h2>
        <button ref={detailsClose} type="button" className={(mode==='tavern'?'drawerClose ':'mobile ')+'icon'} aria-label={route==='engine'?tr('Close engine details','Fechar detalhes do motor'):tr('Close session details','Fechar detalhes da sessão')} onClick={closeDrawer}><Icon name="close"/></button>
      </div>
      {route==='engine'?<dl>
        <div><dt>{tr('Engine view','Área do motor')}</dt><dd>{engineContext?.view}</dd></div>
        {engineContext?.preset&&<><div><dt>{tr('Preset','Preset')}</dt><dd>{engineContext.preset}</dd></div>
          <div><dt>{tr('Revision','Revisão')}</dt><dd>{engineContext.revision}{engineContext.dirty?' · '+tr('Draft','Rascunho'):''}</dd></div>
          <div><dt>{tr('Order scope','Escopo da ordem')}</dt><dd>{engineContext.scope}</dd></div>
          <div><dt>{tr('Enabled modules','Módulos ativados')}</dt><dd>{engineContext.enabled}</dd></div></>}
        <div><dt>{tr('Prompt integration','Integração de prompt')}</dt><dd>{tr('Offline activation preview','Prévia de ativação offline')}</dd></div>
      </dl>:<dl>
        <div><dt>{tr('Chronicle','Crônica')}</dt><dd>{current?.title}</dd></div>
        <div><dt>{tr('Branch','Ramificação')}</dt><dd>{current&&(branchName(current)||t.main)}</dd></div>
        <div><dt>{tr('Messages','Mensagens')}</dt><dd>{messages.length}</dd></div>
        {choices.length>0&&<div><dt>{tr('Selected reply','Resposta selecionada')}</dt><dd>{index+1} {tr('of','de')} {choices.length}</dd></div>}
        <div><dt>{tr('Generation mode','Modo de geração')}</dt>
          <dd>{profile?connectionLabel:t.online}</dd></div>
        {view.session&&<>
          <div><dt>{tr('Campaign','Campanha')}</dt><dd>{view.session.campaignTitle}</dd></div>
          <div><dt>{tr('Session configuration','Configuração da sessão')}</dt><dd>{view.session.configuration.number}
            {view.session.generationConfiguration&&<small>{tr('Selected reply used configuration','Resposta selecionada usou a configuração')} {view.session.generationConfiguration.number}</small>}
          </dd></div>
          <div><dt>{tr('Active preset','Preset ativo')}</dt><dd><span>{view.presetStatus?
            view.presetStatus.name+' · '+(view.presetStatus.strategy==='native'?tr('Native','Nativa'):tr('Compatibility','Compatibilidade')):
            tr('Preset-free','Sem preset')}</span>
            {view.presetStatus?.available&&!archived&&<button className="outline usePreferred" disabled={locked} onClick={()=>void saveRoleplayDefault(view.guard.branch)}>
              {tr('Use for new chats','Usar em novas conversas')}</button>}</dd></div>
          {roleplayDefault&&<div><dt>{tr('Default for new chats','Padrão para novas conversas')}</dt><dd>{roleplayDefault.name}
            <button className="outline usePreferred" disabled={locked} onClick={()=>void saveRoleplayDefault(null)}>{tr('Clear default','Limpar padrão')}</button></dd></div>}
          <div><dt>{tr('Preferred provider','Provedor preferido')}</dt><dd>{preferred?.name??(view.session.provider?tr('Unavailable','Indisponível'):tr('No preference','Sem preferência'))}
            {preferred&&preferred.id!==catalog.selected&&!archived&&<button className="outline usePreferred" disabled={locked} onClick={()=>void usePreferred()}>{tr('Use preferred profile','Usar perfil preferido')}</button>}</dd></div>
        </>}
        {persona!==undefined&&<div><dt>{tr('Persona','Persona')}</dt><dd>{persona?.name??tr('No persona','Sem persona')}
          {persona&&<small>{tr('Pinned revision','Revisão fixada')} {persona.revision}</small>}</dd></div>}
        {profile&&<div><dt>{tr('Provider profile','Perfil do provedor')}</dt><dd>{profile.name}<small>{profile.model}</small></dd></div>}
      </dl>}
    </aside>
    {dialog==='new'&&<Modal title={t.newChat} close={close}><form onSubmit={e=>{e.preventDefault();void create(title,false,presetFree).catch(report)}}>
      <label>{t.name}<input required autoFocus maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      {roleplayDefault&&<><p>{tr('New-chat preset','Preset da nova conversa')} · {roleplayDefault.name}</p>
        <label className="fieldToggle"><input type="checkbox" checked={presetFree} onChange={e=>setPresetFree(e.target.checked)}/>{tr('Start without a preset','Iniciar sem preset')}</label></>}
      <div className="end"><button onClick={close} type="button">{t.cancel}</button><button disabled={!title.trim()} className="primary">{t.create}</button></div>
    </form></Modal>}
    {dialog==='edit'&&<Modal title={t.edit} close={close}><textarea autoFocus aria-label={t.edit} value={edit.text} maxLength={8000} onChange={e=>setEdit({...edit,text:e.target.value})}/>
      <div className="end"><button onClick={close}>{t.cancel}</button><button className="primary" disabled={!edit.text.trim()} onClick={()=>void action('edit',edit.target,edit.text)}>{t.save}</button></div>
    </Modal>}
    {dialog==='raw'&&<Modal title={tr('Raw Response','Resposta bruta')} close={close}>
      <pre className="rawReply" dir="auto">{raw}</pre>
      <button className="outline" type="button" onClick={close}>{t.close}</button>
    </Modal>}
    {dialog==='prompt'&&inspection&&<Modal title={t.inspect} close={close} workspace>
      <Suspense fallback={<p role="status">{tr('Loading Prompt Inspector…','Carregando o inspetor de prompt…')}</p>}>
        <InspectorPro inspection={inspection} review={review} view={view} text={text} t={tr} last={lastPlan}
          close={close} compile={mode=>void inspectOperation(mode)} activate={mode=>void inspectOperation(mode,true)}
          authorize={()=>{if(review)void send('normal',text,review)}} busy={reviewing} locked={locked} problem={inspectorProblem} initialAttempt={initialAttempt}/>
      </Suspense>
    </Modal>}
    {dialog==='picker'&&<Modal title={t.quickPicker} busy={selectingProfile} close={close}>
      <QuickConnectionPicker
        catalog={catalog}
        connectionLabel={connectionLabel}
        connectionNote={!remote?t.offline:connectionError?connectionError:live?'':inactiveReason}
        connected={!!live&&!connectionError}
        selecting={selectingProfile}
        error={pickerError}
        t={tr}
        demoLabel={t.online}
        onSelect={id=>{void selectConnection(id)}}
        onManage={()=>{setDialog(null);setPickerError('');showConnections()}}
        onClose={close}
      />
    </Modal>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
