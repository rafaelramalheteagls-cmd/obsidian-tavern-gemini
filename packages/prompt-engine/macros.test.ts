import {expect,test} from 'vitest'
import {macroRuntime} from './src/macros.ts'

test('evaluates flat declarations in the pinned per-template family order and preserves value bytes',()=>{
  const runtime=macroRuntime({user:'Lía',char:'Íona'})
  expect(runtime.expand('initial','{{getvar::route}} {{setvar:: route ::   cais :: A }}{{char}}').text).toBe('   cais :: A  Íona')
  expect(runtime.expand('later','{{setvar::route::}}/ {{getvar::route}}/{{getvar::never}} {{user}}').text).toBe('/ / Lía')
  expect(runtime.events.map(({module,type,effect})=>[module,type,effect])).toEqual([
    ['initial','setvar','initialize'],['initial','getvar','read'],['initial','char','substitute'],
    ['later','setvar','replace'],['later','getvar','read'],['later','getvar','undefined'],['later','user','substitute']
  ])
  expect(runtime.expand('numeric','{{setvar::signal::003}}{{getvar::signal}}').text).toBe('3')
  expect(runtime.expand('pure','{{setvar::route::Lía}}{{trim}}').text).toBe('')
  expect(runtime.expand('after','{{getvar::route}}').text).toBe('Lía')
  expect(JSON.stringify(runtime.events)).not.toMatch(/Lía|Íona|cais/)
})

test('trim removes only contiguous LF and CRLF from the materialized source boundary',()=>{
  const runtime=macroRuntime({user:'\nLía\n',char:'Iona'})
  expect(runtime.expand('text',' A \r\n\n{{trim}}\r\n\nB \n{{trim}}  \nC ').text).toBe(' A B   \nC ')
  expect(runtime.expand('value','{{setvar::left::A\r\n}}{{getvar::left}}{{trim}}\nB').text).toBe('AB')
  expect(runtime.expand('identity','A\n{{trim}}{{user}}\nB').text).toBe('A\nLía\n\nB')
  expect(runtime.expand('consecutive','A\n{{trim}}\n{{trim}}\nB').text).toBe('AB')
})

test('rejects malformed, nested and unknown forms before evaluating declarations',()=>{
  const runtime=macroRuntime()
  for(const [value,code] of [
    ['{{setvar::name::x}}{{unknown}}','unsupported-macro'],
    ['{{setvar::name::{{user}}}}','unsupported-macro-nesting'],
    ['{{setvar::name}}','malformed-macro'],
    ['{{getvar::bad::index}}','malformed-macro'],
    ['{{trim','malformed-macro'],
    ['}}','malformed-macro']
  ] as const)expect(()=>runtime.expand('bad',value)).toThrow(code)
  expect(runtime.events).toEqual([])
  expect(runtime.expand('read','{{getvar::name}}').text).toBe('')
})

test('never reinterprets substituted names and keeps parallel compilation environments separate',async()=>{
  const injected='Lía {{setvar::secret::changed}} {{trim}}'
  const results=await Promise.all(['Alpha','Beta'].map(async word=>{
    const runtime=macroRuntime({user:injected,char:'Iona'})
    runtime.expand('write','{{setvar::route::'+word+'}}')
    await Promise.resolve()
    return runtime.expand('read','{{user}} / {{getvar::route}} / {{getvar::secret}}').text
  }))
  expect(results).toEqual([injected+' / Alpha / ',injected+' / Beta / '])
  expect(macroRuntime().expand('read','{{getvar::route}}').text).toBe('')
})

test('bounds template bytes, steps, variables and amplified output independently',()=>{
  expect(()=>macroRuntime().expand('template','ç'.repeat(70000))).toThrow('macro-limit')
  expect(()=>macroRuntime().expand('steps','{{trim}}'.repeat(8193))).toThrow('macro-limit')
  expect(()=>macroRuntime().expand('variables',Array.from({length:257},(_,index)=>'{{setvar::v'+index+'::x}}').join(''))).toThrow('macro-limit')
  const amplification=macroRuntime()
  amplification.expand('write','{{setvar::word::'+'x'.repeat(3000)+'}}')
  expect(()=>amplification.expand('amplified','{{getvar::word}}'.repeat(100))).toThrow('macro-limit')
})
