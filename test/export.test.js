import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { chromium, firefox } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { buildManifest, exportAlbum } from '../src/export.js'
import { setLanguage } from '../src/i18n.js'

test('README links to the editor and kit for the package version', async () => {
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8')
  const release = 'https://github.com/FramY2/album-relink/releases/'
  const download = release + 'download/v' + version + '/'
  assert.equal(readme.match(/\[Download the offline editor\]\(([^)]+)\)/)?.[1], download + 'Album-Relink.html')
  assert.equal(readme.match(/\[Get the complete kit\]\(([^)]+)\)/)?.[1], download + 'Album-Relink-' + version + '.zip')
  assert.equal(readme.match(/\[Release notes and checksums\]\(([^)]+)\)/)?.[1], release + 'tag/v' + version)
})

const polygon = [[.1, .2], [.85, .1], [.8, .8], [.2, .9]]
const image = (id, name, mime) => ({
  id, name, width: 1600, height: 1200, mime, bytes: Uint8Array.of(0, 7, name.length, 255)
})

function fixture() {
  const first = image('C:\\private\\first', 'C:\\private\\pàgina 2.jpg', 'image/jpeg')
  const second = image('page-1', 'pàgina 1.png', 'image/png')
  const original = image('/private/id', '/private/estate.webp', 'image/webp')
  const link = { id: 'a', pageId: first.id, photoId: original.id, polygon, status: 'confirmed' }
  return {
    title: 'Viaggi & famiglia',
    pages: [first, second],
    photos: [image('unknown', 'unused.png', 'image/png'), original],
    links: [
      { ...link, caption: 'Estate <3' },
      { ...link, id: 'b', pageId: second.id, caption: '  ' },
      ...['suggested', 'ambiguous', 'rejected'].map(status => ({ ...link, id: status, status, photoId: 'unknown' }))
    ]
  }
}

test('ZIP preserves page order, repeated placements and unmodified linked originals only', () => {
  const album = fixture()
  const manifest = buildManifest(album)
  const entries = unzipSync(exportAlbum(album))
  assert.deepEqual(Object.keys(entries).sort(), [
    'index.html', 'manifest.json', 'pages/0001.jpg', 'pages/0002.png', 'photos/0001.webp'
  ])
  assert.deepEqual(JSON.parse(strFromU8(entries['manifest.json'])), manifest)
  assert.equal(manifest.lang, 'en')
  assert.deepEqual(manifest.pages.map(p => p.name), ['pàgina 2.jpg', 'pàgina 1.png'])
  assert.deepEqual(manifest.photos.map(p => p.name), ['estate.webp'])
  assert.deepEqual(manifest.links.map(link => link.id), ['a', 'b'])
  assert.equal(manifest.links[0].caption, 'Estate <3')
  assert.ok(!('caption' in manifest.links[1]))
  assert.equal(new Set(manifest.pages.map(p => p.id)).size, 2)
  for (const [i, link] of manifest.links.entries()) {
    assert.equal(link.pageId, manifest.pages[i].id)
    assert.equal(link.photoId, manifest.photos[0].id)
    assert.deepEqual(link.polygon, polygon)
    assert.deepEqual(entries[manifest.pages[i].path], album.pages[i].bytes)
  }
  assert.deepEqual(entries[manifest.photos[0].path], album.photos[1].bytes)
  for (const file of ['index.html', 'manifest.json']) {
    assert.doesNotMatch(strFromU8(entries[file]), /private|unused|unknown|rejected|ambiguous|suggested/)
  }
})

test('viewer language and fallback title follow the album independently of editor errors', t => {
  t.after(() => setLanguage('en'))
  const album = { ...fixture(), title: '  ' }
  function checkViewer(input, lang, title, download) {
    const zip = unzipSync(exportAlbum(input))
    const manifest = JSON.parse(strFromU8(zip['manifest.json']))
    const html = strFromU8(zip['index.html'])
    assert.equal(manifest.lang, lang)
    assert.equal(manifest.title, title)
    assert.ok(html.includes(`<html lang="${lang}">`))
    assert.ok(html.includes(`<title>${title}</title>`))
    assert.ok(html.includes('<span>' + download + '</span></a>'))
  }
  checkViewer({ ...album, lang: 'it' }, 'it', 'Album di famiglia', 'Scarica originale')
  assert.throws(() => exportAlbum({ ...album, lang: 'it', pages: [] }), /at least one page/)
  setLanguage('it')
  checkViewer(album, 'en', 'Family album', 'Download original')
  checkViewer({ ...album, lang: 'en' }, 'en', 'Family album', 'Download original')
  assert.throws(() => exportAlbum({ ...album, lang: 'en', pages: [] }), /almeno una pagina/)
})

test('unlinked pages work and invalid confirmations cannot silently lose photos', () => {
  const album = fixture()
  const unlinked = buildManifest({ ...album, links: [] })
  assert.deepEqual(unlinked.photos, [])
  assert.equal(unlinked.pages.length, 2)
  assert.throws(() => exportAlbum({ ...album, photos: [] }), /missing page or photo/)
  album.links[0].polygon = [[0, 1], [1, 0], [1, 1], [NaN, 0]]
  assert.throws(() => exportAlbum(album), /corners/)
})

const readers = process.platform === 'linux' || process.env.ALBUM_TEST_FIREFOX === '1' ? [chromium, firefox] : [chromium]
for (const engine of readers) {
  test(engine.name() + ' bundled export opens from file offline with accurate regions, zoom, keyboard and download',
    t => verifyReader(t, engine))
}

async function verifyReader(t, engine) {
  const folder = await mkdtemp(join(tmpdir(), 'album-relink-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const browser = await engine.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => {
    if (!request.url().startsWith('file:')) errors.push(request.url())
  })
  await page.context().setOffline(true)
  const { outputFiles } = await build({
    entryPoints: ['src/export.js'], bundle: true, globalName: 'Export', minify: true, write: false
  })
  await page.addScriptTag({ content: outputFiles[0].text })
  const title = 'Memories </title><script>throw 1</script>'
  const caption = 'Lake </script><script>throw 2</script> & summer'
  const data = await page.evaluate(({ title, caption, polygon }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1200
    canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height)
    const bytes = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]), c => c.charCodeAt(0))
    const image = { name: 'summer.png', width: 1600, height: 1200, mime: 'image/png', bytes }
    return Array.from(Export.exportAlbum({
      title, lang: 'en', pages: [{ ...image, id: 'p' }, { ...image, id: 'q' }],
      photos: [{ ...image, id: 's' }],
      links: [{ id: 'link', pageId: 'p', photoId: 's', polygon, caption, status: 'confirmed' }]
    }))
  }, { title, caption, polygon })
  const files = unzipSync(Uint8Array.from(data))
  for (const [path, bytes] of Object.entries(files)) {
    const target = join(folder, path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, bytes)
  }
  await page.goto(pathToFileURL(join(folder, 'index.html')).href)
  assert.equal(await page.title(), title)
  const hotspot = page.getByRole('button', { name: 'Open photo ' + caption })
  const scan = page.locator('#scan')
  const dialog = page.getByRole('dialog')
  await hotspot.press('Enter')
  await dialog.waitFor()
  assert.equal(await dialog.getByRole('heading').textContent(), caption)
  await page.locator('#original').evaluate(img => img.decode())
  await page.getByText('100%').click()
  assert.equal((await page.locator('#original').boundingBox()).width, 1600)
  const save = page.getByRole('link', { name: 'Download original' })
  assert.equal(await save.getAttribute('download'), 'summer.png')
  // Browsers differ on whether download is honored between local file URLs.
  const saved = Promise.race([
    page.context().waitForEvent('page', { timeout: 5000 }).then(tab => ({ tab })),
    page.waitForEvent('download').then(download => ({ download }))
  ])
  await save.click()
  const { tab, download } = await saved
  if (tab) {
    assert.equal(tab.url(), pathToFileURL(join(folder, 'photos/0001.png')).href)
    assert.deepEqual(await readFile(new URL(tab.url())), Buffer.from(files['photos/0001.png']))
    await tab.close()
  } else {
    assert.equal(download.suggestedFilename(), 'summer.png')
    assert.deepEqual(await readFile(await download.path()), Buffer.from(files['photos/0001.png']))
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement.tagName === 'polygon')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#counter').textContent(), 'Page 2 of 2')
  assert.equal(await hotspot.count(), 0)
  await page.locator('[data-lang=it]').click()
  assert.equal(await page.locator('#counter').textContent(), 'Pagina 2 di 2')
  assert.equal(await page.locator('html').getAttribute('lang'), 'it')
  await page.getByRole('button', { name: 'Pagina precedente' }).click()
  await page.getByRole('button', { name: 'Nascondi indicatori' }).click()
  await page.getByRole('button', { name: 'Apri foto ' + caption }).press('Enter')
  assert.equal(await page.locator('#caption').textContent(), caption)
  assert.equal(await page.locator('#download').textContent(), 'Scarica originale')
  await page.getByRole('button', { name: 'Chiudi' }).click()
  await page.locator('[data-lang=en]').click()
  assert.equal(await page.locator('#counter').textContent(), 'Page 1 of 2')
  assert.equal(await page.locator('#toggle').textContent(), 'Show markers')
  assert.ok(await page.locator('#markers').isHidden())
  assert.equal(await page.title(), title)
  await page.setViewportSize({ width: 375, height: 680 })
  await scan.evaluate(img => img.decode())
  const box = await scan.boundingBox()
  assert.ok(box.width > 330 && box.width <= 375)
  assert.ok(Math.abs(box.width / box.height - 4 / 3) < .001)
  // Outside the quad but inside its bounding rectangle, then directly inside.
  await page.mouse.click(box.x + box.width * .11, box.y + box.height * .88)
  assert.equal(await dialog.isVisible(), false)
  await page.mouse.click(box.x + box.width * .5, box.y + box.height * .5)
  await dialog.waitFor()
  await page.getByRole('button', { name: 'Close' }).click()
  assert.deepEqual(errors, [])
}
