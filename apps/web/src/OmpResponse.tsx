import {Fragment,useMemo} from 'react'
import type {WorkspacePreferences} from '@tavern/contracts'
import {inventoryNotes,nexusEvidence,parseOmp,type OmpContract,type OmpElement,type OmpField,type OmpRecord,type ParsedOmpResponse} from '@tavern/contracts/omp'
import {nexusMessage} from './AttemptDetails.tsx'
import {diagnosticName,fieldName,schemaName} from './omp-copy.ts'
import type {Translator} from './workspace.tsx'
import './omp.css'

type Panel=Extract<OmpElement,{kind:'tracker'|'diegetic'}>
const trackerLayouts:Record<string,{title?:string;table?:boolean;meters?:readonly string[]}> = {
  'obs-T01':{},'obs-T02':{title:'Name'},'obs-T03':{title:'From',meters:['Affinity','Trust']},
  'obs-T04':{title:'Name',meters:['HP','MP','Stamina','XP']},'obs-T05':{table:true},
  'obs-T06':{title:'Title'},'obs-T07':{title:'Round'},'obs-T08':{title:'Name'},
  'obs-T09':{table:true},'obs-T10':{title:'Currency'},'obs-T11':{title:'Event'},
  'obs-T12':{table:true},'obs-T13':{title:'Fact'},'obs-T14':{title:'Name'},'obs-T15':{table:true},'obs-T16':{title:'Title'}
}
const diegeticLayouts:Record<string,{title:string;body?:string;list?:string;style:string}> = {
  'obs-D01':{title:'Title',body:'Objective',style:'notice'},
  'obs-D02':{title:'Subject',body:'Body',style:'letter'},
  'obs-D03':{title:'From',body:'Body',style:'chat'},
  'obs-D04':{title:'Device',body:'Output',style:'terminal'},
  'obs-D05':{title:'Headline',body:'Body',style:'press'},
  'obs-D06':{title:'Title',body:'Body',style:'poster'},
  'obs-D07':{title:'Item',body:'Notes',style:'shop'},
  'obs-D08':{title:'Title',body:'Entry',style:'journal'},
  'obs-D09':{title:'Title',body:'Findings',style:'report'},
  'obs-D10':{title:'Channel',body:'Message',style:'broadcast'},
  'obs-D11':{title:'Title',body:'Excerpt',style:'book'},
  'obs-D12':{title:'Title',body:'Message',list:'Options',style:'system'},
  'obs-D13':{title:'Name',style:'identity'},
  'obs-D14':{title:'Title',list:'Entries',style:'schedule'},
  'obs-D15':{title:'Title',body:'Message',style:'notification'},
  'obs-D16':{title:'Title',body:'Terms',style:'contract'},
  'obs-D17':{title:'Channel',list:'Messages',style:'chat'}
}

function Value({field,meter=false}:{field:OmpField;meter?:boolean}) {
  const value=field.value.trim()
  const [current,max='100']=value.split('/')
  const amount=Number(current),limit=Number(max)
  return <><span dir="auto">{field.value}</span>{meter&&value!=='Unknown'&&Number.isFinite(amount)&&limit>0&&amount>=0&&
    <meter aria-hidden="true" min={0} max={limit} value={Math.min(amount,limit)}/>}</>
}
function Fields({fields,t,meters=[]}:{fields:readonly OmpField[];t:Translator;meters?:readonly string[]}){
  return <dl className="ompFields">{fields.map(field=><div key={field.span.start+'-'+field.name}>
    <dt>{fieldName(field.name,t)}</dt><dd><Value field={field} meter={meters.includes(field.name)}/></dd>
  </div>)}</dl>
}
function Tracker({panels,t,text}:{panels:readonly Panel[];text:string;t:Translator}){
  const first=panels[0]!,{id,placement}=first.schema
  const name=placement==='closing'?t('Closing World State','Estado final do mundo'):schemaName(id,t)
  const layout=trackerLayouts[id]??{}
  const records=panels.flatMap(panel=>panel.invalid?[]:panel.records).map(record=>{
    if(id!=='obs-T05')return record
    return {...record,fields:record.fields.flatMap(field=>{
      if(field.name!=='Notes')return [field]
      const {metadata,notes}=inventoryNotes(field.value)
      return [...metadata.map(entry=>({...entry,span:field.span})),{...field,value:notes}]
    })}
  })
  const empty=first.empty
  const emptyLabel=empty==='Unknown'?t('Unknown','Desconhecido'):empty==='Inactive'?t('Inactive','Inativo'):t('None','Nenhum')
  return <details className={'ompTracker '+(id==='obs-T01'?'ompWorld':'')} data-schema={id} open={placement!=='nexus'}>
    <summary><span>{name}</span><small>{empty?emptyLabel:records.length>1?records.length:''}</small></summary>
    <div className="ompTrackerBody">
      {empty&&<p className="ompMuted">{id==='obs-T10'&&empty==='Unknown'?t('Wallet unavailable','Carteira sem dados'):emptyLabel}</p>}
      {layout.table&&records.length>0?<RecordTable records={records} name={name} t={t}/>:
        records.map(record=>{
          const title=record.fields.find(field=>field.name===layout.title)
          return <section key={record.span.start} className="ompRecord">
            {title&&<h4 dir="auto">{title.value}</h4>}
            {record.legacy&&<p className="ompMuted">{t('Legacy record','Registro legado')}</p>}
            <Fields fields={record.fields.filter(field=>field!==title)} t={t} meters={layout.meters??[]}/>
          </section>
        })}
      {panels.filter(panel=>panel.invalid).map(panel=><Unparsed key={panel.span.start} text={text.slice(panel.span.start,panel.span.end)} t={t}/>)}
    </div>
  </details>
}
function RecordTable({records,name,t}:{records:readonly OmpRecord[];name:string;t:Translator}){
  const keys=[...new Set(records.flatMap(record=>record.fields.map(field=>field.name)))]
  // Narrow screens keep labels and values together in per-record lists.
  return <><div className="ompTable"><table aria-label={name}><thead><tr>
    {keys.map(key=><th key={key} scope="col">{fieldName(key,t)}</th>)}
  </tr></thead><tbody>{records.map(record=><tr key={record.span.start}>{keys.map(key=><td key={key} dir="auto">
    {record.fields.find(field=>field.name===key)?.value}
  </td>)}</tr>)}</tbody></table></div>
    <div className="ompMobileRecords">{records.map(record=><Fields key={record.span.start} fields={record.fields} t={t}/>)}</div></>
}
function Diegetic({panel,t,text}:{panel:Panel;t:Translator;text:string}){
  const name=schemaName(panel.schema.id,t),layout=diegeticLayouts[panel.schema.id]
  const record=panel.records[0]
  if(!layout||!record||panel.invalid)return <Unparsed text={text.slice(panel.span.start,panel.span.end)} t={t}/>
  const title=record.fields.find(field=>field.name===layout.title)
  const main=record.fields.find(field=>field.name===layout.body)
  const entries=record.fields.find(field=>field.name===layout.list)
  const other=record.fields.filter(field=>field!==title&&field!==main&&field!==entries)
  return <figure className={'ompObject omp-'+layout.style} data-schema={panel.schema.id} aria-label={name}>
    <figcaption>{name}</figcaption>
    {title&&<h4 dir="auto">{title.value}</h4>}
    {main&&(layout.style==='terminal'?<pre dir="auto">{main.value}</pre>:
      layout.style==='letter'||layout.style==='book'?<blockquote dir="auto">{main.value}</blockquote>:<p dir="auto">{main.value}</p>)}
    {entries&&<ul aria-label={fieldName(entries.name,t)}>{entries.value.split(';').map((part,index)=>
      <li key={index} dir="auto">{part.trim()}</li>)}</ul>}
    {!!other.length&&<Fields fields={other} t={t}/>}
  </figure>
}
function Unparsed({text,t}:{text:string;t:Translator}){
  return <details className="ompUnparsed"><summary>{t('Unparsed structure','Estrutura sem interpretação')}</summary><pre dir="auto">{text}</pre></details>
}
function Nexus({node,prefs,text,t}:{node:Extract<OmpElement,{kind:'nexus'}>;prefs:WorkspacePreferences;text:string;t:Translator}){
  const groups:(Panel[]|OmpElement)[]=[]
  for(const item of node.elements){
    if(item.kind==='tracker'&&item.schema.placement==='nexus'){
      if(prefs.ompHidden.includes(item.schema.id))continue
      const previous=groups.at(-1)
      if(Array.isArray(previous)&&previous[0]!.schema.id===item.schema.id)previous.push(item)
      else groups.push([item])
    }else groups.push(item)
  }
  return <details className="ompNexus" open={prefs.ompNexusOpen}>
    <summary><span>Nexus</span><small>{groups.filter(Array.isArray).length} {t('categories','categorias')}</small></summary>
    <p className="ompMuted">{t('Read-only tracker snapshot','Registro de rastreadores somente para leitura')}</p>
    {groups.map(group=>Array.isArray(group)?<Tracker key={group[0]!.span.start} panels={group} t={t} text={text}/>:
      <Unparsed key={group.span.start} text={text.slice(group.span.start,group.span.end)} t={t}/>)}
  </details>
}
export default function OmpResponse({text,contract,streaming,projection,prefs,t}:{
  text:string;contract:OmpContract;streaming?:boolean;projection?:ParsedOmpResponse|undefined;prefs:WorkspacePreferences;t:Translator
}){
  const parsed=useMemo(()=>streaming?projection:parseOmp(text,contract),[streaming,projection,text,contract])
  if(!parsed)return null
  const nexus=streaming?undefined:nexusEvidence(text,contract,parsed)
  if(!prefs.ompRendering)return <>
    {nexus==='recognized'&&<small>{t('Nexus recognized · native rendering is off','Nexus reconhecido · renderização nativa desativada')}</small>}
    <p dir="auto" className="prose" aria-label={t('Raw response','Resposta bruta')}>{text}</p>
  </>
  return <div className="ompResponse" data-density={prefs.ompDensity} data-diegetic={prefs.ompDiegetic}>
    {parsed.elements.map((node,index)=>{
      const key=node.span.start
      if(node.kind==='pending')return <div key={'pending-'+key} className="ompPending" role="status">
        {t('Receiving structured block…','Recebendo bloco estruturado…')}</div>
      if(node.kind==='prose'){
        const prose=text.slice(node.span.start,node.span.end)
        return prose.trim()?<p key={key} dir="auto" className="prose">{prose}</p>:null
      }
      if(node.kind==='nexus')return <Nexus key={key} node={node} prefs={prefs} text={text} t={t}/>
      if(node.kind==='tracker'){
        if(prefs.ompHidden.includes(node.schema.id))return null
        return node.schema.id==='obs-T01'?<Tracker key={key} panels={[node]} t={t} text={text}/>:
          <Unparsed key={key} text={text.slice(node.span.start,node.span.end)} t={t}/>
      }
      if(node.kind==='diegetic'){
        if(node.schema.id!=='obs-D01'||node.invalid)return <Diegetic key={key} panel={node} t={t} text={text}/>
        const notice=(value:OmpElement|undefined):value is Panel=>value?.kind==='diegetic'&&value.schema.id==='obs-D01'&&!value.invalid
        const whitespace=(value:OmpElement|undefined)=>value?.kind==='prose'&&!text.slice(value.span.start,value.span.end).trim()
        if(notice(parsed.elements[index-1])||whitespace(parsed.elements[index-1])&&notice(parsed.elements[index-2]))return null
        const notices=[node]
        for(let cursor=index+1;cursor<parsed.elements.length;cursor++){
          const next=parsed.elements[cursor]
          if(notice(next))notices.push(next)
          else if(!whitespace(next))break
        }
        return <div key={key} className="ompNotices" role="group" aria-label={t('Quest postings','Anúncios de missões')}>
          {notices.map(panel=><Diegetic key={panel.span.start} panel={panel} t={t} text={text}/>)}</div>
      }
      return <Unparsed key={key} text={text.slice(node.span.start,node.span.end)} t={t}/>
    })}
    {!streaming&&(!!parsed.diagnostics.length||parsed.uncertainty)&&<details className="ompDiagnostics">
      <summary>{t('Structural diagnostics','Diagnóstico estrutural')}{parsed.diagnostics.length?' · '+parsed.diagnostics.length:''}
        {nexus&&nexus!=='recognized'&&nexus!=='not-required'&&<span className="ompWarning">{t('Check Nexus','Verificar Nexus')}</span>}</summary>
      {nexus&&nexus!=='not-required'&&<p>{nexusMessage(nexus,t)}</p>}
      <p>{t('These checks describe the response format. Tracker claims require evidence.',
        'Estas verificações descrevem o formato da resposta. As afirmações dos rastreadores exigem evidências.')}</p>
      {parsed.uncertainty&&<p>{parsed.uncertainty==='roleplay-or-ooc'?
        t('No structured blocks were found. The required format depends on whether this was a roleplay or out-of-character reply.',
          'Nenhum bloco estruturado foi encontrado. O formato exigido depende de a resposta ser narrativa ou fora do personagem.'):
        t('The World State ending depends on whether any world field changed.','O estado final do mundo depende de mudanças nos campos.')}</p>}
      <ul>{parsed.diagnostics.map((issue,index)=><li key={index}>
        {diagnosticName(issue.code,t)}{issue.tag&&<Fragment> · <code>{issue.tag}</code></Fragment>}
        {issue.field?' · '+fieldName(issue.field,t):''}
      </li>)}</ul>
    </details>}
  </div>
}
