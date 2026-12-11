import { randomUUID } from 'node:crypto'
import { mkdirSync, existsSync, lstatSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaults } from '@tavern/contracts'
import { SqliteRepository } from '@tavern/database'
import { Narrative } from './index.ts'
import { Profiles } from './profiles.ts'

// Explicitly separate practice from both ordinary data and previous validation roots.
export function practiceRoot(parent:string,prepare:boolean){
  const root=join(parent,'phase-1.3-practice')
  const marker=join(root,'practice-v1')
  const db=join(root,'stories.sqlite')
  if(prepare){
    mkdirSync(parent,{recursive:true})
    mkdirSync(root) // Exclusive creation. Never merge with an existing directory.
    const repo=new SqliteRepository(db,undefined,true)
    try{
      new Narrative(repo,Date.now).execute('fixture',{op:'create',title:'Lantern crossing · Practice',key:'practice'})
      new Profiles(root).save({...defaults(randomUUID()),name:'BeaverNet',model:'blue/DeepSeek-V4.1-Flash',
        base:'https://net.beaverai.org/v1',timeoutMs:180000,maxOutput:1024,inline:'think'})
      writeFileSync(marker,'Disposable synthetic practice',{flag:'wx'})
    }finally{repo.close()}
  }
  if(!existsSync(marker)||!existsSync(db)||lstatSync(root).isSymbolicLink())
    throw Error('Expected a prepared practice directory. See docs/OPERATIONS.md.')
  return root
}
