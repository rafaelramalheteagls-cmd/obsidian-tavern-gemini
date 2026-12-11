import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {decodeObsidianPreset} from '../../packages/compatibility/src/index.ts'
import {ompPreset} from './omp.ts'

const referenceHash='4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3'
export function reviewOmpPreset(){
  const path=process.env.TAVERN_ENGINE_REFERENCE
  if(!path)return {preset:ompPreset(),actual:false}
  const bytes=readFileSync(path)
  const digest=createHash('sha256').update(bytes).digest('hex')
  if(digest!==referenceHash)throw Error('Unexpected Obsidian reference SHA-256')
  const source=decodeObsidianPreset(bytes,{preset:'omp-reference',revision:'omp-reference-v1',sha256:digest})
  const enabled=['obs-W-both','obs-T12']
  const preset={...source,orders:source.orders.map(order=>({...order,entries:order.entries.map(entry=>
    /^obs-[TD]\d{2}$/.test(entry.module)||enabled.includes(entry.module)?{...entry,enabled:true}:entry)}))}
  return {preset,actual:true}
}
