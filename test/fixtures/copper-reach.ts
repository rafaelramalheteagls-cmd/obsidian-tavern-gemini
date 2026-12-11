import {closing,footerRecords,opening} from './omp.ts'

export const copperPrompt='I approach Mira and examine the blue lantern. "What does this lantern mean? When does the last ferry leave?"'
export const copperNarrative='Mira shields the blue lantern from the rain. “It marks the east landing after dusk. The ferry leaves on the third bell.”'
export const copperNexus=['<obs_nexus>',footerRecords[0],footerRecords[1],footerRecords[11],'</obs_nexus>'].join('\n')
export const copperReply=[opening,copperNarrative,copperNexus,closing].join('\n\n')
export const copperResponses=[
  {tag:'valid',visible:copperReply,finish:'stop'},
  {tag:'absent',visible:[opening,copperNarrative,closing].join('\n\n'),finish:'stop'},
  {tag:'length',visible:copperReply.split('</obs_nexus>')[0]!,finish:'length'},
  {tag:'malformed',visible:copperReply.replace('</obs_nexus>','</obs_broken>'),finish:'stop'},
  {tag:'http-422',visible:'',finish:null}
] as const
