// Optional rebuild of the browser and lighting baker's shared Three.js subset.
// In a temporary directory install three@0.160.0 and esbuild@0.25.12, then
// run node tools/three.cjs <temporary-directory> followed by node tools/version.cjs.
const fs = require('node:fs')
const path = require('node:path')
const dir = path.resolve(process.argv[2] || '.')
const esbuild = require(require.resolve('esbuild', { paths: [dir] }))
const root = path.join(__dirname, '../assets')
const names = new Set(['REVISION'])
for (const file of ['room', 'surfaces', 'view']) {
  const src = fs.readFileSync(path.join(root, 'js', file + '.js'), 'utf8')
  for (const match of src.matchAll(/\bT\.(\w+)/g)) names.add(match[1])
}
esbuild.buildSync({
  stdin: {
    contents: 'export { ' + [...names].sort().join(', ') + " } from 'three'",
    resolveDir: dir,
  },
  outfile: path.join(root, 'vendor/three/three.min.js'),
  bundle: true,
  minify: true,
  target: 'es2020',
  supported: { 'template-literal': false },
  format: 'iife',
  globalName: 'THREE',
  banner: {
    js: '/*! Three.js r160 | Copyright 2010-2023 Three.js Authors | MIT, see three-license.txt */',
  },
  footer: { js: "if(typeof module==='object')module.exports=THREE;" },
})
