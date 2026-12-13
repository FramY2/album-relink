import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync, strFromU8 } from 'fflate'

async function openEditor(t, blockStorage = false) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ offline: true, locale: 'it-IT', viewport: { width: 1180, height: 840 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  page.setDefaultTimeout(7500)
  if (blockStorage) await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Storage blocked', 'SecurityError') }
  }))
  await page.goto(new URL('../dist/Album-Relink.html', import.meta.url).href)
  await page.locator('.marker').first().waitFor()
  const click = name => page.getByRole('button', { name, exact: true }).click()
  const change = lang => page.locator('[data-lang=' + lang + ']').click()
  const language = () => page.locator('html').getAttribute('lang')
  const download = async name => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(name)])
    const path = await file.path()
    const files = unzipSync(new Uint8Array(await readFile(path)))
    return { path, name: file.suggestedFilename(), files }
  }
  return { page, click, errors, change, language, download }
}

test('English is the default even in an Italian browser. Switching preserves edits, choice, album and undo', async t => {
  const { page, errors, click, download, change, language } = await openEditor(t)
  const title = page.locator('#albumTitle')
  const caption = page.locator('#inspector textarea')
  assert.equal(await language(), 'en')
  assert.equal(await title.textContent(), 'Viaggio in Italia')
  assert.match(await caption.inputValue(), /Sorrento Peninsula/)
  const scan = await page.locator('#pageImage').getAttribute('src')
  await change('it')
  assert.equal(await language(), 'it')
  assert.equal(await page.locator('#new').innerText(), 'Nuovo album')
  assert.match(await caption.inputValue(), /penisola sorrentina/)
  await caption.fill('My original note · È qui!')
  await click('Conferma collegamento')
  await change('en')
  assert.equal(await page.locator('[data-lang=en]').getAttribute('aria-pressed'), 'true')
  assert.match(await caption.inputValue(), /pergola/)
  assert.equal(await page.locator('.choice').count(), 2)
  await click('Undo last change')
  assert.equal(await caption.inputValue(), 'My original note · È qui!')
  assert.equal(await page.locator('#pageImage').getAttribute('src'), scan)
  await page.locator('#title').click()
  await page.locator('#modal input').fill('Nuovo album')
  await click('Save title')
  await change('it')
  assert.equal(await title.textContent(), 'Nuovo album')
  assert.equal(await caption.inputValue(), 'My original note · È qui!')
  const saved = await download('Salva progetto modificabile')
  assert.match(saved.name, /\.progetto\.zip$/)
  await page.reload()
  await page.locator('.marker').first().waitFor()
  assert.equal(await language(), 'it')
  await change('en')
  await page.locator('#projectFile').setInputFiles(saved.path)
  await page.locator('#busy').waitFor({ state: 'hidden', timeout: 15000 })
  assert.equal(await language(), 'en')
  assert.equal(await title.textContent(), 'Nuovo album')
  assert.equal(await caption.inputValue(), 'My original note · È qui!')
  await click('Export album')
  assert.equal(await page.locator('#modal select').inputValue(), 'it')
  await page.locator('#modal select').selectOption('en')
  const reading = await download('Download album')
  assert.equal(JSON.parse(strFromU8(reading.files['manifest.json'])).lang, 'en')
  assert.equal(await language(), 'en')
  const again = await download('Save editable project')
  assert.match(again.name, /\.project\.zip$/)
  assert.deepEqual(errors, [])
})

test('both languages work when local preferences are blocked and validation follows the UI', async t => {
  const { page, click, errors, change } = await openEditor(t, true)
  await click('New album')
  await click('Find matches')
  assert.match(await page.locator('#modalError').textContent(), /at least one page/i)
  await page.keyboard.press('Escape')
  await change('it')
  await click('Nuovo album')
  await click('Trova collegamenti')
  assert.match(await page.locator('#modalError').textContent(), /almeno una pagina/)
  await page.keyboard.press('Escape')
  await page.locator('#draw').click()
  await change('en')
  assert.equal(await page.locator('#draw').textContent(), 'Cancel')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#draw').textContent(), 'Link manually')
  assert.deepEqual(errors, [])
})

test('keyboard focus survives page changes, marker selection, confirmation and help', async t => {
  const { page, errors } = await openEditor(t)
  const focused = selector => page.evaluate(s => document.activeElement.matches(s), selector)
  await page.locator('.page-option').nth(1).press('Enter')
  assert.ok(await focused('.page-option[aria-current=true]'))
  await page.locator('.marker').last().press('Enter')
  assert.ok(await focused('.marker.chosen'))
  await page.locator('#inspector .primary').press('Enter')
  assert.ok(await focused('#inspector .primary'))
  await page.locator('#more').press('Enter')
  await page.locator('[data-act=help]').press('Enter')
  await page.keyboard.press('Escape')
  await page.locator('#modal').waitFor({ state: 'hidden' })
  assert.ok(await focused('#more'))
  assert.deepEqual(errors, [])
})

test('the example title and language buttons fit across header breakpoints', async t => {
  const { page, change, errors } = await openEditor(t)
  for (const language of ['en', 'it']) {
    await change(language)
    for (const width of [320, 390, 760, 761, 768, 900, 901, 980, 981, 1024, 1151, 1440]) {
      await page.setViewportSize({ width, height: 850 })
      const state = await page.evaluate(() => {
        const title = document.getElementById('albumTitle')
        const langs = document.getElementById('language').getBoundingClientRect()
        return [title.scrollWidth - title.clientWidth, document.documentElement.scrollWidth - innerWidth,
          langs.left >= title.getBoundingClientRect().right && langs.right <= innerWidth]
      })
      assert.deepEqual(state, [0, 0, true], language + ' at ' + width)
    }
  }
  assert.deepEqual(errors, [])
})
