const fs = require('fs'),
  T = require('../assets/vendor/three/three.min.js'),
  build = require('../assets/js/room.js')
const root = build(T),
  parts = []
const N = 256,
  K = 26,
  grid = new Uint8Array(N * N * N)
let count = 0
root.traverse((m) => {
  if (!m.isMesh) return
  const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
  const { position: P, normal: H } = g.attributes
  count += P.count
  const A = P.array,
    B = H.array
  parts.push([A, B, m.finish])
  for (let i = 0; i < A.length; i++) A[i] = (A[i] + (i % 3 === 1 ? 1 : 3.5)) * K
  const I = g.index.array
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3,
      b = I[i + 1] * 3,
      c = I[i + 2] * 3
    let x = A[a],
      y = A[a + 1],
      z = A[a + 2],
      u = A[b] - x,
      v = A[b + 1] - y,
      w = A[b + 2] - z,
      q = A[c] - x,
      r = A[c + 1] - y,
      s = A[c + 2] - z
    let n = Math.ceil(1.65 * Math.max(Math.hypot(u, v, w), Math.hypot(q, r, s)))
    for (let j = 0; j <= n; j++)
      for (let t = 0; t + j <= n; t++) {
        let X = x + (u * j + q * t) / n,
          Y = y + (v * j + r * t) / n,
          Z = z + (w * j + s * t) / n
        grid[(X | 0) + ((Y | 0) << 8) + ((Z | 0) << 16)] = 1
      }
  }
})
console.log('vertices', count)
let result = Buffer.alloc(count * 2),
  offset = 0
function ray(x, y, z, u, v, w, n, ao) {
  for (let j = 0; j < n; j++) {
    x += u
    y += v
    z += w
    if (grid[(x | 0) + ((y | 0) << 8) + ((z | 0) << 16)]) return ao ? Math.min(1, j / (j + 9)) : 0
  }
  return 1
}
let dirs = []
for (let j = 0; j < 96; j++) {
  let y = (j + 0.5) / 48 - 1,
    r = Math.sqrt(1 - y * y)
  dirs.push([Math.cos(j * 2.4) * r, y, Math.sin(j * 2.4) * r])
}
for (let [A, B, c] of parts) {
  for (let i = 0; i < A.length; i += 3) {
    let a = B[i],
      b = B[i + 1],
      d = B[i + 2],
      x = A[i] + a * 1.52,
      y = A[i + 1] + b * 1.52,
      z = A[i + 2] + d * 1.52
    let total = 0,
      wght = 0,
      window = 0
    for (let j = 0; j < dirs.length; j++) {
      let [u, v, w] = dirs[j],
        dot = a * u + b * v + d * w
      if (dot < 0.01) continue
      total += dot * ray(x, y, z, u * 1.16, v * 1.16, w * 1.16, 44, true)
      wght += dot
    }
    for (let j = 0; j < 36; j++) {
      let u = 0.62 * K - x,
        v = (2.9 + (j % 6) * 0.118) * K - y,
        w = (2.32 + Math.floor(j / 6) * 0.489) * K - z,
        L = Math.hypot(u, v, w)
      if (u * a + v * b + w * d > 0) window += ray(x, y, z, u / L, v / L, w / L, L - 4, false)
    }
    result[offset++] = Math.round((255 * total) / wght)
    result[offset++] = Math.round((255 * window) / 36)
  }
}
// Separate the two channels before compression. Ambient values change gradually
// along vertex rows, while the window channel has long runs of identical values.
const channels = Buffer.alloc(result.length)
for (let i = 0; i < count; i++) {
  channels[i] = result[2 * i] - (i ? result[2 * i - 2] : 0)
  channels[count + i] = result[2 * i + 1]
}
const packed = require('zlib').gzipSync(channels, { level: 9 }).toString('base64')
fs.writeFileSync(
  __dirname + '/../assets/generated/light.js',
  `document.currentScript.bake=(async()=>{
  const encoded='${packed}'
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const channels=new Uint8Array(await new Response(stream).arrayBuffer())
  const data=new Uint8Array(channels.length)
  for(let i=0,n=channels.length/2,value=0;i<n;i++){
    data[i*2]=value=(value+channels[i])&255
    data[i*2+1]=channels[n+i]
  }
  return data
})().catch(()=>null)
`
)
