// Synthetic Obsidian-shaped fixture with audited identifiers and original test content.
export const concise='9b137ab9-2a64-5288-8448-78d0cfe9777b'
export const balanced='802632fd-e285-5a1a-b68d-1e49efe0be39'
const entry=(identifier:string,name:string,extra:Record<string,unknown>={})=>({
  identifier,name,content:'Synthetic <strong data-test="inert">harbor</strong> {{user}}',role:'system',
  injection_position:0,injection_depth:4,injection_order:100,forbid_overrides:false,fixtureMetadata:{flag:false},...extra
})
const category=(id:string,name:string)=>entry('category-'+id,'━━ '+id+' · '+name+' ━━')
const definitions=[
  category('01','CONTEXT'),entry('chatHistory','Chat History',{marker:true}),
  category('03','STYLE'),entry('fixture-style','Harbor style'),
  category('04','RESPONSE LENGTH'),entry(concise,'Concise · 100–250 words'),entry(balanced,'Balanced · 250–500 words'),
  entry('f21e1e05-0a38-5d70-81e5-410517bdaae4','Detailed · 500–900 words'),
  entry('ec2a6881-4970-5ba8-aa0d-ac3f5000858b','Extended · 900–1400 words'),
  category('10','PROTOCOL'),entry('obs-O02','O02 · Diegetic Routing'),entry('obs-O04','O04 · Markup Reliability'),
  category('11','REASONING'),entry('obs-R01','R01 · Adaptive Reasoning'),entry('obs-R02','R02 · Lean Reasoning'),
  category('13','CREATIVITY'),...['05','06','07','08'].map(id=>entry('obs-P'+id,'Creativity '+id)),
  category('14','WORLD STATE'),entry('obs-S00','S00 · Tracker Manager'),entry('obs-T01','T01 · World State'),
  entry('obs-W-opening','W · Opening Only'),entry('obs-W-both','W · Opening + End'),
  category('15','TRACKERS'),...Array.from({length:15},(_,index)=>String(index+2).padStart(2,'0')).map(id=>entry('obs-T'+id,'Tracker '+id)),
  category('16','DIEGETIC'),...Array.from({length:17},(_,index)=>String(index+1).padStart(2,'0')).map(id=>entry('obs-D'+id,'Interface '+id)),
  category('17','GENERATION MODES'),entry('obs-X01','X01 · Impersonate',{injection_trigger:['impersonate']}),
  entry('obs-X02','X02 · Continue',{injection_trigger:['continue']}),
  category('19','OUTPUT CONTRACTS'),entry('obs-O01','O01 · State Integrity',{injection_trigger:['normal','swipe','regenerate','group_chat']}),
  entry('obs-S01','S01 · Continue Tracker Contract',{injection_trigger:['continue']}),entry('obs-profile-reset','Profile Reset')
]
const enabled=new Set(['chatHistory','fixture-style','obs-R01','obs-O02','obs-O04','obs-O01','obs-S01','obs-T01','obs-X01','obs-X02'])
export const engineFixture=Buffer.from(JSON.stringify({
  temperature:0.8,top_p:0.95,openai_max_context:32000,openai_max_tokens:8192,stream_openai:true,
  extensions:{regex_scripts:[{id:'synthetic-regex',findRegex:'(',replaceString:'<strong>fixture</strong>',disabled:false}]},
  prompts:definitions,prompt_order:[100000,100001].map(character_id=>({character_id,
    order:definitions.map(module=>({identifier:module.identifier,enabled:enabled.has(module.identifier),keep:'local'}))}))
}))
