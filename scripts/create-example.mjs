import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const url = async (relative, mime) => 'data:' + mime + ';base64,' + (await readFile(path.join(root, relative))).toString('base64')
const font = await url('node_modules/@fontsource/caveat/files/caveat-latin-500-normal.woff2', 'font/woff2')
const credits = JSON.parse(await readFile(path.join(root,'examples/credits.json')))
const plates = [
  { title: 'Il golfo di Napoli', note: 'Tra i pini, il mare', photos:[0,1,2], angles:[-2.7,2.1,-1.7] },
  { title: 'Viaggio a nord', note:'Dalle rovine alla costa', photos:[4,3,5], angles:[1.9,-2.3,1.3] },
  { title: 'Acqua e luce', note:'Riviera, laghi e laguna', photos:[8,6,7], angles:[-1.6,2.6,-2.1] }
]
const geometry = [
  [[132,245,758],[966,104,519],[955,655,528]],
  [[743,242,740],[147,100,493],[147,645,508]],
  [[132,244,756],[955,112,520],[957,665,523]]
]
const styles = `
@font-face{font-family:Hand;src:url("${font}") format("woff2")}
*{box-sizing:border-box}
body{margin:0;width:1600px;height:1200px;position:relative;overflow:hidden;font-family:Hand;color:#494535;background:#ede2c6;
background-image:linear-gradient(90deg,#d7c8a9,#f2e7cb 3%,#dacbae 4.5%,#f0e5c9 5.3%,transparent 12%,transparent 98%,#e0d4b8),
radial-gradient(ellipse at 38% 36%,#f6edd6 0%,#efe5cc 54%,#e5d7b6 100%)}
body:after{content:'';position:absolute;inset:30px 28px 30px 105px;border:2px solid #bdaa7e55;pointer-events:none}
#paper{position:absolute;inset:0;pointer-events:none;opacity:.14}
.hole{position:absolute;left:25px;width:28px;height:31px;border-radius:50%;background:#72604c;box-shadow:inset 4px 4px 7px #514431,3px 4px 2px #fff3d4}
h1,.note,.page{position:absolute;margin:0;font-weight:500;line-height:1;text-align:center}
h1{font-size:83px;top:88px;transform:rotate(-3deg);color:#403d30}
h1 svg{display:block;width:90%;height:28px;margin:2px auto}
.note{font-size:42px;color:#635c49;transform:rotate(-2deg);bottom:105px;letter-spacing:.01em}
.page{bottom:42px;left:47%;color:#736244;font-size:32px}
figure{margin:0;position:absolute;padding:13px;background:#fff9ed;box-shadow:2px 6px 12px #69542c52}
img{display:block;width:100%;height:auto}
figure:before,figure:after{content:'';position:absolute;z-index:2;width:44px;height:44px;background:#8b724c;opacity:.96;box-shadow:1px 2px 3px #55351762}
figure:before{top:-3px;left:-3px;clip-path:polygon(0 0,100% 0,0 100%)}
figure:after{right:-3px;bottom:-3px;clip-path:polygon(100% 0,100% 100%,0 100%)}
figcaption{position:absolute;top:calc(100% + 6px);left:0;right:0;font-size:51px;line-height:1.04;text-align:center;transform:rotate(-.7deg)}
`
await mkdir(path.join(root,'examples/pages'), { recursive:true })
const browser=await chromium.launch()
const expected=[]
try {
  const page=await browser.newPage({viewport:{width:1600,height:1200},offline:true})
  for(const [index,plate] of plates.entries()){
    const content=await Promise.all(plate.photos.map(async (photo,i)=>{
      const item=credits[photo]
      const [x,y,w]=geometry[index][i]
      const data=await url('examples/originals/'+item.file,'image/jpeg')
      return `<figure style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${plate.angles[i]}deg)"><img src="${data}" alt=""><figcaption>${item.title}</figcaption></figure>`
    }))
    const left=index===1?737:132
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${styles}</style><body>
      <canvas id="paper" width="1600" height="1200"></canvas>
      ${[125,580,1055].map(y=>'<i class="hole" style="top:'+y+'px"></i>').join('')}
      <h1 style="left:${left}px;width:760px">${plate.title}<svg viewBox="0 0 640 30"><path d="M75 15Q270 4 557 17Q430 11 163 22" stroke="#675f48" stroke-width="2.6" fill="none"/></svg></h1>
      <div class="note" style="left:${left}px;width:740px">${plate.note}</div><div class="page">— ${index+1} —</div>${content.join('')}`)
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(im=>im.decode()))
      const c=document.querySelector('canvas'), ctx=c.getContext('2d')
      const noise=ctx.createImageData(c.width,c.height)
      let seed=7331
      for(let i=0;i<noise.data.length;i+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        const n=(seed>>>24)
        noise.data[i]=n
        noise.data[i+1]=n
        noise.data[i+2]=n
        noise.data[i+3]=110
      }
      ctx.putImageData(noise,0,0)
    })
    const filename='pagina-0'+(index+1)+'.jpg'
    await page.screenshot({path:path.join(root,'examples/pages',filename),type:'jpeg',quality:92})
    const coordinates = await page.locator('figure img').evaluateAll(nodes=>nodes.map(im=>{
      const pos=im.getBoundingClientRect()
      return [(pos.left+pos.right)/3200,(pos.top+pos.bottom)/2400]
    }))
    expected.push({file:filename,title:plate.title,prints:plate.photos.map((id,i)=>({file:credits[id].file,center:coordinates[i]}))})
  }
} finally { await browser.close() }
await writeFile(path.join(root,'examples/pages.json'),JSON.stringify(expected,null,2)+'\n')
console.log('Composed three example pages from nine archive prints.')
