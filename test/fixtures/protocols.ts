import type {ModuleRevision,PresetRevision} from '../../packages/core/src/index.ts'

export function protocolFixture():PresetRevision{
  const id='protocol-v1'
  const template=(name:string,body:string,extra:Partial<ModuleRevision>={}):ModuleRevision=>({
    id:name,name,revision:id,category:'protocol',kind:'template',role:'system',template:body,dependencies:[],source:{},...extra
  })
  const fresh=['normal','regenerate','swipe','group_chat'] as const
  const modules=[
    template('initialize','{{setvar::format::}}\n{{trim}}',{triggers:[...fresh,'continue']}),
    template('tracker','{{setvar::format::\n<tide>Level: rising</tide>}}\n{{trim}}',{triggers:[...fresh,'continue'],
      tracker:{id:'T01',tag:'tide',version:1}}),
    template('personaDescription','',{kind:'marker',marker:{slot:'personaDescription'}}),
    ...['worldInfoBefore','charDescription','charPersonality','scenario','worldInfoAfter','dialogueExamples']
      .map(slot=>template(slot,'',{kind:'marker',marker:{slot}})),
    template('chatHistory','',{kind:'marker',marker:{slot:'chatHistory'}}),
    template('obs-O01','Write one ferry scene for {{user}}.{{getvar::format}}',{triggers:fresh}),
    template('obs-O02','Describe a visible notice inline.',{triggers:[...fresh,'continue']}),
    template('obs-O04','Preserve established ferry facts.',{triggers:[...fresh,'continue']}),
    template('obs-S01','Finish the remaining reply and needed footer only.{{getvar::format}}',{triggers:['continue']}),
    template('obs-X02','Resume without a new opening.',{triggers:['continue'],placement:{position:'depth',depth:0,order:999}}),
    template('obs-X01','Only {{user}} may speak or act in this draft.',{triggers:['impersonate'],placement:{position:'depth',depth:0,order:999}})
  ]
  return {id,preset:'protocol-fixture',number:1,prior:null,modules,
    orders:['fixture','second'].map(order=>({id:order,entries:modules.map(item=>({module:item.id,enabled:true,source:{}})),source:{}})),
    conflicts:[],outputs:[{stage:'fresh',module:'obs-O01'},{stage:'routing',module:'obs-O02'},
      {stage:'integrity',module:'obs-O04'},{stage:'continuation',module:'obs-S01'}],
    source:{continue_prefill:false,continue_postfix:' ',continue_nudge_prompt:'Resume at the cutoff. Follow S01.',
      impersonation_prompt:'Write only {{user}}’s voluntary action or spoken words. Leave {{char}}’s response to the next turn.'}}
}
