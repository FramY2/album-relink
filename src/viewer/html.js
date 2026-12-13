import { readAlbum } from './reader.js'
import { styles } from './styles.js'

const icon = path => `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"
  fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`

export function viewerHtml(album) {
  const en = album.lang !== 'it'
  const title = album.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  // Embed data directly so an extracted copy needs no server, CORS or fetch.
  const data = JSON.stringify(album).replaceAll('<', '\\u003c')
  return `<!doctype html>
<html lang="${album.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>${title}</title>
<style>${styles}</style>
</head>
<body>
<header>
  <h1>${title}</h1>
  <nav aria-label="${en ? 'Album pages' : 'Pagine dell’album'}">
    <button id="prev" aria-label="${en ? 'Previous page' : 'Pagina precedente'}">${icon('M15 5l-7 7 7 7')}</button>
    <span id="counter" aria-live="polite" aria-atomic="true"></span>
    <button id="next" aria-label="${en ? 'Next page' : 'Pagina successiva'}">${icon('M9 5l7 7-7 7')}</button>
  </nav>
</header>
<main>
  <div id="sheet">
    <img id="scan" alt="">
    <svg id="regions" viewBox="0 0 1 1" preserveAspectRatio="none"></svg>
    <div id="markers" aria-hidden="true"></div>
  </div>
</main>
<footer>
  <button id="toggle">${icon('M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')}<span></span></button>
  <button id="page">${icon('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')}<span>${en ? 'Enlarge page' : 'Ingrandisci pagina'}</span></button>
  <div id="language" role="group" aria-label="${en ? 'Viewer language' : 'Lingua del lettore'}">
    <button lang="en" data-lang="en" aria-label="EN · English" title="English" aria-pressed="${en}">EN</button>
    <button lang="it" data-lang="it" aria-label="IT · Italiano" title="Italiano" aria-pressed="${!en}">IT</button>
  </div>
</footer>
<dialog aria-labelledby="caption">
  <div class="top">
    <h2 id="caption"></h2>
    <button id="close" autofocus aria-label="${en ? 'Close' : 'Chiudi'}">${icon('M5 5l14 14M19 5L5 19')}</button>
  </div>
  <div id="frame"><img id="original" alt=""></div>
  <div class="tools">
    <button id="zoom">100%</button>
    <a id="download" download target="_blank" rel="noopener" aria-describedby="hint">${icon('M12 3v12M7 10l5 5 5-5M4 16v4h16v-4')}<span>${en ? 'Download original' : 'Scarica originale'}</span></a>
  </div>
  <p id="hint" hidden>${en ? 'If a new tab opens, use “Save image as…”' : 'Se si apre una nuova scheda, scegli “Salva immagine con nome…”'}</p>
</dialog>
<script id="album" type="application/json">${data}</script>
<script>(${readAlbum.toString()})()</script>
</body>
</html>`
}
