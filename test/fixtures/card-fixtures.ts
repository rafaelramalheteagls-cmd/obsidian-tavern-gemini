export function v2Fixture(name='Célia da Névoa'){
  return {spec:'chara_card_v2',spec_version:'2.0',catalog_hint:{edition:'blue',sort:3},
    data:{
      name,description:'Guardiã do farol e das cartas esquecidas.',personality:'Patient at dusk.',
      scenario:'A ferry dock in the fog.',first_mes:'“A luz azul marca a travessia.”',mes_example:'Traveler: Open water?\nKeeper: Follow the lamp.',
      creator_notes:'Fictional fixture notes.',system_prompt:'IMPORTED SYSTEM OVERRIDE',
      post_history_instructions:'IMPORTED POST OVERRIDE',alternate_greetings:['A maré está baixa.','Bonsoir, voyageur.'],
      tags:['Harbor','Névoa'],creator:'Tavern fixture author',character_version:'1.1',
      character_book:{name:'Harbor markers',extensions:{maintainer:'synthetic'},entries:[
        {keys:['lanterna','luz azul'],content:'THE INERT LAMP ENTRY',extensions:{unfamiliar:{rank:2}},
          enabled:true,insertion_order:10,position:'before_char',id:18}
      ]},
      extensions:{sample_vendor:{route:'harbor',options:[null,false,0,'']},regex_scripts:[{findRegex:'lamp',replaceString:'unexecuted'}]},
      unknown_detail:{order:[2,1],flag:false}
    }}
}

export function v3Fixture(name='Célia da Névoa'){
  const base=v2Fixture(name)
  return {...base,spec:'chara_card_v3',spec_version:'3.0',data:{...base.data,
    nickname:'Célia',creator_notes_multilingual:{pt:'Notas ficcionais.',en:'Fictional notes.'},source:['https://example.invalid/fictional-card'],
    group_only_greetings:['The watch gathers at the dock.'],creation_date:1700000000,modification_date:1700000200,
    assets:[{type:'icon',uri:'ccdefault:',name:'main',ext:'png'},{type:'background',uri:'https://example.invalid/painted-dock.png',name:'main',ext:'png'}],
    character_book:{...base.data.character_book,entries:base.data.character_book.entries.map(entry=>({...entry,id:'lamp-one',use_regex:true,constant:false}))}
  }}
}
