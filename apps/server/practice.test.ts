import { test,expect } from 'vitest'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { SqliteRepository } from '@tavern/database'
import { practiceRoot } from './src/practice.ts'
import { Profiles } from './src/profiles.ts'

test('practice is opt-in, synthetic, demo-selected and never overwrites an existing directory',()=>{
  const parent=process.env.TAVERN_TEST_ROOT!
  expect(()=>practiceRoot(parent,false)).toThrow()
  const root=practiceRoot(parent,true)
  expect(practiceRoot(parent,false)).toBe(root)
  expect(()=>practiceRoot(parent,true)).toThrow()
  expect(new Profiles(root).catalog()).toMatchObject({practice:true,selected:'demo',profiles:[{
    base:'https://net.beaverai.org/v1',model:'blue/DeepSeek-V4.1-Flash',auth:'required',provisioned:false,
    discovery:false,timeoutMs:180000,streaming:true,maxOutput:1024,contextLimit:4096,supported:[]
  }]})
  const repo=new SqliteRepository(join(root,'stories.sqlite'),undefined,true)
  try{
    const state=repo.read()
    expect(Object.values(state.stories).map(s=>s.title)).toEqual(['Lantern crossing · Practice'])
    expect(Object.keys(state.attempts)).toHaveLength(0)
    expect(readdirSync(root).some(f=>f.includes('dpapi'))).toBe(false)
  }finally{repo.close()}
})
