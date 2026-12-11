import {createHash} from 'node:crypto'
import {existsSync,lstatSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {SqliteRepository} from '@tavern/database'
import {CharacterLibraryService} from './characters.ts'
import {ChronicleService} from './chronicles.ts'
import {Narrative} from './index.ts'
import {PersonaService} from './personas.ts'
import {PresetLibrary} from './presets.ts'

const sourceHash='4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3'
export function phaseThreePractice(parent:string,reference?:string){
  const root=join(parent,'phase-3-owner-practice'),marker=join(root,'synthetic-phase-three-v1'),db=join(root,'stories.sqlite')
  if(reference!==undefined){
    const stat=lstatSync(reference)
    if(!stat.isFile()||stat.size!==500337)throw Error('Expected the original reviewed Obsidian reference file.')
    const bytes=readFileSync(reference)
    if(createHash('sha256').update(bytes).digest('hex')!==sourceHash)throw Error('Obsidian reference SHA-256 mismatch.')
    mkdirSync(parent,{recursive:true})
    mkdirSync(root)
    const repo=new SqliteRepository(db,undefined,true)
    try{
      const app=new Narrative(repo,Date.now)
      const characters=new CharacterLibraryService(repo,()=>false)
      const personas=new PersonaService(repo,()=>false)
      const chronicles=new ChronicleService(app,()=>false,()=>false)
      const presets=new PresetLibrary(repo)
      const revision=presets.stage(bytes)
      const order=revision.orders.find(item=>item.id==='100000')!
      const enabled=new Set(order.entries.filter(item=>item.enabled).map(item=>item.module))
      if(!['obs-T01','obs-T02','obs-T03','obs-T13','obs-R02'].every(id=>enabled.has(id))||enabled.has('obs-R01'))
        throw Error('Practice tracker or reasoning configuration differs from the reviewed source.')
      presets.save('Obsidian v0.9.9.7',revision)
      const card=characters.save({fields:{name:'Mira Vale',kind:'character',description:'Mira tends the ferry inn on the Copper Reach.',
        personality:'Observant and practical.',scenario:'Rain has swollen the river. A blue lantern marks the east landing after dusk.',
        firstMessage:'Mira raises the blue lantern. “The last ferry leaves on the third bell.”',alternateGreetings:[],
        exampleDialogue:'',systemPrompt:'',postHistoryInstructions:'',creatorNotes:'',privateNotes:'',creator:'',
        characterVersion:'',lorebook:null,extensions:{},avatar:null,cover:null},tags:[],collections:[]})
      const player=personas.save({fields:{name:'Rowan Reed',avatar:null,description:'A courier waiting for the last ferry.',
        background:'',appearance:'',personality:'',privateNotes:''},tags:[]})
      const campaign=chronicles.campaign({title:'Copper Reach · Phase 3 practice',description:'An original fictional ferry scene for owner validation.',
        cover:null,character:card.character.id,defaultCharacterRevision:card.revision.id,defaultPersonaRevision:player.revision.id})
      const {branch}=chronicles.create('fixture',{title:'Third bell',key:'phase-three-practice',campaign:campaign.id,provider:null,opening:{kind:'first'}})
      presets.bindSession(branch,app.view(branch).configuration!.id,{preset:revision.preset,revision:revision.id,order:order.id,strategy:'native'})
      writeFileSync(marker,'Disposable synthetic Phase 3 practice',{flag:'wx'})
    }finally{repo.close()}
  }
  if(!existsSync(marker)||!existsSync(db)||lstatSync(root).isSymbolicLink())
    throw Error('Prepare Phase 3 practice with the reviewed reference path first. See docs/PHASE_3_MANUAL_CHECKLIST.md.')
  return root
}
