const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const root = path.resolve(__dirname, '..')

// CSS URLs resolve from the stylesheet. Dynamic scripts resolve from index.html.
function stamp(file, pattern, base = root) {
  const target = path.join(root, file)
  const src = fs.readFileSync(target, 'utf8')
  const next = src.replace(pattern, (_, asset) => {
    const bytes = fs.readFileSync(path.resolve(base, asset))
    return asset + '?v=' + crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  })
  if (next !== src) fs.writeFileSync(target, next)
}

stamp(
  'assets/css/studio.css',
  /(\.\.\/(?:images|fonts)\/[\w.-]+\.(?:webp|woff2))(?:\?v=\w+)?/g,
  path.join(root, 'assets/css')
)
stamp(
  'assets/js/portfolio.js',
  /(assets\/(?:generated\/window-rain\.js|images\/studio\.webp|js\/case-studies\.js))(?:\?v=\w+)?/g
)
stamp('assets/js/surfaces.js', /(assets\/generated\/(?:first-preview|previews)\.js)(?:\?v=\w+)?/g)
stamp('assets/js/start.js', /(assets\/[\w./-]+\.js)(?:\?v=\w+)?/g)
stamp('index.html', /(assets\/[\w./-]+\.(?:css|js|svg))(?:\?v=\w+)?/g)
