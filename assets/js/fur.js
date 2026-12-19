// The same deterministic pixel generator runs in a dedicated worker on the web
// and directly on the page for file previews or browsers without worker support.
function drawCoat() {
  let seed = 764
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Short fur strokes, anti-aliased directly into an ImageData tile.
  const rgb = new Uint8ClampedArray(1024 * 512 * 4)
  rgb.fill(128)
  for (let i = 0; i < 92000; i++) {
    const x = rnd() * 1024,
      y = rnd() * 512
    const length = 4 + rnd() * 17,
      flow =
        0.58 * Math.sin(x * 0.01227) + 0.21 * Math.cos(y * 0.095 + x * 0.037) + 0.35 * (rnd() - 0.5)
    const tone = Math.floor(18 + rnd() * 220)
    const row = Math.floor(y)
    const alpha = 0.5 + 0.44 * rnd()
    for (let j = 0; j < length; j++) {
      const xx = x + flow * j * (0.66 + (0.34 * j) / length)
      const ix = Math.floor(xx),
        off = (((row + j) & 511) << 12) + ((ix & 1023) << 2),
        f = xx - ix
      rgb[off] += (tone - rgb[off]) * alpha * (1 - f)
      const k = (off + 4) & (rgb.length - 1)
      rgb[k] += (tone - rgb[k]) * alpha * f
    }
  }
  for (let k = 0; k < rgb.length; k += 4) {
    rgb[k + 2] = rgb[k + 1] = rgb[k]
    rgb[k + 3] = 255
  }

  return rgb
}
if (typeof document === 'undefined') {
  const pixels = drawCoat()
  self.postMessage(pixels, [pixels.buffer])
  self.close()
} else {
  window.coatPixels = (async () => {
    if (location.protocol === 'file:' || !window.Worker) return drawCoat()
    try {
      const worker = new Worker(document.currentScript.src)
      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          worker.terminate()
          reject()
        }, 2500)
        worker.onmessage = ({ data }) => {
          clearTimeout(timer)
          resolve(data)
        }
        worker.onerror = () => {
          clearTimeout(timer)
          worker.terminate()
          reject()
        }
      })
    } catch {
      return drawCoat()
    }
  })()
}
