import {useRef,useState} from 'react'
import {engineCategories,engineConflicts,engineTriggers,type EngineDraft,type EngineEditor,type EngineModule} from '@tavern/contracts'
import {Icon} from './icons.tsx'
import type {Translator} from './workspace.tsx'

const labels:Record<EngineModule['category'],[string,string]>={
  context:['Context','Contexto'],foundation:['Foundation','Fundação'],style:['Narrative style','Estilo narrativo'],
  length:['Response length','Extensão da resposta'],character:['Character systems','Sistemas de personagem'],
  world:['World simulation','Simulação do mundo'],genre:['Genre','Gênero'],mature:['Mature content','Conteúdo adulto'],
  gameplay:['Gameplay','Jogabilidade'],'special-mode':['Special modes','Modos especiais'],protocol:['Protocols','Protocolos'],
  reasoning:['Reasoning','Raciocínio'],compatibility:['Compatibility','Compatibilidade'],creativity:['Creativity','Criatividade'],
  tracker:['Trackers','Rastreadores'],diegetic:['Diegetic interfaces','Interfaces diegéticas'],
  'generation-mode':['Generation modes','Modos de geração'],uncategorized:['Uncategorized','Sem categoria']
}
const kinds:Record<EngineModule['kind'],[string,string]>={
  template:['Template','Modelo'],marker:['Context marker','Marcador de contexto'],separator:['Decorative separator','Separador decorativo']
}
const structural=new Set(['obs-O01','obs-O02','obs-O04','obs-S00','obs-S01','obs-X01','obs-X02','obs-profile-reset'])
const worldModes=['obs-W-opening','obs-W-both']
const focuses=new Set(['obs-P11','obs-P12','obs-P13'])

export type EditingProps={
  editor:EngineEditor;draft:EngineDraft;order:string;t:Translator;readonly:boolean;change:(draft:EngineDraft)=>void
}
function setEnabled(draft:EngineDraft,order:string,id:string,enabled:boolean):EngineDraft{
  return {...draft,orders:draft.orders.map(scope=>scope.id===order?{...scope,entries:scope.entries.map(row=>
    row.module===id?{...row,enabled}:row)}:scope)}
}
const estimate=(text:string)=>Math.ceil(new TextEncoder().encode(text).length/3)

export function QuickConfiguration({editor,draft,order,t,readonly,change}:EditingProps){
  const modules=draft.modules.filter(module=>Object.hasOwn(editor.verified,module.id)&&module.kind==='template'&&!structural.has(module.id))
  const rows=new Map(draft.orders.find(scope=>scope.id===order)?.entries.map(row=>[row.module,row.enabled]))
  const groups=[
    ...(['style','length','genre','creativity','reasoning','gameplay','special-mode','tracker','diegetic'] as const).map(category=>({
      title:t(...labels[category]),items:modules.filter(module=>editor.verified[module.id]===category&&!focuses.has(module.id)&&!worldModes.includes(module.id))
    })),
    {title:t('Narrative focus','Foco narrativo'),items:modules.filter(module=>focuses.has(module.id))},
    {title:t('World State mode','Modo do estado do mundo'),items:modules.filter(module=>worldModes.includes(module.id))}
  ].filter(group=>group.items.length)
  return <section className="panel" aria-label={t('Quick Configuration','Configuração rápida')}>
    <h3>{t('Quick Configuration','Configuração rápida')}</h3>
    <p>{t('Quick choices edit the selected scope in the same draft as Module Manager. Multiple checked choices are preserved.',
      'As opções rápidas editam o escopo selecionado no mesmo rascunho do Gerenciador de módulos. Combinações marcadas são preservadas.')}</p>
    {!groups.length?<p>{t('No verified Obsidian controls apply to this preset. Use Module Manager to edit its modules.',
      'Este preset não possui controles Obsidian verificados. Use o Gerenciador de módulos para editar seus módulos.')}</p>:
      <div className="engineQuick">{groups.map(group=><details key={group.title} open={group.title===t('Narrative style','Estilo narrativo')||group.title===t('Response length','Extensão da resposta')}>
        <summary>{group.title}<small>{group.items.filter(module=>rows.get(module.id)).length}/{group.items.length}</small></summary>
        <div className="engineChecks">
          {group.title===t('World State mode','Modo do estado do mundo')&&<p>{t('Neither option means Adaptive. World State must be enabled.',
            'Sem opções marcadas, use Adaptativo. O Estado do mundo precisa estar ativo.')}</p>}
          {group.items.map(module=><label className="engineCheck" key={module.id}>
            <input type="checkbox" checked={!!rows.get(module.id)} disabled={readonly}
              onChange={e=>change(setEnabled(draft,order,module.id,e.target.checked))}/>{module.name}
          </label>)}
        </div>
      </details>)}</div>}
  </section>
}

function updateModule(draft:EngineDraft,module:EngineModule){
  return {...draft,modules:draft.modules.map(item=>item.id===module.id?module:item)}
}

export function ModuleManager({editor,draft,order,t,readonly,change,selected,select,advanced}:EditingProps&{
  selected:string;select:(id:string)=>void;advanced:()=>void
}){
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('all')
  const [kind,setKind]=useState('all')
  const [viewOrder,setViewOrder]=useState('scope')
  const expanded=useRef<HTMLDialogElement>(null)
  const module=draft.modules.find(item=>item.id===selected)
  const scope=draft.orders.find(item=>item.id===order)
  const positions=new Map(scope?.entries.map((item,index)=>[item.module,{index,enabled:item.enabled}]))
  const query=search.trim().toLocaleLowerCase()
  const visible=(item:EngineModule)=>[item.id,item.name,item.template??''].some(value=>value.toLocaleLowerCase().includes(query))&&
    (kind==='all'||kind===item.kind)&&(filter==='all'||(filter==='enabled')===!!positions.get(item.id)?.enabled)
  const count=draft.modules.filter(visible).length
  const isStructural=(item:EngineModule)=>Object.hasOwn(editor.verified,item.id)&&structural.has(item.id)
  const updateContent=(value:string)=>{
    if(module&&!readonly)change(updateModule(draft,{...module,template:value}))
  }
  function add(prior?:EngineModule){
    const id=crypto.randomUUID()
    const next:EngineModule=prior?{...prior,id,name:prior.name.slice(0,144)+' (2)',...(prior.marker?{marker:{slot:id}}:{})}:
      {id,name:t('New module','Novo módulo'),category:'uncategorized',kind:'template',role:'system',dependencies:[]}
    delete next.tracker
    delete next.diegetic
    change({...draft,modules:[...draft.modules,next],orders:draft.orders.map(item=>({...item,entries:[...item.entries,{module:id,enabled:false}]}))})
    select(id)
  }
  function move(id:string,step:number){
    const index=positions.get(id)?.index
    if(index===undefined||!scope||viewOrder!=='scope')return
    const entries=[...scope.entries],target=index+step
    if(!entries[target])return
    ;[entries[index],entries[target]]=[entries[target]!,entries[index]!]
    change({...draft,orders:draft.orders.map(item=>item.id===order?{...item,entries}:item)})
  }
  return <>
    {module&&<section className="panel engineEdit" aria-label={t('Module editor','Editor de módulo')}>
      <div className="characterHeading">
        <div><h3>{t('Module editor','Editor de módulo')}</h3><p><code>{module.id}</code> · {isStructural(module)?
          t('Structural protocol','Protocolo estrutural'):t(...kinds[module.kind])}</p></div>
        <div className="libraryActions">
          <button className="outline" onClick={advanced}>{t('Advanced properties','Propriedades avançadas')}</button>
          <button className="outline" disabled={readonly} onClick={()=>add(module)}>{t('Duplicate module','Duplicar módulo')}</button>
          <button className="outline" onClick={()=>select('')}>{t('Close module','Fechar módulo')}</button>
        </div>
      </div>
      <fieldset disabled={readonly} className="engineFieldset">
        <div className="fields">
          <label className="editorField">{t('Module name','Nome do módulo')}<input value={module.name} maxLength={150}
            onChange={e=>change(updateModule(draft,{...module,name:e.target.value}))}/></label>
          <label className="editorField">{t('Category','Categoria')}<select aria-label={t('Category','Categoria')} value={module.category}
            onChange={e=>change(updateModule(draft,{...module,category:e.target.value as EngineModule['category']}))}>
            {engineCategories.map(category=><option key={category} value={category}>{t(...labels[category])}</option>)}</select></label>
        </div>
        <label className="editorField">{t('Module content','Conteúdo do módulo')}<textarea className="engineCode" value={module.template??''} maxLength={32768}
          onChange={e=>updateContent(e.target.value)}/></label>
      </fieldset>
      <button className="outline" type="button" onClick={()=>expanded.current?.showModal()}>{t('Expand module content','Expandir conteúdo do módulo')}</button>
      <dialog ref={expanded} className="engineExpanded" aria-labelledby="expanded-module-title">
        <header><h3 id="expanded-module-title">{module.name}</h3>
          <button className="outline" onClick={()=>expanded.current?.close()}>{t('Close expanded editor','Fechar editor expandido')}</button></header>
        <label className="editorField">{t('Expanded module content','Conteúdo expandido do módulo')}
          <textarea className="engineCode" value={module.template??''} maxLength={32768} readOnly={readonly}
            onChange={e=>updateContent(e.target.value)}/>
        </label>
        <p>{t('Changes remain in the current draft until you save a revision.','As alterações ficam no rascunho atual até você salvar uma revisão.')}</p>
      </dialog>
      <p>{estimate(module.template??'')} {t('estimated text tokens · UTF-8 ÷ 3, before expansion','tokens estimados de texto · UTF-8 ÷ 3, antes da expansão')}</p>
    </section>}
    <section className="panel engineModules" aria-label={t('Module categories','Categorias de módulos')}>
      <div className="characterHeading"><div><h3>{t('Module categories','Categorias de módulos')}</h3>
        <p>{count}/{draft.modules.length} · {t('Scope','Escopo')} {order}</p></div>
        <button className="primary" disabled={readonly||draft.modules.length>=512} onClick={()=>add()}><Icon name="plus"/>{t('New module','Novo módulo')}</button></div>
      <div className="engineFilters">
        <label className="editorField">{t('Search modules','Buscar módulos')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <label className="editorField">{t('Module status','Estado do módulo')}<select aria-label={t('Module status','Estado do módulo')} value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="all">{t('All statuses','Todos os estados')}</option><option value="enabled">{t('Enabled','Ativado')}</option>
          <option value="disabled">{t('Disabled','Desativado')}</option></select></label>
        <label className="editorField">{t('Filter by module kind','Filtrar pelo tipo de módulo')}<select aria-label={t('Filter by module kind','Filtrar pelo tipo de módulo')} value={kind} onChange={e=>setKind(e.target.value)}>
          <option value="all">{t('All kinds','Todos os tipos')}</option>{Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{t(...label)}</option>)}</select></label>
        <label className="editorField">{t('Order display','Exibição da ordem')}<select aria-label={t('Order display','Exibição da ordem')} value={viewOrder} onChange={e=>setViewOrder(e.target.value)}>
          <option value="scope">{t('Selected prompt order','Ordem de prompt selecionada')}</option>
          <option value="source">{t('Source definition order','Ordem das definições na origem')}</option></select></label>
      </div>
      <div className="engineCategoryList">
        {engineCategories.map(category=>{
          const all=draft.modules.filter(item=>item.category===category)
          const matching=all.filter(visible)
          if(!matching.length)return null
          if(viewOrder==='scope')matching.sort((a,b)=>(positions.get(a.id)?.index??0)-(positions.get(b.id)?.index??0))
          return <details key={category} data-category={category} open={!!search||category==='uncategorized'||(module?.category===category)}>
            <summary>{t(...labels[category])}<small>{matching.length}/{all.length}</small></summary>
            <ul className="engineModuleRows">{matching.map(item=>{
              const row=positions.get(item.id)
              const up=t('Move earlier','Mover para antes')+' · '+item.name
              const down=t('Move later','Mover para depois')+' · '+item.name
              return <li key={item.id} className={item.id===selected?'selected':undefined}>
                <label className="engineCheck"><input type="checkbox" disabled={readonly||item.kind==='separator'} checked={!!row?.enabled}
                  aria-label={t('Enable module','Ativar módulo')+' · '+item.name}
                  onChange={e=>change(setEnabled(draft,order,item.id,e.target.checked))}/></label>
                <button className="engineModuleName" onClick={()=>select(item.id)}><strong>{item.name}</strong>
                  <small>{viewOrder==='scope'&&row?'#'+(row.index+1)+' · ':''}{item.id} · {estimate(item.template??'')} {t('est. tokens','tokens est.')}
                    {isStructural(item)&&<span className="engineStructural">{t('Structural protocol','Protocolo estrutural')}</span>}</small></button>
                {viewOrder==='scope'&&<div className="engineOrderButtons">
                  <button className="outline" title={up} aria-label={up} disabled={readonly||!row?.index} onClick={()=>move(item.id,-1)}>↑</button>
                  <button className="outline" title={down} aria-label={down} disabled={readonly||row?.index===(scope?.entries.length??0)-1} onClick={()=>move(item.id,1)}>↓</button>
                </div>}
              </li>
            })}</ul>
          </details>
        })}
      </div>
    </section>
  </>
}

export function AdvancedProtocols({editor,draft,t,readonly,change,selected,select,pendingChanged}:EditingProps&{
  selected:string;select:(id:string)=>void;pendingChanged:(value:boolean)=>void
}){
  const [rules,setRules]=useState<string>()
  const [error,setError]=useState('')
  const [dependency,setDependency]=useState('')
  const [dependencyKind,setDependencyKind]=useState<'requires'|'after'>('requires')
  const [ack,setAck]=useState(false)
  const module=draft.modules.find(item=>item.id===selected)
  const guarded=!!module&&Object.hasOwn(editor.verified,module.id)&&structural.has(module.id)
  const update=(item:EngineModule)=>change(updateModule(draft,item))
  return <section className="panel engineAdvanced" aria-label={t('Advanced module properties','Propriedades avançadas do módulo')}>
    <h3>{t('Advanced module properties','Propriedades avançadas do módulo')}</h3>
    <p>{t('Review placement, triggers and dependencies before saving. Templates and schema references remain inert.',
      'Revise posição, gatilhos e dependências antes de salvar. Modelos e referências a esquemas permanecem inativos.')}</p>
    <label className="editorField">{t('Protocol module','Módulo de protocolo')}<select aria-label={t('Protocol module','Módulo de protocolo')}
      value={selected} onChange={e=>{select(e.target.value);setAck(false);setDependency('')}}>
      <option value="">{t('Choose a module','Escolha um módulo')}</option>
      {draft.modules.map(item=><option value={item.id} key={item.id}>{item.name}{Object.hasOwn(editor.verified,item.id)&&structural.has(item.id)?' · '+t('Structural','Estrutural'):''}</option>)}
    </select></label>
    {guarded&&<label className="engineCheck notice"><input type="checkbox" checked={ack} disabled={readonly} onChange={e=>setAck(e.target.checked)}/>
      {t('Allow edits to this structural module in the current draft','Permitir alterações neste módulo estrutural no rascunho atual')}</label>}
    {module&&<fieldset disabled={readonly||guarded&&!ack} className="engineFieldset">
      <div className="fields">
        <label className="editorField">{t('Role','Papel')}<select aria-label={t('Role','Papel')} value={module.role??''} onChange={e=>{
          const {role:_role,...rest}=module
          update({...rest,...(e.target.value?{role:e.target.value as NonNullable<EngineModule['role']>}:{})})
        }}><option value="">{t('Unspecified','Não especificado')}</option><option value="system">{t('System','Sistema')}</option>
          <option value="user">{t('User','Usuário')}</option><option value="assistant">{t('Assistant','Assistente')}</option></select></label>
        <label className="editorField">{t('Module kind','Tipo de módulo')}<select aria-label={t('Module kind','Tipo de módulo')} value={module.kind} onChange={e=>{
          const kind=e.target.value as EngineModule['kind'],{marker:_marker,...rest}=module
          update({...rest,kind,...(kind==='marker'?{marker:{slot:module.marker?.slot??module.id}}:{})})
        }}>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}</select></label>
        {module.marker&&<label className="editorField">{t('Marker slot','Posição do marcador')}<input value={module.marker.slot} onChange={e=>update({...module,marker:{slot:e.target.value}})}/></label>}
        <label className="editorField">{t('Injection position','Posição de inserção')}<select aria-label={t('Injection position','Posição de inserção')} value={module.placement?.position??''} onChange={e=>{
          const {placement:_placement,...rest}=module
          update({...rest,...(e.target.value?{placement:{depth:module.placement?.depth??0,order:module.placement?.order??100,
            position:e.target.value as 'relative'|'depth'}}:{})})
        }}><option value="">{t('Unspecified','Não especificado')}</option><option value="relative">{t('Relative','Relativa')}</option>
          <option value="depth">{t('Depth','Profundidade')}</option></select></label>
        {module.placement&&(['depth','order'] as const).map(key=><label className="editorField" key={key}>
          {key==='depth'?t('Injection depth','Profundidade de inserção'):t('Injection order','Ordem de inserção')}
          <input type="number" min={0} max={key==='depth'?8192:65535} value={module.placement![key]}
            onChange={e=>update({...module,placement:{...module.placement!,[key]:Number(e.target.value)}})}/></label>)}
        <label className="editorField">{t('Override policy','Política de substituição')}<select aria-label={t('Override policy','Política de substituição')} value={String(module.forbidOverrides??'')} onChange={e=>{
          const {forbidOverrides:_forbid,...rest}=module
          update({...rest,...(e.target.value?{forbidOverrides:e.target.value==='true'}:{})})
        }}><option value="">{t('Unspecified','Não especificada')}</option><option value="false">{t('Allow overrides','Permitir substituições')}</option>
          <option value="true">{t('Forbid overrides','Bloquear substituições')}</option></select></label>
      </div>
      {(!guarded&&module.kind==='template'&&['style','length','genre','creativity','uncategorized'].includes(module.category)||module.budgetOptional)&&
        <label className="engineCheck"><input type="checkbox" checked={module.budgetOptional??false}
          onChange={e=>update({...module,budgetOptional:e.target.checked})}/>
          {t('Allow omission under Adaptive Budget','Permitir omissão com orçamento adaptativo')}</label>}
      <div className="engineChecks">
        <h4>{t('Generation triggers','Gatilhos de geração')}</h4>
        <p>{t('No selection allows all supported modes.','Sem seleção, todos os modos aceitos são permitidos.')}</p>
        {engineTriggers.map((trigger,index)=><label className="engineCheck" key={trigger}><input type="checkbox"
          checked={module.triggers?.includes(trigger)??false} onChange={e=>update({...module,triggers:e.target.checked?
            [...(module.triggers??[]),trigger]:(module.triggers??[]).filter(item=>item!==trigger)})}/>
          {t(...([['Normal','Normal'],['Continue','Continuar'],['Generated alternative','Alternativa gerada'],
            ['Regenerate','Regenerar'],['Group chat','Conversa em grupo'],['Impersonate','Interpretar usuário']] as [string,string][])[index]!)}</label>)}
      </div>
      <div className="fields">
        {(['tracker','diegetic'] as const).map(field=>{
          const all=new Map(editor.draft.modules.flatMap(item=>item[field]?[[item[field]!.id,item[field]!] as const]:[]))
          const label=field==='tracker'?t('Tracker reference','Referência de rastreador'):t('Diegetic reference','Referência diegética')
          return <label className="editorField" key={field}>{label}<select aria-label={label} value={module[field]?.id??''} onChange={e=>{
            const { [field]:_schema,...rest}=module
            const ref=all.get(e.target.value)
            update({...rest,...(ref?{[field]:ref}:{})})
          }}><option value="">{t('No reference','Sem referência')}</option>
            {[...all.values()].map(ref=><option value={ref.id} key={ref.id}>{ref.id} · {ref.tag}</option>)}</select></label>
        })}
      </div>
      <h4>{t('Dependencies','Dependências')}</h4>
      {module.dependencies.map(edge=><div className="engineInline" key={edge.module}>
        <span>{edge.kind==='after'?t('After','Depois de'):t('Requires','Requer')} · {draft.modules.find(item=>item.id===edge.module)?.name??edge.module}</span>
        <button className="outline" onClick={()=>update({...module,dependencies:module.dependencies.filter(item=>item.module!==edge.module)})}>{t('Remove dependency','Remover dependência')}</button>
      </div>)}
      <div className="engineInline">
        <label className="editorField">{t('Dependency module','Módulo da dependência')}<select aria-label={t('Dependency module','Módulo da dependência')} value={dependency} onChange={e=>setDependency(e.target.value)}>
          <option value="">{t('Choose a module','Escolha um módulo')}</option>
          {draft.modules.filter(item=>item.id!==module.id&&!module.dependencies.some(edge=>edge.module===item.id)).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="editorField">{t('Dependency type','Tipo de dependência')}<select aria-label={t('Dependency type','Tipo de dependência')} value={dependencyKind} onChange={e=>setDependencyKind(e.target.value as typeof dependencyKind)}>
          <option value="requires">{t('Requires','Requer')}</option><option value="after">{t('After','Depois de')}</option></select></label>
        <button className="outline" disabled={!dependency||dependency===module.id||module.dependencies.some(edge=>edge.module===dependency)} onClick={()=>{
          update({...module,dependencies:[...module.dependencies,{module:dependency,kind:dependencyKind}]});setDependency('')
        }}>{t('Add dependency','Adicionar dependência')}</button>
      </div>
    </fieldset>}
    <details>
      <summary>{t('Conflict rules','Regras de conflito')} <small>{draft.conflicts.length}</small></summary>
      <p>{t('Use module IDs. The supported rule kinds are prefer, rank and requires-active. Apply validates the rule fields. Preview or save validates references.',
        'Use IDs de módulos. Os tipos de regra aceitos são prefer, rank e requires-active. Aplicar valida os campos. A prévia ou o salvamento valida as referências.')}</p>
      <label className="editorField">{t('Conflict rules JSON','JSON das regras de conflito')}
        <textarea className="engineCode" readOnly={readonly} value={rules??JSON.stringify(draft.conflicts,null,2)} maxLength={65536}
          onChange={e=>{setRules(e.target.value);pendingChanged(true)}}/></label>
      {error&&<p role="alert">{error}</p>}
      {!readonly&&<div className="libraryActions"><button className="outline" disabled={rules===undefined} onClick={()=>{
        try{const conflicts=engineConflicts.parse(JSON.parse(rules!));change({...draft,conflicts});setRules(undefined);pendingChanged(false);setError('')}
        catch{setError(t('Invalid rule JSON. Check the rule kind, ID and target fields.','JSON de regras inválido. Confira o tipo, o ID e os campos de destino.'))}
      }}>{t('Apply rules to draft','Aplicar regras ao rascunho')}</button>
        <button className="outline" disabled={rules===undefined} onClick={()=>{setRules(undefined);setError('')}}>{t('Discard unapplied rules','Descartar regras não aplicadas')}</button></div>}
    </details>
  </section>
}
