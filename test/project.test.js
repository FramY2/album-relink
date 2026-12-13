import assert from 'node:assert/strict'
import test from 'node:test'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { saveProject, loadProject } from '../src/project.js'
import { exportAlbum } from '../src/export.js'
import { getLanguage, setLanguage } from '../src/i18n.js'

// Only signatures are needed here. The editor decodes pixels after loading.
function fixture() {
  const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 1)
  const jpg = Uint8Array.of(255, 216, 255, 2)
  const webp = strToU8('RIFF1234WEBP')
  const asset = (id, name, mime, bytes) => ({ id, name, mime, bytes, width: 900, height: 600 })
  const pages = [asset('p002', 'paġina.png', 'image/png', png), asset('p001', 'altra.jpg', 'image/jpeg', jpg)]
  const photos = [
    asset('f003', 'mare.jpg', 'image/jpeg', jpg),
    asset('f001', 'foto.webp', 'image/webp', webp),
    asset('f002', 'senza collegamento.png', 'image/png', png)
  ]
  const links = ['rejected', 'confirmed', 'suggested', 'ambiguous'].map((status, i) => ({
    id: 'm-' + i, status, pageId: pages[i % 2].id, photoId: 'f003',
    polygon: [[.1, .2], [.9, .1], [.8, .9], [0, .8]]
  }))
  links[1].caption = 'Perù, 1994\nCon papà'
  links[3].edited = true
  links[3].captionEdited = true
  links[3].candidates = [{ photoId: 'f003', score: 97, inliers: 62 }, { photoId: 'f001', score: 84.5, inliers: 17 }]
  return { title: 'Viaggi d’estate', lang: 'en', pages, photos, links }
}

function edited(change) {
  const files = unzipSync(saveProject(fixture()))
  const model = JSON.parse(strFromU8(files['project.json']))
  change(model, files)
  files['project.json'] = strToU8(JSON.stringify(model))
  return zipSync(files)
}

test('editable project restores all image bytes, order, choices and alternatives', async () => {
  const album = fixture()
  const bytes = saveProject(album)
  assert.ok(bytes instanceof Uint8Array)
  assert.deepEqual(Object.keys(unzipSync(bytes)).sort(), [
    'pages/0001.png', 'pages/0002.jpg', 'photos/0001.jpg', 'photos/0002.webp', 'photos/0003.png', 'project.json'
  ])
  assert.deepEqual(await loadProject(bytes), album)
  assert.deepEqual(await loadProject(edited(() => {})), album)
  const unreviewed = { ...album, lang: undefined, links: [] }
  assert.deepEqual(await loadProject(saveProject(unreviewed)), { ...unreviewed, lang: 'en' })
})

test('opening an Italian project preserves its language and content without switching the editor', async t => {
  const album = { ...fixture(), lang: 'it' }
  const saved = edited(m => { m.lang = 'it' })
  const restored = await loadProject(saved)
  assert.deepEqual(restored, album)
  assert.equal(getLanguage(), 'en')
  assert.deepEqual(await loadProject(saveProject(restored)), album)
  t.after(() => setLanguage('en'))
  setLanguage('it')
  assert.deepEqual(await loadProject(saveProject(fixture())), fixture())
  await assert.rejects(loadProject(exportAlbum(fixture())), /Progetto non valido.*progetto modificabile/)
  await assert.rejects(loadProject(Uint8Array.of(0, 1, 2)), /Impossibile leggere il progetto/)
})

test('only approved fields and basenames are saved, without mutating editor state', async () => {
  const album = fixture()
  album.pages[0].name = 'C:\\private\\paġina.png'
  album.photos[1].name = '/private/foto.webp'
  album.pages[1].url = 'blob:private'
  album.links[0].preview = 'private'
  album.links[3].candidates[1].other = 'private'
  const data = saveProject(album)
  assert.doesNotMatch(strFromU8(unzipSync(data)['project.json']), /private|blob:/)
  assert.deepEqual(await loadProject(data), fixture())
  assert.equal(album.pages[1].url, 'blob:private')
  assert.ok(album.photos[1].bytes)
})

test('rejects exported albums, broken ZIPs, non-project files and unsupported versions', async () => {
  await assert.rejects(loadProject(exportAlbum(fixture())), /Invalid project.*editable project/)
  await assert.rejects(loadProject(Uint8Array.of(0, 1, 2)), /ZIP/)
  await assert.rejects(loadProject(edited(m => { m.version = 2 })), /version/)
  await assert.rejects(loadProject(edited(m => { m.format = 'foreign' })), /format/)
  await assert.rejects(loadProject(edited(m => { m.lang = 'de' })), /language/)
  const files = unzipSync(saveProject(fixture()))
  files['project.json'] = strToU8('invalid')
  await assert.rejects(loadProject(zipSync(files)), /project.json/)
})

test('checks normalized asset paths, unique IDs, image types and every reference in both languages', async t => {
  t.after(() => setLanguage('en'))
  const cases = [
    [m => { m.pages[0].path = '../other.png' }, /image path/, /percorso/],
    [m => { m.photos[0].name = 'dir/other.jpg' }, /filename/, /nome/],
    [m => { m.pages[0].id = m.pages[1].id }, /ID/, /identificativo/],
    [m => { m.photos[0].id = m.photos[1].id }, /ID/, /identificativo/],
    [m => { m.links[0].id = m.links[1].id }, /ID/, /identificativo/],
    [m => { m.pages[0].width = 2 }, /dimensions/, /dimensioni/],
    [m => { m.photos[1].height = 9000000 }, /dimensions/, /dimensioni/],
    [m => { m.links[0].pageId = 'absent' }, /missing page/, /assente/],
    [m => { m.links[1].photoId = 'absent' }, /missing page/, /assente/],
    [m => { m.links[2].status = 'new' }, /status/, /stato/],
    [m => { m.links[3].candidates[0].photoId = 'missing' }, /alternative photo/, /alternativa/],
    [m => { m.links[3].candidates[0].score = 101 }, /score/, /punteggio/],
    [(_, files) => { files['photos/0001.jpg'] = files['photos/0002.webp'] }, /“mare\.jpg”.*wrong format/, /formato errato.*«mare\.jpg»/],
    [(_, files) => { files['other.jpg'] = files['photos/0001.jpg'] }, /editable project/, /progetto modificabile/]
  ]
  for (const [change, en, it] of cases) {
    const bytes = edited(change)
    setLanguage('en')
    await assert.rejects(loadProject(bytes), en)
    setLanguage('it')
    await assert.rejects(loadProject(bytes), it)
  }
})

test('rejects off-page, repeated, collinear, crossed and concave corners', async () => {
  for (const polygon of [
    [[0, 0], [1.01, 0], [1, 1], [0, 1]],
    [[0, 0], [1, 0], [1, 0], [0, 1]],
    [[0, 0], [.5, 0], [1, 0], [0, 1]],
    [[0, 0], [1, 1], [1, 0], [0, 1]],
    [[0, 0], [1, 0], [.1, .1], [0, 1]]
  ]) {
    await assert.rejects(loadProject(edited(m => { m.links[0].polygon = polygon })), /corners/)
  }
})

test('preflights declared expansion and image counts before reading project data', async () => {
  const files = unzipSync(saveProject(fixture()))
  files['project.json'] = new Uint8Array(2 * 1024 * 1024 + 1)
  await assert.rejects(loadProject(zipSync(files)), /2 MB/)
  files['project.json'] = strToU8('invalid')
  for (let i = 3; i <= 17; i++) files['pages/' + String(i).padStart(4, '0') + '.png'] = files['pages/0001.png']
  await assert.rejects(loadProject(zipSync(files)), /16 pages/)
  const album = fixture()
  album.pages = Array.from({ length: 10 }, (_, i) => ({ ...album.pages[0], id: 'p' + i }))
  album.photos = Array.from({ length: 41 }, (_, i) => ({ ...album.photos[0], id: 'f' + i }))
  assert.throws(() => saveProject(album), /400 comparisons/)
})

test('enforces image and total byte limits using the actual bytes', () => {
  const album = fixture()
  const bytes = new Uint8Array(32 * 1024 * 1024 + 1)
  bytes.set(album.photos[0].bytes)
  album.photos[0].bytes = bytes
  album.photos[0].size = 1
  assert.throws(() => saveProject(album), /32 MB/)
  const shared = bytes.subarray(0, -1)
  album.photos = Array.from({ length: 7 }, (_, i) => ({ ...album.photos[0], id: 'f' + i, bytes: shared }))
  assert.throws(() => saveProject(album), /200 MB/)
})
