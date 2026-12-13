import { strToU8, unzipSync, zipSync } from 'fflate'
import { tr } from './i18n.js'
import { assertLimits, fileType, limits } from './media.js'

const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']])
const statuses = new Set(['suggested', 'confirmed', 'ambiguous', 'rejected'])
const metadataLimit = 2 * 1024 * 1024
const archiveLimit = limits.totalBytes + metadataLimit + 1024 * 1024
const metadataName = 'project.json'

class ProjectError extends Error {}

function check(condition, en, it) {
  if (!condition) throw new ProjectError(tr('Invalid project. ' + en, 'Progetto non valido. ' + it))
}

function text(value, maxLength) {
  return typeof value === 'string' && value.length <= maxLength
}

function uniqueId(id, ids) {
  check(text(id, 180) && id.trim() && id === id.trim() && !/[\\/:\x00-\x1f]/.test(id) && !ids.has(id),
    'An ID is missing, invalid or duplicated.', 'Un identificativo manca, non è valido o è ripetuto.')
  ids.add(id)
}

function validPolygon(points) {
  if (!Array.isArray(points) || points.length !== 4 || !points.every(point =>
    Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && n >= 0 && n <= 1)
  )) return false
  // Four strictly consistent turns rule out crossings, repeated or collinear corners.
  const turns = points.map(([x, y], i) => {
    const [x1, y1] = points[(i + 1) % 4]
    const [x2, y2] = points[(i + 2) % 4]
    return (x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)
  })
  return turns.every(n => n > 1e-10) || turns.every(n => n < -1e-10)
}

function readLinks(links, pageIds, photoIds) {
  check(Array.isArray(links) && links.length <= 4000, 'Check the list of links.', 'Controlla l’elenco dei collegamenti.')
  const ids = new Set()
  return links.map(item => {
    const { id, pageId, photoId, polygon, status, caption, candidates } = item ?? {}
    uniqueId(id, ids)
    check(pageIds.has(pageId) && photoIds.has(photoId),
      'A link points to a missing page or photo.', 'Un collegamento indica una pagina o una foto assente.')
    check(statuses.has(status), 'A link has an unknown status.', 'Lo stato di un collegamento è sconosciuto.')
    check(validPolygon(polygon), 'The four corners of a photo are invalid.', 'I quattro angoli di una foto non sono validi.')
    const link = { id, pageId, photoId, polygon, status }
    for (const flag of ['edited','captionEdited']) {
      if (item[flag] !== undefined) {
        check(typeof item[flag] === 'boolean', 'The edit status is invalid.', 'Stato delle modifiche non valido.')
        link[flag]=item[flag]
      }
    }
    if (caption !== undefined) {
      check(text(caption, 8192),
        'A caption is invalid or exceeds 8192 characters.', 'Una didascalia non è valida o supera 8192 caratteri.')
      link.caption = caption
    }
    if (candidates !== undefined) {
      check(Array.isArray(candidates) && candidates.length <= photoIds.size,
        'The list of alternative photos is invalid.', 'La lista delle alternative non è valida.')
      const seen = new Set()
      link.candidates = candidates.map(candidate => {
        const { photoId, score, inliers } = candidate ?? {}
        check(photoIds.has(photoId) && !seen.has(photoId),
          'An alternative photo is missing or duplicated.', 'Una foto alternativa manca o è ripetuta.')
        seen.add(photoId)
        check(Number.isFinite(score) && score >= 0 && score <= 100 && Number.isSafeInteger(inliers) && inliers >= 0,
          'An alternative photo has an invalid score.', 'Il punteggio di una foto alternativa non è valido.')
        return { photoId, score, inliers }
      })
    }
    return link
  })
}

function pathFor(folder, index, mime) {
  return folder + '/' + String(index + 1).padStart(4, '0') + '.' + extensions.get(mime)
}

// Only the listed fields travel between the editor and disk. Browser URLs,
// previews and UI state never enter the saved JSON or the restored model.
function normalize(input, files) {
  const { title, pages, photos, links, lang } = input
  check(text(title, 1024) && (lang === 'it' || lang === 'en'),
    'Check the album title and language.', 'Controlla il titolo e la lingua dell’album.')
  check(Array.isArray(pages) && Array.isArray(photos), 'The image list is missing.', 'Manca l’elenco delle immagini.')
  if (files) check(Object.keys(files).length === 1 + pages.length + photos.length,
    'The number of images does not match the project.', 'Il numero di immagini non corrisponde al progetto.')
  const pageIds = new Set()
  const photoIds = new Set()
  function assets(items, folder, ids) {
    return items.map((item, index) => {
      const { id, name, mime, width, height } = item ?? {}
      uniqueId(id, ids)
      const basename = typeof name === 'string' && name.split(/[\\/]/).at(-1).replace(/^[a-z]:/i, '')
      check(text(basename, 255) && basename.trim() && !/[\x00-\x1f]/.test(basename) && (!files || basename === name),
        'An image filename is invalid.', 'Il nome di un’immagine non è valido.')
      check(Number.isSafeInteger(width) && Number.isSafeInteger(height) && Math.min(width, height) >= 40 &&
        width * height <= limits.pixels,
        'An image has invalid dimensions.', 'Le dimensioni di un’immagine non sono valide.')
      check(extensions.has(mime), 'Use JPEG, PNG or WebP images.', 'Usa immagini JPEG, PNG o WebP.')
      const path = pathFor(folder, index, mime)
      check(!files || item.path === path, 'An image path is invalid.', 'Il percorso di un’immagine non è valido.')
      const bytes = files ? files[path] : item.bytes
      check(bytes instanceof Uint8Array && fileType(bytes) === mime,
        `“${basename}” is missing or in the wrong format.`, `File mancante o formato errato per «${basename}».`)
      return { id, name: basename, width, height, mime, bytes }
    })
  }
  const cleanPages = assets(pages, 'pages', pageIds)
  const cleanPhotos = assets(photos, 'photos', photoIds)
  assertLimits(cleanPages, cleanPhotos)
  return { title, lang, pages: cleanPages, photos: cleanPhotos, links: readLinks(links, pageIds, photoIds) }
}

export function saveProject({ title, pages, photos, links, lang = 'en' }) {
  const clean = normalize({ title, pages, photos, links, lang })
  const files = {}
  for (const folder of ['pages', 'photos']) {
    clean[folder] = clean[folder].map(({ bytes, ...asset }, index) => {
      const path = pathFor(folder, index, asset.mime)
      files[path] = bytes
      return { ...asset, path }
    })
  }
  const json = strToU8(JSON.stringify({ format: 'album-relink', version: 1, ...clean }))
  check(json.length <= metadataLimit,
    'The project text and links exceed 2 MB.', 'Il testo e i collegamenti del progetto superano 2 MB.')
  files[metadataName] = json
  return zipSync(files, { level: 0 })
}

// The first pass reads the whole directory without extracting even one file.
// Validate the declared expansion, including stored entries, before allocation.
function unpack(bytes) {
  check(bytes instanceof Uint8Array && bytes.length > 0 && bytes.length <= archiveLimit,
    'Choose a project ZIP of up to 203 MB.', 'Scegli un archivio di progetto di massimo 203 MB.')
  const entries = new Map()
  const pages = []
  const photos = []
  function extract(filter) {
    try { return unzipSync(bytes, { filter }) }
    catch (error) {
      if (error instanceof ProjectError) throw error
      throw new Error(tr(
        'Could not read the project. Make sure the file is a complete ZIP archive.',
        'Impossibile leggere il progetto. Controlla che l’archivio sia completo e in formato ZIP.'), { cause: error })
    }
  }
  extract(({ name, compression, size, originalSize }) => {
    check(!entries.has(name) && entries.size < 1 + limits.pages + limits.photos,
      'The archive contains too many files or duplicate filenames.', 'Troppi file o nomi ripetuti.')
    check(Number.isSafeInteger(originalSize) && originalSize > 0 && Number.isSafeInteger(size) && size > 0 &&
      ((compression === 0 && size === originalSize) || compression === 8),
      'A file has an invalid compression method or size.', 'Compressione o dimensione non valida.')
    if (name === metadataName) {
      check(originalSize <= metadataLimit, 'The project.json file exceeds 2 MB.', 'Il file del progetto supera 2 MB.')
    } else {
      check(/^(pages|photos)\/[0-9]{4}\.(jpg|png|webp)$/.test(name),
        'Open an editable project saved in Album Relink. A reading copy cannot be edited.',
        'Apri un progetto modificabile salvato da Album Relink. La copia da sfogliare non è modificabile.')
      const group = name.startsWith('pages/') ? pages : photos
      group.push({ size: originalSize })
    }
    entries.set(name, originalSize)
    return false
  })
  check(entries.has(metadataName), 'The project.json file is missing.', 'Manca il file project.json.')
  assertLimits(pages, photos)
  const files = extract()
  for (const [name, size] of entries) check(files[name]?.length === size, 'The archive is incomplete.', 'L’archivio è incompleto.')
  return files
}

export async function loadProject(zipBytes) {
  const files = unpack(zipBytes)
  let input
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(files[metadataName]))
  } catch (error) {
    throw new Error(tr(
      'Could not read project.json. The file is damaged or incomplete.',
      'Impossibile leggere project.json. Il file è danneggiato o incompleto.'), { cause: error })
  }
  check(input?.format === 'album-relink' && input.version === 1,
    'Unsupported project format or version.', 'Formato o versione del progetto non supportati.')
  return normalize(input, files)
}
