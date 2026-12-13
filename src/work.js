import { matchAlbum } from './match.js'

// This file runs in a disposable worker. OpenCV.js and its WebAssembly bytes
// come from the same local build as the UI. No importScripts or fetch.
self.onmessage = async ({ data }) => {
  try {
    const cv = await self.cv
    const links = await matchAlbum(cv, data.pages, data.photos, {
      onProgress: progress => self.postMessage({ type:'progress', ...progress })
    })
    self.postMessage({ type:'done', links })
  } catch (error) {
    self.postMessage({ type:'failed', message: error?.message || 'Image comparison failed' })
  }
}
