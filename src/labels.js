import { getLanguage, tr } from './i18n.js'

// Only application-owned strings live here. Never use user text or a filename
// as a translation key. The static shell has an English fallback in index.html.
const labels = {
  family: ['Family album', 'Album di famiglia'],
  failed: ['Something went wrong. Please try again.', 'Operazione non riuscita. Riprova.'],
  close: ['Close', 'Chiudi'],
  cancel: ['Cancel', 'Annulla'],
  switchAlbum: ['Open another album?', 'Aprire un altro album?'],
  unsaved: ['You’ll lose your unsaved changes. You can save the project first from the menu at the top.', 'Le modifiche non salvate andranno perse. Puoi prima salvare il progetto dal menu in alto.'],
  continue: ['Continue', 'Continua'],
  saved: ['Project ready to download. Keep the ZIP to resume editing.', 'Progetto pronto per il download. Conserva lo ZIP per riprendere il lavoro.'],
  mapReady: ['Your map of confirmed matches is ready to download.', 'Mappa dei collegamenti confermati pronta per il download.'],
  viewerLanguage: ['Viewer language', 'Lingua del lettore'],
  chooseSheets: ['Choose and reorder pages for this copy. Your project keeps every page. Extract the ZIP and open index.html to view the album.', 'Scegli e ordina i fogli per questa copia. Il progetto conserva tutte le pagine. Estrai lo ZIP e apri index.html per sfogliare l’album.'],
  privacy: ['Each selected page will be visible in full, including any photos you excluded. Files retain their names and metadata, which may include GPS coordinates.', 'Ogni foglio selezionato sarà visibile per intero, anche dove hai escluso una foto. I file inclusi conservano nome e metadati, comprese eventuali coordinate GPS.'],
  downloadAlbum: ['Download album', 'Scarica album'],
  exported: ['Album exported. Extract the ZIP and open index.html.', 'Album esportato. Estrai lo ZIP e apri index.html.'],
  needPage: ['Choose at least one page to export.', 'Scegli almeno una pagina per esportare l’album.'],
  onePage: ['1 page', '1 pagina'],
  oneIncluded: ['original included', 'originale incluso'],
  manyIncluded: ['originals included', 'originali inclusi'],
  oneMatch: ['confirmed match', 'collegamento confermato'],
  manyMatches: ['confirmed matches', 'collegamenti confermati'],
  missingOne: ['unconfirmed suggestion will be left out.', 'proposta da verificare resterà fuori dai collegamenti.'],
  missingMany: ['unconfirmed suggestions will be left out.', 'proposte da verificare resteranno fuori dai collegamenti.'],
  exportViewer: ['Export a browsable album', 'Esporta un album da sfogliare'],
  back: ['Back', 'Indietro'],
  undone: ['Last change undone.', 'Ultima modifica annullata.'],
  confirmedNotice: ['Match confirmed.', 'Collegamento confermato.'],
  excludedNotice: ['Suggestion excluded.', 'Proposta esclusa.'],
  reviewDone: ['Review complete. You can export your album.', 'Revisione completata. Puoi esportare l’album.'],
  allConfirmed: ['All photos confirmed', 'Tutte le foto confermate'],
  drawHint: ['Draw a rectangle around the photo.', 'Trascina un rettangolo intorno alla foto.'],
  noneFiltered: ['No photos match this filter.', 'Nessuna foto in questo filtro.'],
  manual: ['Link manually', 'Collega a mano'],
  originalDownload: ['Download original', 'Scarica originale'],
  selectOriginal: ['Choose an original photo', 'Scegli una foto originale'],
  canReuse: ['You can link the same scan in more than one place.', 'Puoi collegare la stessa scansione in più punti.'],
  linkPhoto: ['Link a photo', 'Collega una foto'],
  manualHint: ['Draw a rectangle on the page, then choose the scan to open.', 'Disegna un rettangolo sulla pagina e scegli la scansione che vuoi aprire.'],
  reviewExcluded: ['Review excluded suggestions', 'Rivedi le proposte escluse'],
  prevPhoto: ['Previous photo', 'Foto precedente'],
  nextPhoto: ['Next photo', 'Foto successiva'],
  pageDetail: ['Detail from the page', 'Dettaglio della pagina'],
  onPage: ['On the page', 'Sulla pagina'],
  original: ['Original', 'Originale'],
  changeOriginal: ['Change original', 'Cambia originale'],
  duplicates: ['Several files match this print. Choose which one to keep.', 'Più file corrispondono alla stessa zona. Scegli quale conservare.'],
  caption: ['Caption', 'Didascalia'],
  captionHint: ['A place, date or memory…', 'Luogo, data o un ricordo…'],
  redraw: ['Redraw area', 'Ridisegna area'],
  redrawHint: ['Redraw the outline without changing the photo', 'Ridisegna il collegamento senza modificare la foto'],
  exclude: ['Exclude', 'Escludi'],
  recheck: ['Review again', 'Rimetti in revisione'],
  confirm: ['Confirm match', 'Conferma collegamento'],
  how: ['How does matching work?', 'Come funziona il confronto?'],
  manualHelp: ['You chose this photo manually. Confirm the match to include it in the album.', 'Hai scelto questa foto a mano. Il collegamento sarà incluso nell’album solo dopo la conferma.'],
  restore: ['Restore', 'Ripristina'],
  oneSuggestion: ['suggestion', 'proposta'],
  manySuggestions: ['suggestions', 'proposte'],
  chooseRemaining: ['Review the remaining alternatives.', 'Verifica le alternative rimaste.'],
  confirmedSuggestions: ['Suggestions confirmed.', 'Proposte confermate.'],
  reviewTitle: ['Review matches', 'Rivedi i collegamenti'],
  reviewIntro: ['You can confirm single matches together. When several scans match a print, choose one yourself. Select an excluded suggestion to restore it.', 'Puoi confermare in gruppo le proposte con un solo originale. I casi con più alternative richiedono una scelta. Seleziona un elemento escluso per ripristinarlo.'],
  albumTitle: ['Album title', 'Titolo dell’album'],
  addTitle: ['Enter a title.', 'Inserisci un titolo.'],
  rename: ['Rename album', 'Rinomina album'],
  saveTitle: ['Save title', 'Salva titolo'],
  larger: ['Draw a slightly larger rectangle.', 'Disegna un rettangolo un po’ più grande.'],
  preparing: ['Preparing images…', 'Preparazione delle immagini…'],
  cancelled: ['Cancelled. Your previous changes are intact.', 'Operazione annullata. Le modifiche precedenti sono conservate.'],
  comparing: ['Comparing image details…', 'Confronto dei dettagli delle immagini…'],
  matchingAgain: ['Matching photos again', 'Nuovo confronto'],
  foundOne: ['area found', 'area riconosciuta'],
  foundMany: ['areas found', 'aree riconosciute'],
  keepPrevious: ['. Previous confirmations are preserved.', '. Le conferme precedenti sono conservate.'],
  askRerun: ['Run matching again?', 'Ripetere il confronto?'],
  rerunDetails: ['Refresh the automatic suggestions. Your caption edits, manual choices, confirmations and exclusions will be preserved.', 'Aggiorna le proposte automatiche. Le didascalie modificate, le scelte manuali, le conferme e le esclusioni verranno conservate.'],
  rerun: ['Run matching again', 'Ripeti analisi'],
  nameAlbum: ['Give your album a title.', 'Dai un titolo all’album.'],
  finding: ['Finding original scans', 'Cerco gli originali'],
  opening: ['Opening images', 'Apro le immagini'],
  firstRegion: ['Draw a rectangle to link your first photo.', 'Disegna un riquadro per collegare la prima foto.'],
  needsReviewOne: ['suggestion to review', 'proposta da rivedere'],
  needsReviewMany: ['suggestions to review', 'proposte da rivedere'],
  noMatches: ['No reliable matches found. You can link photos manually.', 'Nessun abbinamento sicuro. Puoi collegare le foto a mano.'],
  pagesDrop: ['Album pages', 'Pagine dell’album'],
  pagesHint: ['Full pages, sorted by filename', 'Fogli interi, in ordine di nome'],
  photosDrop: ['Original photos', 'Foto originali'],
  photosHint: ['Individual scans, in any order', 'Le scansioni singole, anche in disordine'],
  limits: ['Select or drop files into both boxes. JPG, PNG and WebP, up to 32 MB per file and 200 MB total. Up to 16 pages, 80 originals and 400 comparisons.', 'Seleziona o trascina i file nei due riquadri. JPG, PNG e WebP, massimo 32 MB per file e 200 MB totali. Fino a 16 pagine, 80 originali e 400 confronti.'],
  local: ['Matching runs in your browser. Photos stay on your device.', 'Il confronto avviene nel browser. Nessuna foto viene inviata a un server.'],
  openZip: ['Open project ZIP', 'Apri progetto ZIP'],
  find: ['Find matches', 'Trova collegamenti'],
  create: ['Create an album', 'Crea un album'],
  openingProject: ['Opening project', 'Apro il progetto'],
  tooLarge: ['The project exceeds the 203 MB limit.', 'Il progetto supera il limite di 203 MB.'],
  dimensions: ['The images don’t match the dimensions saved in the project.', 'Le immagini e le dimensioni registrate nel progetto non corrispondono.'],
  restored: ['Project reopened with your saved changes.', 'Progetto riaperto con le modifiche salvate.'],
  adding: ['Adding images', 'Aggiungo le immagini'],
  added: ['Images added. Confirmed matches are preserved.', 'Immagini aggiunte. I collegamenti confermati sono conservati.'],
  helpNew: ['Choose New album. Add your full pages, then the individual scans. Pages are sorted by filename.', 'Con Nuovo album scegli prima le pagine complete, poi le scansioni singole. Le pagine sono ordinate per nome del file.'],
  helpCheck: ['Select a number to see its scan. Check the image and caption. A question mark means more than one file could match.', 'Seleziona un numero per vedere la foto corrispondente. Controlla l’immagine e la didascalia. Il punto interrogativo indica più file possibili.'],
  helpManual: ['Choose Link manually, draw a rectangle on a page and select a scan. Use the controls below the page to zoom in.', 'Con Collega a mano puoi tracciare un rettangolo sulla pagina e scegliere il file da aprire. Per ingrandire usa i controlli sotto la pagina.'],
  helpShare: ['Save project keeps every file and decision. With Export album you can choose and reorder the pages for a reading copy. Only confirmed originals on those pages are included.', 'Salva progetto conserva tutti i file e le decisioni. Con Esporta album puoi scegliere e riordinare i fogli della copia da sfogliare. Saranno inclusi solo gli originali confermati su quei fogli.'],
  sources: ['Sources for the example prints', 'Fonti delle stampe dell’esempio'],
  licenses: ['Software and licenses', 'Software e licenze'],
  howTo: ['How to use Album Relink', 'Come usare Album Relink'],
  helpLocal: ['Everything runs on this device. The browser does not save projects automatically. Save your project before closing to continue later.', 'Tutto avviene sul tuo dispositivo. Il browser non salva automaticamente i progetti. Per continuare in seguito, salva il progetto prima di chiudere.'],
  helpSample: ['These example pages were composed from nine Italian photochrom prints from around 1890–1900. The Library of Congress lists no known restrictions on reproduction. The opening suggestions were computed with the same matching engine used for your photos.', 'Le pagine dell’esempio sono composizioni dimostrative di nove fotocromie italiane del 1890–1900 circa. La Library of Congress non indica restrizioni note alla riproduzione. I risultati dell’esempio sono precalcolati con lo stesso motore usato per le tue foto.'],
  suggested: ['Needs review', 'Da verificare'],
  ambiguous: ['Multiple matches', 'Più corrispondenze'],
  confirmed: ['Confirmed', 'Confermato'],
  rejected: ['Excluded', 'Escluso']
}

export function t(key) {
  return tr(...labels[key])
}

export function bindShell(root) {
  const bindings = []
  for (const [data, attr] of [['data-it', null], ['data-it-aria-label', 'aria-label'], ['data-it-title', 'title']]) {
    for (const el of root.querySelectorAll('[' + data + ']')) {
      const en = attr ? el.getAttribute(attr) : el.textContent
      const it = el.getAttribute(data)
      bindings.push(() => {
        if (attr) el.setAttribute(attr, tr(en, it))
        else el.textContent = tr(en, it)
      })
    }
  }
  return () => {
    root.documentElement.lang = getLanguage()
    bindings.forEach(render => render())
    for (const id of ['new', 'addPages', 'addPhotos', 'export']) {
      const button = root.getElementById(id)
      button.setAttribute('aria-label', button.textContent.trim())
    }
    for (const button of root.querySelectorAll('[data-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === getLanguage()))
    }
  }
}
