import { tr } from './i18n.js'

const mb = 1024 * 1024
export const limits = Object.freeze({pages: 16, photos: 80, pairCount: 400, fileBytes: 32*mb, totalBytes: 200*mb, pixels: 48e6})
export const types = ['image/jpeg','image/webp','image/png']
export const accepts = types.join(',')

export function fileType(bytes) {
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg'
  if (bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71 &&
      bytes[4]===13 && bytes[5]===10 && bytes[6]===26 && bytes[7]===10) return 'image/png'
  const ascii = (i,n) => String.fromCharCode(...bytes.subarray(i,i+n))
  if (ascii(0,4)==='RIFF' && ascii(8,4)==='WEBP') return 'image/webp'
  return null
}

export function assertLimits(pages,photos) {
  if (!pages.length || !photos.length) throw new Error(tr(
    'Choose at least one page and one original photo.',
    'Scegli almeno una pagina e una foto originale.'))
  if (pages.length>limits.pages || photos.length>limits.photos || pages.length*photos.length>limits.pairCount) {
    throw new Error(tr(
      'Use smaller groups of up to 16 pages, 80 photos and 400 comparisons per group.',
      'Dividi il lavoro in gruppi di massimo 16 pagine, 80 foto e 400 confronti totali.'))
  }
  let total=0
  for (const x of [...pages,...photos]) {
    const size=x.size??x.bytes?.length
    if (!size || size>limits.fileBytes) throw new Error(tr(
      'Each image must be between 1 byte and 32 MB.',
      'Ogni immagine deve pesare tra 1 byte e 32 MB.'))
    total+=size
  }
  if (total>limits.totalBytes) throw new Error(tr(
    'The selected images exceed 200 MB. Choose fewer images.',
    'La selezione supera i 200 MB. Usa un gruppo più piccolo.'))
}

export async function makeAsset(file,id) {
  const name = file.name.split(/[\\/]/).at(-1).slice(-180)
  // Native File inherits Blob.bytes(), while project records carry a byte array.
  const bytes = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(await file.arrayBuffer())
  const mime = fileType(bytes)
  if (!mime) throw new Error(tr(
    `Unsupported format for “${name}”. Use JPEG, PNG or WebP.`,
    `Formato non supportato per «${name}». Usa JPEG, PNG o WebP.`))
  const blob = new Blob([bytes],{type:mime})
  let image
  try { image=await createImageBitmap(blob,{imageOrientation:'from-image'}) }
  catch { throw new Error(tr(`Could not open “${name}”. Check the file.`, `Non riesco ad aprire «${name}». Ricontrolla il file.`)) }
  const {width,height}=image
  image.close()
  if (width*height>limits.pixels || Math.min(width,height)<40) throw new Error(tr(
    `“${name}” must be at least 40 pixels on each side and at most 48 megapixels in total.`,
    `«${name}» deve avere almeno 40 pixel per lato e al massimo 48 megapixel.`))
  return {id,name,bytes,mime,width,height,url:URL.createObjectURL(blob)}
}

export function dispose(assets) {
  for (const asset of assets) URL.revokeObjectURL(asset.url)
}

export async function readGroup(files,prefix) {
  const list=[]
  try {
    for (const [i,file] of files.entries()) list.push(await makeAsset(file,prefix+String(i+1).padStart(3,'0')))
    return list
  } catch (error) { dispose(list); throw error }
}

export function fromBase64(encoded) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded)
  const binary=atob(encoded), bytes=new Uint8Array(binary.length)
  for (let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i)
  return bytes
}

async function sample(asset,limit) {
  const ratio=Math.min(1,limit/Math.max(asset.width,asset.height))
  const width=Math.round(asset.width*ratio),height=Math.round(asset.height*ratio)
  const image=await createImageBitmap(new Blob([asset.bytes],{type:asset.mime}),{imageOrientation:'from-image'})
  try {
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d',{alpha:false})
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,width,height)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,0,0,width,height)
    const {data}=ctx.getImageData(0,0,width,height)
    canvas.width=canvas.height=1
    return {id:asset.id,width,height,data}
  } finally {image.close()}
}

// Process bounded batches so 80 originals need not all be expanded at once.
// Page groups are independent. Alternative photos for a region must be kept
// together, so batching on the photo axis merges competing candidates below.
export async function compareImages(pages,photos,workerUrl,onProgress,signal) {
  assertLimits(pages,photos)
  const worker = new Worker(workerUrl)
  const cancel = () => signal.throwIfAborted()
  const run = (pageData,photoData,offset) => new Promise((resolve,reject) => {
    const aborted = () => reject(new DOMException(tr('Cancelled','Annullato'),'AbortError'))
    const fail=() => reject(new Error(tr(
      'Matching stopped. Try a smaller group or link the photos manually.',
      'Analisi interrotta. Riprova con un gruppo più piccolo o collega le foto a mano.')))
    signal.addEventListener('abort',aborted,{once:true})
    worker.onerror=fail
    worker.onmessage = ({ data }) => {
      if (data.type==='progress') onProgress(offset+data.done,pages.length*photos.length)
      if (data.type==='failed') fail()
      if (data.type==='done') {
        signal.removeEventListener('abort',aborted)
        resolve(data.links)
      }
    }
    const chunks=[...pageData,...photoData].map(item=>item.data.buffer)
    worker.postMessage({pages:pageData,photos:photoData},chunks)
  })
  const results=[]
  try {
    let count=0
    for (let i=0;i<pages.length;i+=4) {
      const currentPages=pages.slice(i,i+4)
      let regions=[]
      for(let j=0;j<photos.length;j+=14) {
        const pageData=[],photoData=[]
        for (const asset of currentPages) {cancel();pageData.push(await sample(asset,1800))}
        for (const asset of photos.slice(j,j+14)) {cancel();photoData.push(await sample(asset,1000))}
        cancel()
        const hits=await run(pageData,photoData,count)
        regions=mergeHits(regions,hits)
        count+=pageData.length*photoData.length
      }
      results.push(...regions)
    }
    return results
  } finally { worker.terminate() }
}

export function mergeHits(previous, incoming) {
  const results=[...previous]
  const bounds = pts => [Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))]
  const area = a => Math.max(0,a[2]-a[0])*Math.max(0,a[3]-a[1])
  for(const hit of incoming) {
    const a=bounds(hit.polygon)
    const same=previous.find(existing=>{
      if(existing.pageId!==hit.pageId)return false
      const b=bounds(existing.polygon)
      return area([Math.max(a[0],b[0]), Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]) >
        .65*Math.max(area(a),area(b))
    })
    if (!same) results.push(hit)
    else {
      if (hit.candidates[0].score>same.candidates[0].score) same.polygon=hit.polygon
      same.candidates.push(...hit.candidates)
      same.candidates.sort((a,b)=>b.score-a.score || b.inliers-a.inliers)
      same.status='ambiguous'
    }
  }
  return results
}
