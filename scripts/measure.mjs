import { chromium } from 'playwright'
import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { root, load, workerData, exampleData, asJson } from './bundle-util.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'

const code = await build({
  absWorkingDir:root,stdin:{contents:`
    import {getWorkerURL} from './src/worker-url.js'
    import {readGroup,compareImages,fromBase64} from './src/media.js'
    window.runTest = async () => {
      const sample=JSON.parse(document.getElementById('fixture').textContent)
      const input = list => list.map(f=>({...f,bytes:fromBase64(f.bytes)}))
      const pages=await readGroup(input(sample.pages),'p')
      const photos=await readGroup(input(sample.photos),'f')
      const matches=await compareImages(pages,photos,getWorkerURL(),()=>{},new AbortController().signal)
      return matches
    }`,resolveDir:root}, platform:'browser',format:'iife',bundle:true,write:false,target:'es2022'
})
const data=await exampleData()
const expected=JSON.parse(await load('examples/pages.json'))
const html='<meta charset=utf-8><script type=application/json id=fixture>'+asJson(data)+'</script><script type=text/plain id=engine>'+await workerData()+'</script>'
const browser=await chromium.launch()
try{
 const page=await browser.newPage({offline:true})
 page.on('console',e=>{ if(e.type()==='error')console.error(e.text().slice(0,200)) })
 page.on('pageerror',err=>console.error(err.message.slice(0,200)))
 await page.setContent(html)
 await page.addScriptTag({content:code.outputFiles[0].text})
 const result=await page.evaluate(()=>window.runTest())
 const seen = new Set()
 for (const match of result) {
   const slot=Number(match.pageId.slice(1))-1
   const center=[0,1].map(i=> match.polygon.reduce((s,p)=>s+p[i],0)/4)
   const record=expected[slot].prints.find(p=>Math.hypot(center[0]-p.center[0],center[1]-p.center[1])<.055)
   assert.ok(record,'Unexpected placement in '+match.pageId)
   const files=match.candidates.map(c=>data.photos[Number(c.photoId.slice(1))-1].sourceFile)
   assert.ok(files.every(f=>f===record.file),'Wrong original for '+record.file)
   assert.equal(match.status,record.file.startsWith('02-')?'ambiguous':'suggested')
   console.log(match.pageId, record.file, match.status, JSON.stringify(match.candidates))
   seen.add(record.file)
 }
 assert.equal(seen.size,9)
 assert.equal(result.length,9)
 assert.equal(result.flatMap(r=>r.candidates).length,10)
 await writeFile(path.join(root,'examples/matches.json'), JSON.stringify(result,null,2)+'\n')
 console.log('Verified every placement and both copies of the repeated file.')
} finally { await browser.close() }
