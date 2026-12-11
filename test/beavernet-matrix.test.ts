import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {expect,test} from 'vitest'
import {MatrixScope,routes,freeRoutes} from '../scripts/beavernet-matrix-scope.mts'

test('keeps GLM spacing across restarts and preserves a longer provider cooldown',()=>{
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'beaver-matrix-'))
  const [qwen,glm]=routes
  let now=1000
  let scope=new MatrixScope(root,()=>now)
  const first=scope.reserve(glm,'screen')
  expect(()=>scope.reserve(qwen,'screen')).toThrow('matrix-reservation-refused')
  expect(()=>new MatrixScope(root,()=>now)).toThrow('unresolved-matrix-reservation')
  now=2000
  scope.finish(first,'accepted')
  scope=new MatrixScope(root,()=>now)
  expect(scope.count(glm,'screen')).toBe(1)
  now=61999
  expect(()=>scope.reserve(glm,'screen')).toThrow('matrix-reservation-refused')
  now=62000
  const second=scope.reserve(glm,'screen')
  scope.finish(second,'rate-limit',200000)
  expect(scope.nextAllowedAt(qwen)).toBe(200000)
  expect(()=>scope.reserve(qwen,'screen')).toThrow('matrix-reservation-refused')
  now=200000
  scope.finish(scope.reserve(glm,'screen'),'accepted')
  now=300000
  expect(()=>scope.reserve(glm,'screen')).toThrow('matrix-reservation-refused')
  expect(()=>scope.reserve(glm,'A')).toThrow('matrix-reservation-refused')
  expect(readFileSync(join(root,'reservations.jsonl'),'utf8').trim().split('\n')).toHaveLength(6)
})

test('authorization or billing failures stop an affected route across process runs',()=>{
  const root=join(process.env.TAVERN_TEST_ROOT!,'beaver-matrix-billing')
  mkdirSync(root)
  const [qwen,,sheer]=routes
  let now=1000
  const scope=new MatrixScope(root,()=>now)
  scope.finish(scope.reserve(qwen,'screen'),'billing-risk')
  now+=10000
  const restarted=new MatrixScope(root,()=>now)
  expect(()=>restarted.reserve(qwen,'A')).toThrow('matrix-route-stopped')
  expect(restarted.reserve(sheer,'screen')).toBe(2)
})

test('FreeInference shares pacing across its models and holds each nonbaseline wave to one route',()=>{
  const root=mkdtempSync(join(process.env.TAVERN_TEST_ROOT!,'free-matrix-'))
  const [glm,deepseek,qwen]=freeRoutes
  let now=1000
  const scope=new MatrixScope(root,()=>now)
  expect(()=>scope.reserve(qwen,'free-baseline')).toThrow('matrix-reservation-refused')
  expect(()=>scope.reserve(glm,'screen')).toThrow('matrix-reservation-refused')
  scope.finish(scope.reserve(glm,'free-baseline'),'accepted')
  expect(scope.nextAllowedAt(deepseek)).toBe(11000)
  expect(()=>scope.reserve(deepseek,'free-baseline')).toThrow('matrix-reservation-refused')
  now=11000
  scope.finish(scope.reserve(glm,'free-t13'),'accepted')
  now=21000
  expect(()=>scope.reserve(deepseek,'free-t13')).toThrow('matrix-reservation-refused')
  scope.finish(scope.reserve(deepseek,'free-baseline'),'quota')
  now=31000
  expect(()=>scope.reserve(glm,'free-complete')).toThrow('matrix-route-stopped')
  expect(()=>scope.reserve(qwen,'free-compare')).toThrow('matrix-route-stopped')
})
