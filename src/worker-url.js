import { inflateSync } from 'fflate'
import { fromBase64 } from './media.js'

let url
export function getWorkerURL() {
  if (!url) {
    const source = inflateSync(fromBase64(document.getElementById('engine').textContent.trim()))
    url = URL.createObjectURL(new Blob([source], {type:'text/javascript'}))
  }
  return url
}
