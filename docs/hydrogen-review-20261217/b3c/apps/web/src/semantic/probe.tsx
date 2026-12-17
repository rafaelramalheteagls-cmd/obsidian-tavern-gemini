// Test bundle entry only. No application imports this module.
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {Panels} from './Panels.tsx'
import {ProjectionWindow,type Snapshot,type View} from './controller.ts'

const signal=new AbortController()
const controller=new ProjectionWindow(signal.signal)
const root=createRoot(document.querySelector('main')!)
let views:View[]=[]
let replacing=false
let exits:Array<()=>void>=[]
function render(backend:'shadow'|'frame'){
  flushSync(()=>root.render(views.map((view,index)=><Panels key={index} backend={backend} view={view}/>)))
}
async function show(states:Snapshot[],backend:'shadow'|'frame'){
  replacing=true
  for(const exit of exits)exit()
  exits=[]
  replacing=false
  views=[]
  render(backend)
  const start=performance.now()
  let loading=true
  await Promise.all(states.map((state,i)=>new Promise<void>(resolve=>{
    exits.push(controller.select(()=>state,view=>{
      if(view){views[i]=view;if(!loading)render(backend)}
      else {delete views[i];if(!replacing)render(backend)}
      resolve()
    }))
  })))
  loading=false
  const parsed=performance.now()
  render(backend)
  const height=document.body.offsetHeight
  return {results:views.map(v=>v.result),parse:parsed-start,mount:performance.now()-parsed,height}
}
function revoke(){
  signal.abort()
  // Withdrawal is driven by the controller's synchronous publication.
}
Object.assign(window,{experiment:{show,render,revoke}})
declare global {
  interface Window {experiment:{show:typeof show;render:typeof render;revoke:typeof revoke}}
}
