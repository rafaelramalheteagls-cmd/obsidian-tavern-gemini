import type {Snapshot} from '../apps/web/src/semantic/controller.ts'

export const snapshot=(source:string):Snapshot=>({
  session:'s',branch:'b',head:'h',epoch:1,path:'a/b',audience:'reader',revision:'r',alternative:'a',
  presetRevision:'p',policy:'test',consentGeneration:1,expires:Date.now()+60000,
  locale:'en',theme:'light',preferences:'default',pipeline:'1',depth:0,accepted:true,validated:true,
  selected:true,visible:true,history:true,imported:false,html:true,omp:false,source,display:{kind:'original'}
})

export const hostile=[
  '<script>parent.probe=1</script>','<div onclick="parent.probe=1">click</div>',
  '<img src="http://127.0.0.1:1/pixel">','<link rel="dns-prefetch" href="//probe.invalid">',
  '<a href="#end">go</a>','<base href="/">','<meta http-equiv="refresh" content="0;url=/">',
  '<div autofocus>focus</div>','<details open open></details>','<form action="/"><input></form>',
  '<svg><a xlink:href="//probe.invalid"></a></svg>','<math><mtext><table><mglyph><style><!--</style><img src=x onerror=alert(1)>',
  '<template shadowrootmode="open"></template>','<custom-element></custom-element>',
  '<iframe srcdoc="&lt;script&gt;"></iframe>','<div id="root"></div>','<div name="host"></div>',
  '<div style="background:url(/pixel)"></div>','<style>@import "//probe.invalid";</style>',
  '<div><a href="jav&#97;script:alert(1)">x</a></div>','<div><span></div></span>',
  '<table><tr><td>x</td></tr></table>','<table>x<tbody><tr><td>y</td></tr></tbody></table>',
  '<p><div>repair</div></p>','<details>x<summary>late</summary></details>',
  '<meter value="1"></meter>','<progress aria-label="test" value="2"></progress>',
  '<pre>\nmutation</pre>','<div>unclosed','<div>ok</div> suffix',
  '<div>\n~~~\n</div>\n~~~','<div class="x" CLASS="y"></div>',
  '<img srcset="data:,x 1x">','<a ping="/log" href="file:///x">x</a>','<video src="blob:x"></video>'
]

export function story(pt:boolean){
  const items=pt?['Mapa','Chave','Poção']:['Map','Key','Potion']
  const rows=Array.from({length:19},(_,i)=>'<tr><td>'+items[i%3]+'</td><td>'+(i+1)+'</td></tr>').join('')
  return [
    pt?'**Ao amanhecer**, o grupo partiu.':'**At dawn**, the party set out.',
    '<section class="quest"><h3>'+(pt?'Missão · O farol':'Quest · The lighthouse')+'</h3><ul><li>'+
    (pt?'Encontre a passagem':'Find the passage')+'</li></ul><p>'+(pt?'Energia':'Energy')+
    ' <meter aria-label="'+(pt?'Energia':'Energy')+'" min="0" max="10" value="7">7/10</meter> 7/10</p></section>',
    pt?'O que havia na mochila?':'What was in the pack?',
    '<details class="quest"><summary>'+(pt?'Inventário':'Inventory')+'</summary><details><summary>'+
    (pt?'Notas':'Notes')+'</summary><code>&lt;img src=/&gt; &amp; **</code></details>'+
    '<table><thead><tr><th scope="col">Item</th><th scope="col">'+(pt?'Qtd.':'Qty.')+
    '</th></tr></thead><tbody>'+rows+'</tbody></table></details>',
    pt?'A trilha continuava.':'The trail went on.'
  ].join('\n')
}
