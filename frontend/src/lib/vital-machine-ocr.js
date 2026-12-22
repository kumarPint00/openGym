import { appBase } from './app-base.js'

import { canScanMachinePhoto } from './vital-machine-scan.js'
const targetEdge = 1600

function decode(url) {
  const image = new Image()
  return new Promise((resolve, reject)=>{
    image.onload = ()=>resolve(image)
    image.onerror = ()=>reject(new Error('invalid-photo'))
    image.src = url
  })
}

// The input is read into same-device memory. No data URLs in state/cache, uploads or persistent
// training records. Workers are explicitly stopped to release memory after this single scan.
export async function scanMachinePhoto(file, { signal } = {}) {
  if (!canScanMachinePhoto(file)) {
    throw new Error('invalid-photo')
  }
  const url = URL.createObjectURL(file)
  let worker, timer, closed = false
  const aborted = () => Object.assign(new Error('scan-cancelled'), { name:'AbortError' })
  const check = () => { if (closed || signal?.aborted) throw aborted() }
  const base = new URL(appBase()+'ocr/v1/', location.href).href
  let cancel
  const stop = () => cancel(aborted())
  try {
    const result = await Promise.race([
      new Promise((_, reject)=>{
        cancel = reject
        signal?.addEventListener('abort',stop,{once:true})
        timer = setTimeout(()=>reject(new Error('scan-timeout')),40000)
      }),
      (async ()=>{
        check()
        const img = await decode(url)
        check()
        const ratio = Math.min(1,targetEdge/Math.max(img.naturalWidth,img.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1,Math.round(ratio*img.naturalWidth))
        canvas.height = Math.max(1,Math.round(ratio*img.naturalHeight))
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
        const { default: { createWorker } } = await import(/* @vite-ignore */ base+'tesseract.esm.min.js')
        check()
        // Specify all three URLs; upstream's default for omitted assets is a third-party CDN.
        const instance = await createWorker('eng',1,{
          workerPath:base+'worker.min.js',
          workerBlobURL:false,
          corePath:base+'tesseract-core-lstm.wasm.js',
          langPath:base,
          // AAPT expands .gz assets in the Android APK, dropping the suffix.
          // The same pinned language bytes are served uncompressed by Capacitor.
          gzip: window.Capacitor?.getPlatform?.() !== 'android',
          cacheMethod:'none',
          errorHandler:e=>cancel(new Error(String(e))),
        })
        if (closed) { await instance.terminate(); throw aborted() }
        worker = instance
        check()
        await worker.setParameters({ tessedit_pageseg_mode:'11' })
        const { data } = await worker.recognize(canvas)
        return { text:data.text || '', confidence:data.confidence || 0 }
      })(),
    ])
    return result
  } finally {
    closed = true
    clearTimeout(timer)
    signal?.removeEventListener('abort',stop)
    URL.revokeObjectURL(url)
    if (worker) await worker.terminate()
  }
}
