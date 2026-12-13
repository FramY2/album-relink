import path from 'node:path'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { asJson, exampleData, font, load, root, workerData } from './bundle-util.mjs'

const template=await load('src/index.html')
const sample=await exampleData()
sample.matches=JSON.parse(await load('examples/matches.json'))
const licenses={}
for (const [label,filename] of Object.entries({
  'Album Relink · MIT':'LICENSE','OpenCV.js · Apache 2.0':'node_modules/@techstark/opencv-js/LICENSE',
  'fflate · MIT':'node_modules/fflate/LICENSE','Fraunces · OFL':'node_modules/@fontsource-variable/fraunces/LICENSE',
  'DM Sans · OFL':'node_modules/@fontsource-variable/dm-sans/LICENSE','Caveat · OFL':'node_modules/@fontsource/caveat/LICENSE'
})) licenses[label]=await load(filename)
const css=(await load('src/style.css'))
  .replace('__SANS__',await font('@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'))
  .replace('__SERIF__',await font('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2'))
const {outputFiles}=await build({
  absWorkingDir:root,entryPoints:['src/app.js'],platform:'browser',format:'iife',bundle:true,
  write:false,target:'es2022',minify:true,legalComments:'inline',charset:'utf8'
})
const engine=await workerData()
const code=outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
// OpenCV Embind creates JS adapters inside the worker. Pin the only page script by hash.
const hash=createHash('sha256').update(code).digest('base64')
const html=template.replace('__APP_HASH__',()=>hash).replace('/*STYLE*/',()=>css).replace('/*SAMPLE*/',()=>asJson(sample))
  .replace('/*LICENSES*/',()=>asJson(licenses)).replace('/*ENGINE*/',()=>engine).replace('/*MAIN*/',()=>code)
if (/\/\*(?:SAMPLE|ENGINE|LICENSES|MAIN|STYLE)\*\//.test(html)) throw new Error('Unresolved placeholder')
await mkdir(path.join(root,'dist'),{recursive:true})
const output=path.join(root,'dist/Album-Relink.html')
await writeFile(output,html)
console.log(output, (Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
