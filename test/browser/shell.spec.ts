import { expect, test } from '@playwright/test'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer, type ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { defaults } from '../../packages/contracts/src/index.ts'
import { SqliteRepository } from '../../packages/database/src/index.ts'
import { LoopbackGateway } from '../../packages/provider-gateway/src/index.ts'
import { openLocal } from '../../apps/server/src/http.ts'
import { Narrative } from '../../apps/server/src/index.ts'
import { PresetLibrary } from '../../apps/server/src/presets.ts'
import { Profiles } from '../../apps/server/src/profiles.ts'
import { closing, fullNexus, ompPreset, opening, prose } from '../fixtures/omp.ts'
import { restrictNetwork } from '../network.ts'

test.beforeAll(() => restrictNetwork())
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })

test('OBS-002.1 Application Shell: Tavern standard, Studio switch, continuity, drawers, EN/PT-BR and mobile', async ({ page, context }) => {
  test.setTimeout(90000)
  page.setDefaultTimeout(9000)

  const dir = mkdtempSync(join(tmpdir(), 'tavern-shell-'))
  const evidenceDir = 'docs/coordination/reports/gemini/evidence/obs-002.1'
  mkdirSync(evidenceDir, { recursive: true })

  const repo = new SqliteRepository(join(dir, 'shell.sqlite'), undefined, true)
  const story = new Narrative(repo, Date.now)
  const primaryBranch = story.execute('synthetic', { op: 'create', key: 'shell-primary', title: 'Copper Ferry · Tavern' })
  story.execute('synthetic', { op: 'create', key: 'shell-secondary', title: 'Moonlit Pier' })

  const library = new PresetLibrary(repo)
  const preset = ompPreset()
  library.save('Synthetic OMP', preset)
  library.bindSession(primaryBranch, primaryBranch, {
    preset: preset.preset,
    revision: preset.id,
    order: preset.orders[0]!.id,
    strategy: 'native'
  })

  const key = 'synthetic-' + randomUUID()
  const calls: ServerResponse[] = []
  const upstream = createServer(async (req, res) => {
    for await (const _ of req) { /* Drain synthetic request. */ }
    calls.push(res)
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  const addr = upstream.address()
  if (!addr || typeof addr === 'string') throw Error('Synthetic mock address unavailable')
  const base = 'http://127.0.0.1:' + addr.port + '/v1'

  new Profiles(dir).save({
    ...defaults(randomUUID()),
    name: 'Offline Shell Fixture',
    base,
    auth: 'keyless',
    model: 'mock-chat',
    contextLimit: 8192
  })

  const host = await openLocal(repo, new LoopbackGateway({ base, approvedPort: addr.port, syntheticKey: key }), true, dir)
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const routeLink = (name: string) => page.getByRole('link', { name, exact: true })
  const shell = page.locator('.shell')
  const nav = page.locator('#workspace-navigation')
  const details = page.locator('#workspace-details')
  const toolStrip = page.getByRole('navigation', { name: 'Tavern tools' })
  const input = page.getByRole('textbox', { name: 'Write a message…' })

  const frame = (content: string) =>
    'data: ' + JSON.stringify({ model: 'mock-chat', choices: [{ index: 0, delta: { content } }] }) + '\n\n'
  const end =
    'data: {"choices":[{"index":0,"finish_reason":"stop"}],"usage":{"prompt_tokens":90,"completion_tokens":45}}\n\ndata: [DONE]\n\n'

  const sendReply = async (prompt: string, reply: string, expectedCalls: number) => {
    await input.fill(prompt)
    await button('Send').click()
    await expect.poll(() => calls.length).toBe(expectedCalls)
    const res = calls.at(-1)!
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.end(frame(reply) + end)
    await expect(button('Stop')).toHaveCount(0)
  }

  const checkLayoutFit = async () => {
    const width = page.viewportSize()!.width
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main,.settings,.characterScroll,.feed')].every(
          el => el.scrollWidth <= el.clientWidth + 1
        )
      )
    ).toBe(true)
    expect(await page.evaluate(() => location.hash.includes('pair='))).toBe(false)
    await expect(page.locator('body')).not.toContainText('#pair=')
  }

  const shot = async (filename: string) => {
    await checkLayoutFit()
    await page.screenshot({ path: join(evidenceDir, filename), animations: 'disabled' })
  }

  try {
    await context.route('**/*', r => (new URL(r.request().url()).origin === host.origin ? r.continue() : r.abort()))
    await context.routeWebSocket('**/*', ws => ws.close())

    await page.goto(host.link)
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(nav).toBeHidden()
    await expect(details).toBeHidden()

    // Select primary chat via navigation drawer and connect offline fixture via Settings.
    await button('Open conversations').click()
    await expect(nav).toBeVisible()
    await expect(nav.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
    await nav.getByRole('button', { name: 'Copper Ferry · Tavern' }).click()
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Tavern')
    await expect(nav).toBeHidden()

    await toolStrip.getByRole('button', { name: 'Settings', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await button('Offline Shell Fixture').click()
    page.once('dialog', d => d.accept())
    await button('Connect').click()
    await expect(button('Disconnect')).toBeVisible()

    // Return to Tavern via ShellSwitch.
    await button('Tavern').click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Tavern')

    // Populate several synthetic turns (including OMP Nexus + an alternative) for scrollable continuity testing.
    const ompReply = [opening, prose, fullNexus, closing].join('\n\n')
    await sendReply('First lantern signal by the river steps.', ompReply, 1)
    await expect(page.locator('.ompNexus')).toBeVisible()

    const longProse =
      'Mira coils the tarred ferry rope twice around the brass bollard and listens to the reeds shivering along the western bank. ' +
      'Every timber on the landing creaks as the cold current turns toward the copper lighthouse.'
    await sendReply('Second turn checking the western bank.', longProse, 2)
    await sendReply('Third turn watching the ferry bell.', longProse, 3)
    await sendReply('Fourth turn preparing the crossing.', longProse, 4)

    await button('Regenerate').click()
    await expect.poll(() => calls.length).toBe(5)
    calls.at(-1)!.writeHead(200, { 'Content-Type': 'text/event-stream' })
    calls.at(-1)!.end(frame('Alternative reply by the foggy dock: Mira raises the copper storm lamp.') + end)
    await expect(page.getByText('2 / 2')).toBeVisible()

    // Reload at root to verify clean Tavern default state with populated conversation.
    await page.reload()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(nav).toBeHidden()
    await expect(details).toBeHidden()
    await expect(toolStrip).toBeVisible()
    await expect(page.getByText('2 / 2')).toBeVisible()
    await shot('01-tavern-desktop-en.png')

    // Desktop retractable left navigation drawer + Escape focus return + no duplicate New chat locator collision.
    await button('Open conversations').click()
    await expect(nav).toBeVisible()
    await expect(shell).toHaveAttribute('data-menu', 'true')
    await expect(nav.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
    await expect(button('New chat')).toBeVisible()
    await shot('02-tavern-nav-drawer-desktop-en.png')
    await page.keyboard.press('Escape')
    await expect(nav).toBeHidden()
    await expect(button('Open conversations')).toBeFocused()

    // Desktop retractable right details drawer + close button focus return.
    await toolStrip.getByRole('button', { name: 'Details', exact: true }).click()
    await expect(details).toBeVisible()
    await expect(shell).toHaveAttribute('data-details', 'true')
    await expect(details.getByRole('button', { name: 'Close session details', exact: true })).toBeFocused()
    await expect(details).toContainText('Copper Ferry · Tavern')
    await expect(details).toContainText('2 of 2')
    await shot('03-tavern-details-drawer-desktop-en.png')
    await details.getByRole('button', { name: 'Close session details', exact: true }).click()
    await expect(details).toBeHidden()
    await expect(toolStrip.getByRole('button', { name: 'Details', exact: true })).toBeFocused()

    // Route reachability via Studio & tool strip without creating new chats or turns.
    const initialCountText = await page.locator('.tavernHeader .count').innerText()
    const switchGroup = page.getByRole('group', { name: 'Workspace mode' })
    await switchGroup.getByRole('button', { name: 'Studio', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
    await expect(nav).toBeVisible()
    await expect(details).toBeVisible()

    for (const dest of ['Chronicles', 'Characters', 'Personas', 'Obsidian Engine', 'Settings'] as const) {
      await routeLink(dest).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await checkLayoutFit()
    }

    // Verify lastStudioRoute memory across Tavern <-> Studio transitions.
    await routeLink('Obsidian Engine').click()
    await expect(page.getByRole('heading', { name: 'Obsidian Engine', exact: true })).toBeVisible()
    await shot('04-studio-engine-desktop-en.png')
    await switchGroup.getByRole('button', { name: 'Tavern', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(page.locator('.tavernHeader .count')).toHaveText(initialCountText)
    await switchGroup.getByRole('button', { name: 'Studio', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Obsidian Engine', exact: true })).toBeVisible()
    await switchGroup.getByRole('button', { name: 'Tavern', exact: true }).click()

    // Verify Prompt Inspector remains reachable from Tavern.
    await button('Inspect prompt').click()
    await expect(page.getByRole('dialog', { name: 'Inspect prompt' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // Verify continuity: selected alternative (1 / 2), unsent draft text, and scrolled feed position survive Tavern -> Studio -> Tavern.
    await button('Previous reply').click()
    await expect(page.getByText('1 / 2')).toBeVisible()
    const scrolledTop = await page.locator('.feed').evaluate(el => {
      const target = Math.max(80, Math.floor((el.scrollHeight - el.clientHeight) * 0.4))
      el.scrollTop = target
      return el.scrollTop
    })
    expect(scrolledTop).toBeGreaterThan(50)
    await input.fill('Unsent draft preserved across Studio trip')

    await toolStrip.getByRole('button', { name: 'Chronicles', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await expect(page.getByRole('heading', { name: 'Chronicles', exact: true })).toBeVisible()
    await switchGroup.getByRole('button', { name: 'Tavern', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Tavern')
    await expect(page.getByText('1 / 2')).toBeVisible()
    await expect(input).toHaveValue('Unsent draft preserved across Studio trip')
    const restoredTop = await page.locator('.feed').evaluate(el => el.scrollTop)
    expect(Math.abs(restoredTop - scrolledTop)).toBeLessThanOrEqual(3)
    await expect(page.locator('.tavernHeader .count')).toHaveText(initialCountText)
    await shot('05-tavern-return-desktop-en.png')

    // Verify in-flight generation continues cleanly across Tavern -> Studio -> Tavern without abort or remount.
    await input.fill('Keep streaming while I visit Studio')
    await button('Send').click()
    await expect.poll(() => calls.length).toBe(6)
    const liveStream = calls.at(-1)!
    liveStream.writeHead(200, { 'Content-Type': 'text/event-stream' })
    liveStream.write(frame(opening + '\n\nMira lights the brass lamp '))
    await expect(page.locator('article[aria-busy="true"]')).toContainText('Mira lights the brass lamp')
    await expect(button('Stop')).toBeVisible()

    await switchGroup.getByRole('button', { name: 'Studio', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await expect(switchGroup.getByRole('button', { name: 'Tavern', exact: true })).toHaveAttribute(
      'title',
      'Return to active generation in Tavern'
    )
    await switchGroup.getByRole('button', { name: 'Tavern', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(button('Stop')).toBeVisible()
    await expect(page.locator('article[aria-busy="true"]')).toContainText('Mira lights the brass lamp')

    liveStream.end(frame('and guides the ferry across.\n\n' + fullNexus + '\n\n' + closing) + end)
    await expect(button('Stop')).toHaveCount(0)
    await expect(page.getByText('Mira lights the brass lamp and guides the ferry across.')).toBeVisible()

    // Focus mode keeps ShellSwitch usable while hiding tool strip & drawers.
    await button('Focus mode').click()
    await expect(toolStrip).toBeHidden()
    await expect(button('Exit focus mode')).toBeVisible()
    await switchGroup.getByRole('button', { name: 'Studio', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await switchGroup.getByRole('button', { name: 'Tavern', exact: true }).click()
    await button('Exit focus mode').click()
    await expect(toolStrip).toBeVisible()

    // Switch to PT-BR and verify mobile 390x844 layout, drawers, composer, and Studio switch.
    await toolStrip.getByRole('button', { name: 'Settings', exact: true }).click()
    await button('Language').click()
    await page.getByLabel('Interface language', { exact: true }).selectOption('pt-BR')
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
    await page.getByRole('button', { name: 'Taverna', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(nav).toBeHidden()
    await expect(details).toBeHidden()
    await expect(page.getByRole('navigation', { name: 'Ferramentas da taverna' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Escreva uma mensagem…' })).toBeVisible()
    await shot('06-tavern-mobile-pt.png')

    await button('Abrir conversas').click()
    await expect(nav).toBeVisible()
    await expect(nav.getByRole('button', { name: 'Fechar', exact: true })).toBeFocused()
    await shot('07-tavern-nav-drawer-mobile-pt.png')
    await page.keyboard.press('Escape')
    await expect(nav).toBeHidden()
    await expect(button('Abrir conversas')).toBeFocused()

    await button('Detalhes da sessão').click()
    await expect(details).toBeVisible()
    await expect(details).toContainText('Copper Ferry · Tavern')
    await page.keyboard.press('Escape')
    await expect(details).toBeHidden()

    await page.getByRole('button', { name: 'Estúdio', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'studio')
    await shot('08-studio-mobile-pt.png')

    await page.getByRole('button', { name: 'Taverna', exact: true }).click()
    await expect(shell).toHaveAttribute('data-mode', 'tavern')
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Tavern')
    await checkLayoutFit()

    expect(errors).toEqual([])
  } finally {
    upstream.closeAllConnections?.()
    await new Promise<void>(resolve => upstream.close(() => resolve()))
    await host.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
