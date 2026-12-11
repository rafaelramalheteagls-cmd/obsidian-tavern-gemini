import {randomUUID} from 'node:crypto'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {defaults,modelDefaults,type Connection,type ModelFields} from '../packages/contracts/src/index.ts'
import {SqliteRepository} from '../packages/database/src/index.ts'
import {FakeGateway} from '../packages/provider-gateway/src/index.ts'
import {hash,Narrative} from '../apps/server/src/index.ts'
import {phaseThreePractice} from '../apps/server/src/phase-three-practice.ts'
import {PresetLibrary} from '../apps/server/src/presets.ts'
import {Profiles} from '../apps/server/src/profiles.ts'
import {modelSettings,ModelLibrary} from '../apps/server/src/models.ts'
import {profileSettings} from '../apps/server/src/bound-planner.ts'
import {prepareGeneration,requireDispatchable} from '../apps/server/src/prepare-generation.ts'
import {completionFor,projectedBody} from '../apps/server/src/inspection-artifact.ts'
import {copperPrompt} from '../test/fixtures/copper-reach.ts'

const [scenario,reference,...attestation]=process.argv.slice(2)
if(process.platform!=='win32'||!scenario||!['A','B','C','D','F'].includes(scenario)||!reference||
  attestation.join(' ')!=='--confirmed-free --confirmed-owner-use')throw Error('Use a supported scenario, local reference and both explicit attestations. See docs/LIVE_TEST_METHODOLOGY.md.')

const parent=resolve('.data','reliability-trials')
mkdirSync(parent,{recursive:true})
const root=phaseThreePractice(mkdtempSync(join(parent,'owner-')),resolve(reference))
const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
try{
  const app=new Narrative(repo,Date.now)
  const branch=Object.keys(repo.read().branches)[0]!
  const start=app.view(branch).configuration!
  const strategy=scenario==='C'||scenario==='D'?'compatibility':'native'
  const configuration=new PresetLibrary(repo).bindSession(branch,start.id,{...start.preset!,strategy})
  const profile:Connection={...defaults(randomUUID()),name:'BeaverNet · one reviewed synthetic trial',
    model:'blue/DeepSeek-V4.1-Flash',base:'https://net.beaverai.org/v1',auth:'required',contextLimit:32000,maxOutput:4096,
    timeoutMs:180000,streaming:scenario!=='F',temperature:.8,top_p:.95,supported:['temperature','top_p']}
  const profiles=new Profiles(root)
  const saved=profiles.save(profile).profiles[0]!
  const library=new ModelLibrary(root,app)
  const fields:ModelFields={...modelDefaults('DeepSeek'),name:'Reliability trial '+scenario,model:profile.model,scope:profile.id,
    context:32000,maxOutput:4096,supported:['temperature','top_p'],streaming:profile.streaming,reasoning:'none',
    consecutive:scenario==='B'||scenario==='D'?'merge':'allow'}
  const model=library.save({id:randomUUID(),expected:null,fields})
  library.bind({branch,configuration,model:{profile:{id:model.id,revision:model.revision}}})
  const key=randomUUID()
  const prepared=prepareGeneration(app,'setup',{key,mode:'normal',guard:app.view(branch).guard,text:copperPrompt},
    modelSettings(profileSettings(profile),library,profile),profile.id)
  requireDispatchable(prepared.inspection)
  const body=projectedBody(completionFor('op-'+key,'normal',prepared.inspection,profile.model,profile.streaming),
    prepared.settings,{gateway:new FakeGateway(),connection:profile})!
  writeFileSync(join(root,'owner-validation.json'),JSON.stringify({profileHash:hash(saved),bodyHash:hash(body)}),{flag:'wx',mode:0o600})
  console.log(root)
}finally{repo.close()}
