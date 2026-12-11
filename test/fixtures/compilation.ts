import type {Gateway,Message,ModuleRevision,PresetRevision,ProviderEvent} from '../../packages/core/src/index.ts'

export function literalPreset(extra?:string):PresetRevision{
  const id='literal-v1'
  const template=(key:string,line:string,options:Partial<ModuleRevision>={}):ModuleRevision=>({
    id:key,revision:id,name:key,category:'foundation',kind:'template',template:line,dependencies:[],source:{},...options
  })
  const marker=(slot:string)=>template(slot,'',{kind:'marker',marker:{slot},category:'context'})
  const modules=[
    template('tail','The end marker.'),
    template('separator','Decorative only.',{kind:'separator'}),
    marker('chatHistory'),
    template('wide','Write a detailed scene.'),
    template('compact','Write a short scene.'),
    template('voice','Speak as the harbor keeper.',{role:'system'}),
    template('depth-b','One marked buoy.',{role:'user',placement:{position:'depth',depth:1,order:20}}),
    template('depth-a','Stay near the bank.',{role:'system',placement:{position:'depth',depth:1,order:20}}),
    template('first','Watch the tide.',{role:'assistant',placement:{position:'depth',depth:1,order:10}}),
    template('clamp','The tide table is posted.',{placement:{position:'depth',depth:99,order:100},forbidOverrides:true}),
    template('zero','Listen for the bell.',{placement:{position:'depth',depth:0,order:30}}),
    ...['worldInfoBefore','personaDescription','charDescription','charPersonality','scenario','worldInfoAfter','dialogueExamples'].map(marker),
    template('swipe-only','Offer another view.',{triggers:['swipe']}),
    template('group-only','Allow an ensemble voice.',{triggers:['group_chat']}),
    ...(extra?[template('unresolved',extra)]:[])
  ]
  const ordered=['separator','voice','worldInfoBefore','personaDescription','charDescription','charPersonality','scenario','worldInfoAfter',
    'dialogueExamples','wide','compact','depth-b','depth-a','first','clamp','zero','chatHistory','swipe-only','group-only','tail',
    ...(extra?['unresolved']:[])]
  return {id,preset:'literal',prior:null,number:1,modules,orders:[
    {id:'main',entries:ordered.map(module=>({module,enabled:true,source:{}})),source:{}},
    {id:'alternate',entries:ordered.filter(id=>id!=='tail').concat('tail').map(module=>({module,enabled:module!=='voice',source:{}})),source:{}}
  ],conflicts:[{id:'shortest',kind:'rank',shortestFirst:['compact','wide']}],outputs:[],source:{}}
}
export function captureGateway(messages:{content:readonly Message[]}[],limit=8192):Gateway{
  return {capabilities:{model:'synthetic-model',contextLimit:limit,maxOutput:256,streaming:false,maxChoices:1},
    responseTokens:128,
    async discoverModels(){return ['synthetic-model']},
    async *generate(request):AsyncGenerator<ProviderEvent>{
      messages.push({content:request.messages})
      yield {version:1,id:request.id,seq:1,type:'textDelta',choice:0,text:' A synthetic ferry reply.'}
      yield {version:1,id:request.id,seq:2,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:3,type:'completed'}
    }}
}
