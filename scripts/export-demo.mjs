// Produce the example exactly as a user would, then read every link back from disk.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { root } from './bundle-util.mjs'

const output = path.join(root, 'dist')
const album = path.join(output, 'Viaggio-in-Italia')
const desktop = { width: 1440, height: 970 }
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true, viewport: desktop, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
  page.setDefaultTimeout(15000)

  const snapshot = async name => {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].filter(img => img.src).map(img => img.decode()))
    })
    await page.screenshot({ path: path.join(root, 'docs', name + '.png'), fullPage: true, animations: 'disabled' })
  }
  const download = async (selector, suffix) => {
    const event = page.waitForEvent('download')
    await page.locator(selector).click()
    const file = await event
    const dest = album + '.' + suffix + '.zip'
    await file.saveAs(dest)
    return unzipSync(new Uint8Array(await readFile(dest)))
  }
  await page.goto(pathToFileURL(path.join(output, 'Album-Relink.html')).href)
  await page.locator('.marker').first().waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  await snapshot('editor')
  await page.setViewportSize({ width: 390, height: 844 })
  await snapshot('editor-mobile')
  await page.setViewportSize(desktop)
  await page.locator('#bulk').click()
  await page.getByRole('button', { name: 'Confirm 8 suggestions' }).click()
  assert.equal(await page.locator('.choice').count(), 2)
  await page.locator('.choice').filter({ hasText: '02-amalfi.jpg' }).click()
  await page.getByRole('button', { name: 'Confirm match' }).click()
  assert.equal(await page.locator('#countLabel').textContent(), '9 of 9 confirmed')
  const project = await download('#save', 'project')
  assert.equal(JSON.parse(strFromU8(project['project.json'])).photos.length, 10)
  await page.locator('#export').click()
  assert.match(await page.locator('#modal').textContent(), /9 of 10 originals included/)
  const files = await download('#modal .primary', 'album')
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  assert.equal(manifest.lang, 'en')
  assert.equal(manifest.pages.length, 3)
  assert.equal(manifest.links.length, 9)
  assert.equal(manifest.photos.length, 9)
  assert.equal(new Set(manifest.links.map(link => link.photoId)).size, 9)
  assert.equal(Object.keys(files).length, 14)
  for (const [folder, images] of [['originals', manifest.photos], ['pages', manifest.pages]]) {
    for (const asset of images) {
      assert.match(asset.name, /^(?:\d\d-[a-z]+|pagina-\d\d)\.jpg$/)
      assert.deepEqual(Buffer.from(files[asset.path]), await readFile(path.join(root, 'examples', folder, asset.name)))
    }
  }
  for (const [name, data] of Object.entries(files)) {
    assert.match(name, /^(?:index\.html|manifest\.json|(?:pages|photos)\/\d{4}\.jpg)$/)
    const dest = path.join(album, name)
    await mkdir(path.dirname(dest), { recursive: true })
    await writeFile(dest, data)
  }

  await page.goto(pathToFileURL(path.join(album, 'index.html')).href)
  for (const [index, sheet] of manifest.pages.entries()) {
    if (index) await page.locator('#next').click()
    await page.locator('#scan').evaluate(img => img.decode())
    assert.equal(await page.locator('#counter').textContent(), 'Page ' + (index + 1) + ' of 3')
    assert.equal(await page.locator('#scan').getAttribute('src'), sheet.path)
    if (!index) await snapshot('album')
    const links = manifest.links.filter(l => l.pageId === sheet.id)
    assert.equal(links.length, 3)
    const regions = page.locator('#regions polygon')
    assert.equal(await regions.count(), 3)
    for (const [i, link] of links.entries()) {
      await regions.nth(i).click()
      const photo = manifest.photos.find(p => p.id === link.photoId)
      assert.equal(await page.locator('#original').getAttribute('src'), photo.path)
      assert.equal(await page.locator('#original').evaluate(async img => {
        await img.decode()
        return img.naturalWidth
      }), photo.width)
      assert.equal(await page.locator('#caption').textContent(), link.caption || photo.name)
      await page.keyboard.press('Escape')
      await page.locator('dialog').waitFor({ state: 'hidden' })
    }
  }
  await page.locator('[data-lang=it]').click()
  assert.equal(await page.locator('#counter').textContent(), 'Pagina 3 di 3')
  await page.locator('#regions polygon').first().click()
  assert.equal(await page.locator('#download').textContent(), 'Scarica originale')
  await page.keyboard.press('Escape')
  await page.locator('[data-lang=en]').click()
  assert.equal(await page.locator('#counter').textContent(), 'Page 3 of 3')
  assert.deepEqual(errors, [])
  console.log('Checked 3 pages, 9 interactive originals and 2 offline ZIPs. Screenshots saved in docs/.')
} finally {
  await browser.close()
}
