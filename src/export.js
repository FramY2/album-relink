import { strToU8, zipSync } from 'fflate'
import { tr } from './i18n.js'
import { viewerHtml } from './viewer/html.js'

const extensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp']
])

// Keep ordinary IDs stable. Some importers use an entire local path as an ID.
function publicIds(items, prefix, errorMessage) {
  const ids = new Map()
  const reserved = new Set(items.map(item => item.id))
  let serial = 0
  for (const { id } of items) {
    if (typeof id !== 'string' || !id || ids.has(id)) throw new Error(errorMessage)
    let value = id
    if (/[\\/]|^[a-z]:/i.test(id)) {
      do { value = prefix + '-' + ++serial } while (reserved.has(value))
    }
    ids.set(id, value)
  }
  return ids
}

function prepare({ title, pages, photos, links, lang }) {
  if (!pages.length) throw new Error(tr('An album needs at least one page.', 'L’album deve avere almeno una pagina.'))
  const confirmed = links.filter(link => link.status === 'confirmed')
  const used = new Set(confirmed.map(link => link.photoId))
  const originals = photos.filter(photo => used.has(photo.id))
  const pageIds = publicIds(pages, 'page', tr('A page ID is invalid or duplicated.', 'L’identificativo di una pagina non è valido o è ripetuto.'))
  const photoIds = publicIds(originals, 'photo', tr('A photo ID is invalid or duplicated.', 'L’identificativo di una foto non è valido o è ripetuto.'))
  const linkIds = publicIds(confirmed, 'link', tr('A link ID is invalid or duplicated.', 'L’identificativo di un collegamento non è valido o è ripetuto.'))
  const files = new Map()

  function assets(items, ids, folder) {
    return items.map(({ id, name, width, height, mime, bytes }, index) => {
      const extension = extensions.get(mime)
      if (!extension) throw new Error(tr('Unsupported image type. Use JPEG, PNG or WebP.', 'Formato non supportato. Usa JPEG, PNG o WebP.'))
      if (![width, height].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error(tr(
        'An image has invalid dimensions.', 'Le dimensioni di un’immagine non sono valide.'))
      const file = String(index + 1).padStart(4, '0') + '.' + extension
      const path = folder + '/' + file
      files.set(path, bytes)
      const basename = name.split(/[\\/]/).pop().replace(/^[a-z]:/i, '') || file
      return { id: ids.get(id), name: basename, path, width, height, mime }
    })
  }

  const manifest = {
    version: 1,
    title: title?.trim() || (lang === 'it' ? 'Album di famiglia' : 'Family album'),
    lang: lang === 'it' ? 'it' : 'en',
    pages: assets(pages, pageIds, 'pages'),
    photos: assets(originals, photoIds, 'photos'),
    links: confirmed.map(({ id, pageId, photoId, polygon, caption }) => {
      if (!pageIds.has(pageId) || !photoIds.has(photoId)) throw new Error(tr(
        'A confirmed link points to a missing page or photo.',
        'Un collegamento confermato indica una pagina o una foto assente.'))
      if (!Array.isArray(polygon) || polygon.length !== 4 || !polygon.every(point =>
        Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && n >= 0 && n <= 1)
      )) throw new Error(tr('The corners of a linked photo are invalid.', 'Gli angoli di una foto collegata non sono validi.'))
      const entry = {
        id: linkIds.get(id), pageId: pageIds.get(pageId), photoId: photoIds.get(photoId),
        polygon: polygon.map(([x, y]) => [x, y]), status: 'confirmed'
      }
      if (caption?.trim()) entry.caption = caption.trim()
      return entry
    })
  }
  return { manifest, files }
}

export function buildManifest(album) {
  return prepare(album).manifest
}

export function exportAlbum(album) {
  const { manifest, files } = prepare(album)
  const entries = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2) + '\n'),
    'index.html': strToU8(viewerHtml(manifest))
  }
  for (const [path, bytes] of files) {
    if (!(bytes instanceof Uint8Array) || !bytes.length) throw new Error(tr(
      `Missing image data for “${path}”.`, `Mancano i dati dell’immagine «${path}».`))
    entries[path] = [bytes, { level: 0 }]
  }
  return zipSync(entries)
}
