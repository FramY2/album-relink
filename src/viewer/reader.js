// Serialized into index.html. Keep all runtime dependencies inside this function.
export function readAlbum() {
  const get = id => document.getElementById(id)
  const { lang, pages, photos, links } = JSON.parse(get('album').textContent)
  let en = lang !== 'it'
  const byId = new Map(photos.map(photo => [photo.id, photo]))
  const dialog = document.querySelector('dialog')
  const frame = get('frame')
  const regions = get('regions')
  const markers = get('markers')
  // Browsers may treat local files as separate origins and ignore download.
  get('hint').hidden = location.protocol !== 'file:'
  let index = 0
  let opener

  function zoom(actual) {
    frame.classList.toggle('actual', actual)
    get('zoom').textContent = actual ? (en ? 'Fit to screen' : 'Adatta allo schermo') : '100%'
    if (actual) {
      frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2
      frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2
    }
  }

  function open(asset, caption, trigger) {
    opener = trigger
    get('caption').textContent = caption || asset.name
    get('original').alt = caption || asset.name
    get('original').src = asset.path
    get('download').href = asset.path
    get('download').download = asset.name
    zoom(false)
    dialog.showModal()
  }

  get('close').onclick = () => dialog.close()
  dialog.onclose = () => {
    get('original').removeAttribute('src')
    opener.focus({ preventScroll: true })
  }
  get('zoom').onclick = get('original').onclick = () => zoom(!frame.classList.contains('actual'))
  get('page').onclick = event => open(pages[index], get('counter').textContent, event.currentTarget)

  function addRegion({ photoId, polygon, caption }) {
    const photo = byId.get(photoId)
    const shape = document.createElementNS(regions.namespaceURI, 'polygon')
    shape.setAttribute('points', polygon.map(point => point.join(',')).join(' '))
    shape.setAttribute('role', 'button')
    shape.setAttribute('tabindex', '0')
    shape.setAttribute('aria-haspopup', 'dialog')
    shape.setAttribute('aria-label', (en ? 'Open photo ' : 'Apri foto ') + (caption || photo.name))
    shape.onclick = () => open(photo, caption, shape)
    shape.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        open(photo, caption, shape)
      }
    }
    regions.append(shape)

    // Place a small hint inside the quad, towards its lower right corner.
    const corner = polygon.reduce((a, b) => a[0] + a[1] > b[0] + b[1] ? a : b)
    const position = axis => (corner[axis] * 64 + polygon.reduce((sum, p) => sum + p[axis] * 9, 0)) + '%'
    const marker = document.createElement('span')
    marker.style.left = position(0)
    marker.style.top = position(1)
    markers.append(marker)
  }

  function toggleLabel() {
    get('toggle').querySelector('span').textContent = markers.hidden
      ? (en ? 'Show markers' : 'Mostra indicatori')
      : (en ? 'Hide markers' : 'Nascondi indicatori')
  }
  get('toggle').onclick = () => {
    markers.hidden = !markers.hidden
    toggleLabel()
  }

  function showPage(number) {
    if (number < 0 || number >= pages.length) return
    const refocus = regions.contains(document.activeElement)
    index = number
    const page = pages[index]
    get('prev').disabled = index === 0
    get('next').disabled = index === pages.length - 1
    const label = (en ? 'Page ' : 'Pagina ') + (index + 1) + (en ? ' of ' : ' di ') + pages.length
    get('counter').textContent = label
    get('sheet').style.setProperty('--ratio', page.width / page.height)
    get('scan').alt = label + ' · ' + page.name
    get('scan').src = page.path
    markers.replaceChildren()
    regions.replaceChildren()
    links.filter(link => link.pageId === page.id).forEach(addRegion)
    get('toggle').hidden = !regions.childElementCount
    if (refocus) (regions.firstElementChild || get('page')).focus()
  }

  get('prev').onclick = () => showPage(index - 1)
  get('next').onclick = () => showPage(index + 1)
  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft') showPage(index - 1)
    if (event.key === 'ArrowRight') showPage(index + 1)
    if (event.key === 'Home') showPage(0)
    if (event.key === 'End') showPage(pages.length - 1)
  })
  function setLanguage(language) {
    en = language !== 'it'
    document.documentElement.lang = en ? 'en' : 'it'
    const label = (id, english, italian) => get(id).setAttribute('aria-label', en ? english : italian)
    label('language', 'Viewer language', 'Lingua del lettore')
    label('prev', 'Previous page', 'Pagina precedente')
    label('next', 'Next page', 'Pagina successiva')
    label('close', 'Close', 'Chiudi')
    document.querySelector('nav').setAttribute('aria-label', en ? 'Album pages' : 'Pagine dell’album')
    get('page').querySelector('span').textContent = en ? 'Enlarge page' : 'Ingrandisci pagina'
    get('download').querySelector('span').textContent = en ? 'Download original' : 'Scarica originale'
    get('hint').textContent = en ? 'If a new tab opens, use “Save image as…”' : 'Se si apre una nuova scheda, scegli “Salva immagine con nome…”'
    for (const button of get('language').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === document.documentElement.lang))
    }
    toggleLabel()
    showPage(index)
  }
  for (const button of get('language').querySelectorAll('button')) {
    button.onclick = () => setLanguage(button.dataset.lang)
  }
  setLanguage(lang)
}
