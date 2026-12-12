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
import { Profiles } from '../../apps/server/src/profiles.ts'
import { restrictNetwork } from '../network.ts'
import { openWorkspaceNavigation } from './navigation.ts'

test.beforeAll(() => restrictNetwork())
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })

test('OBS-002.2.1: empty saved profiles still offer Offline demo and Settings shortcut', async ({ page, context }) => {
  test.setTimeout(45000)
  page.setDefaultTimeout(8000)
  const dir = mkdtempSync(join(tmpdir(), 'tavern-qp-empty-'))
  const repo = new SqliteRepository(join(dir, 'empty.sqlite'), undefined, true)
  const host = await openLocal(repo, undefined, true, dir)
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  try {
    await context.route('**/*', r => (new URL(r.request().url()).origin === host.origin ? r.continue() : r.abort()))
    await context.routeWebSocket('**/*', ws => ws.close())

    await page.goto(host.link)
    const trigger = page.getByRole('button', { name: /Connection and model:/ })
    await expect(trigger).toBeVisible()
    await expect(trigger).toContainText('Offline demo')

    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Connection and model' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('No saved provider profiles yet. Add a connection and model ID in Settings.')).toBeVisible()
    await expect(dialog.getByRole('button', { name: /Offline demo/ })).toHaveAttribute('aria-pressed', 'true')

    await dialog.getByRole('button', { name: 'Manage in Settings', exact: true }).click()
    await expect(page.locator('.shell')).toHaveAttribute('data-mode', 'studio')
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await host.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('OBS-002.2.1: quick profile/model selection, continuity, authorization reset, guards, EN/PT-BR and mobile', async ({ page, context }) => {
  test.setTimeout(120000)
  page.setDefaultTimeout(9000)

  const dir = mkdtempSync(join(tmpdir(), 'tavern-qp-'))
  const evidenceDir = 'docs/coordination/reports/gemini/evidence/obs-002.2.1'
  mkdirSync(evidenceDir, { recursive: true })

  const repo = new SqliteRepository(join(dir, 'qp.sqlite'), undefined, true)
  const story = new Narrative(repo, Date.now)
  const branch = story.execute('synthetic', { op: 'create', key: 'qp-chat', title: 'Copper Ferry · Quick Picker' })
  story.execute('synthetic', { op: 'create', key: 'qp-other', title: 'Second Anchorage' })

  const frame = (content: string) =>
    'data: ' + JSON.stringify({ model: 'mock-chat', choices: [{ index: 0, delta: { content } }] }) + '\n\n'
  const end =
    'data: {"choices":[{"index":0,"finish_reason":"stop"}],"usage":{"prompt_tokens":80,"completion_tokens":32}}\n\ndata: [DONE]\n\n'

  const key = 'synthetic-' + randomUUID()
  const calls: ServerResponse[] = []
  let totalUpstreamCalls = 0
  let holdLiveStream = false
  const upstream = createServer(async (req, res) => {
    for await (const _ of req) { /* Drain synthetic request. */ }
    totalUpstreamCalls += 1
    if (holdLiveStream) {
      calls.push(res)
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.end(frame(`Synthetic reply ${totalUpstreamCalls} across the misty copper river quay.`) + end)
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  const addr = upstream.address()
  if (!addr || typeof addr === 'string') throw Error('Synthetic mock address unavailable')
  const base = 'http://127.0.0.1:' + addr.port + '/v1'

  const profiles = new Profiles(dir)
  profiles.save({
    ...defaults(randomUUID()),
    name: 'Atlas Harbor',
    base,
    auth: 'keyless',
    model: 'mock-chat',
    contextLimit: 8192
  })
  profiles.save({
    ...defaults(randomUUID()),
    name: 'Lantern Studio · Long Horizon Connection Name',
    base,
    auth: 'keyless',
    model: 'copper/horizon-70b-instruct-alpha',
    contextLimit: 8192
  })
  profiles.save({
    ...defaults(randomUUID()),
    name: 'Draft Incomplete',
    base,
    auth: 'keyless',
    model: '',
    contextLimit: 8192
  })

  const host = await openLocal(repo, new LoopbackGateway({ base, approvedPort: addr.port, syntheticKey: key, timeoutMs: 120000 }), true, dir)
  const errors: string[] = []
  const sensitiveRequests: string[] = []
  const externalRequests: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('request', req => {
    const url = new URL(req.url())
    if (url.origin !== host.origin) externalRequests.push(url.href)
    if (/^\/api\/(access\/(enable|authorize|approve)|live\/models|connections\/test)/.test(url.pathname)) {
      sensitiveRequests.push(url.pathname)
    }
  })

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const toolStrip = page.getByRole('navigation', { name: 'Tavern tools' })
  const trigger = () => page.getByRole('button', { name: /^(Connection and model|Conexão e modelo):/ })
  const input = page.getByRole('textbox', { name: 'Write a message…' })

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
    await openWorkspaceNavigation(page)
    await button('Copper Ferry · Quick Picker').click()
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Quick Picker')

    // Seed two demo turns + alternative so continuity (branch, alternative, scroll, draft) is verifiable.
    const longLine =
      'Cold mist gathers below the copper ferry pier while the river bell measures each lantern signal along the dark quay.'
    for (let i = 1; i <= 3; i++) {
      await input.fill(`Demo turn ${i}: ${longLine}`)
      await input.press('Enter')
      await expect(button('New alternative')).toBeVisible({ timeout: 15000 })
    }
    await button('New alternative').click()
    await expect(page.getByText('2 / 2')).toBeVisible({ timeout: 15000 })
    await button('Previous reply').click()
    await expect(page.getByText('1 / 2')).toBeVisible()

    // Scroll away from bottom and enter an unsent composer draft.
    const initialScroll = await page.locator('.feed').evaluate(el => {
      const target = Math.max(40, Math.floor((el.scrollHeight - el.clientHeight) * 0.35))
      el.scrollTop = target
      return el.scrollTop
    })
    await input.fill('Unsent lantern draft stays intact')
    const initialMessageCount = await page.locator('.tavernHeader .count').innerText()

    // Open picker from Tavern tool strip (desktop 1440x900).
    const callsBeforePicker = totalUpstreamCalls
    await expect(toolStrip.getByRole('button', { name: 'Demo', exact: true })).toBeVisible()
    await trigger().click()
    const dialog = page.getByRole('dialog', { name: 'Connection and model' })
    await expect(dialog).toBeVisible()

    // Ensure no base URL or secret metadata is exposed inside the picker dialog.
    const dialogText = await dialog.innerText()
    expect(dialogText).not.toContain('127.0.0.1')
    expect(dialogText).not.toContain(key)
    expect(dialogText).not.toContain('.dpapi')

    // Local case-insensitive search + empty search reset.
    const search = dialog.getByRole('searchbox', { name: 'Search profiles or models', exact: true })
    await expect(search).toBeFocused()
    await shot('01-picker-open-desktop-en.png')

    await search.fill('HORIZON')
    await expect(dialog.getByRole('button', { name: /Lantern Studio/ })).toBeVisible()
    await expect(dialog.getByRole('button', { name: /Atlas Harbor/ })).toHaveCount(0)

    await search.fill('no-matching-profile-xyz')
    await expect(dialog.getByText('No matching profiles or models.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Clear search', exact: true }).click()
    await expect(dialog.getByRole('button', { name: /Atlas Harbor/ })).toBeVisible()
    await expect(dialog.getByRole('button', { name: /Draft Incomplete/ })).toBeVisible()

    // Select Lantern Studio without navigating away; verify status stays Disconnected and chat state stays untouched.
    await dialog.getByRole('button', { name: /Lantern Studio/ }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.shell')).toHaveAttribute('data-mode', 'tavern')
    await expect(page.locator('header h1')).toHaveText('Copper Ferry · Quick Picker')
    await expect(toolStrip.getByRole('button', { name: 'Disconnected', exact: true })).toBeVisible()
    await expect(trigger()).toContainText('copper/horizon-70b-instruct-alpha')
    await expect(input).toHaveValue('Unsent lantern draft stays intact')
    await expect(page.getByText('1 / 2')).toBeVisible()
    await expect(page.locator('.tavernHeader .count')).toHaveText(initialMessageCount)
    const afterSelectScroll = await page.locator('.feed').evaluate(el => el.scrollTop)
    expect(Math.abs(afterSelectScroll - initialScroll)).toBeLessThanOrEqual(3)

    // Keyboard focus must restore to trigger on close, and zero live authorization/model calls occurred.
    await expect(trigger()).toBeFocused()
    expect(sensitiveRequests).toEqual([])
    expect(externalRequests).toEqual([])
    expect(totalUpstreamCalls).toBe(callsBeforePicker)
    expect(Object.values(repo.read().sessions)).toHaveLength(2)

    // Select missing-model profile and verify clear Missing model ID warning.
    await trigger().click()
    await dialog.getByRole('button', { name: /Draft Incomplete/ }).click()
    await expect(dialog).toHaveCount(0)
    await expect(trigger()).toContainText('No model ID')
    await expect(page.getByText('Save a model ID in API Connections to use this profile.')).toBeVisible()

    // Select Atlas Harbor, connect explicitly in Settings, return to Tavern, then switch profile -> must revoke authorization.
    await trigger().click()
    await dialog.getByRole('button', { name: /Atlas Harbor/ }).click()
    await expect(toolStrip.getByRole('button', { name: 'Disconnected', exact: true })).toBeVisible()

    await toolStrip.getByRole('button', { name: 'Disconnected', exact: true }).click()
    await expect(page.locator('.shell')).toHaveAttribute('data-mode', 'studio')
    await expect(button('Selected')).toBeDisabled()
    page.once('dialog', d => d.accept())
    await button('Connect').click()
    await expect(button('Disconnect')).toBeVisible()
    await button('Back to chat').click()

    await expect(toolStrip.getByRole('button', { name: 'Connected', exact: true })).toBeVisible()
    await expect(trigger()).toContainText('Atlas Harbor')
    await expect(trigger()).toContainText('mock-chat')
    await shot('02-selected-connected-desktop-en.png')

    // Switching from connected Atlas Harbor to Lantern Studio MUST revoke live authorization immediately.
    await trigger().click()
    await dialog.getByRole('button', { name: /Lantern Studio/ }).click()
    await expect(toolStrip.getByRole('button', { name: 'Disconnected', exact: true })).toBeVisible()

    // Switching back to Atlas Harbor must NOT restore authorization implicitly.
    await trigger().click()
    await dialog.getByRole('button', { name: /Atlas Harbor/ }).click()
    await expect(toolStrip.getByRole('button', { name: 'Disconnected', exact: true })).toBeVisible()

    // Simulate delayed failed selection: Escape must not dismiss mid-flight, error stays visible, existing selection safe.
    await page.route('**/api/connections/select', async route => {
      await new Promise(resolve => setTimeout(resolve, 250))
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'invalid-profile' })
      })
    }, { times: 1 })
    await trigger().click()
    await dialog.getByRole('button', { name: /Offline demo/ }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('alert')).toContainText('no longer available')
    await expect(trigger()).toContainText('Atlas Harbor')

    // Escape closes picker and restores focus to trigger.
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger()).toBeFocused()
    expect(totalUpstreamCalls).toBe(callsBeforePicker)

    // Verify trigger stays disabled while generation is in flight, then re-enables cleanly on completion.
    await toolStrip.getByRole('button', { name: 'Disconnected', exact: true }).click()
    page.once('dialog', d => d.accept())
    await button('Connect').click()
    await button('Back to chat').click()
    await expect(toolStrip.getByRole('button', { name: 'Connected', exact: true })).toBeVisible()

    holdLiveStream = true
    await input.fill('Test picker disabled during generation')
    await button('Send').click()
    await expect.poll(() => calls.length).toBe(1)
    const liveStream = calls[0]!
    liveStream.writeHead(200, { 'Content-Type': 'text/event-stream' })
    liveStream.write(frame('Mira keeps the beacon steady '))
    await expect(button('Stop')).toBeVisible()
    await expect(trigger()).toBeDisabled()

    liveStream.end(frame('across the harbor mouth.') + end)
    await expect(button('Stop')).toHaveCount(0)
    await expect(trigger()).toBeEnabled()

    // Switch to PT-BR and verify mobile 390x844 picker usability + screenshots.
    await trigger().click()
    await dialog.getByRole('button', { name: 'Manage in Settings', exact: true }).click()
    await button('Language').click()
    await page.getByLabel('Interface language', { exact: true }).selectOption('pt-BR')
    await button('Taverna').click()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(trigger()).toBeVisible()
    await shot('03-tavern-mobile-pt.png')

    await trigger().click()
    const ptDialog = page.getByRole('dialog', { name: 'Conexão e modelo' })
    await expect(ptDialog).toBeVisible()
    await expect(ptDialog.getByRole('button', { name: /Atlas Harbor/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(ptDialog.getByRole('button', { name: 'Gerenciar em Configurações', exact: true })).toBeVisible()
    await shot('04-picker-open-mobile-pt.png')

    await ptDialog.getByRole('button', { name: /Demonstração offline/ }).click()
    await expect(ptDialog).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Ferramentas da taverna' }).getByRole('button', { name: 'Demonstração', exact: true })).toBeVisible()
    await checkLayoutFit()

    expect(sensitiveRequests).toEqual([])
    expect(externalRequests).toEqual([])
    expect(errors).toEqual([])
  } finally {
    upstream.closeAllConnections?.()
    await new Promise<void>(resolve => upstream.close(() => resolve()))
    await host.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
