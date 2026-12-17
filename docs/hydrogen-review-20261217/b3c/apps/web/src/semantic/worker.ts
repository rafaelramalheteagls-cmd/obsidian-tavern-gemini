import {project} from './parse.ts'

self.onmessage=({data}:MessageEvent<string>)=>self.postMessage(project(data))
