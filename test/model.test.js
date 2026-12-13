import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rect, summary, mergeRegions, readingCopy } from '../src/model.js'
import { assertLimits, makeAsset, mergeHits } from '../src/media.js'
import { setLanguage } from '../src/i18n.js'

const pages=[{id:'p1'},{id:'p2'}]
const candidate=photoId=>({photoId,score:72,inliers:33})
const region=(pageId,x,photos)=>({
  pageId,polygon:rect([x,.1],[x+.23,.62]),candidates:photos.map(candidate),
  status:photos.length>1?'ambiguous':'suggested'
})

test('an unfinished choice and caption survive refresh, including a missing suggestion',()=>{
  const results=[region('p1',.1,['f1','f2']),region('p2',.4,['f4'])]
  const links=mergeRegions([],results,pages)
  Object.assign(links[0],{photoId:'f2',edited:true,caption:'Napoli',captionEdited:true})
  const refreshed=mergeRegions(links,[region('p1',.12,['f1','f3']),region('p2',.42,['f4'])],pages)
  assert.equal(refreshed.length,2)
  assert.equal(refreshed[0].photoId,'f2')
  assert.equal(refreshed[0].caption,'Napoli')
  assert.deepEqual(refreshed[0].candidates.map(c=>c.photoId),['f1','f2','f3'])
  assert.equal(links[0].candidates.length,2)
  assert.deepEqual(mergeRegions(links,[],pages),[links[0]])
})

test('accepted, manually drawn and excluded regions are stable across a new scan',()=>{
  const regions=[region('p1',.1,['f1']),region('p1',.6,['f2']),region('p2',.1,['f1'])]
  const links=mergeRegions([],regions,pages)
  links[0].status='confirmed'
  links[1].status='rejected'
  links[2].candidates=[]
  const rerun=mergeRegions(links,regions,pages)
  assert.deepEqual(rerun,links)
  const copy={...rerun[0],id:'m4',pageId:'p2'}
  const stats=summary({photos:[{id:'f1'},{id:'f2'}],links:[...rerun,copy]})
  assert.equal(stats.confirmed,2)
  assert.equal(stats.originalCount,1)
  assert.equal(stats.unused,1)
})

test('a duplicate in a later batch stays ambiguous without merging unrelated pages',()=>{
  const a=region('p1',.1,['f1'])
  const next=mergeHits([a],[region('p1',.11,['f2']),region('p2',.11,['f1']),region('p1',.65,['f3'])])
  assert.equal(next.length,3)
  assert.equal(next[0].status,'ambiguous')
  assert.equal(next[0].candidates.length,2)
})

test('manual bounds accept reverse drawing, clamp to a page and reject accidental clicks',()=>{
  assert.deepEqual(rect([1.2,.9],[.1,-.14]),[[.1,0],[1,0],[1,.9],[.1,.9]])
  assert.equal(rect([.2,.2],[.21,.7]),null)
})

test('a partial reading copy keeps shared originals only when used on a chosen page',()=>{
  const album={pages,photos:[{id:'a'},{id:'b'}],links:[
    {pageId:'p1',photoId:'a',status:'confirmed',caption:'Private note'},
    {pageId:'p2',photoId:'a',status:'confirmed',caption:'Another caption'},
    {pageId:'p1',photoId:'b',status:'confirmed'},
    {pageId:'p2',photoId:'b',status:'suggested'}
  ]}
  const result=readingCopy(album,['p2'])
  assert.deepEqual(result.pages,[pages[1]])
  assert.deepEqual(result.photos,[{id:'a'}])
  assert.deepEqual(result.links.map(l=>l.caption),['Another caption',undefined])
  assert.equal(album.links.length,4)
  for(const ids of [[],['p3'],['p1','p1']])assert.throws(()=>readingCopy(album,ids),/page/)
})

test('selection and import errors follow the editor language and preserve filenames',async t=>{
  t.after(()=>setLanguage('en'))
  const file={name:'private/città.tiff',bytes:Uint8Array.of(0,1)}
  assert.throws(()=>assertLimits([],[]),/Choose at least one page/)
  await assert.rejects(makeAsset(file,'p1'),/Unsupported format for “città\.tiff”/)
  setLanguage('it')
  assert.throws(()=>readingCopy({pages},[]),/Scegli almeno una pagina/)
  assert.throws(()=>assertLimits([],[]),/Scegli almeno una pagina/)
  await assert.rejects(makeAsset(file,'p1'),/Formato non supportato per «città\.tiff»/)
})
