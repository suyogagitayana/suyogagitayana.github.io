const fs = require('node:fs')
const path = require('node:path')
const { Script } = require('node:vm')
const { createHash } = require('node:crypto')
const root = path.resolve(__dirname, '..')
const issues = []
let count = 0
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(entry.name)) continue
    const file = path.join(dir, entry.name)
    const id = path.relative(root, file)
    if (
      entry.isSymbolicLink() ||
      /^(?:\.env(?:\..*)?|\.npmrc|\.netrc|.*\.(?:key|pem|pfx|p12|env)|id_rsa|id_ed25519)$/i.test(
        entry.name
      )
    ) {
      issues.push('Review private file or symlink ' + id)
      continue
    }
    if (entry.isDirectory()) {
      visit(file)
      continue
    }
    count++
    if (/\.(woff2|jpg|png|webp)$/i.test(file)) continue
    const text = fs.readFileSync(file, 'utf8')
    if (/\.(?:c?js)$/.test(file)) new Script(text, { filename: id })
    // Report paths only. Never print a potential credential.
    if (
      /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{30,}|sk-[\w-]{28,}|AIza[\w-]{35}|https?:\/\/[^\s/:]+:[^\s/]+@|(?:api[_-]?key|password|access[_-]?token|client[_-]?secret)\s*[:=]\s*['"][^'"]{6,}|[A-Za-z]:[\\/]Users[\\/]|\/(?:Users|home)\/[\w.-]+\//i.test(
        text
      )
    )
      issues.push('Review possible credential or local path in ' + id)
    if (!/\.(?:js|css|html)$/.test(id)) continue
    for (const [, name, version] of text.matchAll(
      /(?:['"(])((?:assets\/|\.\.\/)[\w./-]+\.(?:js|css|svg|jpg|png|webp|woff2))(?:\?v=([a-f0-9]+))?/g
    )) {
      const target = path.resolve(file.endsWith('.css') ? dir : root, name)
      if (!target.startsWith(root + path.sep) || !fs.existsSync(target))
        issues.push('Missing asset in ' + id + ' ' + name)
      else if (
        version &&
        createHash('sha256').update(fs.readFileSync(target)).digest('hex').slice(0, 12) !== version
      )
        issues.push('Refresh versions for ' + name)
    }
  }
}
visit(root)
if (issues.length) {
  console.error(issues.join('\n'))
  process.exitCode = 1
} else
  console.log(
    'Checked syntax, asset references and common secret patterns across ' + count + ' files.'
  )
