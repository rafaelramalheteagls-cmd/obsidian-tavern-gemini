import {expect,test,type Locator} from '@playwright/test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {Completion,Gateway,ProviderEvent} from '../../packages/core/src/index.ts'
import {modelDefaults} from '../../packages/contracts/src/index.ts'
import {SqliteRepository} from '../../packages/database/src/index.ts'
import {Narrative} from '../../apps/server/src/index.ts'
import {ModelLibrary} from '../../apps/server/src/models.ts'
import {openLocal} from '../../apps/server/src/http.ts'
import {restrictNetwork} from '../network.ts'
import {openWorkspaceNavigation} from './navigation.ts'

test.beforeAll(()=>restrictNetwork())
test.use({viewport:{width:1920,height:1080},deviceScaleFactor:1})

test('configures pinned model revisions and inspects strict, history and unsupported budgets on desktop and mobile',async({page,context})=>{
  test.setTimeout(75000)
  const root=mkdtempSync(join(tmpdir(),'tavern-model-budgets-'))
  const repo=new SqliteRepository(join(root,'offline.sqlite'))
  const story=new Narrative(repo,()=>42),models=new ModelLibrary(root,story)
  const branch=story.execute('owner',{op:'create',key:'harbor-budget',title:'Harbor Watch'})
  const unsupported=story.execute('owner',{op:'create',key:'signal-budget',title:'Signal Tests'})
  const turn=(target:string,index:number)=>{
    const guard=story.view(target).guard
    const attempt=story.execute('owner',{op:'begin',guard,mode:'normal',key:target+'-turn-'+index,
      text:'Harbor log '+index+'. I sketch the lamps and check the weather. The west stair is wet. '.repeat(4)})
    story.finish('owner',attempt,'Mira points to the mooring and raises the night lamp. Watch the steps as the tide rises. '.repeat(5),'stop')
    story.execute('owner',{op:'accept',key:target+'-accept-'+index,attempt})
  }
  for(let i=1;i<=8;i++)turn(branch,i)
  turn(unsupported,1)
  const limited=models.save({id:'8e89cfc5-39c9-4ec3-bc6d-b678136d55a8',expected:null,
    fields:{...modelDefaults('Mistral'),name:'Leading instructions',model:'harbor-offline',scope:'offline',system:'leading-only'}})
  models.bind({branch:unsupported,configuration:story.view(unsupported).configuration!.id,model:{profile:{id:limited.id,revision:limited.revision}}})
  const calls:Completion[]=[]
  const gateway:Gateway={capabilities:{model:'harbor-offline',contextLimit:8192,maxOutput:1024,streaming:true,maxChoices:1},
    responseTokens:256,async discoverModels(){throw Error('unexpected-discovery')},
    async *generate(request):AsyncGenerator<ProviderEvent>{
      calls.push(request)
      yield {version:1,id:request.id,seq:1,type:'textDelta',choice:0,text:'Mira checks the copper tower and rings the bell.'}
      yield {version:1,id:request.id,seq:2,type:'usage',usage:{source:'provider',input:356,output:14,reasoning:2,total:370}}
      yield {version:1,id:request.id,seq:3,type:'choiceEnd',choice:0,reason:'stop'}
      yield {version:1,id:request.id,seq:4,type:'completed'}
    }}
  const host=await openLocal(repo,gateway,true,root)
  const outside:string[]=[]
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const dialog=page.getByRole('dialog')
  const nav=(route:string)=>page.getByRole('link',{name:route,exact:true})
  const align=async(locator:Locator)=>locator.evaluate(element=>element.scrollIntoView({block:'start'}))
  const shot=async(name:string,anchor?:Locator)=>{
    if(anchor)await align(anchor)
    expect(await page.evaluate(()=>location.hash.includes('pair=')||document.body.textContent?.includes('#pair='))).toBe(false)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await page.screenshot({path:'test-results/phase-3.6/'+name+'.png',animations:'disabled'})
  }
  const settings=async()=>{await openWorkspaceNavigation(page);await nav('Settings').click();await button('Model Profiles').click()}
  const openPrompt=async()=>{await button('Inspect prompt').click();await expect(dialog).toBeVisible()}
  const closePrompt=async()=>await dialog.getByRole('button',{name:'Close',exact:true}).click()
  try {
    await context.route('**/*',route=>{
      const origin=new URL(route.request().url()).origin
      if(origin===host.origin)return route.continue()
      outside.push(origin);return route.abort()
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    await page.goto(host.link)
    await openWorkspaceNavigation(page)
    await button('Harbor Watch').click()
    await settings()
    await expect(button('Leading instructions · r1')).toBeVisible()
    await button('New model profile').click()
    const editor=page.getByRole('form',{name:'Model profile editor'})
    await editor.getByLabel('Model profile name').fill('Harbor Reader')
    await editor.getByLabel('Exact model identifier').fill('harbor-offline')
    await editor.getByLabel('Family template').selectOption('GLM')
    await editor.getByLabel('Compatibility scope').selectOption('offline')
    await editor.getByLabel('Configured context capacity').fill('1024')
    await editor.getByLabel('Streaming supported').check()
    await button('Save model revision').click()
    await expect(button('Harbor Reader · r1')).toBeVisible()
    await shot('01-desktop-profile-library',page.locator('#settings-models'))
    await shot('02-desktop-model-editor',editor)
    await shot('03-desktop-capabilities',page.locator('#model-capabilities'))
    const select=page.getByLabel('Session model revision')
    await select.selectOption({label:'Harbor Reader · r1 · harbor-offline'})
    await button('Apply to current session').click()
    await expect(page.getByText('Session configuration saved.')).toBeVisible()
    await button('Back to chat').click()
    const message=page.getByRole('textbox',{name:'Write a message…'})
    await message.fill('Which bell marks the crossing?')
    await openPrompt()
    await expect(dialog.getByText('Compilation blocked',{exact:true})).toBeVisible()
    const ledger=dialog.getByText('Context budget ledger',{exact:false})
    await ledger.click()
    await expect(dialog.getByText('Budget exceeded. Mandatory content is protected.')).toBeVisible()
    await shot('04-desktop-strict-overflow',dialog.locator('.compileStatus'))
    await closePrompt()

    await settings()
    await page.getByLabel('Override session budget policy').check()
    const active=page.locator('.modelAssignment')
    await active.getByRole('combobox',{name:'Budget policy',exact:true}).selectOption('history-priority')
    await button('Apply to current session').click()
    await expect(page.getByText('Session configuration saved.')).toBeVisible()
    await button('Back to chat').click()
    await expect(page.getByRole('button',{name:/Context estimate/})).toBeVisible()
    await openPrompt()
    await expect(dialog.getByText('Complete compilation',{exact:true})).toBeVisible()
    await dialog.getByText('Effective model configuration',{exact:true}).click()
    await expect(dialog.getByText('Pinned model revision',{exact:false})).toBeVisible()
    await shot('05-desktop-effective-provenance',dialog.locator('.budgetDetails>details').first())
    await dialog.getByText('Effective model configuration',{exact:true}).click()
    await ledger.click()
    await shot('06-desktop-allocation-ledger',dialog.locator('.budgetDetails>details').nth(1))
    await dialog.getByText('Removed context',{exact:false}).click()
    await shot('07-desktop-history-reductions',dialog.locator('.budgetRemoved'))
    await closePrompt()
    await button('Send').click()
    await expect(page.getByText('Mira checks the copper tower and rings the bell.')).toBeVisible()
    expect(calls).toHaveLength(1)
    const frozen=repo.read().attempts[story.view(branch).history.at(-1)!.attempt!]!.modelPlan
    expect(frozen?.budget.removed.length).toBeGreaterThan(0)
    expect(calls[0]?.messages.at(-1)?.content).toBe('Which bell marks the crossing?')
    await openPrompt()
    await ledger.click()
    await expect(dialog.getByText('Provider-reported input / output / reasoning',{exact:false})).toContainText('356 / 14 / 2')
    await closePrompt()

    await openWorkspaceNavigation(page)
    await button('Signal Tests').click()
    await openPrompt()
    await expect(dialog.getByText('This profile only allows system instructions before dialogue.')).toBeVisible()
    await shot('08-desktop-incompatible-roles')
    await page.setViewportSize({width:390,height:844})
    await shot('09-mobile-incompatible-roles')
    await closePrompt()
    await page.locator('.navToggle').click()
    await page.getByLabel('Language',{exact:true}).selectOption('pt-BR')
    await nav('Configurações').click()
    await button('Perfis de modelo').click()
    await shot('10-mobile-pt-br-library',page.locator('#settings-models'))
    await button('Harbor Reader · r1').click()
    await shot('11-mobile-pt-br-editor',page.getByRole('form',{name:'Editor de perfil de modelo'}))
    await page.locator('.navToggle').click()
    await button('Harbor Watch').click()
    await button('Inspecionar prompt').click()
    await dialog.getByText('Detalhamento do orçamento de contexto',{exact:false}).click()
    await shot('12-mobile-pt-br-ledger',dialog.locator('.budgetDetails>details').nth(1))
    expect(outside).toEqual([])
    expect(calls).toHaveLength(1)
  }finally{
    await host.close()
    rmSync(root,{recursive:true,force:true})
  }
})
