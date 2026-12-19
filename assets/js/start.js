// Ordered dynamic scripts fetch in parallel. Direct text visits skip WebGL.
function loadScript(src) {
  const script = document.createElement('script')
  script.async = false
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
  // Start the print fonts alongside Three and the geometry scripts.
  window.studioFonts = Promise.all([
    document.fonts.load('600 48px Plex'),
    document.fonts.load('20px Mono'),
  ]).catch(() => {})
  for (const src of [
    'assets/js/fur.js?v=5f91b9aab23a',
    'assets/generated/light.js?v=96db93998267',
    'assets/vendor/three/three.min.js?v=170c6789f432',
    'assets/js/room.js?v=70e9ea1f9009',
    'assets/js/surfaces.js?v=a0622b1f9ed6',
    'assets/js/view.js?v=e1cc93e886e4',
  ])
    loadScript(src)
}
const contentScript = loadScript('assets/js/portfolio.js?v=b5a469c3e308')
if (location.hash === '#text') {
  contentScript.onload = () => {
    if (location.hash === '#text') showText()
  }
  window.addEventListener('hashchange', loadRoom)
} else loadRoom()
