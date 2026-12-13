import { getLanguage, setLanguage, tr } from './i18n.js'
import { bindShell, t } from './labels.js'
import { icon } from './icons.js'
import { accepts, assertLimits, compareImages, dispose, fromBase64, makeAsset, readGroup } from './media.js'
import { buildManifest, exportAlbum } from './export.js'
import { loadProject, saveProject } from './project.js'
import { bounds, fileStem, linkID, mergeRegions, nameOf, readingCopy, rect, summary } from './model.js'
import { getWorkerURL } from './worker-url.js'

const $ = id=> document.getElementById(id)
const node = (tag,text,cls) => {
  const item=document.createElement(tag)
  if (text!==undefined) item.textContent=text
  if (cls) item.className=cls
  return item
}
const stack=(...items)=>{ const el=node('div',undefined,'modal-content');el.append(...items);return el }
function btn(text, action, glyph, cls='') {
  const b=node('button',undefined,cls)
  b.type='button'
  if (glyph) b.append(icon(glyph))
  if (text) b.append(text)
  b.onclick=action
  return b
}
function tool(label,action,glyph){
  const b=btn('',action,glyph,'ghost')
  b.title=label
  b.setAttribute('aria-label',label)
  return b
}
function image(asset,alt=''){
  const img=node('img')
  img.src=asset.url
  img.alt=alt
  img.draggable=false
  return img
}
const plural=(n,one,many)=>n+' '+(n===1?one:many)
const sample=JSON.parse($('data').textContent)
const pageName=n=>tr('Page ','Pagina ')+n
const reviewed=(n,total)=>tr(n+' of '+total+' confirmed',n+' di '+total+' confermati')
const state={
  album:null, share:null, index:0, selected:null, demo:false, zoom:1, history:[], dirty:false,
  drawing:false, pending:null, replacement:false, controller:null, activePoint:null
}
const album=()=>state.album
const page=()=>album().pages[state.index]
const photo=id=>album().photos.find(item=>item.id===id)
const selected=()=>album().links.find(item=>item.id===state.selected)
const visibleLinks=()=>album().links.filter(item=>item.pageId===page().id && item.status!=='rejected')
const baseTitle=()=>album().title||t('family')

for(const el of document.querySelectorAll('[data-icon]'))el.replaceWith(icon(el.dataset.icon))
const refreshShell=bindShell(document)
const languageKey='album-relink.editor-language.v1'
try { setLanguage(localStorage.getItem(languageKey)) } catch { /* Storage is optional on file URLs. */ }
refreshShell()

function switchLanguage(lang) {
  if (lang===getLanguage())return
  setLanguage(lang)
  try { localStorage.setItem(languageKey,getLanguage()) } catch { /* Keep it for this session. */ }
  refreshShell()
  $('notice').hidden=true
  if(!album())return
  // Only the built-in example has translated editorial captions. A restored
  // project is user content, even if it started as the example.
  if(state.demo){
    album().lang=getLanguage()
    labelExampleFiles(album().photos)
    localizeExample(album().links)
    for(const entry of state.history)localizeExample(entry.links)
  }
  $('draw').replaceChildren(icon(state.drawing?'close':'draw'),state.drawing?t('cancel'):t('manual'))
  render()
}
for(const button of $('language').querySelectorAll('button')){
  button.onclick=()=>switchLanguage(button.dataset.lang)
}

let toastTimer
function notice(message){
  clearTimeout(toastTimer)
  $('notice').textContent=message
  $('notice').hidden=false
  toastTimer=setTimeout(()=>{$('notice').hidden=true},4800)
}
function handle(error) {
  if(error?.name==='AbortError')return
  const message=error?.message||t('failed')
  if ($('modal').open) $('modalError').textContent=message
  else notice(message)
}
const close=()=>{ if($('modal').open)$('modal').close() }
function dialog(title,content,actions=[],size=''){
  const h=node('h2',title)
  h.id='modalHeading'
  const head=node('div',undefined,'dialog-head')
  head.append(h,tool(t('close'),close,'close'))
  const error=node('p','', 'dialog-error')
  error.id='modalError'
  error.setAttribute('role','alert')
  const foot=node('div',undefined,'dialog-footer')
  foot.append(...actions)
  const box=$('modal')
  box.className=size
  $('modalBody').replaceChildren(head,content,error,...(actions.length?[foot]:[]))
  if(!box.open)box.showModal()
  box.scrollTop=0
}
function ask(title,note,label,action){
  dialog(title,node('p',note,'large-note'),[btn(t('cancel'),close,null,'outline'),btn(label,()=>{close();action()},null,'primary')])
}
function switchAfterCheck(action) {
  if (!state.dirty)return action()
  ask(t('switchAlbum'),t('unsaved'),t('continue'),action)
}
function fileDownload(data,type,name){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=node('a')
  a.href=url
  a.download=name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function save(){
  try{
    fileDownload(saveProject(album()),'application/zip',fileStem(baseTitle())+tr('.project.zip','.progetto.zip'))
    state.dirty=false
    notice(t('saved'))
  }catch(error){handle(error)}
}
function exportMap() {
  try {
    const data=JSON.stringify(buildManifest(album()),null,2)
    fileDownload(data,'application/json',fileStem(baseTitle())+'.json')
    notice(t('mapReady'))
  } catch(error){handle(error)}
}
function offerExport(){
  const source=album(), previous=state.share
  const byId=new Map(source.pages.map(p=>[p.id,p]))
  const order=(previous?.order||[]).filter(id=>byId.has(id))
  for(const p of source.pages)if(!order.includes(p.id))order.push(p.id)
  const checked=new Set(previous?.selected||order)
  const selection=()=>order.filter(id=>checked.has(id))
  const lang=node('select')
  for(const [id,title] of [['en','English'],['it','Italiano']]){
    const option=node('option',title)
    option.value=id
    lang.append(option)
  }
  lang.value=previous?.lang||source.lang||getLanguage()
  const field=node('label',t('viewerLanguage'),'field')
  field.append(lang)
  const note=node('p','','large-note')
  note.setAttribute('role','status')
  const rows=node('div',undefined,'copy-pages')
  const help=node('p',t('chooseSheets'),'note')
  const pending=node('p','','note-color')
  const privacy=node('p',t('privacy'),'note')
  const go=btn(t('downloadAlbum'),()=>{
    try {
      const selected=selection()
      const bytes=exportAlbum({...readingCopy(source,selected),lang:lang.value})
      fileDownload(bytes,'application/zip',fileStem(baseTitle())+'.album.zip')
      state.share={order:[...order],selected,lang:lang.value}
      close()
      notice(t('exported'))
    }catch(error){handle(error)}
  },'download','primary')
  function refresh(){
    const ids=selection()
    go.disabled=!ids.length
    if(!ids.length){
      note.textContent=t('needPage')
      pending.hidden=true
      return
    }
    const stats=summary(readingCopy(source,ids))
    const sheets=order.length===1?t('onePage'):tr(ids.length+' of '+order.length+' pages',ids.length+' di '+order.length+' pagine')
    const originals=source.photos.length===1?plural(stats.originalCount,t('oneIncluded'),t('manyIncluded')):tr(stats.originalCount+' of '+source.photos.length+' originals included',stats.originalCount+' di '+source.photos.length+' originali inclusi')
    note.textContent=sheets+' · '+plural(stats.confirmed,t('oneMatch'),t('manyMatches'))+' · '+originals+'.'
    pending.hidden=!stats.pending
    pending.textContent=plural(stats.pending,t('missingOne'),t('missingMany'))
  }
  function showRows(){
    rows.replaceChildren()
    order.forEach((id,index)=>{
      const item=byId.get(id)
      const row=node('div',undefined,'copy-row')
      const input=node('input')
      input.type='checkbox'
      input.checked=checked.has(id)
      input.onchange=()=>{
        if(input.checked)checked.add(id)
        else checked.delete(id)
        refresh()
      }
      const label=node('label')
      label.append(input,image(item),node('span',item.name))
      row.append(label)
      for(const delta of [-1,1]){
        const to=index+delta
        const title=tr('Move '+item.name+(delta<0?' up':' down'),(delta<0?'Sposta su ':'Sposta giù ')+item.name)
        const move=tool(title,()=>{
          order.splice(to,0,order.splice(index,1)[0])
          showRows()
          const buttons=rows.children[to].querySelectorAll('button')
          const focus=buttons[delta<0?0:1]
          const target=focus.disabled?buttons[delta<0?1:0]:focus
          target.focus()
        },delta<0?'up':'down')
        move.disabled=to<0||to>=order.length
        row.append(move)
      }
      rows.append(row)
    })
  }
  showRows()
  refresh()
  dialog(t('exportViewer'),stack(help,rows,note,pending,field,privacy),[btn(t('back'),close,null,'outline'),go])
}

function historyPoint() {
  const a=album()
  state.history.push({links:structuredClone(a.links),title:a.title,index:state.index,selected:state.selected,pageCount:a.pages.length,photoCount:a.photos.length})
  if(state.history.length>36)state.history.shift()
  state.dirty=true
  $('undo').disabled=false
}
function undo() {
  const last=state.history.pop()
  if(!last)return
  // Imports only append. Undo can release those additions without cloning image data.
  dispose(album().pages.splice(last.pageCount))
  dispose(album().photos.splice(last.photoCount))
  Object.assign(album(),{links:last.links,title:last.title})
  state.index=last.index
  state.selected=last.selected
  state.dirty=true
  stopDrawing()
  render()
  notice(t('undone'))
}
function choosePage(index,linkId=null){
  if (index<0||index>=album().pages.length)return
  if (state.index!==index)state.zoom=1
  state.index=index
  state.selected=linkId||visibleLinks().find(l=>l.status!=='confirmed')?.id||visibleLinks()[0]?.id||null
  stopDrawing()
  render()
  const list=$('pageList')
  const chosen=list.querySelector('[aria-current=true]')
  // Scroll the thumbnail strip only. Scrolling the whole window loses the
  // side-by-side comparison on a phone when moving to the next choice.
  if(chosen){
    const viewport=list.getBoundingClientRect(), box=chosen.getBoundingClientRect()
    if(box.left<viewport.left||box.right>viewport.right)list.scrollLeft+=box.left-viewport.left-4
    if(box.top<viewport.top||box.bottom>viewport.bottom)list.scrollTop+=box.top-viewport.top-4
  }
}
function chooseLink(id,{showInspector=false}={}){
  const link=album().links.find(l=>l.id===id)
  if(!link)return
  choosePage(album().pages.findIndex(p=>p.id===link.pageId),id)
  if(showInspector && matchMedia('(max-width:760px)').matches) $('review').scrollIntoView({block:'start'})
}
function nextPending(after) {
  const all=album().links
  const i=all.findIndex(l=>l.id===after)
  return [...all.slice(i+1),...all.slice(0,i)].find(l=>['ambiguous','suggested'].includes(l.status))
}
function commitChoice(link,accepted) {
  historyPoint()
  link.status=accepted?'confirmed':'rejected'
  const pending=nextPending(link.id)
  if(pending)chooseLink(pending.id)
  else choosePage(state.index,accepted?link.id:null)
  notice(pending?(accepted?t('confirmedNotice'):t('excludedNotice')):t('reviewDone'))
}

function refreshCounters(){
  const stats=summary(album())
  $('pagesCount').textContent=album().pages.length
  $('photoCount').textContent=album().photos.length
  $('countLabel').textContent=reviewed(stats.confirmed,stats.pending+stats.confirmed)
  $('meter').style.width=(stats.confirmed/Math.max(1,stats.pending+stats.confirmed)*100)+'%'
  $('bulk').disabled=album().links.length===0
  $('undo').disabled=!state.history.length
  $('albumTitle').textContent=baseTitle()
  $('samplemark').hidden=!state.demo
  document.title=baseTitle()+' · Album Relink'
}
function renderPages() {
  const list=$('pageList')
  const top=list.scrollTop,left=list.scrollLeft
  list.replaceChildren()
  album().pages.forEach((p,i)=>{
    const links=album().links.filter(l=>l.pageId===p.id && l.status!=='rejected')
    const done=links.filter(l=>l.status==='confirmed').length
    const b=btn('',()=>choosePage(i),null,'page-option')
    b.setAttribute('aria-current',String(i===state.index))
    b.title=pageName(i+1)+' · '+reviewed(done,links.length)
    const thumb=node('span',undefined,'page-thumb')
    thumb.append(image(p))
    const row=node('span',undefined,'page-detail')
    row.append(pageName(i+1),done && done===links.length ? icon('check') : node('small',done+' / '+links.length))
    b.append(thumb,row,node('span',done && done===links.length?t('allConfirmed'):reviewed(done,links.length),'sr'))
    list.append(b)
  })
  list.scrollTop=top
  list.scrollLeft=left
}
function sizeSheet() {
  if(!album())return
  const p=page(),surface=$('surface'),frame=$('frame')
  const style=getComputedStyle(surface)
  const w=Math.max(90,frame.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))
  const h=Math.max(120,frame.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom))
  const s=Math.min(w/p.width,h/p.height)*state.zoom
  $('sheet').style.width=Math.round(p.width*s)+'px'
  $('sheet').style.height=Math.round(p.height*s)+'px'
  $('zoomLevel').textContent=Math.round(state.zoom*100)+'%'
  $('out').disabled=state.zoom<=1
  $('in').disabled=state.zoom>=3
}
function zoom(value) {
  const frame=$('frame')
  const x=(frame.scrollLeft+frame.clientWidth/2)/frame.scrollWidth
  const y=(frame.scrollTop+frame.clientHeight/2)/frame.scrollHeight
  state.zoom=Math.min(3,Math.max(1,value))
  sizeSheet()
  frame.scrollLeft=x*frame.scrollWidth-frame.clientWidth/2
  frame.scrollTop=y*frame.scrollHeight-frame.clientHeight/2
}
function shape(points,cls){
  const el=document.createElementNS('http://www.w3.org/2000/svg','polygon')
  el.setAttribute('points',points.map(([x,y])=>x*1000+','+y*1000).join(' '))
  el.setAttribute('class',cls)
  return el
}
function renderSheet() {
  const p=page()
  const changed=$('pageImage').getAttribute('src')!==p.url
  if(changed){
    $('pageImage').src=p.url
    $('frame').scrollTo(0,0)
  }
  $('pageImage').alt=pageName(state.index+1)+' · '+(p.label||p.name)
  $('pageLabel').textContent=pageName(state.index+1)+tr(' of ',' di ')+album().pages.length
  $('prev').disabled=state.index===0
  $('next').disabled=state.index===album().pages.length-1
  $('regions').replaceChildren()
  $('markers').replaceChildren()
  visibleLinks().forEach((link,i)=>{
    const chosen=link.id===state.selected
    const cls=link.status+(chosen?' chosen':'')
    const polygon=shape(link.polygon,cls)
    const pick=()=>chooseLink(link.id,{showInspector:true})
    polygon.onclick=pick
    $('regions').append(polygon)
    const marker=btn('',pick,null,'marker '+cls)
    if(link.status==='confirmed')marker.append(icon('check'))
    else marker.textContent=link.status==='ambiguous'?'?':i+1
    marker.setAttribute('aria-pressed',String(chosen))
    marker.setAttribute('aria-label', tr('Photo ','Foto ')+(i+1)+' · '+nameOf(photo(link.photoId))+' · '+t(link.status))
    const anchor=[...link.polygon].sort((a,b)=>a[0]+a[1]-b[0]-b[1])[0]
    marker.style.left=Math.max(2,Math.min(98,anchor[0]*100))+'%'
    marker.style.top=Math.max(2,Math.min(98,anchor[1]*100))+'%'
    $('markers').append(marker)
  })
  $('pageNote').textContent=state.drawing?t('drawHint'):p.label||p.name
  sizeSheet()
}
function renderFilm(){
  const strip=$('photos'),scroll=strip.scrollLeft
  strip.replaceChildren()
  const current=selected()
  const filter=$('filter').value
  for(const item of album().photos){
    const connected=album().links.filter(l=>l.photoId===item.id && l.status!=='rejected')
    const used=connected.some(l=>l.status==='confirmed')
    if((filter==='free' && used)||(filter==='linked'&&!used)) continue
    const b=btn('',()=>{
      const link=connected.find(l=>l.pageId===page().id)||connected[0]
      if(link && current?.id!==link.id) chooseLink(link.id)
      else preview(item)
    },null,'thumb')
    b.title=item.name
    b.setAttribute('aria-label',item.name+(used?tr(', confirmed',', confermata'):''))
    b.setAttribute('aria-pressed',String(current?.photoId===item.id))
    b.append(image(item))
    if(used){
      const tag=node('span',undefined,'tag')
      tag.append(icon('check'))
      b.append(tag)
    }
    strip.append(b)
  }
  if(!strip.children.length)strip.append(node('p',t('noneFiltered'),'note'))
  strip.scrollLeft=scroll
  const active=strip.querySelector('[aria-pressed=true]')
  if(active) {
    const x=active.getBoundingClientRect().left-strip.getBoundingClientRect().left+strip.scrollLeft
    if(x<strip.scrollLeft || x+active.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=x-strip.clientWidth/2+active.offsetWidth/2
  }
}

function preview(asset){
  const pic=image(asset,asset.name)
  pic.className='full-image'
  const note=node('p',asset.width+' × '+asset.height+' px · '+asset.name,'note')
  const go=btn(t('manual'),()=>{ close(); beginDrawing({original:asset.id}) },'draw','outline')
  dialog(nameOf(asset),stack(pic,note),[go,btn(t('originalDownload'),()=>fileDownload(asset.bytes,asset.mime,asset.name),'download','primary')],'big')
}
function photoPicker(onPick,selectedId=null) {
  const list=node('div',undefined,'thumb-grid')
  for(const item of album().photos) {
    const b=btn('',()=>{close();onPick(item)},null,'picker')
    b.setAttribute('aria-pressed',String(item.id===selectedId))
    b.append(image(item),node('span',item.name))
    list.append(b)
  }
  dialog(t('selectOriginal'),stack(node('p',t('canReuse'),'note'),list),[btn(t('cancel'),close,null,'outline')],'wider')
}
function chooseAlternative(link,item){
  if(link.photoId===item.id)return
  historyPoint()
  link.photoId=item.id
  link.edited=true
  link.status=link.candidates?.length>1?'ambiguous':'suggested'
  if(state.demo&&!link.captionEdited)link.caption=captionFor(item.id)
  render()
}
function renderReview() {
  const area=$('inspector'), link=selected()
  area.replaceChildren()
  if(!link||link.status==='rejected'){
    const empty=node('div',undefined,'empty')
    empty.append(icon('link'),node('h3',t('linkPhoto')),node('p',t('manualHint'),'note'),
      btn(t('manual'),()=>beginDrawing(),'draw','primary'))
    if(album().links.some(l=>l.status==='rejected'))empty.append(btn(t('reviewExcluded'),reviewAll,null,'outline'))
    area.append(empty)
    return
  }
  const item=photo(link.photoId)
  const here=visibleLinks()
  const at=here.indexOf(link)
  const nav=node('div',undefined,'step')
  const heading=node('div',undefined,'spread')
  const status=node('span',undefined,'status '+link.status)
  status.append(icon(link.status==='confirmed'?'check':link.status==='ambiguous'?'alert':'link'),t(link.status))
  const shift=step=>chooseLink(here[(at+here.length+step)%here.length].id)
  const back=tool(t('prevPhoto'),()=>shift(-1),'left'), forward=tool(t('nextPhoto'),()=>shift(1),'right')
  back.disabled=forward.disabled=here.length<=1
  nav.append(back,(at+1)+' / '+here.length,forward)
  heading.append(status,nav)
  const inspect=btn('',()=>preview(item),null,'inspect-photo')
  const mag=node('span',undefined,'mag')
  mag.append(icon('zoom'))
  inspect.setAttribute('aria-label',tr('Enlarge ','Ingrandisci ')+nameOf(item))
  inspect.append(image(item),mag)
  const comparison=node('div',undefined,'comparison')
  const pageCrop=node('div',undefined,'page-crop')
  const [x0,y0,x1,y1]=bounds(link.polygon)
  const source=page()
  const cropImage=image(source,t('pageDetail'))
  const cut=node('div',undefined,'crop-window')
  cut.style.aspectRatio=((x1-x0)*source.width)/((y1-y0)*source.height)
  Object.assign(cropImage.style,{left:-(x0/(x1-x0))*100+'%',top:-(y0/(y1-y0))*100+'%',width:100/(x1-x0)+'%',height:100/(y1-y0)+'%'})
  cut.append(cropImage)
  pageCrop.append(cut,node('span',t('onPage'),'meta'))
  const full=node('div',undefined,'scan-view')
  full.append(inspect,node('span',t('original'),'meta'))
  comparison.append(pageCrop,full)
  const title=node('div',undefined,'flextitle')
  title.append(node('h3',item.name),tool(t('changeOriginal'),()=>photoPicker(asset=>chooseAlternative(link,asset),link.photoId),'swap'))
  const details=node('div',undefined,'original-meta')
  details.append(item.width+' × '+item.height+' px · '+item.mime.split('/')[1].toUpperCase())
  const match=link.candidates?.find(c=>c.photoId===item.id)
  if(match)details.append(' · '+match.inliers+tr(' matching points',' punti comuni'))
  area.append(heading,comparison,title,details)
  if(link.status==='ambiguous'){
    const items=node('div',undefined,'choice-list')
    const candidates=[...link.candidates]
    if(!match)candidates.push({photoId:item.id})
    for(const c of candidates) {
      const other=photo(c.photoId)
      const option=btn('',()=>chooseAlternative(link,other),null,'choice')
      option.setAttribute('aria-pressed',String(other.id===item.id))
      option.append(image(other),node('strong',other.name))
      if(other.id===item.id)option.append(icon('check'))
      items.append(option)
    }
    area.append(node('p',t('duplicates'),'note-color'),items)
  }
  const field=node('label',t('caption'),'field')
  const input=node('textarea')
  input.rows=2
  input.maxLength=8192
  input.value=link.caption||''
  input.placeholder=t('captionHint')
  let recorded=false
  input.oninput=()=>{
    if(!recorded){historyPoint();recorded=true}
    link.caption=input.value
    link.edited=true
    link.captionEdited=true
    state.dirty=true
  }
  field.append(input)
  const controls=node('div',undefined,'controls')
  const reframe=btn(t('redraw'),()=>beginDrawing({adjust:link.id}),'draw','')
  reframe.title=t('redrawHint')
  const reject=btn(t('exclude'),()=>commitChoice(link,false),'close','danger')
  controls.append(reframe,reject)
  if(link.status==='confirmed'){
    const recheck=btn(t('recheck'),()=>{
      historyPoint()
      link.status=link.candidates?.length>1?'ambiguous':'suggested'
      render()
    },'undo','outline')
    area.append(field,recheck,controls)
  }else area.append(field,btn(t('confirm'),()=>commitChoice(link,true),'check','primary'),controls)
  const more=node('details',undefined,'qnote')
  more.append(node('summary',t('how')),node('p',match?
    tr('The page and the scan share '+match.inliers+' matching details. The geometry score of '+match.score+' out of 100 ranks the suggestion. It does not measure probability. Check the picture before confirming.',
      'Ho trovato '+match.inliers+' dettagli compatibili nella pagina e nella scansione. Il punteggio geometrico di '+match.score+' su 100 non è una probabilità. Verifica la foto prima di confermare.'):
    t('manualHelp')))
  area.append(more)
}
function render(){
  // Rendering replaces these controls. Keep keyboard navigation on the same
  // task, including when a confirmation advances to the next unresolved scan.
  const active=document.activeElement
  let focus
  if(active?.matches(':focus-visible')){
    if(active.matches('.page-option'))focus='.page-option[aria-current=true]'
    else if(active.matches('.marker'))focus='.marker.chosen'
    else if(active.matches('.choice'))focus='.choice[aria-pressed=true]'
    else if(active.matches('.thumb'))focus='.thumb[aria-pressed=true]'
    else if(active.matches('#inspector button'))focus='#inspector .primary, #inspector .outline'
  }
  refreshCounters()
  renderPages()
  renderSheet()
  renderFilm()
  renderReview()
  if(focus)(document.querySelector(focus)||$('sheet')).focus({preventScroll:true})
}
function reviewAll(){
  const stats=summary(album())
  const list=node('div',undefined,'link-index')
  for (const link of album().links){
    const original=photo(link.photoId)
    const pageNo=album().pages.findIndex(p=>p.id===link.pageId)+1
    const action=btn('',()=>{
      if(link.status==='rejected'){
        historyPoint()
        link.status=link.candidates?.length>1?'ambiguous':'suggested'
      }
      close()
      chooseLink(link.id,{showInspector:true})
    },null,link.status)
    action.append(image(original),node('span',pageNo+' · '+original.name),node('small',link.status==='rejected'?t('restore'):t(link.status)))
    list.append(action)
  }
  const count=stats.suggested
  const actions=[btn(t('close'),close,null,'outline')]
  if(count)actions.push(btn(tr('Confirm ','Conferma ')+plural(count,t('oneSuggestion'),t('manySuggestions')),()=>{
    close()
    historyPoint()
    for(const l of album().links)if(l.status==='suggested')l.status='confirmed'
    const ambiguous=album().links.find(l=>l.status==='ambiguous')
    if(ambiguous)chooseLink(ambiguous.id)
    else render()
    notice(ambiguous?t('chooseRemaining'):t('confirmedSuggestions'))
  },'checkall','primary'))
  dialog(t('reviewTitle'),stack(node('p',t('reviewIntro'),'note'),list),actions)
}
function captionFor(photoId){
  if(!/^f\d{3}$/.test(photoId))return ''
  const item=sample.photos[Number(photoId.slice(1))-1]
  const credit=sample.credits.find(c=>c.file===item?.sourceFile)
  return credit?tr(credit.labelEn,credit.label):''
}
function localizeExample(links) {
  for(const link of links){
    if(link.captionEdited)continue
    const caption=captionFor(link.photoId)
    if(caption && link.caption)link.caption=caption
  }
}

function labelExampleFiles(photos){
  sample.photos.forEach((source,index)=>{
    if(source.nameIt)photos[index].name=tr(source.name,source.nameIt)
  })
}
function rename() {
  const field=node('label',t('albumTitle'),'field')
  const input=node('input')
  input.maxLength=140
  input.value=baseTitle()
  field.append(input)
  const apply=()=>{
    if(!input.value.trim())return $('modalError').textContent=t('addTitle')
    historyPoint()
    album().title=input.value.trim()
    close()
    refreshCounters()
  }
  input.onkeydown=e=>{if(e.key==='Enter')apply()}
  dialog(t('rename'),field,[btn(t('cancel'),close,null,'outline'),btn(t('saveTitle'),apply,'check','primary')])
  input.focus()
  input.select()
}
function beginDrawing(settings={}){
  state.drawing=true
  state.pending=settings
  $('sheet').classList.add('drawing')
  $('draw').setAttribute('aria-pressed','true')
  $('draw').replaceChildren(icon('close'),t('cancel'))
  $('pageNote').textContent=t('drawHint')
  $('sheet').scrollIntoView({block:'nearest'})
}
function stopDrawing(){
  state.drawing=false
  state.activePoint=null
  state.pending=null
  $('sheet').classList.remove('drawing')
  $('regions').querySelector('.preview')?.remove()
  $('draw').setAttribute('aria-pressed','false')
  $('draw').replaceChildren(icon('draw'),t('manual'))
  if(album())$('pageNote').textContent=page().label||page().name
}
const point=e=>{
  const r=$('sheet').getBoundingClientRect()
  return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]
}
function addManual(polygon,asset) {
  historyPoint()
  const id=linkID(album().links)
  const link={id,pageId:page().id,photoId:asset.id,polygon,status:'suggested',caption:'',candidates:[]}
  album().links.push(link)
  chooseLink(id,{showInspector:true})
}
$('sheet').onpointerdown=e=>{
  if(!state.drawing||e.button!==0||!e.isPrimary)return
  $('sheet').setPointerCapture(e.pointerId)
  state.activePoint=point(e)
}
$('sheet').onpointermove=e=>{
  if(!state.drawing||!state.activePoint||!e.isPrimary)return
  const polygon=rect(state.activePoint,point(e))
  $('regions').querySelector('.preview')?.remove()
  if(polygon)$('regions').append(shape(polygon,'preview'))
}
$('sheet').onpointercancel=stopDrawing
$('sheet').onpointerup=e=>{
  if(!state.drawing||!state.activePoint||!e.isPrimary)return
  const polygon=rect(state.activePoint,point(e))
  const {adjust,original}=state.pending
  state.activePoint=null
  if(!polygon){notice(t('larger'));return}
  stopDrawing()
  if (adjust){
    const link=album().links.find(l=>l.id===adjust)
    historyPoint()
    link.polygon=polygon
    link.candidates=[]
    link.status='suggested'
    chooseLink(adjust,{showInspector:true})
  }else if(original)addManual(polygon,photo(original))
  else photoPicker(asset=>addManual(polygon,asset))
}

async function runBusy(title,operation,canCancel=true){
  if(state.controller)return
  state.controller=new AbortController()
  const controller=state.controller
  const stop=()=>controller.abort()
  const panel=$('busy')
  $('busyTitle').textContent=title
  $('busyNote').textContent=t('preparing')
  $('activity').removeAttribute('value')
  $('cancel').hidden=!canCancel
  $('cancel').onclick=stop
  panel.oncancel=e=>{e.preventDefault();if(canCancel)stop()}
  panel.showModal()
  let failed
  try {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    await operation(controller.signal)
  } catch(error) { failed=error }
  finally {
    panel.close()
    state.controller=null
  }
  if(failed) {
    if(failed.name==='AbortError')notice(t('cancelled'))
    else handle(failed)
  }
}
function progress(done,total) {
  $('activity').max=total
  $('activity').value=done
  $('busyNote').textContent=tr(done+' of '+total+' comparisons · on this device',done+' di '+total+' confronti · elaborazione locale')
}
async function inspectModel(model,signal) {
  $('busyNote').textContent=t('comparing')
  const hits=await compareImages(model.pages,model.photos,getWorkerURL(),progress,signal)
  signal.throwIfAborted()
  return hits
}
function replaceAlbum(model,isExample=false,dirty=false){
  if(album())dispose([...album().pages,...album().photos])
  Object.assign(state,{album:model,share:null,index:0,selected:null,history:[],zoom:1,dirty,demo:isExample})
  $('filter').value='all'
  choosePage(0)
}
async function demo() {
  const convert=rows=>rows.map(item=>({...item,bytes:fromBase64(item.bytes)}))
  let pages=[],photos=[]
  try{
    pages=await readGroup(convert(sample.pages),'p')
    photos=await readGroup(convert(sample.photos),'f')
    pages.forEach((p,i)=>{p.label=sample.pages[i].label})
    const links=mergeRegions([],structuredClone(sample.matches),pages,captionFor)
    labelExampleFiles(photos)
    replaceAlbum({pages,photos,links,lang:getLanguage(),title:sample.title},true,false)
  } catch(error){dispose([...pages,...photos]);throw error}
}
function rerun(){
  const startRun=()=>runBusy(t('matchingAgain'),async signal=>{
    const hits=await inspectModel(album(),signal)
    historyPoint()
    album().links=mergeRegions(album().links,hits,album().pages,state.demo?captionFor:undefined)
    choosePage(state.index)
    notice(plural(hits.length,t('foundOne'),t('foundMany'))+t('keepPrevious'))
  })
  ask(t('askRerun'), t('rerunDetails'),t('rerun'),startRun)
}
function sorted(files){
  return Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,getLanguage(),{numeric:true}))
}
function fileDrop(title,info,kind,acceptInput){
  const button=btn('',()=>input.click(),null,'drop')
  const description=node('small',info)
  button.append(icon(kind),node('strong',title),description)
  const input=node('input')
  input.type='file'
  input.multiple=true
  input.accept=accepts
  input.hidden=true
  input.setAttribute('aria-label',title)
  input.dataset.kind=kind
  const choose=files=>{
    const values=sorted(files)
    if(!values.length)return
    acceptInput(values)
    button.classList.add('has-files')
    description.textContent=plural(values.length,'file',tr('files','file'))+' · '+(values.reduce((s,f)=>s+f.size,0)/1048576).toFixed(1)+' MB'
    $('modalError').textContent=''
  }
  input.onchange=()=>choose(input.files)
  button.ondragover=e=>{e.preventDefault();button.classList.add('over')}
  button.ondragleave=()=>button.classList.remove('over')
  button.ondrop=e=>{e.preventDefault();button.classList.remove('over');choose(e.dataTransfer.files)}
  return [button,input]
}
function newAlbum(){
  const title=node('input')
  title.value=t('family')
  title.maxLength=140
  const field=node('label',t('albumTitle'),'field')
  field.append(title)
  const drops=node('div',undefined,'drops')
  const refs={pages:[],photos:[]}
  const submit=(auto=true)=>{
    try {
      assertLimits(refs.pages,refs.photos)
      if(!title.value.trim()) throw new Error(t('nameAlbum'))
    }catch(error){$('modalError').textContent=error.message;return}
    const label=title.value.trim()
    close()
    runBusy(auto?t('finding'):t('opening'),async signal=>{
      let pages=[],photos=[]
      try{
        pages=await readGroup(refs.pages,'p')
        signal.throwIfAborted()
        photos=await readGroup(refs.photos,'f')
        signal.throwIfAborted()
        const model={title:label,lang:getLanguage(),pages,photos,links:[]}
        const hits=auto?await inspectModel(model,signal):[]
        model.links=mergeRegions([],hits,pages)
        replaceAlbum(model,false,true)
        notice(!auto?t('firstRegion'):hits.length?plural(hits.length,t('needsReviewOne'),t('needsReviewMany'))+'.':t('noMatches'))
      }catch(error) {dispose([...pages,...photos]);throw error}
    })
  }
  drops.append(...fileDrop(t('pagesDrop'),t('pagesHint'),'book',a=>{refs.pages=a}),
    ...fileDrop(t('photosDrop'),t('photosHint'),'photo',a=>{refs.photos=a}))
  const help=node('p',t('limits'),'note')
  const local=node('p',t('local'),'note')
  const actions=[btn(t('openZip'),()=>{$('projectFile').click()},'open','outline'),btn(t('manual'),()=>submit(false),'draw','outline'),btn(t('find'),()=>submit(true),'scan','primary')]
  dialog(t('create'),stack(field,drops,help,local),actions,'wider')
}
async function restore(file){
  if(!file)return
  close()
  await runBusy(t('openingProject'),async signal=>{
    if(file.size>203*1024*1024)throw new Error(t('tooLarge'))
    const model=await loadProject(new Uint8Array(await file.arrayBuffer()))
    const assets=[]
    try {
      for(const row of [...model.pages,...model.photos]){
        signal.throwIfAborted()
        const checked=await makeAsset(row,row.id)
        assets.push(checked)
        if(checked.width!==row.width||checked.height!==row.height||checked.mime!==row.mime)throw new Error(t('dimensions'))
        Object.assign(row,checked)
      }
      signal.throwIfAborted()
      replaceAlbum(model)
      notice(t('restored'))
    }catch(error){dispose(assets);throw error}
  })
}
function addMedia(kind){
  const picker=$('extra')
  picker.value=''
  picker.onchange=()=>{
    const files=sorted(picker.files)
    if(!files.length)return
    runBusy(t('adding'),async signal=>{
      const current=album()
      const staged={pages:current.pages,photos:current.photos}
      staged[kind]=[...current[kind],...files]
      assertLimits(staged.pages,staged.photos)
      const additions=await readGroup(files,kind==='pages'?'p-':'f-')
      try {
        additions.forEach((a,i)=>{a.id=(kind==='pages'?'p':'f')+'-'+Date.now()+'-'+i})
        staged[kind]=[...current[kind],...additions]
        const hits=await inspectModel(staged,signal)
        const next=mergeRegions(current.links,hits,staged.pages,state.demo?captionFor:undefined)
        const first=kind==='pages'?current.pages.length:state.index
        historyPoint()
        current[kind]=staged[kind]
        current.links=next
        state.dirty=true
        choosePage(first)
        notice(t('added'))
      }catch(err){dispose(additions);throw err}
    })
  }
  picker.click()
}

function help(){
  const ol=node('ol',undefined,'list')
  for(const sentence of [
    t('helpNew'),
    t('helpCheck'),
    t('helpManual'),
    t('helpShare')
  ])ol.append(node('li',sentence))
  const sources=node('details')
  sources.append(node('summary',t('sources')))
  const list=node('ul',undefined,'list')
  for(const c of sample.credits){
    const li=node('li')
    const a=node('a',c.title)
    a.href=c.source
    a.target='_blank'
    a.rel='noreferrer noopener'
    li.append(a,' · '+c.credit)
    list.append(li)
  }
  sources.append(list)
  const licenses=node('details')
  licenses.append(node('summary',t('licenses')))
  for(const [name,value] of Object.entries(JSON.parse($('licenseData').textContent)))licenses.append(node('h3',name),node('pre',value))
  dialog(t('howTo'),stack(ol,
    node('p',t('helpLocal'),'note-color'),
    node('p',t('helpSample'),'note'),sources,licenses),[btn(t('close'),close,null,'outline')],'wider')
}
function toggleMenu(show) {
  $('menu').hidden=!show
  $('more').setAttribute('aria-expanded',String(show))
}
$('more').onclick=()=>toggleMenu($('menu').hidden)
document.addEventListener('click',e=>{ if(!e.target.closest('#more,#menu'))toggleMenu(false) })
$('menu').onclick=e=>{
  const action=e.target.closest('[data-act]')?.dataset.act
  if(!action)return
  toggleMenu(false)
  $('more').focus({preventScroll:true})
  const run={save,open:()=>switchAfterCheck(()=>{$('projectFile').click()}),rerun,help,map:exportMap,demo:()=>switchAfterCheck(()=>demo().catch(handle))}
  run[action]?.()
}
$('projectFile').onchange=e=>{const file=e.target.files[0];e.target.value='';restore(file).catch(handle)}
$('new').onclick=()=>switchAfterCheck(newAlbum)
$('save').onclick=save
$('title').onclick=rename
$('bulk').onclick=reviewAll
$('export').onclick=offerExport
$('prev').onclick=()=>choosePage(state.index-1)
$('next').onclick=()=>choosePage(state.index+1)
$('in').onclick=()=>zoom(state.zoom+.25)
$('out').onclick=()=>zoom(state.zoom-.25)
$('fit').onclick=$('zoomLevel').onclick=()=>zoom(1)
$('filter').onchange=renderFilm
$('rerun').onclick=rerun
$('addPages').onclick=()=>addMedia('pages')
$('addPhotos').onclick=()=>addMedia('photos')
$('draw').onclick=()=>state.drawing?stopDrawing():beginDrawing()
$('undo').onclick=undo
document.addEventListener('keydown',e=>{
  if($('modal').open||$('busy').open||!album())return
  if(e.key==='Escape'){
    if(!$('menu').hidden)$('more').focus()
    toggleMenu(false)
    stopDrawing()
    return
  }
  if(e.target.matches('input,textarea,select,[contenteditable]')||!$('menu').hidden)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save()}
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    choosePage(state.index+(e.key==='ArrowRight'?1:-1))
  }
})
window.addEventListener('beforeunload',event=>{
  if(state.dirty){ event.preventDefault();event.returnValue='' }
})
window.addEventListener('dragover',e=>e.preventDefault())
window.addEventListener('drop',e=>e.preventDefault())
new ResizeObserver(sizeSheet).observe($('frame'))
demo().catch(handle)
