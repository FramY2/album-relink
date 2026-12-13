import { tr } from './i18n.js'

export function bounds(points) {
  const x = points.map(p=>p[0]), y = points.map(p=>p[1])
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]
}

export function boxArea([l,t,r,b]) { return Math.max(0,r-l)*Math.max(0,b-t) }

function overlap(a,b) {
  const p=bounds(a),q=bounds(b)
  const intersection=boxArea([Math.max(p[0],q[0]),Math.max(p[1],q[1]),Math.min(p[2],q[2]),Math.min(p[3],q[3])])
  return intersection > .55*Math.min(boxArea(p),boxArea(q))
}

export function rect(start,end) {
  const [l,t,r,b]=bounds([start,end].map(p=>p.map(x=>Math.max(0,Math.min(1,x)))))
  return r-l<.025 || b-t<.025 ? null : [[l,t],[r,t],[r,b],[l,b]]
}

export function linkID(links) {
  let index=links.length+1
  const taken=new Set(links.map(l=>l.id))
  while(taken.has('m'+index))index++
  return 'm'+index
}

export function mergeRegions(existing,regions,pages,captionFor=()=> '') {
  // Re-analysis keeps human decisions. Removing a link explicitly lets the
  // next run propose it again. A new match never silently replaces a decision.
  const next=structuredClone(existing.filter(l=>l.status==='confirmed'||l.status==='rejected'||l.edited||!l.candidates?.length))
  const order=new Map(pages.map((p,i)=>[p.id,i]))
  const sorted=[...regions].sort((a,b)=>{
    const byPage=order.get(a.pageId)-order.get(b.pageId)
    if(byPage)return byPage
    const boxA=bounds(a.polygon),boxB=bounds(b.polygon)
    const heroA=boxArea(boxA)>.15,heroB=boxArea(boxB)>.15
    return Number(heroB)-Number(heroA) || boxA[1]-boxB[1] || boxA[0]-boxB[0]
  })
  for(const item of sorted){
    const kept=next.find(l=>l.pageId===item.pageId && overlap(l.polygon,item.polygon))
    if (kept) {
      // Preserve unfinished edits while showing new alternatives found at this position.
      if(kept.edited && kept.candidates?.length && ['suggested','ambiguous'].includes(kept.status)){
        const pool=new Map(kept.candidates.map(c=>[c.photoId,c]))
        for(const candidate of item.candidates)pool.set(candidate.photoId,candidate)
        kept.candidates=[...pool.values()]
        if(kept.candidates.length>1)kept.status='ambiguous'
      }
      continue
    }
    const photoId=item.candidates[0].photoId
    next.push({...item,id:linkID(next),photoId,caption:captionFor(photoId)})
  }
  return next
}

export function summary(album) {
  const counts={suggested:0,confirmed:0,ambiguous:0,rejected:0}
  const used=new Set()
  for (const link of album.links) {
    counts[link.status]++
    if(link.status==='confirmed')used.add(link.photoId)
  }
  return {...counts, pending:counts.suggested+counts.ambiguous,originalCount:used.size,unused:album.photos.filter(f=>!used.has(f.id)).length}
}

// A reading copy can use a subset and a different order. Leave the working
// project intact, including decisions for pages kept out of this copy.
export function readingCopy(album, ids) {
  const all=new Map(album.pages.map(item=>[item.id,item]))
  const chosen=new Set(ids)
  if(!ids.length || chosen.size!==ids.length || ids.some(id=>!all.has(id))) {
    throw new Error(tr(
      'Choose at least one page and make sure each page appears only once.',
      'Scegli almeno una pagina e controlla che ogni pagina compaia una sola volta.'))
  }
  const pages=ids.map(id=>all.get(id))
  const links=album.links.filter(link=>chosen.has(link.pageId))
  const used=new Set(links.filter(link=>link.status==='confirmed').map(link=>link.photoId))
  return {...album,pages,links,photos:album.photos.filter(file=>used.has(file.id))}
}

export function nameOf(file) {
  return file.name.replace(/\.[^.]+$/,'').replace(/^\d+[-_ ]+(?=[^\d])/,'').replaceAll('_',' ').trim() || file.name
}

export function fileStem(title) {
  return title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70) || 'album'
}
