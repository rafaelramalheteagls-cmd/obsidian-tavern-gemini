import {memo,useLayoutEffect,useRef,useState} from 'react'
import {NarrativeText} from '../NarrativeText.tsx'
import type {View} from './controller.ts'
import {envelope,type ElementData,type Passive} from './model.ts'
import './panels.css'

type Backend='shadow'|'frame'
const copy={
  en:{title:'Story panel',original:'Show original',back:'Return to story',expand:'Expand',collapse:'Collapse',
    limit:'Panel exceeds the experimental limits.',style:'Author styling is unavailable.',
    markup:'Unsupported or ambiguous markup.',timeout:'Panel processing timed out.',unavailable:'Panel unavailable.'},
  'pt-BR':{title:'Painel da história',original:'Ver original',back:'Voltar à história',expand:'Expandir',collapse:'Recolher',
    limit:'O painel excede os limites experimentais.',style:'Estilos do autor indisponíveis.',
    markup:'Marcação incompatível ou ambígua.',timeout:'Tempo de processamento esgotado.',unavailable:'Painel indisponível.'}
}

function build(node:Passive):Node {
  if(typeof node==='string')return document.createTextNode(node)
  const element=document.createElement(node.tag)
  for(const [key,value] of Object.entries(node.attrs))element.setAttribute(key,value)
  for(const child of node.children)element.append(build(child))
  return element
}

const Island=memo(function Island({root,backend,locale}:{
  root:ElementData;backend:Backend;locale:View['locale']
}){
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const host=ref.current!
    if(backend==='shadow'){
      const tree=host.shadowRoot??host.attachShadow({mode:'open'})
      tree.replaceChildren(build(root))
      return ()=>tree.replaceChildren()
    }
    const frame=document.createElement('iframe')
    frame.title=copy[locale].title
    frame.sandbox.value=''
    frame.referrerPolicy='no-referrer'
    frame.srcdoc=envelope(root,locale)
    host.replaceChildren(frame)
    return ()=>frame.remove()
  },[root,backend,locale])
  return <div ref={ref} className="island"/>
})

function Panel({root,backend,locale}:{root:ElementData;backend:Backend;locale:View['locale']}){
  const [expanded,setExpanded]=useState(false)
  const button=useRef<HTMLButtonElement>(null)
  const t=copy[locale]
  const restore=useRef(false)
  useLayoutEffect(()=>{
    if(!restore.current)return
    restore.current=false
    const anchor=button.current!
    anchor.focus({preventScroll:true})
    anchor.scrollIntoView({block:'nearest'})
  },[expanded])
  function toggle(){
    const anchor=button.current!
    anchor.focus({preventScroll:true})
    restore.current=expanded
    setExpanded(!expanded)
  }
  return <section aria-label={t.title} className="semanticPanel" data-expanded={expanded}>
    {backend==='frame'&&<header><button ref={button} aria-expanded={expanded} onClick={toggle}>
      {expanded?t.collapse:t.expand}</button></header>}
    <div className="containment"><Island root={root} backend={backend} locale={locale}/></div>
    {expanded&&<button onClick={toggle}>{t.collapse}</button>}
  </section>
}

export function Panels({view,backend}:{view:View;backend:Backend}){
  const {result,locale}=view,t=copy[locale]
  const [original,setOriginal]=useState(false)
  const loss=typeof result==='string'
  const mixed=!loss&&result.some(p=>p.kind==='panel')
  return <article lang={locale} className="semanticStory">
    {loss&&<p role="status">{t[result]}</p>}
    {!loss&&<button onClick={()=>setOriginal(!original)}>{original?t.back:t.original}</button>}
    {loss||original?<pre>{view.original}</pre>:result.map(part=>part.kind==='panel'?
      <Panel key={part.start} root={part.root} backend={backend} locale={locale}/>:
      part.kind==='literal'?<div key={part.start}><p role="status">{t[part.reason]}</p><pre>{part.text}</pre></div>:
      <NarrativeText key={part.start} text={part.text} className={mixed?'slice':''}/>)}
  </article>
}
