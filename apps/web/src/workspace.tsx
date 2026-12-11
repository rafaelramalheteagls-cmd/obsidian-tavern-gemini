import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Icon} from './icons.tsx'
import {narrativeFonts,narrativeSizes,narrativeSpacing,workspaceDefaults as defaults,workspaceLayoutDefaults as layoutDefaults,workspacePreferences,type WorkspacePreferences as Preferences} from '@tavern/contracts'
import {api} from './api.ts'
import {schemaName,trackerIds} from './omp-copy.ts'

const routes=['home','chronicles','chat','characters','personas','engine','settings'] as const
export type Route=(typeof routes)[number]
export type StudioRoute=Exclude<Route,'chat'>
export type ShellMode='tavern'|'studio'
export type Translator=(english:string,portuguese:string)=>string
export function readRoute():Route {
  const fragment=location.hash.slice(1)
  return routes.find(route=>route===fragment)??'chat'
}

export function ShellSwitch({mode,onTavern,onStudio,t,generating,disabled}:{
  mode:ShellMode;onTavern:()=>void;onStudio:()=>void;t:Translator;generating?:boolean;disabled?:boolean
}){
  return <div className="shellSwitch" role="group" aria-label={t('Workspace mode','Modo do espaço de trabalho')}>
    <button type="button" className="shellSwitchButton" aria-pressed={mode==='tavern'}
      disabled={disabled&&mode!=='tavern'}
      title={generating&&mode==='studio'?t('Return to active generation in Tavern','Voltar à geração ativa na Taverna'):undefined}
      onClick={onTavern}>
      <Icon name="chat"/><span>{t('Tavern','Taverna')}</span>
    </button>
    <button type="button" className="shellSwitchButton" aria-pressed={mode==='studio'}
      disabled={disabled&&mode!=='studio'} onClick={onStudio}>
      <Icon name="sliders"/><span>{t('Studio','Estúdio')}</span>
    </button>
  </div>
}

const widthSteps={left:[216,248,280,312],right:[232,264,296,328]} as const
type Side=keyof typeof widthSteps
const appearanceDefaults={narrative:defaults.narrative,narrativeFont:defaults.narrativeFont,narrativeSize:defaults.narrativeSize,
  narrativeSpacing:defaults.narrativeSpacing,showAvatars:defaults.showAvatars,showCampaignCovers:defaults.showCampaignCovers,
  ompRendering:defaults.ompRendering,ompRaw:defaults.ompRaw,ompNexusOpen:defaults.ompNexusOpen,
  ompHidden:defaults.ompHidden,ompDensity:defaults.ompDensity,ompDiegetic:defaults.ompDiegetic}
type PreferenceUpdate=<K extends keyof Preferences>(key:K,value:Preferences[K])=>void
const storageKey='tavern.workspace.v1'
function readPreferences():Preferences {
  try {
    const language=localStorage.getItem('locale')==='pt-BR'?'pt-BR':'en'
    const saved=JSON.parse(localStorage.getItem(storageKey)??'{}')
    const parsed=workspacePreferences.safeParse({...defaults,language,...saved})
    return parsed.success?parsed.data:{...defaults,language}
  } catch {return {...defaults}}
}
export function useWorkspacePreferences(){
  const [prefs,setPrefs]=useState(readPreferences)
  const initial=useRef<Preferences|null>(null)
  const queue=useRef(Promise.resolve())
  async function load(){
    const saved=await api<Preferences|null>('workspace/preferences').catch(()=>null)
    setPrefs(before=>{
      initial.current=saved??before
      return initial.current
    })
  }
  useEffect(()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{/* Keep the in-memory preferences. */}
    if(!initial.current||initial.current===prefs)return
    queue.current=queue.current.then(async()=>{
      await api('workspace/preferences',prefs).catch(()=>{})
    })
  },[prefs])
  function update<K extends keyof Preferences>(key:K,value:Preferences[K]){
    setPrefs(before=>before[key]===value?before:{...before,[key]:value})
  }
  function reset(section:'appearance'|'workspace'){
    setPrefs(before=>({...before,...(section==='appearance'?appearanceDefaults:layoutDefaults)}))
  }
  return {prefs,update,load,reset}
}

export function PanelResize({side,value,onChange,label,controls}:{
  side:Side;value:number;onChange:(value:number)=>void;label:string;controls:string
}){
  const widths=widthSteps[side]
  const clamp=(step:number)=>Math.max(0,Math.min(widths.length-1,step))
  const direction=side==='left'?1:-1
  return <div className="panelResize" data-side={side} role="separator" aria-label={label}
    aria-controls={controls} aria-orientation="vertical" aria-valuemin={widths[0]}
    aria-valuemax={widths[widths.length-1]} aria-valuenow={widths[value]} tabIndex={0}
    onKeyDown={event=>{
      const delta=event.key==='ArrowRight'?direction:event.key==='ArrowLeft'?-direction:0
      if(delta){
        event.preventDefault()
        onChange(clamp(value+delta))
      }
    }}
    onPointerDown={event=>{
      if(event.button!==0)return
      event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onPointerMove={event=>{
      if(!event.currentTarget.hasPointerCapture(event.pointerId))return
      const desired=side==='left'?event.clientX:window.innerWidth-event.clientX
      const closest=widths.reduce((best,width,i)=>Math.abs(width-desired)<Math.abs(widths[best]!-desired)?i:best,0)
      onChange(closest)
    }}/>
}

export function PrimaryRoutes({route,choose,t,locked}:{
  route:Route;choose:(route:Route)=>void;t:Translator;locked:boolean
}){
  const items=[
    {route:'home',label:t('Home','Início'),icon:'home'},
    {route:'chronicles',label:t('Chronicles','Crônicas'),icon:'book'},
    {route:'characters',label:t('Characters','Personagens'),icon:'people'},
    {route:'personas',label:t('Personas','Personas'),icon:'people'},
    {route:'engine',label:t('Obsidian Engine','Motor Obsidian'),icon:'spark'},
    {route:'settings',label:t('Settings','Configurações'),icon:'sliders'}
  ] as const
  return <div className="primaryRoutes" role="navigation" aria-label={t('Workspace navigation','Navegação do espaço de trabalho')}>
    {items.map(item=><a key={item.route} href={'#'+item.route}
      aria-label={item.label} title={item.label} aria-current={route===item.route||(route==='chat'&&item.route==='chronicles')?'page':undefined}
      aria-disabled={locked||undefined} onClick={event=>{
        event.preventDefault()
        if(!locked)choose(item.route)
      }}>
      <Icon name={item.icon}/><span>{item.label}</span>
    </a>)}
  </div>
}

export function WorkspaceSettings({prefs,update,reset,t,language,setLanguage}:{
  prefs:Preferences;update:PreferenceUpdate;reset:(section:'appearance'|'workspace')=>void
  t:Translator;language:string;setLanguage:(value:string)=>void
}):ReactNode {
  const choice=<K extends 'narrative'|'narrativeFont'|'narrativeSize'|'narrativeSpacing'|'ompDensity'|'ompDiegetic'>(
    key:K,label:string,values:readonly Preferences[K][],labels:readonly string[]
  )=><label>{label}<select aria-label={label} value={prefs[key]} onChange={event=>update(key,event.target.value as Preferences[K])}>
    {values.map((value,index)=><option key={value} value={value}>{labels[index]}</option>)}
  </select></label>
  const panelWidth=(side:Side,label:string)=><label>{label}<select aria-label={label} value={prefs[side]} onChange={event=>update(side,Number(event.target.value))}>
    {widthSteps[side].map((value,index)=><option key={value} value={index}>{value} px</option>)}
  </select></label>
  return <>
    <section id="settings-appearance" tabIndex={-1} className="panel personalSetting">
      <h3>{t('Appearance','Aparência')}</h3>
      <div className="fields">
        {choice('narrativeFont',t('Narrative font','Fonte da narrativa'),narrativeFonts,
          [t('Serif','Com serifa'),t('Sans serif','Sem serifa'),t('Monospace','Monoespaçada')])}
        {choice('narrativeSize',t('Narrative font size','Tamanho da fonte narrativa'),narrativeSizes,
          [t('Small','Pequeno'),t('Default','Padrão'),t('Large','Grande'),t('Extra large','Muito grande')])}
        {choice('narrativeSpacing',t('Line height','Altura da linha'),narrativeSpacing,[t('1.45','1,45'),t('1.65','1,65'),t('1.9','1,9')])}
        {choice('narrative',t('Narrative width','Largura da narrativa'),['narrow','standard','wide'],
          [t('Narrow · 640 px','Estreita · 640 px'),t('Standard · 840 px','Padrão · 840 px'),t('Wide · 1020 px','Ampla · 1020 px')])}
      </div>
      <div className="toggles">
        <label><input type="checkbox" checked={prefs.showAvatars} onChange={event=>update('showAvatars',event.target.checked)}/>{t('Show narrative and library avatars','Mostrar avatares na narrativa e nas bibliotecas')}</label>
        <label><input type="checkbox" checked={prefs.showCampaignCovers} onChange={event=>update('showCampaignCovers',event.target.checked)}/>{t('Show campaign covers','Mostrar capas de campanhas')}</label>
      </div>
      <section className="appearancePreview" aria-labelledby="appearance-preview-title">
        <h4 id="appearance-preview-title">{t('Live preview','Prévia em tempo real')}</h4>
        <div className="previewNarrative">
          <div className="previewCover" aria-hidden="true"/>
          <article className="row"><span className="avatar" aria-hidden="true"><Icon name="anchor"/></span><div>
            <h3>Mira</h3><p className="prose">{t('The blue lantern marks the crossing after dusk. Follow the moonlit stones to the ferry steps.','A lanterna azul marca a travessia após o anoitecer. Siga as pedras iluminadas pela lua até a escada da balsa.')}</p>
          </div></article>
        </div>
      </section>
      <fieldset className="ompPreferences">
        <legend>{t('Structured responses','Respostas estruturadas')}</legend>
        <div className="toggles">
          <label><input type="checkbox" checked={prefs.ompRendering} onChange={e=>update('ompRendering',e.target.checked)}/>{t('Render native panels','Renderizar painéis nativos')}</label>
          <label><input type="checkbox" checked={prefs.autoRepairNexus===true} onChange={e=>update('autoRepairNexus',e.target.checked)}/>
            {t('Automatically repair tracker formatting locally','Reparar formatação dos rastreadores automaticamente no dispositivo')}</label>
          <label><input type="checkbox" checked={prefs.ompNexusOpen} onChange={e=>update('ompNexusOpen',e.target.checked)}/>{t('Expand Nexus by default','Expandir Nexus por padrão')}</label>
        </div>
        {choice('ompDensity',t('Panel density','Densidade dos painéis'),['comfortable','compact'],[t('Comfortable','Confortável'),t('Compact','Compacta')])}
        {choice('ompDiegetic',t('Diegetic presentation','Apresentação diegética'),['unified','immersive'],[t('Unified','Unificada'),t('Immersive','Imersiva')])}
        <details>
          <summary>{t('Tracker visibility','Visibilidade dos rastreadores')}</summary>
          <p>{t('These choices change presentation only. The prompt keeps its configured tracker selection.',
            'Estas escolhas mudam apenas a apresentação. O prompt mantém a seleção configurada de rastreadores.')}</p>
          <div className="ompPreferenceTags toggles">{trackerIds.map(id=><label key={id}>
            <input type="checkbox" checked={!prefs.ompHidden.includes(id)} onChange={e=>update('ompHidden',
              e.target.checked?prefs.ompHidden.filter(item=>item!==id):[...prefs.ompHidden,id])}/>{schemaName(id,t)}
          </label>)}</div>
        </details>
      </fieldset>
      <button className="outline preferenceReset" onClick={()=>reset('appearance')}>{t('Reset appearance','Restaurar aparência')}</button>
    </section>
    <section id="settings-workspace" tabIndex={-1} className="panel personalSetting">
      <h3>{t('Workspace','Espaço de trabalho')}</h3>
      <div className="fields">
        {panelWidth('left',t('Navigation width','Largura da navegação'))}
        {panelWidth('right',t('Session details width','Largura dos detalhes da sessão'))}
      </div>
      <div className="toggles">
        <label><input type="checkbox" checked={prefs.leftOpen} onChange={e=>update('leftOpen',e.target.checked)}/>{t('Expand navigation on desktop','Expandir navegação no computador')}</label>
        <label><input type="checkbox" checked={prefs.rightOpen} onChange={e=>update('rightOpen',e.target.checked)}/>{t('Show session details on desktop','Mostrar detalhes da sessão no computador')}</label>
        <label><input type="checkbox" checked={prefs.focus} onChange={e=>update('focus',e.target.checked)}/>{t('Focus mode','Modo foco')}</label>
      </div>
      <button className="outline preferenceReset" onClick={()=>reset('workspace')}>{t('Reset workspace','Restaurar espaço de trabalho')}</button>
    </section>
    <section id="settings-language" tabIndex={-1} className="panel personalSetting">
      <h3>{t('Language','Idioma')}</h3>
      <label>{t('Interface language','Idioma da interface')}
        <select aria-label={t('Interface language','Idioma da interface')} value={language} onChange={e=>setLanguage(e.target.value)}>
          <option value="en">English</option><option value="pt-BR">Português (BR)</option>
        </select>
      </label>
    </section>
  </>
}
