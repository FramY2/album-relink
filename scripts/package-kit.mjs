// Package the offline editor and the same finished example that was exercised in
// Chromium. The editable project stays zipped, the reader is ready to open.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import assert from 'node:assert/strict'
import { load, root } from './bundle-util.mjs'

const { version } = JSON.parse(await load('package.json'))
const dir = path.join(root, 'dist')
const read = async file => new Uint8Array(await readFile(path.join(dir, file)))
const example = 'Viaggio-in-Italia'
const viewer = unzipSync(await read(example + '.album.zip'))
const project = await read(example + '.project.zip')
const data = JSON.parse(strFromU8(viewer['manifest.json']))
assert.equal(data.lang, 'en')
assert.equal(data.photos.length, 9)
assert.equal(data.links.length, 9)
const editable = JSON.parse(strFromU8(unzipSync(project)['project.json']))
assert.equal(editable.lang, 'en')
assert.equal(editable.photos.length, 10)
const plainText = s => strToU8('\ufeff' + s.replace(/\r?\n/g, '\r\n').replace(/^#+ /gm, '')
  .replaceAll('**', '').replaceAll(String.fromCharCode(96), ''))
const quickStart = [
  'ALBUM RELINK  ' + version,
  '',
  'Extract this folder before you begin. No installation or internet connection is needed.',
  '',
  '1. Browse the finished example',
  'Open Viaggio-in-Italia/index.html. Click Capri to open the full scan. Press Escape to return to the page. Use the arrow keys to turn pages.',
  '',
  '2. Try the editor',
  'Open Album-Relink.html in Chrome or Firefox. English is the default. Choose IT for Italian or EN to switch back. The viewer has its own language buttons.',
  '',
  'Select Review all and check the suggested originals. Confirm the eight single suggestions. Pick 02-amalfi.jpg for the duplicate and choose Confirm match. Export album lets you select and reorder pages.',
  '',
  '3. Start your own project',
  'Choose New album, add full pages and individual scans, then select Find matches. Save project before closing the editor. There is no autosave.',
  '',
  '4. Resume the example',
  'Use More actions > Open project and select Viaggio-in-Italia.project.zip without extracting it. All nine matches are already confirmed in this copy.',
  '',
  'Before sharing',
  'Keep the project ZIP private. It contains every original. Share only the exported album after reviewing the selected pages, filenames, captions and embedded image metadata such as GPS coordinates. A page is always included in full, even where an individual link has been excluded.',
  '',
  'See CREDITS.txt for the historical prints. The sample pages were composed for this demo from those same scans.',
  'La guida in italiano si trova in LEGGIMI.txt.'
].join('\n')
const photos = JSON.parse(await load('examples/credits.json'))
const credits = ['Library of Congress, Prints & Photographs Division',
  'https://www.loc.gov/rr/print/res/244_phot.html', '',
  ...photos.flatMap(c => [c.title, c.labelEn, c.label, c.credit, c.rights, c.source, ''])].join('\n')
const files = {
  'Album-Relink.html': await read('Album-Relink.html'),
  [example + '.project.zip']: project,
  'START-HERE.txt': plainText(quickStart),
  'LEGGIMI.txt': plainText('Estrai la cartella completa. Per sfogliare l’esempio apri Viaggio-in-Italia/index.html. Per modificarlo apri Viaggio-in-Italia.project.zip dall’editor.\n\n' + await load('docs/guida-italiana.md')),
  'CREDITS.txt': plainText(credits),
  'LICENSE.txt': strToU8(await load('LICENSE'))
}
for (const [file, bytes] of Object.entries(viewer)) {
  assert.match(file, /^(?:index\.html|manifest\.json|(?:pages|photos)\/\d{4}\.jpg)$/)
  assert.deepEqual(bytes, await read(example + '/' + file))
  files[example + '/' + file] = bytes
}
const prefix = 'Album Relink/'
const kit = 'Album-Relink-' + version + '.zip'
const entries = Object.entries(files).map(([name, bytes]) =>
  [prefix + name, [bytes, { level: /\.(?:zip|jpg)$/.test(name) ? 0 : 7 }]])
await writeFile(path.join(dir, kit), zipSync(Object.fromEntries(entries)))
const packaged = unzipSync(await read(kit))
assert.equal(Object.keys(packaged).length, Object.keys(files).length)
for (const [name, bytes] of Object.entries(files)) assert.deepEqual(packaged[prefix + name], bytes)
console.log('Verified', Object.keys(packaged).length, 'entries in', kit)
