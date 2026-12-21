/* Coordinates in studio units, Y up. Shared by WebGL and the optional lighting baker. */
function makeStudio(T) {
  let seed = 96
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const PI = Math.PI,
    V = (...v) => new T.Vector3(...v)
  const root = new T.Group()
  function put(obj, p, x, y, z, rx = 0, ry = 0, rz = 0) {
    obj.position.set(x, y, z)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    p.add(obj)
    return obj
  }
  const group = (...a) => put(new T.Group(), ...a)
  function mesh(geo, c, ...args) {
    const m = new T.Mesh(geo, null)
    m.finish = c
    return put(m, ...args)
  }
  // Share immutable primitives until batching. Only sculpted or UV-edited
  // instances need writable geometry.
  function editable(mesh) {
    mesh.geometry = new T.BufferGeometry().copy(mesh.geometry)
    return mesh.geometry.attributes
  }
  const prototypes = new Map()
  function primitive(key, create) {
    if (!prototypes.has(key)) prototypes.set(key, create())
    return prototypes.get(key)
  }
  // Split each face near its edges for rounded joinery and baked contact shadows.
  function box(p, c, x, y, z, w, h, d, r = 0.012, rx = 0, ry = 0, rz = 0, minWidthSegments = 0) {
    r = Math.min(r, w * 0.47, h * 0.47, d * 0.47)
    // The shader handles grain and highlights per pixel. Only baked shadows
    // and the two bevel rings need intermediate samples on planar faces.
    const density =
      p === root && y < -0.06 && w > 8
        ? 1
        : c === 'sky' || c === 'code'
          ? 1
          : c === 'rug' || c === '#49505b' || c === oak
            ? 8
            : Math.max(w, h, d) > 1
              ? 6
              : 4
    const rings = minWidthSegments >= 16 ? 4 : 1
    const n = (a) => Math.ceil(a * density) + (r ? 2 * rings : 0)
    const nx = Math.max(minWidthSegments, n(w)),
      ny = minWidthSegments >= 16 ? Math.max(16, n(h)) : n(h),
      nz = n(d)
    const key = [w, h, d, r, nx, ny, nz, rings].join('/')
    const shape = primitive(key, () => {
      const geo = new T.BoxGeometry(w, h, d, nx, ny, nz)
      if (r) {
        const a = geo.attributes.position,
          b = geo.attributes.normal
        const bound = V(w / 2 - r, h / 2 - r, d / 2 - r),
          low = bound.clone().negate()
        const v = V(),
          q = V()
        function spread(t, len, steps) {
          if (rings > 1) {
            const i = (Math.abs(t) * steps) / len,
              mid = steps * 0.5 - rings
            const s =
              i <= mid ? (i * (len * 0.5 - r)) / mid : len * 0.5 - r + (r * (i - mid)) / rings
            return Math.sign(t) * s
          }
          return Math.abs(t) > len * 0.5 - 0.00001
            ? t
            : (t * (len - 2 * r) * steps) / len / (steps - 2)
        }
        for (let i = 0; i < a.count; i++) {
          v.set(spread(a.getX(i), w, nx), spread(a.getY(i), h, ny), spread(a.getZ(i), d, nz))
          q.copy(v).clamp(low, bound)
          v.sub(q)
          if (v.lengthSq() > 1e-10) {
            v.normalize()
            b.setXYZ(i, v.x, v.y, v.z)
            v.multiplyScalar(r).add(q)
          } else v.copy(q)
          a.setXYZ(i, v.x, v.y, v.z)
        }
      }
      return geo
    })
    return mesh(shape, c, p, x, y, z, rx, ry, rz)
  }
  function cyl(p, c, x, y, z, r, h, t = r, rx = 0, rz = 0, seg = 24) {
    return mesh(
      primitive(
        ['c', t, r, h, seg].join('/'),
        () => new T.CylinderGeometry(t, r, h, seg, Math.ceil(h * 6))
      ),
      c,
      p,
      x,
      y,
      z,
      rx,
      0,
      rz
    )
  }
  function oval(p, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, n = 16) {
    return mesh(
      primitive(['oval', n, w, h, d].join('/'), () => {
        const sphere = primitive(n, () => new T.SphereGeometry(1, n, (n * 0.65) | 0))
        return new T.BufferGeometry().copy(sphere).scale(w, h, d)
      }),
      c,
      p,
      x,
      y,
      z,
      rx,
      ry,
      rz
    )
  }
  function loop(p, c, x, y, z, r, t, rx = 0, ry = 0) {
    const ring = primitive(['ring', r, t].join('/'), () => new T.TorusGeometry(r, t, 8, 36))
    return mesh(ring, c, p, x, y, z, rx, ry)
  }
  function line(p, c, a, b, r, t = r) {
    let v = V(...a),
      w = V(...b),
      mid = v.clone().lerp(w, 0.5)
    const m = cyl(p, c, ...mid.toArray(), r, v.distanceTo(w), t, 0, 0, 9)
    m.quaternion.setFromUnitVectors(V(0, 1, 0), w.sub(v).normalize())
    return m
  }
  function wire(p, c, points, r) {
    return mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((v) => V(...v))), 24, r, 7),
      c,
      p,
      0,
      0,
      0
    )
  }
  const blk = '#191b23',
    ink = '#252830',
    steel = '#595861',
    iron = '#363941',
    oak = 'wood:bc8158',
    dark = 'wood:734432',
    wood = 'wood:9b6444',
    brass = '#c1864b',
    ivory = '#ede0ca',
    led = 'lit:ffe3a1',
    blue = 'lit:92e6ff'
  const covers = ['#a55332', '#ce9c66', '#374966', '#d3c6ae', '#314e48', '#232734', '#83432a']
  // Each blade bends away from the stem. The two sides share the vein pattern.
  function leaf(parent, col, length, width, bend, twist, trailing = false) {
    const points = [],
      uv = [],
      indices = [],
      cols = 8,
      rows = 14
    for (let side = 0; side < 2; side++) {
      for (let j = 0; j <= rows; j++) {
        const t = j / rows
        const profile =
          Math.pow(Math.sin(PI * t), trailing ? 0.58 : 0.74) *
          (trailing ? 1.22 - 0.72 * t : 0.82 + 0.31 * t)
        for (let i = 0; i <= cols; i++) {
          const u = (i / cols) * 2 - 1
          const edge = width * profile * u
          const ripple = 0.036 * width * Math.sin(t * 17 + twist) * u * u
          const cup = profile * width * (0.42 * Math.abs(u) - 0.29 * u * u) + ripple
          const x =
            length * bend * t * t - edge * Math.sin(t * twist) - cup + (side ? 1 : -1) * 0.0013
          points.push(x, length * t - 0.038 * length * u * u * profile, edge * Math.cos(t * twist))
          uv.push(i / cols, t)
          if (i && j) {
            const d = points.length / 3 - 1,
              a = d - cols - 2,
              b = a + 1,
              c = d - 1
            indices.push(...(side ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
          }
        }
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const blade = mesh(geometry, col, parent, 0, 0, 0)
    blade.leaf = true
  }
  function pot(p, x, y, z, s, finish = ivory, trail = 0, underSill = false) {
    const g = group(p, x, y, z)
    g.scale.setScalar(s)
    cyl(g, finish, 0, 0.16, 0, 0.16, 0.32, 0.21)
    cyl(g, finish, 0, 0.3, 0, 0.22, 0.065)
    cyl(g, '#241b19', 0, 0.336, 0, 0.19, 0.01)
    const stems = []
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        l = 0.36 + rand() * 0.34,
        b = 0.15 + (i / 21) * 1.04
      const f = group(g, 0, 0.327, 0, 0, a, -b)
      stems.push(f)
      // Turn the rear blade away from the window ledge.
      if (underSill && i === 3) f.rotation.y -= 0.56
      const col = ['#427545', '#598a45', '#79984b', '#347052', '#4a7841'][i % 5]
      const stalk = l * (0.35 + 0.075 * Math.sin(i * 7))
      line(f, '#586634', [0, 0, 0], [0.012, stalk + 0.003, 0], 0.006, 0.004)
      const joint = group(f, 0.012, stalk, 0, 0, Math.sin(a) * 0.32, -0.14)
      leaf(
        joint,
        col,
        l * 0.78,
        l * (0.152 + 0.04 * Math.cos(i * 3)),
        0.19 + (0.35 * i) / 19,
        0.53 * Math.sin(i * 5)
      )
    }
    for (let j = 0; j < trail; j++) {
      const xx = (j - 1) * 0.124,
        length = 6 + Math.floor(rand() * 6)
      const tip = (i) => [
        xx + 0.046 * Math.sin(i * 0.63 + j),
        0.36 - i * 0.112,
        0.21 + 0.028 * j + 0.021 * Math.sin(i + j),
      ]
      wire(g, '#536733', [[0, 0.34, 0.05], ...Array.from({ length }, (_, i) => tip(i))], 0.005)
      for (let i = 0; i < length; i++) {
        const u = i % 2 ? 1 : -1
        const joint = group(g, ...tip(i), u * 0.55, PI / 2 + 0.34 * Math.cos(i), PI)
        leaf(joint, i % 3 ? '#55863d' : '#90a954', 0.185, 0.069, -0.27, 0.35 * u, true)
      }
    }
    return stems
  }
  function books(p, x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const w = 0.052 + rand() * 0.077,
        h = 0.29 + rand() * 0.22
      box(p, covers[i % covers.length], x + w / 2, y + h / 2, z, w, h, 0.25, 0.005)
      for (let v of [0.055, h - 0.037])
        box(p, rand() > 0.4 ? brass : ivory, x + w / 2, y + v, z + 0.127, w * 0.86, 0.012, 0.005, 0)
      x += w + 0.006
    }
  }

  // Floating plinth, staggered floor and skirting
  box(root, blk, 1.105, -0.21, 1.488, 8.55, 0.32, 8.616, 0.065)
  box(root, '#4b4342', 1.105, -0.09, 1.488, 8.57, 0.09, 8.63, 0.025)
  for (let i = 0; i < 26; i++) {
    const z = -2.54 + 0.326 * i
    let x = -3.06
    while (x < 5.34) {
      let w = Math.min(5.385 - x, 1.3 + rand() * 2.6)
      box(
        root,
        ['wood:a7795b', 'wood:ae8061', 'wood:9d7257', 'wood:9a7053'][i % 4],
        x + w / 2,
        -0.04,
        z,
        w - 0.008,
        0.08,
        0.324,
        0.006
      )
      x += w
    }
  }
  const wall = '#49505b',
    edge = '#282c38'
  box(root, wall, 1.105, 2.15, -2.695, 8.54, 4.34, 0.21, 0.024)
  const left = group(root, -3.04, 0, 0, 0, PI / 2)
  box(left, wall, 0, 0.61, 0, 5.6, 1.23, 0.21, 0)
  box(left, wall, 0, 4, 0, 5.6, 0.64, 0.21, 0)
  for (let u of [-1, 1]) box(left, wall, u * 2.245, 2.45, 0, 1.11, 2.46, 0.21, 0)
  box(left, edge, -1.488, 4.33, 0, 8.616, 0.13, 0.26, 0.022)
  box(root, edge, 1.105, 4.33, -2.7, 8.55, 0.13, 0.26, 0.022)
  box(left, edge, -5.715, 2.15, 0, 0.15, 4.35, 0.25, 0.02)
  box(root, edge, 5.305, 2.15, -2.7, 0.15, 4.35, 0.25, 0.02)
  box(root, ink, 1.145, 0.085, -2.545, 8.29, 0.17, 0.095)
  box(left, ink, -1.488, 0.085, 0.15, 8.45, 0.17, 0.095)
  box(left, 'sky', 0, 2.44, -0.07, 3.5, 2.55, 0.018, 0)
  for (let u of [-1, 1]) {
    box(left, blk, u * 1.71, 2.45, 0.05, 0.115, 2.64, 0.31)
    box(left, blk, 0, 2.45 + u * 1.24, 0.05, 3.5, 0.12, 0.31)
    box(left, ink, u * 0.65, 2.45, 0.052, 0.056, 2.4, 0.09)
  }
  box(left, ink, 0, 2.99, 0.06, 3.4, 0.055, 0.1)
  // Recessed sash, sill, rail and latch
  for (const u of [-1, 1]) {
    box(left, iron, u * 1.617, 2.445, 0.102, 0.033, 2.385, 0.104, 0.006)
    box(left, steel, 0, 2.45 + u * 1.149, 0.098, 3.24, 0.026, 0.087, 0.004)
  }
  box(left, brass, -0.65, 2.242, 0.131, 0.073, 0.251, 0.041)
  box(left, blk, -0.65, 2.309, 0.185, 0.052, 0.046, 0.096)
  box(left, brass, -0.65, 2.21, 0.226, 0.038, 0.227, 0.035)
  box(left, oak, 0, 1.18, 0.14, 3.75, 0.108, 0.49)
  box(left, dark, 0, 3.75, 0.16, 3.71, 0.13, 0.26)
  // Store slat number in the unused wood UV channel. A single draw handles
  // the stacked and deployed states without rebuilding geometry.
  for (let i = 0; i < 13; i++) {
    const slat = box(left, wood, 0, 3.662 - i * 0.035, 0.288, 3.58, 0.021, 0.217, 0.004)
    slat.motion = 'blinds'
    const uv = editable(slat).uv
    for (let j = 0; j < uv.count; j++) uv.setY(j, i)
  }
  for (const u of [-1, 1]) {
    const tape = box(left, dark, u * 1.4, 3.455, 0.404, 0.035, 0.43, 0.013, 0.003)
    tape.motion = 'tapes'
  }
  // The guide projects past the leading edge of the stacked slats.
  box(left, brass, -1.59, 3.735, 0.376, 0.081, 0.062, 0.194, 0.016)
  cyl(left, brass, -1.59, 3.704, 0.457, 0.028, 0.056)
  const pull = group(left, 0, 0, 0)
  root.userData.pull = left.localToWorld(V(-1.59, 3.702, 0.457))
  line(pull, ivory, [-1.59, 3.702, 0.457], [-1.59, 2.579, 0.457], 0.012)
  cyl(pull, brass, -1.59, 2.628, 0.457, 0.024, 0.034)
  cyl(pull, oak, -1.59, 2.57, 0.457, 0.037, 0.103)
  pull.children.forEach((m) => (m.motion = 'pull'))
  for (let i = 0; i < 15; i++)
    box(root, wood, -2.81 + i * 0.117, 2.17, -2.53, 0.082, 4.24, 0.108, 0.009)
  box(root, led, -1.094, 2.19, -2.529, 0.022, 4.19, 0.033, 0)

  // Floating shelf and reading nook
  function shelf(x, y, w) {
    box(root, wood, x, y, -2.33, w, 0.09, 0.5)
    box(root, led, x, y - 0.05, -2.43, w - 0.12, 0.025, 0.065)
    for (let u of [-1, 1])
      box(root, blk, x + u * (w / 2 - 0.18), y - 0.135, -2.53, 0.052, 0.24, 0.085)
  }
  shelf(-1.834, 3.31, 1.97)
  const stems = pot(root, -2.47, 3.36, -2.22, 0.91, ivory, 3)
  // Fan the back stems along the paneling and turn the corner leaf into the room.
  stems[6].rotation.y = 2.64
  stems[11].rotation.y = 0.28
  stems[11].rotation.z = -0.39
  stems[14].rotation.y = 2.81
  stems[16].rotation.y = 0.29
  stems[16].rotation.z = -0.67
  stems[17].rotation.y = 4.01
  // Matched reading dolls with cocoa and gray owl faces.
  for (const gray of [false, true]) {
    const doll = group(root, gray ? -1.209 : -1.707, 3.355, -2.297, 0, gray ? 0.13 : 0.34)
    const cocoa = '#a7663c',
      black = '#37252a',
      body = gray ? '#94959e' : cocoa
    const trim = gray ? '#44444e' : cocoa,
      cover = gray ? '#efae34' : '#2eacc1'
    oval(doll, body, 0, 0.116, 0, 0.154, 0.127, 0.127)
    const head = group(
      doll,
      0,
      0.328,
      0,
      gray ? 0.18 : 0.095,
      gray ? -0.08 : 0.06,
      gray ? 0.09 : -0.05
    )
    oval(head, body, 0, 0, 0, 0.21, 0.177, 0.174, 0, 0, 0, 28)
    const feathers = gray ? '#d6d1c5' : '#f3c999'
    line(head, '#e99731', [0, -0.032, 0.183], [0, -0.068, 0.197], 0.021, 0.005)
    oval(head, '#ffc565', 0, -0.032, 0.183, 0.021, 0.011, 0.021)
    oval(head, feathers, 0, 0.089, 0.15, 0.01, 0.016, 0.005, -0.48)
    // Both covers turn around one tilted spine. The paper arches away
    // from the boards, exposing the page edges above the binding.
    const book = group(doll, 0, 0.084, 0.207, 0.86)
    book.scale.set(0.9, 0.96, 0.94)
    cyl(book, cover, 0, 0, 0, 0.009, 0.087, 0.009, 0, 0, 12)
    for (const end of [-1, 1]) oval(book, cover, 0, end * 0.043, 0, 0.009, 0.004, 0.009, 0, 0, 0, 8)
    function leafBlock(side, color, width, height, depth, offset, bow) {
      const block = box(book, color, 0, 0, 0, width, height, depth, 0.002, 0, 0, 0, 10)
      const a = editable(block).position
      for (let i = 0; i < a.count; i++) {
        const t = 0.5 + (side * a.getX(i)) / width
        const arch = Math.sin(PI * t)
        const z = offset - 0.057 * t - 0.003 * arch
        a.setXYZ(i, side * width * t, a.getY(i) + 0.006 * t + bow * arch, a.getZ(i) + z)
      }
      block.geometry.computeVertexNormals()
    }
    for (const s of [-1, 1]) {
      // Rounded ear tufts and a continuous pale facial disc.
      oval(head, body, s * 0.139, 0.117, -0.007, 0.043, 0.077, 0.046, 0, 0, -s * 0.59)
      oval(head, feathers, s * 0.033, 0.101, 0.139, 0.009, 0.015, 0.005, -0.54, s * 0.23, -s * 0.42)
      const mask = group(head, s * 0.078, -0.026, 0.132, 0, s * 0.36)
      oval(mask, feathers, 0, 0, 0, 0.107, 0.092, 0.048, 0, 0, s * 0.14, 28)
      if (gray) {
        wire(
          mask,
          black,
          [
            [-0.024, 0.006, 0.047],
            [0, -0.005, 0.049],
            [0.024, 0.006, 0.047],
          ],
          0.005
        )
      } else {
        oval(mask, black, 0, 0.005, 0.047, 0.022, 0.026, 0.009)
        oval(mask, '#fff8db', -0.005, 0.012, 0.056, 0.0055, 0.0055, 0.002)
      }
      oval(
        mask,
        gray ? '#e59886' : '#e98664',
        s * 0.035,
        -0.026,
        0.044,
        0.023,
        0.011,
        0.004,
        -0.25,
        s * 0.18
      )
      oval(doll, trim, s * 0.078, 0.043, 0.097, 0.049, 0.044, 0.063, -0.3)
      leafBlock(s, cover, 0.111, 0.088, 0.012, 0, 0.004)
      leafBlock(s, '#e4caa1', 0.105, 0.084, 0.012, -0.011, 0.009)
      leafBlock(s, '#fff3d8', 0.102, 0.085, 0.011, -0.021, 0.011)
      oval(doll, body, s * 0.108, 0.107, 0.168, 0.037, 0.046, 0.042, 0.62, 0, s * 0.38)
    }
  }
  const clock = group(root, 0.346, 3.547, -2.512)
  cyl(clock, blk, 0, 0, 0, 0.397, 0.088, 0.397, PI / 2, 0, 64)
  loop(clock, brass, 0, 0, 0.05, 0.36, 0.018)
  // Map the cylinder cap's radial UVs to an upright dial.
  const dial = cyl(clock, 'clock', 0, 0, 0.05, 0.351, 0.013, 0.351, PI / 2, 0, 64)
  const uv = editable(dial).uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i))
  root.userData.frame = V(2.257, 3.895, -2.566)
  box(root, blk, 2.257, 3.12, -2.516, 1.09, 1.55, 0.1).motion = 'frame'
  box(root, '#e6d8bb', 2.257, 3.12, -2.457, 1.002, 1.46, 0.024, 0).motion = 'frame'
  // The small brass picture light washes the print and the wall behind it.
  for (let x of [2.07, 2.44]) line(root, brass, [x, 3.997, -2.58], [x, 4.023, -2.28], 0.017)
  cyl(root, brass, 2.257, 4.023, -2.28, 0.043, 0.84, 0.043, 0, PI / 2)
  box(root, led, 2.257, 3.991, -2.285, 0.75, 0.018, 0.037)
  // Window console with turntable, vinyl and greenery
  const consoleUnit = group(left, -0.23, 0, 0.548)
  for (let x of [-1.09, 1.09])
    for (let z of [-0.29, 0.29]) cyl(consoleUnit, blk, x, 0.1, z, 0.042, 0.2)
  for (let y of [0.19, 0.807]) box(consoleUnit, wood, 0, y, 0, 2.51, 0.075, 0.817)
  for (let x of [-1.22, -0.35, 0.42, 1.22]) box(consoleUnit, wood, x, 0.49, 0, 0.066, 0.61, 0.8)
  box(consoleUnit, dark, 0, 0.49, -0.37, 2.5, 0.55, 0.04)
  books(consoleUnit, -1.145, 0.23, 0.2, 7)
  books(consoleUnit, 0.485, 0.23, 0.2, 6)
  box(consoleUnit, blk, 0, 0.412, 0.09, 0.63, 0.31, 0.6)
  box(consoleUnit, steel, 0, 0.412, 0.399, 0.63, 0.307, 0.02)
  for (let x of [-0.208, 0.208]) cyl(consoleUnit, blk, x, 0.418, 0.43, 0.068, 0.062, 0.068, PI / 2)
  box(consoleUnit, led, 0, 0.426, 0.413, 0.16, 0.024, 0.022)
  box(consoleUnit, ink, -0.2, 0.902, 0.018, 1.06, 0.125, 0.72, 0.03)
  cyl(consoleUnit, '#77706b', -0.314, 0.977, 0.045, 0.317, 0.035)
  cyl(consoleUnit, '#101016', -0.314, 1, 0.045, 0.307, 0.016)
  for (let r of [0.16, 0.218, 0.268])
    loop(consoleUnit, iron, -0.314, 1.009, 0.045, r, 0.003, PI / 2)
  cyl(consoleUnit, '#b45c32', -0.314, 1.01, 0.045, 0.108, 0.017)
  cyl(consoleUnit, steel, -0.314, 1.024, 0.045, 0.016, 0.03)
  cyl(consoleUnit, steel, 0.173, 1, -0.188, 0.071, 0.086)
  const armPivot = group(consoleUnit, 0, 0, 0)
  root.userData.stylus = consoleUnit.localToWorld(V(0.173, 1.05, -0.188))
  line(armPivot, ivory, [0.173, 1.05, -0.188], [-0.086, 1.05, 0.193], 0.014)
  box(armPivot, brass, -0.086, 1.042, 0.193, 0.051, 0.046, 0.074)

  armPivot.children.forEach((m) => (m.motion = 'stylus'))
  // Survey mech with a monocular helmet, turbine guard and articulated limbs.
  const model = group(consoleUnit, 0.811, 0.845, 0.065, 0, -0.54)
  model.scale.setScalar(0.45)
  const armor = '#468782',
    joint = '#252c39',
    panel = '#b4c4bb',
    sole = '#283846',
    copper = '#e6934d'
  function plate(parent, color, x, y, z, w, h, d, angle = 0, lean = 0) {
    return box(
      parent,
      color,
      x,
      y,
      z,
      w,
      h,
      d,
      Math.min(0.024, 0.13 * Math.min(w, h, d)),
      lean,
      0,
      angle
    )
  }
  for (const side of [-1, 1]) {
    const foot = group(model, side * 0.33, 0, 0.015, 0, side * 0.24)
    plate(foot, sole, 0, 0.045, 0.06, 0.213, 0.086, 0.365)
    plate(foot, armor, 0, 0.116, 0.051, 0.202, 0.091, 0.273, 0, 0.23)
    plate(foot, joint, 0, 0.163, -0.018, 0.147, 0.101, 0.14)
    const leg = group(model, side * 0.33, 0.17, 0, 0, 0, side * 0.207)
    plate(leg, armor, 0, 0.169, 0, 0.172, 0.33, 0.203)
    plate(leg, armor, 0, 0.294, -0.022, 0.211, 0.22, 0.248, 0, -0.09)
    plate(leg, panel, 0, 0.086, 0.102, 0.191, 0.113, 0.066, 0, -0.32)
    plate(leg, joint, 0, 0.409, 0, 0.138, 0.124, 0.159)
    cyl(leg, panel, 0, 0.407, 0, 0.064, 0.208, 0.064, 0, PI / 2, 10)
    plate(leg, armor, 0, 0.394, 0.111, 0.157, 0.189, 0.092, 0, 0.24)

    plate(leg, panel, 0, 0.621, 0, 0.176, 0.328, 0.192)
    plate(leg, joint, 0, 0.77, 0, 0.188, 0.068, 0.211)
    cyl(model, copper, side * 0.204, 0.978, 0, 0.089, 0.065, 0.089, 0, PI / 2)
    oval(model, armor, side * 0.356, 1.404, 0, 0.151, 0.139, 0.168)
    cyl(model, copper, side * 0.479, 1.404, 0, 0.094, 0.06, 0.094, 0, PI / 2)
    const arm = group(model, side * 0.369, 1.41, 0, 0, 0, side < 0 ? -0.3 : 0.148)
    plate(arm, joint, 0, -0.155, 0, 0.098, 0.38, 0.129)
    plate(arm, panel, 0, -0.179, 0, 0.141, 0.183, 0.166)
    plate(arm, panel, 0, -0.056, 0.12, 0.234, 0.055, 0.044, side * 0.18)
    if (side > 0) {
      plate(arm, armor, 0, -0.396, 0.038, 0.179, 0.211, 0.199, 0, -0.23)
      plate(arm, joint, 0, -0.546, 0.078, 0.139, 0.131, 0.143)
      plate(arm, steel, -0.061, -0.53, 0.128, 0.051, 0.069, 0.083)
    } else {
      // Bend the elbow so the wrist sits in front of the hip.
      plate(arm, armor, 0, -0.385, 0.085, 0.174, 0.228, 0.177, 0, -0.65)
      plate(arm, panel, 0, -0.473, 0.154, 0.145, 0.054, 0.15, 0, -0.65)
      oval(arm, joint, 0, -0.498, 0.176, 0.06, 0.068, 0.062)
    }
  }

  box(model, joint, 0, 1, 0, 0.405, 0.19, 0.252, 0.056)
  cyl(model, panel, 0, 1.145, 0, 0.161, 0.175, 0.143, 0, 0, 12)
  cyl(model, joint, 0, 1.157, 0, 0.165, 0.042, 0.165, 0, 0, 12)
  box(model, armor, 0, 1.358, 0, 0.529, 0.312, 0.337, 0.095)
  box(model, joint, 0, 1.354, -0.205, 0.32, 0.361, 0.14, 0.043)
  for (const k of [-1, 1]) {
    cyl(model, panel, k * 0.178, 1.345, -0.201, 0.056, 0.394)
    plate(model, copper, k * 0.17, 1.378, 0.167, 0.148, 0.052, 0.032, k * 0.41)
  }
  cyl(model, joint, 0, 1.34, 0.171, 0.109, 0.053, 0.109, PI / 2)
  loop(model, copper, 0, 1.34, 0.201, 0.082, 0.014)
  cyl(model, 'lit:acffe5', 0, 1.34, 0.205, 0.051, 0.017, 0.051, PI / 2)
  cyl(model, joint, 0, 1.537, 0, 0.095, 0.112)
  const helmet = group(model, 0, 1.692, 0.012, 0.05, 0.14)
  box(helmet, panel, 0, 0, 0, 0.382, 0.263, 0.302, 0.089)
  box(helmet, joint, 0, 0, 0.132, 0.35, 0.172, 0.098, 0.047)
  loop(helmet, copper, 0, 0, 0.184, 0.081, 0.015)
  oval(helmet, 'lit:a8ffec', 0, 0, 0.182, 0.054, 0.054, 0.024)
  line(helmet, joint, [-0.143, 0.04, -0.082], [-0.192, 0.228, -0.117], 0.015)
  oval(helmet, copper, -0.192, 0.228, -0.117, 0.027, 0.027, 0.027)
  // A round finned guard replaces the old heraldic shield.
  const guard = group(model, 0.535, 1.067, 0.094, 0, 0.79)
  cyl(guard, joint, 0, 0, 0, 0.328, 0.105, 0.328, PI / 2, 0, 12)
  cyl(guard, armor, 0, 0, 0.056, 0.302, 0.04, 0.302, PI / 2, 0, 12)
  loop(guard, copper, 0, 0, 0.08, 0.262, 0.014)
  for (let i = 0; i < 8; i++) {
    const fin = group(guard, 0, 0, 0, 0, 0, (i * PI) / 4)
    plate(fin, panel, 0, 0.175, 0.085, 0.043, 0.118, 0.021, 0.38)
  }
  cyl(guard, joint, 0, 0, 0.097, 0.119, 0.046, 0.119, PI / 2)
  cyl(guard, copper, 0, 0, 0.122, 0.072, 0.016, 0.072, PI / 2)
  // The palm wraps around a separate grip; the rifle sits beyond the knuckles.
  const hand = group(model, -0.539, 0.899, 0.222, 0.98, 0, 0.61)
  const graphite = '#252934',
    glove = '#778192'
  plate(hand, graphite, 0, 0.056, 0, 0.056, 0.321, 0.065)
  plate(hand, joint, 0, -0.106, 0, 0.079, 0.039, 0.086)
  plate(hand, glove, 0, 0, -0.055, 0.14, 0.14, 0.068)
  plate(hand, panel, -0.061, 0, -0.027, 0.037, 0.136, 0.098)
  for (let i = 0; i < 4; i++) {
    const y = 0.059 - i * 0.038
    plate(hand, glove, -0.048, y, 0.026, 0.046, 0.032, 0.082)
    plate(hand, '#96a0af', -0.009, y, 0.058, 0.083, 0.031, 0.036)
  }
  plate(hand, steel, 0.055, 0.029, 0.016, 0.047, 0.081, 0.065, -0.21)
  const rifle = group(hand, 0, 0.214, 0)
  plate(rifle, graphite, 0, 0, 0.076, 0.114, 0.132, 0.405)
  plate(rifle, joint, 0, 0.024, 0.092, 0.125, 0.096, 0.282)
  plate(rifle, steel, 0, 0.103, 0.123, 0.076, 0.058, 0.152)
  plate(rifle, graphite, 0, -0.103, 0.196, 0.053, 0.136, 0.06, 0, -0.32)
  cyl(rifle, graphite, 0, 0, 0.504, 0.033, 0.481, 0.033, PI / 2, 0, 12)
  cyl(rifle, steel, 0, 0, 0.298, 0.049, 0.085, 0.049, PI / 2, 0, 12)
  cyl(rifle, joint, 0, 0, 0.744, 0.045, 0.092, 0.045, PI / 2, 0, 12)
  cyl(rifle, '#11141a', 0, 0, 0.792, 0.029, 0.005, 0.029, PI / 2, 0, 12)
  cyl(rifle, copper, 0, 0, 0.661, 0.046, 0.07, 0.046, PI / 2, 0, 12)

  pot(left, -1.994, 0, 0.704, 1.538, '#b77c4b', 0, true)

  // Walnut desk, drawer pedestal, mat and raised displays
  const desk = group(root, 0.23, 1.27, -1.728)
  box(desk, oak, 0.235, -0.078, 0, 4.51, 0.156, 1.489, 0.034)
  box(desk, led, 0.235, -0.098, -0.75, 4.36, 0.043, 0.026)
  for (let z of [-0.547, 0.547]) box(desk, ink, -1.804, -0.707, z, 0.09, 1.11, 0.09)
  box(desk, ink, -1.804, -1.223, 0, 0.095, 0.09, 1.22)
  box(desk, blk, 0.245, -0.244, -0.566, 4.14, 0.158, 0.088)
  box(desk, ink, 1.853, -0.73, 0, 1.033, 1.106, 1.26, 0.036)
  for (let i = 0; i < 3; i++) {
    const y = -0.359 - i * 0.345
    box(desk, '#45444a', 1.85, y, 0.65, 0.978, 0.321, 0.052, 0.017)
    box(desk, blk, 1.85, y + 0.072, 0.681, 0.342, 0.036, 0.043)
  }
  box(desk, '#323337', 0.02, 0.015, 0.26, 2.306, 0.027, 0.84, 0.014)
  box(desk, wood, 0.117, 0.211, -0.42, 2.612, 0.068, 0.46)
  for (let x of [-1.076, 1.31]) box(desk, iron, x, 0.106, -0.42, 0.066, 0.212, 0.41)
  function monitor(x, z, w, h, yaw, screen) {
    let g = group(desk, x, 0.259, z, 0, yaw)
    box(g, iron, 0, 0.026, 0, 0.533, 0.051, 0.32)
    box(g, steel, 0, 0.255, 0, 0.119, 0.5, 0.11)
    box(g, blk, 0, h / 2 + 0.124, 0.057, w, h, 0.107, 0.038)
    box(g, screen, 0, h / 2 + 0.13, 0.114, w - 0.078, h - 0.086, 0.012, 0)
    box(g, blue, w * 0.44, 0.149, 0.115, 0.035, 0.009, 0.011)
  }
  monitor(0.117, -0.424, 2.144, 1.15, -0.036, 'code')

  box(desk, ink, 0.117, 1.563, -0.347, 0.865, 0.059, 0.091)
  box(desk, led, 0.117, 1.539, -0.307, 0.833, 0.015, 0.022)
  const keys = group(desk, -0.097, 0.064, 0.311, -0.034)
  box(keys, '#c2b8ab', 0, 0, 0, 1.078, 0.065, 0.43, 0.02)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 14; j++) {
      if (i === 4 && j > 3 && j < 10) continue
      let space = i === 4 && j === 3
      box(
        keys,
        (!i && !j) || (i === 2 && j === 13)
          ? '#d77833'
          : j === 13 || !j || i === 4
            ? '#797a7e'
            : ivory,
        (j - 6.5 + (space ? 3 : 0)) * 0.075,
        0.048,
        (i - 2) * 0.08,
        space ? 0.52 : 0.067,
        0.043,
        0.069,
        0.008
      )
    }
  // A split shell with a flatter nose, thumb waist and raised palm rest.
  const mouse = group(desk, 0.797, 0.031, 0.338, 0, -0.12)
  box(mouse, '#302e30', 0, 0.018, 0, 0.147, 0.036, 0.271, 0.017)
  const shell = new T.BoxGeometry(2, 2, 2, 16, 6, 24),
    mp = shell.attributes.position
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i),
      z = mp.getZ(i),
      y = (mp.getY(i) + 1) * 0.5
    const width = 0.095 * (1 - 0.24 * Math.pow(z, 6) - 0.043 * Math.cos(4 * z + 0.6) + 0.035 * z)
    const height = 0.112 + 0.017 * z - 0.038 * z * z - 0.021 * x * x
    mp.setXYZ(
      i,
      x * width * (0.89 + 0.12 * Math.sin(y * 2.7)),
      0.014 + y * height,
      z * 0.155 * (1 - (0.165 + 0.064 * z) * x ** 6)
    )
  }
  shell.computeVertexNormals()
  mesh(shell, ivory, mouse, 0, 0, 0)
  wire(
    mouse,
    ink,
    [
      [0, 0.073, -0.155],
      [0, 0.102, -0.109],
      [0, 0.118, -0.045],
      [0, 0.129, 0.024],
    ],
    0.003
  )
  wire(
    mouse,
    '#685a54',
    [
      [-0.077, 0.114, 0.04],
      [0, 0.129, 0.024],
      [0.077, 0.114, 0.04],
    ],
    0.0022
  )
  cyl(mouse, ink, 0, 0.115, -0.064, 0.03, 0.026, 0.03, 0, PI / 2, 16)
  cyl(mouse, steel, 0, 0.115, -0.064, 0.031, 0.013, 0.031, 0, PI / 2, 16)
  // Leather notebook, elastic band and pen
  const notes = group(desk, 1.966, 0, 0.39, 0, -0.105)
  notes.scale.setScalar(0.698)
  box(notes, '#653521', 0, 0.056, 0, 0.63, 0.098, 0.816, 0.034)
  box(notes, '#ebd5a5', 0.012, 0.081, 0, 0.585, 0.061, 0.787)
  box(notes, '#80452c', 0, 0.122, 0, 0.632, 0.029, 0.814, 0.013)
  box(notes, blk, 0.237, 0.14, 0, 0.033, 0.013, 0.811)
  line(notes, '#86c4cc', [-0.164, 0.161, -0.272], [0.074, 0.161, 0.251], 0.024)
  line(notes, brass, [0.074, 0.161, 0.251], [0.105, 0.161, 0.318], 0.024, 0.004)
  // Revolve the outside, rolled lip and inner wall as one open pen cup.
  const cupProfile = [
    [0, 0.003],
    [0.093, 0.003],
    [0.101, 0.009],
    [0.103, 0.02],
    [0.118, 0.319],
    [0.12, 0.326],
    [0.118, 0.331],
    [0.11, 0.331],
    [0.107, 0.325],
    [0.091, 0.024],
    [0, 0.024],
  ]
  mesh(
    new T.LatheGeometry(
      cupProfile.map((v) => new T.Vector2(...v)),
      36
    ),
    '#464958',
    desk,
    -1.471,
    0,
    -0.51
  )
  loop(desk, '#c29361', -1.471, 0.328, -0.51, 0.114, 0.006, PI / 2)
  cyl(desk, ink, -1.471, 0.011, -0.51, 0.102, 0.018)
  // Painted pencil with a crimped ferrule, ivory marker and blue pen.
  for (const [dx, dz, h, color, cap] of [
    [-0.153, -0.065, 0.68, '#ffcf49', '#e57972'],
    [0.015, 0.003, 0.555, '#fff2cb', '#457e89'],
    [0.129, 0.082, 0.61, '#57bedd', '#d9e6e7'],
  ]) {
    const at = (y) => [
      -1.471 + (dx * (y - 0.145)) / (h - 0.145),
      y,
      -0.51 + (dz * (y - 0.145)) / (h - 0.145) + (dx === 0.015 ? -0.042 : 0),
    ]
    line(desk, color, at(0.032), at(h - 0.065), 0.022)
    line(desk, '#c8c8ba', at(h - 0.065), at(h - 0.042), 0.024)
    line(desk, cap, at(h - 0.042), at(h), 0.022)
  }
  // Desk leads pass through recessed grommets to the management tray.
  const cord = '#302d32'
  for (const x of [-1.783, 0.505, 1.817]) {
    cyl(desk, iron, x, 0.006, -0.635, 0.074, 0.014)
    cyl(desk, blk, x, 0.013, -0.635, 0.053, 0.005)
  }
  wire(
    desk,
    cord,
    [
      [0.199, 0.563, -0.429],
      [0.178, 0.373, -0.558],
      [0.269, 0.277, -0.624],
      [0.397, 0.241, -0.695],
      [0.492, 0.11, -0.68],
      [0.513, 0.006, -0.64],
    ],
    0.015
  )
  wire(
    desk,
    cord,
    [
      [2.09, 0.046, -0.357],
      [2.041, 0.021, -0.479],
      [1.897, 0.021, -0.512],
      [1.81, 0.039, -0.583],
      [1.817, 0.004, -0.637],
    ],
    0.013
  )
  wire(
    desk,
    cord,
    [
      [-1.732, 0.024, -0.189],
      [-1.804, 0.018, -0.314],
      [-1.746, 0.018, -0.498],
      [-1.783, 0.029, -0.594],
      [-1.783, 0.005, -0.635],
    ],
    0.011
  )
  box(desk, iron, -0.423, 0.059, 0.079, 0.046, 0.036, 0.075, 0.008)
  wire(
    desk,
    '#756e69',
    [
      [-0.423, 0.058, 0.061],
      [-0.451, 0.047, -0.018],
      [-0.61, 0.044, -0.085],
      [-0.674, 0.026, -0.217],
      [-0.485, 0.018, -0.409],
      [0.18, 0.019, -0.538],
      [0.485, 0.039, -0.605],
      [0.492, 0.006, -0.637],
    ],
    0.012
  )
  box(desk, ink, 0.14, -0.319, -0.489, 2.307, 0.09, 0.224, 0.024)
  wire(
    desk,
    cord,
    [
      [-1.783, -0.149, -0.635],
      [-1.639, -0.279, -0.458],
      [-1.356, -0.31, -0.447],
      [-1.131, -0.318, -0.447],
      [-0.88, -0.327, -0.441],
    ],
    0.019
  )
  // Low-profile wall plates and right-angle plugs, shared with the floor lamp.
  function sockets(parent, x, y, z, count) {
    const plate = group(parent, x, y, z)
    box(plate, '#c4bcad', 0, 0, 0, 0.227 * count, 0.224, 0.035, 0.016)
    for (let i = 0; i < count; i++) {
      const outlet = group(plate, (i - (count - 1) / 2) * 0.227, 0, 0)
      cyl(outlet, '#817c73', 0, 0, 0.019, 0.086, 0.009, 0.086, PI / 2)
      cyl(outlet, ivory, 0, 0, 0.025, 0.073, 0.012, 0.073, PI / 2)
      cyl(outlet, ink, 0, 0, 0.064, 0.057, 0.078, 0.057, PI / 2)
      box(outlet, ink, 0, -0.038, 0.091, 0.083, 0.114, 0.062, 0.028)
      cyl(outlet, cord, 0, -0.105, 0.091, 0.019, 0.072, 0.031)
    }
  }

  // Compact tower, with twin recessed intakes and a brushed graphite header.
  const tower = group(root, -1.19, 0, -1.663)
  for (const x of [-0.17, 0.17])
    for (const z of [-0.361, 0.361]) cyl(tower, blk, x, 0.028, z, 0.043, 0.056)
  box(tower, iron, 0, 0.485, 0, 0.49, 0.862, 0.94, 0.026)
  box(tower, '#181b23', 0, 0.485, 0.466, 0.464, 0.832, 0.048, 0.018)
  box(tower, '#515663', 0, 0.849, 0.489, 0.454, 0.096, 0.032, 0.011)
  cyl(tower, ink, 0.163, 0.849, 0.506, 0.031, 0.008, 0.031, PI / 2)
  loop(tower, 'lit:ffd296', 0.163, 0.849, 0.511, 0.019, 0.003)
  for (const x of [-0.161, -0.08]) box(tower, blk, x, 0.849, 0.506, 0.058, 0.019, 0.006, 0.003)
  cyl(tower, blk, 0.001, 0.849, 0.506, 0.012, 0.006, 0.012, PI / 2)
  for (const y of [0.266, 0.612]) {
    cyl(tower, '#11151f', 0, y, 0.492, 0.17, 0.009, 0.17, PI / 2, 0, 36)
    loop(tower, '#818998', 0, y, 0.498, 0.159, 0.005)
    for (let i = 0; i < 9; i++) {
      const angle = (i * 2 * PI) / 9
      oval(
        tower,
        '#444c5c',
        0.091 * Math.cos(angle),
        y + 0.091 * Math.sin(angle),
        0.498,
        0.066,
        0.029,
        0.005,
        0,
        0,
        angle + 0.41,
        10
      )
    }
    cyl(tower, iron, 0, y, 0.502, 0.052, 0.01, 0.052, PI / 2)
    cyl(tower, '#8b8c8d', 0, y, 0.509, 0.029, 0.006, 0.029, PI / 2)
  }
  for (let i = 0; i < 39; i++) box(tower, ink, 0, 0.106 + i * 0.0177, 0.515, 0.407, 0.004, 0.004, 0)
  for (const side of [-1, 1])
    box(tower, iron, side * 0.213, 0.44, 0.505, 0.019, 0.699, 0.029, 0.005)
  box(tower, '#30333d', 0.246, 0.479, -0.003, 0.008, 0.788, 0.858, 0.003)
  for (let i = 0; i < 15; i++) {
    box(tower, blk, 0.251, 0.199, -0.353 + i * 0.029, 0.004, 0.114, 0.012, 0.002)
    box(tower, blk, 0.251, 0.745, -0.353 + i * 0.029, 0.004, 0.13, 0.012, 0.002)
  }
  for (const y of [0.113, 0.845])
    for (const z of [-0.399, 0.399])
      cyl(tower, steel, 0.252, y, z, 0.009, 0.005, 0.009, 0, PI / 2, 10)
  // Keyboard USB and display lead run together at the rear of the tower.
  wire(
    desk,
    cord,
    [
      [0.063, 0.558, -0.426],
      [0.05, 0.332, -0.565],
      [0.112, 0.271, -0.692],
      [0.324, 0.208, -0.726],
      [0.451, 0.014, -0.646],
    ],
    0.012
  )
  for (const [i, x] of [-0.064, 0.012].entries()) {
    const y = 0.721 - i * 0.085
    box(tower, blk, x, y, -0.493, 0.051, 0.034, 0.064, 0.005)
    wire(
      tower,
      i ? cord : '#645d59',
      [
        [x, y, -0.519],
        [x, y - 0.007, -0.595],
        [0.12, y + 0.013, -0.65],
        [0.361, 0.847 - i * 0.043, -0.655],
        [0.691, 0.889 - i * 0.031, -0.647],
        [1.289, 0.934, -0.613],
        [1.91, 1.012, -0.673],
        [1.91 - i * 0.044, 1.133, -0.702],
      ],
      0.012
    )
  }
  // Two double outlets just above the skirting. Leave a relaxed service loop.
  sockets(root, -0.48, 0.457, -2.577, 2)
  sockets(root, 0.932, 0.457, -2.577, 2)
  box(tower, blk, 0.116, 0.17, -0.497, 0.074, 0.054, 0.072, 0.008)
  wire(
    root,
    cord,
    [
      [-1.074, 0.17, -2.191],
      [-1.042, 0.115, -2.314],
      [-0.896, 0.055, -2.383],
      [-0.688, 0.101, -2.461],
      [-0.603, 0.225, -2.485],
      [-0.5935, 0.335, -2.486],
    ],
    0.016
  )
  wire(
    root,
    cord,
    [
      [-0.3665, 0.335, -2.486],
      [-0.359, 0.289, -2.435],
      [-0.262, 0.32, -2.38],
      [-0.211, 0.678, -2.383],
      [-0.055, 0.887, -2.352],
      [0.478, 0.934, -2.351],
      [0.743, 1.03, -2.391],
      [0.752, 1.135, -2.353],
    ],
    0.014
  )
  wire(
    root,
    cord,
    [
      [0.8185, 0.335, -2.486],
      [0.829, 0.282, -2.439],
      [0.928, 0.304, -2.357],
      [1.008, 0.618, -2.362],
      [1.073, 0.843, -2.302],
      [0.972, 0.955, -2.198],
    ],
    0.011
  )
  wire(
    root,
    cord,
    [
      [1.0455, 0.335, -2.486],
      [1.06, 0.272, -2.426],
      [1.194, 0.315, -2.404],
      [1.309, 0.717, -2.464],
      [1.455, 0.905, -2.474],
      [1.899, 0.987, -2.466],
      [2.047, 1.138, -2.371],
    ],
    0.013
  )
  // Powered turntable and receiver share a plate just beyond the cabinet.
  sockets(left, 1.54, 0.408, 0.119, 2)
  for (const i of [0, 1]) {
    const x = 1.4265 + i * 0.227
    wire(
      left,
      cord,
      [
        [x, 0.282, 0.21],
        [x - 0.031, 0.192, 0.233],
        [1.23, 0.138 + i * 0.034, 0.208],
        [1.061, 0.183 + i * 0.053, 0.138],
        [0.971, 0.293 + i * 0.096, 0.119],
        [0.51, 0.389 + i * 0.173, 0.118],
        [0.124, 0.431 + i * 0.189, 0.12],
        i ? [0.024, 0.869, 0.208] : [-0.014, 0.437, 0.191],
      ],
      0.012
    )
  }
  // Short phono lead passes behind the record cabinet.
  wire(
    consoleUnit,
    cord,
    [
      [0.256, 0.89, -0.333],
      [0.387, 0.861, -0.352],
      [0.517, 0.876, -0.402],
      [0.498, 0.754, -0.451],
      [0.266, 0.448, -0.437],
      [0.222, 0.41, -0.377],
    ],
    0.012
  )
  // Task lamp with articulated brass joints
  let lamp = group(desk, 2.16, 0, -0.18, 0, 0.21)
  cyl(lamp, blk, 0, 0.043, 0, 0.248, 0.084, 0.206)
  const lampFoot = [0, 0.127, 0],
    elbow = [0.108, 0.76, 0],
    swivel = [-0.286, 1.09, 0.095]
  cyl(lamp, ink, 0, 0.092, 0, 0.087, 0.052)
  for (const [x, y, z] of [lampFoot, elbow, swivel]) {
    cyl(lamp, ink, x, y, z, 0.061, 0.123, 0.061, PI / 2)
    for (const side of [-1, 1]) {
      cyl(lamp, brass, x, y, z + side * 0.066, 0.041, 0.012, 0.041, PI / 2)
      cyl(lamp, iron, x, y, z + side * 0.074, 0.017, 0.006, 0.017, PI / 2)
    }
  }
  for (const z of [-0.029, 0.029]) {
    const rail = ([x, y, d]) => [x, y, d + z]
    line(lamp, ink, rail(lampFoot), rail(elbow), 0.022)
    line(lamp, ink, rail(elbow), rail(swivel), 0.022)
  }
  let shade = group(lamp, -0.286, 1.09, 0.095, -0.59, 0, -0.39)
  cyl(shade, ink, 0, -0.158, 0, 0.221, 0.278, 0.093)
  cyl(shade, led, 0, -0.299, 0, 0.213, 0.015)
  oval(shade, led, 0, -0.301, 0, 0.113, 0.055, 0.113)
  cyl(desk, wood, 1.406, 0.023, 0.391, 0.198, 0.042)
  // A single ceramic shell from the foot through the rolled lip to the inside.
  const ceramic = '#fff3df'
  const profile = [
    [0, 0.045],
    [0.088, 0.045],
    [0.099, 0.046],
    [0.108, 0.052],
    [0.116, 0.063],
    [0.121, 0.077],
    [0.125, 0.098],
    [0.128, 0.128],
    [0.131, 0.17],
    [0.134, 0.214],
    [0.137, 0.264],
    [0.139, 0.31],
    [0.14, 0.341],
    [0.139, 0.348],
    [0.135, 0.352],
    [0.13, 0.352],
    [0.126, 0.349],
    [0.124, 0.343],
    [0.122, 0.301],
    [0, 0.299],
  ]
  mesh(
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      48
    ),
    ceramic,
    desk,
    1.406,
    0,
    0.391
  ).glaze = true
  wire(
    desk,
    ceramic,
    [
      [1.532, 0.279, 0.391],
      [1.597, 0.285, 0.391],
      [1.645, 0.251, 0.391],
      [1.647, 0.187, 0.391],
      [1.608, 0.137, 0.391],
      [1.524, 0.116, 0.391],
    ],
    0.021
  ).glaze = true
  const coffee = cyl(desk, '#462518', 1.406, 0.324, 0.391, 0.124, 0.006)
  root.userData.coffee = coffee.getWorldPosition(V())
  // Graphite phone supported by a low, brushed brass charging dock.
  const dock = group(root, -1.446, 1.27, -1.763, 0, 0.34)
  box(dock, iron, 0, 0.022, -0.036, 0.424, 0.044, 0.292, 0.019)
  box(dock, brass, 0, 0.046, -0.036, 0.408, 0.013, 0.274, 0.006)
  box(dock, iron, 0, 0.203, -0.086, 0.162, 0.323, 0.046, 0.016, -0.26)
  box(dock, blk, 0, 0.057, 0.076, 0.306, 0.037, 0.108, 0.013)
  const phone = group(dock, 0, 0.389, 0, -0.26)
  box(phone, '#94969c', 0, 0, 0, 0.344, 0.666, 0.049, 0.024)
  box(phone, '#11151c', 0, 0, 0.015, 0.34, 0.662, 0.036, 0.017)
  box(phone, steel, 0.174, 0.051, 0, 0.008, 0.085, 0.013, 0.003)
  for (let y of [0.076, 0.156]) box(phone, steel, -0.174, y, 0, 0.008, 0.061, 0.013, 0.003)
  phone.children.forEach((m) => (m.motion = 'handset'))
  root.userData.screen = phone.localToWorld(V(0, 0, 0.034))
  // Padded headphones suspended from a short under-desk hanger.
  box(desk, iron, 2.54, -0.185, 0.222, 0.355, 0.052, 0.089)
  box(desk, iron, 2.708, -0.148, 0.222, 0.026, 0.089, 0.09)
  const phones = group(desk, 2.616, -0.567, 0.222, 0, PI / 2 - 0.088)
  const arch = [
    [-0.255, 0.089, 0],
    [-0.242, 0.242, 0],
    [-0.148, 0.367, 0],
    [0, 0.404, 0],
    [0.148, 0.367, 0],
    [0.242, 0.242, 0],
    [0.255, 0.089, 0],
  ]
  wire(phones, '#696975', arch, 0.017).scale.z = 2.35
  wire(phones, blk, arch.slice(1, 6), 0.035).scale.z = 1.78
  wire(
    phones,
    '#39363b',
    arch.slice(1, 6).map(([x, y]) => [x * 0.946, y - 0.026, 0]),
    0.023
  ).scale.z = 2.65
  for (const s of [-1, 1]) {
    const cup = group(phones, s * 0.226, 0, 0, 0.08, 0, -s * 0.12)
    const pad = loop(cup, '#33313a', -s * 0.065, 0, 0, 0.122, 0.047, 0, PI / 2)
    pad.scale.y = 1.17
    oval(cup, blk, -s * 0.043, 0, 0, 0.027, 0.13, 0.109)
    for (const [x, rad, d, col] of [
      [0, 0.148, 0.075, ink],
      [0.042, 0.14, 0.013, '#b59367'],
      [0.055, 0.134, 0.022, '#424552'],
    ]) {
      cyl(cup, col, s * x, 0, 0, rad, d, rad, 0, PI / 2, 32).scale.x = 1.18
    }
    oval(cup, '#313440', s * 0.064, 0, 0, 0.024, 0.143, 0.122)
    loop(cup, '#998064', s * 0.088, 0, 0, 0.047, 0.004, 0, PI / 2)
    for (const v of [-1, 1]) {
      wire(
        cup,
        steel,
        [
          [s * 0.014, 0.174, 0],
          [s * 0.014, 0.137, v * 0.129],
          [s * 0.014, 0.016, v * 0.15],
        ],
        0.014
      )
      cyl(cup, brass, s * 0.014, 0.016, v * 0.15, 0.02, 0.017, 0.02, PI / 2)
    }
  }
  box(root, 'rug', 1.205, 0.021, 2.158, 5.32, 0.042, 5.32, 0.018)
  const chair = group(root, 0.11, 0.047, 0.112, 0, -0.21)
  for (let i = 0; i < 5; i++) {
    const g = group(chair, 0, 0, 0, 0, (i * 2 * PI) / 5)
    line(g, iron, [0, 0.282, 0], [0, 0.132, 0.646], 0.085, 0.042)
    for (let x of [-0.043, 0.043]) cyl(g, blk, x, 0.085, 0.645, 0.087, 0.068, 0.087, 0, PI / 2, 16)
    cyl(g, steel, 0, 0.085, 0.645, 0.036, 0.167, 0.036, 0, PI / 2)
  }
  cyl(chair, blk, 0, 0.348, 0, 0.112, 0.316)
  cyl(chair, steel, 0, 0.485, 0, 0.072, 0.256)
  box(chair, blk, 0, 0.597, 0, 0.534, 0.17, 0.536, 0.056)
  // Contoured mesh, floating lumbar brace and pivoting headrest.
  const frame = '#292c36',
    alloy = '#63646b',
    fabric = '#515565'
  box(chair, frame, 0, 0.71, 0, 1.065, 0.17, 0.905, 0.083)
  const seat = box(chair, fabric, 0, 0.811, 0, 1.087, 0.184, 0.969, 0.091)
  seat.linen = true
  const sp = editable(seat).position
  for (let i = 0; i < sp.count; i++)
    sp.setY(i, sp.getY(i) + 0.18 * sp.getX(i) ** 2 - 0.044 * Math.max(0, -sp.getZ(i) * 2) ** 4)
  const back = group(chair, 0, 0.811, 0.398, 0.173)
  function contour(color, w, h, d, z) {
    const m = box(back, color, 0, 0.59, z, w, h, d, d * 0.48)
    const p = editable(m).position,
      n = m.geometry.attributes.normal
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        v = p.getZ(i)
      const waist = 0.12 * Math.exp(-15 * (y + 0.245) ** 2)
      p.setXYZ(i, x * (1 - waist - 0.09 * (y * 2) ** 6), y, v - 0.49 * x * x - waist)
      const t = n.getZ(i)
      n.setXYZ(i, n.getX(i) + t * 0.98 * x, n.getY(i) - t * 30 * (y + 0.245) * waist, t)
    }
  }
  contour(frame, 1.023, 1.046, 0.097, 0)
  contour('mesh', 0.934, 0.954, 0.108, 0.009)
  contour('mesh', 0.93, 0.95, 0.071, -0.03)
  box(back, iron, 0, 1.127, 0, 0.165, 0.294, 0.084, 0.031)
  box(back, frame, 0, 1.267, -0.05, 0.704, 0.258, 0.171, 0.084)
  box(back, fabric, 0, 1.278, -0.106, 0.691, 0.251, 0.176, 0.087).linen = true
  box(back, frame, 0, 0.346, 0.022, 0.604, 0.138, 0.068, 0.033)
  wire(
    back,
    frame,
    [
      [0, -0.204, -0.229],
      [0, -0.117, 0.056],
      [0, 0.014, 0.13],
      [0, 0.318, 0.152],
    ],
    0.064
  )
  for (const s of [-1, 1]) {
    wire(
      back,
      alloy,
      [
        [0, 0.083, 0.15],
        [s * 0.185, 0.235, 0.138],
        [s * 0.33, 0.475, 0.078],
        [s * 0.448, 0.681, -0.043],
      ],
      0.034
    )
    cyl(back, iron, s * 0.437, 0.672, -0.028, 0.059, 0.049, 0.059, PI / 2)
    cyl(back, '#ce985c', s * 0.437, 0.672, 0.001, 0.026, 0.014, 0.026, PI / 2)
    wire(
      chair,
      frame,
      [
        [s * 0.368, 0.608, 0],
        [s * 0.585, 0.667, 0],
        [s * 0.615, 0.86, 0],
      ],
      0.056
    )
    box(chair, alloy, s * 0.615, 0.941, 0, 0.068, 0.302, 0.115, 0.026)
    box(chair, iron, s * 0.615, 1.065, 0, 0.115, 0.112, 0.277, 0.042)
    box(chair, frame, s * 0.615, 1.135, -0.026, 0.159, 0.085, 0.516, 0.041)
  }
  box(back, frame, 0, 0.168, 0.164, 0.155, 0.134, 0.061, 0.03)
  box(back, brass, 0, 0.168, 0.198, 0.074, 0.012, 0.006, 0.003)
  line(chair, steel, [0.178, 0.581, 0.06], [0.537, 0.581, 0.06], 0.018)
  box(chair, blk, 0.534, 0.581, 0.06, 0.117, 0.046, 0.155, 0.02)
  chair.traverse((m) => {
    m.rolling = true
  })
  // A curled-up tabby
  const bed = group(root, 2.485, 0.046, 2.865, 0, -0.04)
  // Soft oval bolsters, with a dip at the front for the stretching paws.
  function bedding(color, profile, loft) {
    const geo = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      96
    )
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = p.getY(i)
      const t = Math.atan2(x, z),
        r = Math.hypot(x, z)
      const weight = T.MathUtils.smoothstep(r, 0.34, 0.66)
      const crease =
        0.012 * Math.sin(11 * t + 6 * y) +
        0.006 * Math.sin(22 * t - 11 * y) +
        0.009 * Math.cos(5 * t)
      const puff = 1 + weight * (crease + 0.031 * Math.cos(4 * t + 1))
      const dip = T.MathUtils.smoothstep(z, 0.015, 0.38) * T.MathUtils.smoothstep(y, 0.25, 0.43)
      p.setXYZ(
        i,
        x * puff * 1.054,
        y + weight * (crease * loft * Math.min(1, 6 * y) - 0.14 * dip),
        z * puff
      )
    }
    geo.computeVertexNormals()
    const m = mesh(geo, color, bed, 0, 0, 0)
    m.knit = true
  }
  bedding(
    '#ad7252',
    [
      [0, 0.004],
      [0.42, 0.004],
      [0.52, 0.014],
      [0.593, 0.039],
      [0.646, 0.085],
      [0.672, 0.141],
      [0.677, 0.182],
      [0.661, 0.216],
      [0.633, 0.235],
      [0.53, 0.262],
      [0, 0.26],
    ],
    0.52
  )
  bedding(
    '#dba87a',
    [
      [0.629, 0.207],
      [0.664, 0.212],
      [0.675, 0.222],
      [0.667, 0.235],
      [0.632, 0.239],
    ],
    0.52
  )
  bedding(
    '#e4bd91',
    [
      [0.629, 0.222],
      [0.672, 0.245],
      [0.692, 0.287],
      [0.689, 0.342],
      [0.675, 0.397],
      [0.64, 0.447],
      [0.592, 0.473],
      [0.541, 0.469],
      [0.503, 0.441],
      [0.475, 0.412],
      [0.436, 0.389],
      [0.39, 0.378],
      [0.312, 0.371],
      [0.19, 0.373],
      [0, 0.364],
    ],
    1
  )
  // Soft tabby, with separate pivots for breathing, stretching and looking around.
  const cat = group(bed, 0, 0.369, 0, 0, 0.54)
  const fur = '#9d8b77'
  function coat(piece, pattern, motion) {
    const p = piece.geometry.attributes.position
    piece.fur = true
    piece.coat = Array.from({ length: p.count }, (_, i) =>
      T.MathUtils.clamp(pattern(p.getX(i), p.getY(i), p.getZ(i), i), 0, 1)
    )
    if (motion) piece.motion = motion
    return piece
  }
  const band = (t) => T.MathUtils.smoothstep(Math.cos(t), 0.02, 0.94)
  // Shape the folded thigh and the arch of the back in a single continuous coat.
  const trunk = group(cat, 0, 0, 0)
  const bodyMesh = oval(trunk, fur, -0.057, 0.158, -0.066, 0.425, 0.239, 0.318, 0, 0, 0, 80)
  const shellPoints = editable(bodyMesh).position
  for (let i = 0; i < shellPoints.count; i++) {
    const x = shellPoints.getX(i),
      y = shellPoints.getY(i),
      z = shellPoints.getZ(i)
    const thigh = Math.exp(-33 * (x + 0.205) ** 2 - 37 * (y + 0.036) ** 2)
    const forward = T.MathUtils.smoothstep(z, -0.08, 0.23)
    shellPoints.setXYZ(
      i,
      x - 0.032 * thigh * forward,
      y * (1 - 0.42 * x) - 0.03 * forward,
      z + 0.105 * thigh * forward + 0.22 * x * x
    )
  }
  bodyMesh.geometry.computeVertexNormals()
  coat(
    bodyMesh,
    (x, y, z) => {
      const arc = 39 * x + 1.65 * Math.sin(8 * z + 5 * x) + 0.46 * Math.sin(19 * z - 7 * x)
      const streak = band(arc + 0.55 * Math.sin(45 * x + 13 * z))
      const fade = T.MathUtils.smoothstep(y + 0.045 * Math.sin(x * 29), -0.085, 0.15)
      return (
        0.706 -
        0.39 * streak * (0.48 + 0.52 * fade) -
        0.14 * Math.exp(-62 * z * z) -
        0.1 * band(arc * 2 + 0.6) * fade
      )
    },
    'breath'
  )
  coat(
    oval(trunk, fur, 0.167, 0.126, 0.053, 0.194, 0.176, 0.191, 0, 0, 0, 40),
    (x, y, z) => 0.72 - 0.23 * band(49 * y - 9 * x) + 0.2 * T.MathUtils.smoothstep(z, 0.05, 0.14),
    'breath'
  )
  const curve = new T.CatmullRomCurve3([
    V(-0.388, 0.16, -0.127),
    V(-0.458, 0.093, 0.062),
    V(-0.372, 0.07, 0.245),
    V(-0.192, 0.063, 0.344),
    V(-0.012, 0.078, 0.366),
    V(0.06, 0.108, 0.333),
  ])
  const tail = new T.TubeGeometry(curve, 64, 0.067, 16)
  const pos = tail.attributes.position,
    q = V()
  for (let i = 0; i <= 64; i++) {
    const center = curve.getPointAt(i / 64)
    for (let j = 0; j <= 16; j++) {
      const k = i * 17 + j
      q.fromBufferAttribute(pos, k)
        .sub(center)
        .multiplyScalar(1.23 - 0.55 * (i / 64) ** 2)
        .add(center)
      pos.setXYZ(k, q.x, q.y, q.z)
    }
  }
  coat(mesh(tail, fur, cat, 0, 0, 0), (x, y, z, i) => {
    const t = tail.attributes.uv.getX(i)
    return (
      (0.68 - 0.41 * band(13 * PI * t + 0.5 * Math.sin(17 * t) + 4 * y)) *
      (1 - T.MathUtils.smoothstep(t, 0.82, 0.99))
    )
  })
  coat(oval(cat, fur, 0.06, 0.108, 0.333, 0.045, 0.045, 0.045), () => 0.01)
  for (const side of [-1, 1]) {
    const x = 0.236 + side * 0.078,
      z = 0.303 - side * 0.026
    coat(
      oval(cat, fur, x, 0.055, 0.114, 0.081, 0.074, 0.208, 0.04, 0.095, 0, 32),
      (x, y, z) => 0.67 - 0.42 * band(52 * z),
      'legs'
    )
    coat(
      oval(cat, fur, x + 0.012, 0.055, z, 0.079, 0.062, 0.095, 0.028, 0.15, 0, 24),
      (x, y, z) => 0.86 + 0.97 * z,
      'legs'
    )
    for (let toe = -1; toe <= 1; toe++) {
      coat(
        oval(
          cat,
          fur,
          x + 0.019 + toe * 0.041,
          0.046,
          z + 0.069 - 0.009 * Math.abs(toe),
          0.033,
          0.043,
          0.042,
          0,
          0.13,
          0,
          16
        ),
        (x, y) => 0.94 + y,
        'legs'
      )
    }
  }
  root.userData.neck = cat.localToWorld(V(0.199, 0.159, 0.055))
  const head = group(cat, 0.231, 0.22, 0.147, -0.085, -0.125, -0.14)
  const skull = new T.SphereGeometry(1, 64, 42)
  const vertices = skull.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    vertices.setXYZ(
      i,
      x * 0.214 * (1 + 0.085 * Math.exp(-13 * (y + 0.32) ** 2)),
      y * 0.176,
      z * 0.169 +
        0.041 * Math.max(0, -y) +
        0.021 * Math.exp(-22 * x * x - 19 * (y + 0.32) ** 2) * Math.max(z, 0)
    )
  }
  skull.computeVertexNormals()
  coat(mesh(skull, fur, head, 0, 0, 0), (x, y, z) => {
    const u = Math.abs(x)
    const forehead = T.MathUtils.smoothstep(y, 0.032 + 0.019 * Math.sin(84 * u), 0.105)
    const cheek = T.MathUtils.smoothstep(u, 0.11, 0.192)
    const bib = T.MathUtils.smoothstep(-y, 0.018, 0.095) * T.MathUtils.smoothstep(z, 0.04, 0.15)
    return (
      0.735 -
      0.44 * band(87 * u + 1.2 * Math.sin(21 * y) - 0.35) * forehead -
      0.36 * band(82 * y - 29 * u) * cheek +
      0.22 * bib
    )
  })
  coat(oval(head, fur, 0, -0.114, 0.13, 0.082, 0.044, 0.06), () => 0.96)
  for (const s of [-1, 1]) {
    // Tapered pinnae with a rounded tip and a recessed rose lining.
    const ear = group(head, s * 0.139, 0.133, -0.012, 0, s * 0.23, -s * 0.37)
    for (const inner of [false, true]) {
      const geo = new T.SphereGeometry(1, 28, 20)
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        const width = 1 - 0.68 * y
        const depth = z * 0.042 * width - 0.013 * y * y + 0.011 * x * x
        p.setXYZ(
          i,
          x * width * (inner ? 0.054 : 0.074),
          y * (inner ? 0.086 : 0.114),
          depth * (inner ? 0.56 : 1) + (inner ? 0.021 : 0)
        )
      }
      geo.computeVertexNormals()
      const piece = mesh(geo, inner ? '#cd9086' : fur, ear, 0, inner ? 0.002 : 0, 0)
      if (!inner) coat(piece, (x, y) => 0.56 - 2.1 * y)
      piece.motion = s === 1 ? 'ear' : 'head'
    }
    if (s === 1) root.userData.ear = head.localToWorld(V(0.139, 0.095, -0.012))
    // Trace the eyelid over the curved cheek instead of a flat lash.
    const lid = []
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        x = 0.043 + 0.095 * t
      lid.push([
        s * x,
        0.009 + 0.01 * t - 0.016 * Math.sin(PI * t),
        0.173 * Math.sqrt(1 - (x / 0.214) ** 2) + 0.004 * (1 - t),
      ])
    }
    wire(head, '#362628', lid, 0.0043).motion = 'lids'
    const eye = (color, x, y, z, w, h, d) => {
      oval(head, color, s * x, y, z, w, h, d, 0, s * 0.41).motion = 'eyes'
    }
    eye('#201b1b', 0.09, 0.012, 0.154, 0.047, 0.044, 0.019)
    eye('#bed998', 0.091, 0.012, 0.159, 0.043, 0.04, 0.018)
    eye('#19171b', 0.091, 0.015, 0.165, 0.028, 0.035, 0.016)
    // Place reflections on the pupil ellipsoid in its rotated local frame.
    function glint(dx, dy, radius, color) {
      const depth = 0.016 * Math.sqrt(1 - (dx / 0.028) ** 2 - (dy / 0.035) ** 2)
      const point = V(dx, dy, depth).applyAxisAngle(V(0, 1, 0), s * 0.41)
      eye(
        color,
        0.091 + s * point.x,
        0.015 + point.y,
        0.165 + point.z,
        radius,
        radius,
        radius * 0.4
      )
    }
    glint(-0.009, 0.014, 0.008, 'lit:fffbea')
    glint(0.012, -0.015, 0.0035, '#d4d9b0')
    coat(oval(head, fur, s * 0.035, -0.073, 0.169, 0.061, 0.043, 0.041), () => 0.97)
    wire(
      head,
      '#533b35',
      [
        [0, -0.075, 0.21],
        [s * 0.016, -0.088, 0.208],
        [s * 0.034, -0.082, 0.21],
      ],
      0.003
    )
    for (const j of [-1, 0, 1]) {
      oval(
        head,
        '#896657',
        s * (0.059 + 0.011 * j),
        -0.067 + 0.009 * j,
        0.206 - 0.004 * j,
        0.0025,
        0.0025,
        0.0025,
        0,
        0,
        0,
        8
      )
      wire(
        head,
        '#d8c5aa',
        [
          [s * 0.064, -0.064 + j * 0.008, 0.199],
          [s * 0.119, -0.056 + j * 0.017, 0.198],
          [s * 0.219, -0.078 + j * 0.036, 0.183],
        ],
        0.001
      )
    }
  }
  cyl(head, '#bf7168', 0, -0.062, 0.216, 0.005, 0.025, 0.023, 0, 0, 16)
  oval(head, '#ed9e91', 0, -0.053, 0.216, 0.021, 0.007, 0.009)
  head.children.forEach((m) => {
    if (!m.motion) m.motion = 'head'
  })
  // Gallery wall and brass picture lights
  box(left, '#323944', -4.285, 2.15, 0, 2.976, 4.34, 0.21, 0)
  box(left, '#323944', -2.335, 2.16, 0.11, 1.105, 4.225, 0.023, 0)
  box(left, '#323944', -3.819, 2.16, 0.112, 3.79, 4.225, 0.024, 0)
  box(left, blk, -3.812, 2.904, 0.148, 3.39, 2.136, 0.079, 0.018)
  box(left, brass, -3.812, 2.904, 0.191, 3.301, 2.046, 0.022, 0.006)
  for (let x of [-4.66, -2.97]) {
    line(left, brass, [x, 4.075, 0.13], [x, 4.075, 0.415], 0.029)
    cyl(left, brass, x, 4.066, 0.417, 0.064, 1.18, 0.064, 0, PI / 2)
    box(left, led, x, 4.027, 0.408, 1.081, 0.031, 0.068)
  }
  // Lounge chair and leather piping
  const lounge = group(root, -1.829, 0, 3.873, 0, 2.081)
  const leather = '#a65c38',
    welt = '#d68b59',
    hide = '#ba7046'
  // Tapered walnut legs with brass ferrules and a recessed timber plinth.
  for (const x of [-0.72, 0.72])
    for (const z of [-0.54, 0.54]) {
      line(lounge, dark, [x, 0.028, z], [x * 0.84, 0.348, z * 0.8], 0.046, 0.083)
      line(lounge, brass, [x * 1.013, 0.004, z * 1.016], [x * 0.989, 0.051, z * 0.986], 0.046, 0.05)
    }
  box(lounge, dark, 0, 0.301, 0, 1.69, 0.117, 1.414, 0.053)
  box(lounge, leather, 0, 0.426, 0.01, 1.824, 0.197, 1.509, 0.091)
  // Rounded panels with a slight crown. Work in the plane of each seam.
  function upholstered(parent, color, w, h, d, tufted = false) {
    const a = w / 2,
      b = h / 2,
      c = d / 2
    const pad = box(parent, color, 0, 0, 0, w, h, d, c * 0.93, 0, 0, 0, tufted ? 36 : 18)
    const p = editable(pad).position
    function surface(x, y) {
      const u = x / a,
        v = y / b
      let lift = 0.057 * (1 - u * u) * (1 - v * v)
      if (tufted)
        for (const row of [-0.146, 0.146])
          for (const col of [-0.382, 0, 0.382]) {
            const dx = x - col,
              dy = y - row
            lift -= 0.069 * Math.exp(-95 * (dx * dx + dy * dy))
          }
      return lift
    }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      p.setZ(i, z + surface(x, y) * Math.max(z / c, 0))
    }
    pad.geometry.computeVertexNormals()
    if (tufted)
      for (const y of [-0.146, 0.146])
        for (const x of [-0.382, 0, 0.382]) {
          oval(parent, '#8e4a2e', x, y, c + surface(x, y) + 0.004, 0.029, 0.029, 0.013)
        }
    // A continuous sewn edge just above the shoulder of the cushion.
    const path = [],
      rad = c * 0.93,
      angle = 0.67
    for (let i = 0; i < 4; i++) {
      const sx = i === 0 || i === 3 ? 1 : -1,
        sy = i < 2 ? 1 : -1
      for (let j = 0; j <= 6; j++) {
        const t = ((i + j / 6) * PI) / 2
        const x = sx * (a - rad) + Math.cos(t) * rad * Math.cos(angle)
        const y = sy * (b - rad) + Math.sin(t) * rad * Math.cos(angle)
        const z = c - rad + rad * Math.sin(angle)
        path.push(V(x, y, z + (surface(x, y) * z) / c))
      }
    }
    const curve = new T.CatmullRomCurve3(path, true, 'centripetal')
    mesh(new T.TubeGeometry(curve, 80, 0.009, 6, true), welt, parent, 0, 0, 0)
  }
  const seatPad = group(lounge, 0, 0.609, 0.129, -PI / 2)
  upholstered(seatPad, hide, 1.337, 1.325, 0.266)
  box(lounge, leather, 0, 1.002, -0.595, 1.72, 1.352, 0.38, 0.171, -0.218)
  const backPad = group(lounge, 0, 1.18, -0.365, -0.218)
  upholstered(backPad, '#b96b40', 1.385, 1.035, 0.341, true)
  for (const s of [-1, 1]) {
    const arm = group(lounge, 0.791 * s, 0.747, 0.019, -0.045, 0, -s * 0.042)
    box(arm, leather, 0, 0, 0, 0.331, 0.771, 1.543, 0.154)
    const rest = group(arm, 0, 0.318, 0, -PI / 2)
    upholstered(rest, '#b86a41', 0.355, 1.552, 0.204)
  }
  // A stuffed linen cushion with pinched corners, shallow folds and a sewn welt.
  const cushion = group(lounge, 0.19, 1.142, 0.123, -0.36, -0.49, -0.138)
  function cushionPoint(u, v, side) {
    const fill = Math.max(0, (1 - u * u) * (1 - v * v))
    const folds = 0.016 * Math.sin(17 * u + 3 * v) * v ** 6 + 0.012 * Math.cos(21 * v + u) * u ** 6
    return V(
      0.41 * u * (0.921 + 0.079 * v * v),
      0.382 * v * (0.938 + 0.062 * u * u),
      0.021 * u * v + side * (0.009 + 0.178 * Math.pow(fill, 0.57) + folds * Math.pow(fill, 0.2))
    )
  }
  for (const side of [1, -1]) {
    const geo = new T.PlaneGeometry(2, 2, 32, 32)
    const a = geo.attributes.position
    for (let i = 0; i < a.count; i++) {
      const p = cushionPoint(side * a.getX(i), a.getY(i), side)
      a.setXYZ(i, p.x, p.y, p.z)
    }
    geo.computeVertexNormals()
    mesh(geo, '#dfc7a2', cushion, 0, 0, 0).linen = true
  }
  for (let k of [-1, 1])
    for (const horizontal of [true, false]) {
      const seam = []
      for (let i = 0; i <= 16; i++) {
        const t = i / 8 - 1
        seam.push(cushionPoint(horizontal ? t : k, horizontal ? k : t, 0).toArray())
      }
      wire(cushion, '#a8825e', seam, 0.012)
    }
  // Side table
  const table = group(root, 0.091, 0.039, 4.248)
  for (let i = 0; i < 3; i++) {
    const g = group(table, 0, 0, 0, 0, (i * 2 * PI) / 3)
    line(g, dark, [0, 0.012, 0.58], [0, 0.743, 0.281], 0.048, 0.075)
  }
  cyl(table, wood, 0, 0.781, 0, 0.666, 0.126, 0.666, 0, 0, 52)
  cyl(table, oak, 0, 0.851, 0, 0.651, 0.026, 0.651, 0, 0, 52)
  const floorLamp = group(root, -2.059, 0, 5.403)
  // Wall receptacle, plug and a relaxed loop of cord beside the reading lamp.
  sockets(left, -5.148, 0.365, 0.11, 1)
  wire(
    root,
    cord,
    [
      [-2.839, 0.24, 5.148],
      [-2.787, 0.071, 5.164],
      [-2.724, 0.016, 5.231],
      [-2.685, 0.014, 5.394],
      [-2.547, 0.014, 5.492],
      [-2.388, 0.016, 5.469],
      [-2.298, 0.055, 5.428],
    ],
    0.014
  )
  floorLamp.scale.setScalar(0.79)
  cyl(floorLamp, blk, 0, 0.062, 0, 0.339, 0.121, 0.302)
  cyl(floorLamp, brass, 0, 1.551, 0, 0.034, 3.0)
  cyl(floorLamp, 'lit:ffcd83', 0, 3.046, 0, 0.399, 0.62, 0.255)
  for (let i = 0; i < 30; i++) {
    const g = group(floorLamp, 0, 0, 0, 0, (i * 2 * PI) / 30)
    line(g, 'lit:ffe1a7', [0, 2.74, 0.398], [0, 3.35, 0.255], 0.008)
  }
  cyl(floorLamp, brass, 0, 3.361, 0, 0.044, 0.075)
  // Library. Each spine gets its lettering in view.js.
  const shelfUnit = group(root, 4.207, 0, -1.98)
  root.userData.shelfZ = shelfUnit.position.z
  box(shelfUnit, dark, 0, 1.614, -0.401, 1.97, 3.104, 0.084)
  for (let u of [-1, 1]) {
    box(shelfUnit, wood, u * 0.979, 1.625, 0, 0.104, 3.166, 0.909)
    // Recess each runner under the bottom board.
    box(shelfUnit, wood, u * 0.778, 0.04675, 0, 0.145, 0.0935, 0.775)
  }
  for (let y of [0.14, 1.1, 2.11, 3.18]) {
    box(shelfUnit, wood, 0, y, 0, 2.045, 0.093, 0.952)
    box(shelfUnit, led, 0, y - 0.051, 0.304, 1.826, 0.025, 0.036, 0)
  }
  // Framed credentials on the bookcase, standing on a walnut foot.
  // Lean the frame against the back wall while its foot stays flat on the shelf.
  const incline = 0.42,
    co = Math.cos(incline),
    sn = Math.sin(incline)
  const mount = group(root, 3.862, 3.2265, -2.59)
  mount.scale.setScalar(0.83)
  const foot = 0.057
  const frameCert = group(mount, 0, foot + 0.45 * co + 0.052 * sn, 0.45 * sn + 0.043 * co, -incline)
  box(mount, dark, 0, foot - 0.0285, frameCert.position.z + 0.45 * sn, 1.169, 0.057, 0.331, 0.021)
  root.userData.plaque = {
    center: frameCert.localToWorld(V(0, 0, 0.066)),
    incline,
    scale: mount.scale.x,
  }
  box(frameCert, ink, 0, 0, 0, 1.154, 0.9, 0.085, 0.019)
  box(frameCert, brass, 0, 0, 0.045, 1.097, 0.846, 0.018, 0.006)
  box(frameCert, blk, 0, 0, 0.057, 1.084, 0.833, 0.014, 0.005)
  root.userData.certificate = frameCert.localToWorld(V(0, -0.45, 0))
  frameCert.children.forEach((part) => (part.motion = 'certificate'))
  // Open trading-card case with turquoise liner, sleeved cards and sliding catch.
  const deck = group(shelfUnit, 0.638, 3.2265, -0.18, 0, -0.09)
  const liner = '#098cca',
    shellColor = '#22232a'
  box(deck, shellColor, 0, 0.024, 0, 0.591, 0.048, 0.414, 0.014)
  box(deck, liner, 0, 0.049, 0, 0.55, 0.031, 0.378, 0.007)
  for (const side of [-1, 1]) {
    box(deck, shellColor, 0, 0.186, side * 0.192, 0.59, 0.36, 0.032, 0.009)
    box(deck, shellColor, side * 0.279, 0.186, 0, 0.032, 0.36, 0.373, 0.007)
    box(deck, liner, 0, 0.197, side * 0.165, 0.525, 0.354, 0.021, 0.005)
    box(deck, liner, side * 0.251, 0.197, 0, 0.023, 0.354, 0.327, 0.005)
  }
  box(deck, liner, 0.062, 0.219, 0, 0.018, 0.337, 0.306, 0.005)
  box(deck, ink, 0.09, 0.323, 0.209, 0.218, 0.044, 0.009, 0.004)
  box(deck, liner, 0.041, 0.322, 0.221, 0.067, 0.04, 0.023, 0.008)
  box(deck, ink, 0.041, 0.322, 0.234, 0.035, 0.014, 0.004, 0.002)
  box(deck, '#235880', -0.096, 0.223, 0, 0.28, 0.322, 0.273, 0.006)
  for (let i = 0; i < 28; i++) {
    const x = -0.231 + i * 0.01
    box(
      deck,
      ['#a7cbd9', '#4b90aa', '#d3e5eb', '#ddd6b7'][i % 4],
      x,
      0.384 + 0.002 * Math.sin(i * 4),
      0,
      0.008,
      0.012,
      0.268,
      0
    )
  }
  // The lid doubles as a tray for two loose cards.
  const tray = group(shelfUnit, 0.611, 3.2265, 0.249, 0, 0.044)
  box(tray, shellColor, 0, 0.017, 0, 0.592, 0.034, 0.414, 0.01)
  box(tray, liner, 0, 0.035, 0, 0.559, 0.01, 0.38, 0.004)
  for (const side of [-1, 1]) {
    const card = group(tray, side * 0.066, 0.049 + side * 0.006, 0, 0, side * 0.16)
    box(card, ivory, 0, 0, 0, 0.257, 0.006, 0.326, 0.002)
    if (side > 0) {
      mesh(new T.PlaneGeometry(0.247, 0.316), 'nightOwl', card, 0, 0.0035, 0, -PI / 2)
      continue
    }
    box(card, '#18416a', 0, 0.004, 0, 0.241, 0.003, 0.31, 0)
    loop(card, brass, 0, 0.006, 0, 0.07, 0.005, PI / 2)
    box(card, brass, 0, 0.006, 0, 0.063, 0.004, 0.063, 0, 0, PI / 4)
  }
  // A brass inset on the central shelf identifies the collection.
  box(shelfUnit, brass, 0, 2.093, 0.484, 0.706, 0.177, 0.036, 0.01)
  box(shelfUnit, ink, 0, 2.093, 0.5, 0.671, 0.149, 0.014, 0.005)
  // The cloth wraps each volume in the same color as its printed spine.
  const bindings = (root.userData.bindings = [
    '#26505a',
    '#a7552e',
    '#823f31',
    '#685068',
    '#344945',
    '#243855',
    '#98482a',
    '#46536c',
    '#874b3b',
    '#26505a',
    '#614765',
    '#396056',
  ])
  for (let i = 0; i < 12; i++) {
    const volume = group(
      shelfUnit,
      i >= 6 ? -0.118 : 0.118,
      1.208 + (i % 6) * 0.124 + (i >= 6 ? 1.017 : 0),
      0.136
    )
    const cloth = bindings[11 - i]
    box(volume, '#a08361', 0, 0, -0.018, 0.687, 0.095, 0.463, 0.005)
    for (const side of [-1, 1]) box(volume, cloth, 0, side * 0.054, 0, 0.724, 0.014, 0.518, 0.005)
    box(volume, cloth, 0, 0, 0.237, 0.724, 0.122, 0.044, 0.01)
    if (i === 11) volume.children.forEach((m) => (m.motion = 'volume'))
  }

  // Upright volumes beside the two short stacks of manuals.
  for (let row = 0; row < 2; row++) {
    const x = row ? 0.3 : -0.9,
      y = row ? 2.157 : 1.147
    for (let i = 0; i < 5; i++) {
      const h = [0.631, 0.708, 0.683, 0.57, 0.597][(i + row * 2) % 5],
        cx = x + 0.104 * i + 0.049
      box(
        shelfUnit,
        covers[(i + row * 3) % covers.length],
        cx,
        y + h / 2,
        0.118,
        0.098,
        h,
        0.462,
        0.008
      )
      for (const v of [0.07, 0.103, h - 0.06])
        box(shelfUnit, brass, cx, y + v, 0.349, 0.089, 0.008, 0.005, 0)
    }
  }
  books(shelfUnit, 0.192, 0.187, 0.152, 7)
  // A miniature electric racer on a low walnut display stand.
  const racer = group(shelfUnit, -0.375, 0.1865, 0.107, 0, -0.215)
  racer.scale.setScalar(0.8)
  const racingRed = '#ed2435',
    pearlWhite = '#fffdf9',
    carbon = '#262836',
    glass = '#17495b'
  box(racer, dark, 0, 0.043, 0, 0.841, 0.086, 0.413, 0.015)
  box(racer, brass, 0, 0.087, 0, 0.922, 0.009, 0.472, 0.004)
  box(racer, wood, 0, 0.109, 0, 0.938, 0.037, 0.488, 0.008)
  const chassis = group(racer, 0, 0.1275, 0)
  box(chassis, carbon, 0, 0.092, 0, 0.834, 0.05, 0.257, 0.018)
  // Sculpt a wide rear deck, a narrow waist and a tapering nose.
  {
    const geo = new T.SphereGeometry(1, 32, 18)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        v = p.getZ(i)
      p.setXYZ(i, 0.417 * x, 0.151 + 0.078 * y - 0.054 * x, 0.135 * v * (1 - 0.26 * x))
    }
    geo.computeVertexNormals()
    mesh(geo, pearlWhite, chassis, 0, 0, 0)
  }
  oval(chassis, carbon, -0.055, 0.206, 0, 0.199, 0.092, 0.104, 0, 0, -0.12, 28)
  oval(chassis, glass, -0.05, 0.218, 0, 0.177, 0.092, 0.094, 0, 0, -0.12, 28)
  oval(chassis, '#74b3bf', -0.01, 0.295, 0.021, 0.077, 0.009, 0.035, 0, 0, -0.21)
  box(chassis, pearlWhite, 0.407, 0.056, 0, 0.105, 0.027, 0.424, 0.009)
  box(chassis, racingRed, 0.399, 0.082, 0, 0.104, 0.036, 0.211, 0.012)
  box(chassis, racingRed, -0.368, 0.291, 0, 0.111, 0.027, 0.435, 0.008, 0, 0, -0.09)
  for (const side of [-1, 1]) {
    box(chassis, pearlWhite, -0.364, 0.293, side * 0.218, 0.133, 0.064, 0.017, 0.007, 0, 0, -0.09)
    box(chassis, carbon, -0.339, 0.222, side * 0.089, 0.035, 0.14, 0.018, 0.004, 0, 0, 0.16)
    box(chassis, racingRed, 0.407, 0.075, side * 0.186, 0.106, 0.044, 0.025, 0.008)
    box(chassis, pearlWhite, 0.432, 0.086, side * 0.073, 0.045, 0.017, 0.047, 0.006)
    box(chassis, pearlWhite, -0.013, 0.121, side * 0.15, 0.298, 0.105, 0.092, 0.029, 0, 0, -0.08)
    box(chassis, glass, -0.046, 0.119, side * 0.196, 0.164, 0.051, 0.008, 0.003, 0, 0, -0.08)
    box(chassis, racingRed, 0.002, 0.154, side * 0.196, 0.242, 0.015, 0.009, 0.003, 0, 0, -0.08)
    for (const axle of [-0.268, 0.262]) {
      const r = axle < 0 ? 0.112 : 0.098
      const wheel = group(chassis, axle, r, side * 0.173)
      cyl(wheel, '#191922', 0, 0, 0, r, 0.106, r, PI / 2, 0, 24)
      cyl(wheel, carbon, 0, 0, side * 0.054, r * 0.74, 0.008, r * 0.74, PI / 2)
      loop(wheel, pearlWhite, 0, 0, side * 0.059, r * 0.66, 0.008)
      for (let i = 0; i < 3; i++)
        box(
          wheel,
          pearlWhite,
          0,
          0,
          side * 0.059,
          0.014,
          r * 1.28,
          0.009,
          0.003,
          0,
          0,
          (i * PI) / 3
        )
      cyl(wheel, brass, 0, 0, side * 0.066, 0.022, 0.011, 0.022, PI / 2, 0, 12)
    }
  }
  // Record crate in front of the right-hand books

  const crate = group(root, 4.735, 0, -0.767, 0, -0.09)
  crate.scale.setScalar(0.812)
  for (let u of [-1, 1]) {
    box(crate, wood, u * 0.66, 0.411, 0, 0.062, 0.771, 1.05)
    for (let j = 0; j < 3; j++)
      box(crate, oak, 0, 0.155 + j * 0.241, u * 0.516, 1.351, 0.168, 0.049)
  }
  for (let i = 0; i < 13; i++)
    box(crate, covers[i % 7], 0, 0.6, -0.422 + i * 0.066, 1.184, 1.165, 0.058, 0.012, -0.088)
  cyl(crate, blk, 0, 0.732, 0.444, 0.395, 0.034, 0.395, PI / 2)
  cyl(crate, '#c16b3f', 0, 0.732, 0.466, 0.121, 0.02, 0.121, PI / 2)
  box(root, 'lit:c28244', 1.11, -0.139, 5.801, 8.379, 0.014, 0.017, 0)
  box(root, 'lit:c28244', 5.38, -0.139, 1.49, 0.016, 0.014, 8.448, 0)

  root.updateMatrixWorld(true)
  return root
}
if (typeof module === 'object') module.exports = makeStudio
