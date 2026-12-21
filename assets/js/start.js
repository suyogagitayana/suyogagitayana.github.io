// Ordered dynamic scripts fetch in parallel. Direct text visits skip WebGL.
function loadScript(src, independent = false) {
  const script = document.createElement('script')
  script.async = independent
  script.src = src
  script.onerror = () => {
    if (typeof showText === 'function') showText(true)
  }
  document.body.append(script)
  return script
}
function loadRoom() {
  window.removeEventListener('hashchange', loadRoom)
  document.getElementById('plain').hidden = true
  document.getElementById('studio').hidden = false
  // Lighting can decode independently while Three builds the room.
  window.studioBake = new Promise((resolve) => {
    const script = loadScript('assets/generated/light.js?v=667eebf8750d', true)
    script.onload = () => {
      resolve(script.bake)
      delete script.bake
    }
    script.onerror = () => resolve(null)
  })
  // Start the print fonts alongside Three and the geometry scripts.
  window.studioFonts = Promise.all([
    document.fonts.load('600 48px Plex'),
    document.fonts.load('20px Mono'),
  ]).catch(() => {})
  for (const src of [
    'assets/js/fur.js?v=5f91b9aab23a',
    'assets/vendor/three/three.min.js?v=1accd990b215',
    'assets/js/room.js?v=ecb94d3b8d5c',
    'assets/js/surfaces.js?v=2cbdac66f7f6',
    'assets/js/view.js?v=6a96a5b28324',
  ])
    loadScript(src)
}
const contentScript = loadScript('assets/js/portfolio.js?v=805faf6ef445')
if (location.hash === '#text') {
  contentScript.onload = () => {
    if (location.hash === '#text') showText()
  }
  window.addEventListener('hashchange', loadRoom)
} else loadRoom()
