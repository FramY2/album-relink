import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { deflateRawSync } from 'node:zlib'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const load = (file,encoding='utf8') => fs.readFile(path.join(root,file),encoding)
export const asJson = arg => JSON.stringify(arg).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
export const font = async file => 'data:font/woff2;base64,'+await load('node_modules/'+file,'base64')
export async function workerData() {
  const { outputFiles } = await build({ absWorkingDir:root,entryPoints:['src/work.js'],platform:'browser',format:'iife',bundle:true,write:false,target:'es2022',minify:true })
  const cv=await load('node_modules/@techstark/opencv-js/dist/opencv.js')
  return deflateRawSync(Buffer.from(cv+'\n;\n'+outputFiles[0].text),{level:9}).toString('base64')
}
export async function exampleData() {
  const credits=JSON.parse(await load('examples/credits.json'))
  const pages=JSON.parse(await load('examples/pages.json'))
  // The matcher only sees pixels and opaque IDs. Extra annotations are applied afterwards.
  const order=[5,2,7,0,8,3,6,1,4,1]
  const photos=await Promise.all(order.map(async (n,i)=>({
    name: i===9?'Amalfi · second copy.jpg':credits[n].file,
    ...(i===9?{nameIt:'Amalfi · seconda copia.jpg'}:{}),
    bytes: await load('examples/originals/'+credits[n].file,'base64'),
    sourceFile:credits[n].file
  })))
  return {
    title:'Viaggio in Italia',credits,photos,
    pages:await Promise.all(pages.map(async item=>({
      name:item.file, bytes:await load('examples/pages/'+item.file,'base64'),label:item.title
    })))
  }
}
