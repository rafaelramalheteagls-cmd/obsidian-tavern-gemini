import {createHash,randomUUID} from 'node:crypto'
import {decodeObsidianPreset} from '@tavern/compatibility'
import {bindingMatches,ensure,selectPresetBinding,type PresetBinding,type PresetRevision,type Repository} from '@tavern/core'

/** Host-only persistence. Import never changes any session or provider settings. */
export class PresetLibrary {
  constructor(private repository:Repository,private nextId:()=>string=randomUUID,private now=Date.now){}
  stage(bytes:Uint8Array){
    return decodeObsidianPreset(bytes,{preset:this.nextId(),revision:this.nextId(),
      sha256:createHash('sha256').update(bytes).digest('hex')})
  }
  save(name:string,revision:PresetRevision,archived?:boolean){
    ensure(this.repository.writePresets,'preset-storage-unavailable')
    name=name.trim()
    ensure(name.length>0&&name.length<=120,'invalid-preset-name')
    return this.repository.writePresets(state=>{
      const existing=Object.hasOwn(state.presets,revision.preset)?state.presets[revision.preset]:undefined
      ensure((existing?.revision??null)===revision.prior&&!Object.hasOwn(state.presetRevisions,revision.id),'stale')
      const status=archived??existing?.archived
      const preset={id:revision.preset,name,revision:revision.id,...(status!==undefined?{archived:status}:{})}
      state.presets[revision.preset]=preset
      state.presetRevisions[revision.id]={...revision,name}
      return preset
    })
  }
  bindSession(sessionId:string,expectedConfiguration:string,selection:PresetBinding|null|undefined,global:PresetBinding|null=null){
    return this.repository.write(state=>{
      const session=state.sessions[sessionId]
      ensure(session&&session.configuration===expectedConfiguration,'stale')
      const campaign=state.campaigns[session.campaign]!
      ensure(!campaign.archived,'campaign-archived')
      ensure(!Object.values(state.attempts).some(attempt=>attempt.status==='running'&&
        state.branches[attempt.branch]?.story===session.id),'session-busy')
      const current=state.sessionConfigurations[session.configuration]!
      const preset=selectPresetBinding(selection,campaign.defaultPreset??null,global)
      if(preset)ensure(bindingMatches(preset,this.repository.readPresets?.().presetRevisions[preset.revision]),'invalid-preset-binding')
      if(JSON.stringify(current.preset)===JSON.stringify(preset))return current.id
      const id=this.nextId()
      state.sessionConfigurations[id]={...current,id,prior:current.id,number:current.number+1,created:this.now(),preset}
      session.configuration=id
      return id
    })
  }
}
