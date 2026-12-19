const aboutScale = 1.12
// These canvases are textures on actual scene geometry. All local hits use UVs.
function makeSurfaces(T, scene, invalidate, phoneCenter, colors, plaque, shelfZ) {
  const PI = Math.PI,
    surfaces = [],
    pictures = {}
  const cream = '#f3e6ca',
    ink = '#222831',
    amber = '#ffbc7b',
    olive = '#375458'
  const mono = 'Mono',
    sans = 'Plex'
  let state = { stop: 0, project: 0, vertical: false, preview: false },
    focus = ''
  // One seamless, seeded paper tile across all of the printed surfaces.
  const grainTile = document.createElement('canvas')
  grainTile.width = grainTile.height = 256
  const gc = grainTile.getContext('2d')
  let grainSeed = 924
  const grainRandom = () => (grainSeed = (grainSeed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1360; i++) {
    gc.fillStyle = i % 2 ? '#fff' : '#000'
    gc.fillRect(grainRandom() * 256, grainRandom() * 256, 2, 1.2)
  }
  function surface(stop, xyz, yaw, pitch, w, h, width, paint) {
    const sheet = document.createElement('canvas'),
      c = sheet.getContext('2d')
    const height = Math.round((width * h) / w)
    let scale = 0
    const full = Math.min(2, 2048 / width)
    const overview = stop === 0 ? 1 : Math.min(1, 480 / width)
    const map = new T.CanvasTexture(sheet)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    map.minFilter = T.LinearMipmapNearestFilter
    const board = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    )
    board.rotation.set(-pitch, yaw, 0, 'YXZ')
    board.position.set(...xyz)
    board.renderOrder = 4
    scene.add(board)
    const links = []
    function draw() {
      const resolution = stop === 2 || (stop === state.stop && stop > 0) ? full : overview
      if (resolution !== scale) {
        if (scale) map.dispose()
        scale = resolution
        sheet.width = Math.round(width * scale)
        sheet.height = Math.round(height * scale)
      }
      links.length = 0
      c.setTransform(scale, 0, 0, scale, 0, 0)
      c.clearRect(0, 0, width, height)
      const rect = (col, x = 0, y = 0, w = width, h = height) => {
        c.fillStyle = col
        c.fillRect(x, y, w, h)
      }
      function font(size, weight = 400, family = sans) {
        c.font = weight + ' ' + size + 'px ' + family + ',sans-serif'
      }
      function text(
        s,
        x,
        y,
        size,
        color = ink,
        weight = 400,
        family = sans,
        align = 'left',
        max = width
      ) {
        font(size, weight, family)
        c.textAlign = align
        c.fillStyle = color
        c.fillText(s, x, y, max)
        return c.measureText(s).width
      }
      function wrap(s, x, y, w, size, lh, color = ink, weight = 400, paint = true) {
        font(size, weight)
        let line = ''
        for (let word of s.split(/\s+/)) {
          const next = line ? line + ' ' + word : word
          if (c.measureText(next).width > w && line) {
            if (paint) text(line, x, y, size, color, weight)
            y += lh
            line = word
          } else line = next
        }
        if (paint) text(line, x, y, size, color, weight)
        return y + lh
      }
      function grain(opacity = 0.12) {
        c.save()
        c.globalAlpha = opacity
        c.scale(0.5, 0.5)
        c.fillStyle = c.createPattern(grainTile, 'repeat')
        c.fillRect(0, 0, width * 2, height * 2)
        c.restore()
      }
      function hit(id, label, x, y, w, h, action) {
        links.push({ id, label, x, y, w, h, action })
        if (id === focus) {
          c.strokeStyle = '#f49747'
          c.lineWidth = 3
          c.strokeRect(x + 2, y + 2, w - 4, h - 4)
        }
      }
      c.save()
      paint({ c, text, wrap, rect, grain, hit, width, height })
      c.restore()
      map.needsUpdate = true
    }
    const obj = {
      board,
      stop,
      w,
      h,
      width,
      height,
      links,
      draw,
      get detailed() {
        return scale === full
      },
    }
    surfaces.push(obj)
    return obj
  }

  // A woodcut of a Balinese lakeside temple for the gallery wall.
  function lake(c, w, h) {
    c.save()
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    c.scale(w / 1000, h / 610)
    const sky = c.createLinearGradient(0, 0, 0, 610)
    ;['#1a3145', '#426373', '#cf8664', '#f8ba72', '#7e7e6e', '#243e4a'].forEach((v, i) =>
      sky.addColorStop(i / 5, v)
    )
    c.fillStyle = sky
    c.fillRect(0, 0, 1000, 610)
    let seed = 997
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const circle = (x, y, r, col) => {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, 2 * Math.PI)
      c.fill()
    }
    for (let i = 0; i < 170; i++) circle(rand() * 1000, rand() * 200, rand() * 1.5, '#ffe3b1aa')
    circle(674, 224, 120, '#ffce82')
    for (const [x, y, color] of [
      [574, 171, '#ac6860'],
      [825, 150, '#68505a'],
      [483, 210, '#344353'],
      [1030, 246, '#1e3440'],
    ]) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, 383)
      for (let j = 0; j <= 1000; j += 2)
        c.lineTo(
          j,
          Math.min(
            383,
            y +
              Math.pow(Math.abs(x - j), 0.83) * 1.17 +
              6 * Math.sin(j * 0.035) +
              3 * Math.sin(j * 0.08) +
              rand() * 3
          )
        )
      c.lineTo(1000, 383)
      c.fill()
    }
    for (let i = 0; i < 850; i++) {
      c.fillStyle = i % 4 ? '#131c2929' : '#ffd59c66'
      c.fillRect(rand() * 1000, 383 + 224 * rand(), rand() * 69, rand() * 2.9)
    }
    for (let i = 0; i < 115; i++) {
      c.fillStyle = '#ffbe6fa1'
      c.fillRect(674 - 95 * rand(), 385 + 160 * rand(), rand() * 93, 1 + rand() * 2)
    }
    const black = '#102330'
    c.fillStyle = black
    c.beginPath()
    c.moveTo(0, 400)
    c.lineTo(534, 438)
    c.lineTo(0, 485)
    c.fill()
    for (let i = 0; i < 80; i++) circle(i * 6, 403 + i * 0.41, rand() * 13, black)
    function temple(x, y, s, n) {
      c.save()
      c.translate(x, y)
      c.scale(s, s * 0.73)
      c.fillRect(-40, -95, 80, 95)
      c.fillRect(-63, -19, 126, 19)
      for (let i = 0; i < n; i++) {
        const r = 98 - i * 7.9,
          t = -75 - i * 29
        c.fillRect(-r * 0.314, t - 37, r * 0.628, 40)
        c.beginPath()
        c.moveTo(-r, t)
        c.quadraticCurveTo(-0.3 * r, t - 14, 0, t - 57)
        c.quadraticCurveTo(0.3 * r, t - 14, r, t)
        c.closePath()
        c.fill()
      }
      c.fillRect(-3, -123 - n * 29, 6, 73)
      c.restore()
    }
    temple(286, 393, 0.94, 9)
    temple(140, 384, 0.68, 7)
    temple(416, 411, 0.48, 5)
    // A solid enclosure parallel to the lake horizon, extending into the bank.
    c.save()
    c.translate(0, 382)
    c.fillStyle = black
    c.fillRect(0, 0, 452, 51)
    for (const x of [27, 96, 201, 348, 449]) {
      c.fillRect(x - 9, -11, 18, 48)
      for (const [y, width] of [
        [-12, 29],
        [-19, 21],
        [-25, 12],
      ]) {
        c.fillRect(x - width / 2, y, width, 7)
      }
      circle(x, -28, 4, black)
    }
    c.restore()
    // Flower clusters break the outline above the wall and along the water.
    for (const [cx, cy, size] of [
      [41, 380, 52],
      [192, 388, 26],
      [470, 435, 26],
    ]) {
      for (let i = 0; i < 32; i++) {
        const x = cx + (rand() - 0.5) * size * 2
        const y = cy - rand() * size * 0.69 + Math.abs(x - cx) * 0.25
        circle(x, y, 4 + rand() * size * 0.22, black)
      }
      for (let i = 0; i < 8; i++) {
        const x = cx + (rand() - 0.5) * size * 2
        const y = cy - size * (0.66 + rand() * 0.64)
        c.strokeStyle = black
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(cx, cy)
        c.quadraticCurveTo(x, cy - 10, x, y)
        c.stroke()
        for (let k = 0; k < 5; k++)
          circle(x + 5 * Math.cos(k * 1.257), y + 5 * Math.sin(k * 1.257), 3.6, black)
      }
    }
    function duck(x, y, scale) {
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      for (const side of [-1, 1]) {
        c.strokeStyle = '#ffe5b29c'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(19, 2)
        c.quadraticCurveTo(-8, side * 7, -71, side * 12)
        c.stroke()
      }
      c.fillStyle = '#17263499'
      c.fillRect(-29, 5, 49, 4)
      c.fillRect(-17, 12, 31, 3)
      c.fillStyle = black
      c.beginPath()
      c.moveTo(-34, -16)
      c.bezierCurveTo(-13, -8, 0, -22, 12, -13)
      c.lineTo(14, -25)
      c.lineTo(24, -23)
      c.bezierCurveTo(19, -14, 33, -3, 12, 1)
      c.quadraticCurveTo(-22, 6, -34, -16)
      c.fill()
      circle(19, -24, 9, black)
      c.fillRect(26, -24, 10, 4)
      c.restore()
    }
    duck(787, 503, 1.08)
    duck(693, 528, 0.67)
    duck(629, 516, 0.55)
    for (let i = 0; i < 5; i++) {
      const x = 485 + i * 37,
        y = 105 + Math.sin(i * 2) * 22
      c.strokeStyle = black
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x - 12, y - 4)
      c.lineTo(x, y + 2)
      c.lineTo(x + 11, y - 5)
      c.stroke()
    }
    c.restore()
  }
  surface(
    0,
    [-2.829, 2.904, 3.812],
    PI / 2,
    0,
    3.255,
    2,
    990,
    ({ c, rect, width, height, grain }) => {
      rect('#eddbb5')
      c.save()
      c.translate(24, 24)
      lake(c, width - 48, height - 48)
      c.restore()
      grain(0.16)
    }
  )
  // Work in the book's frame. Its long edge is local Y and the paper faces +Z.
  const book = new T.Group(),
    hinge = new T.Group()
  book.rotation.set(-PI / 2, -1.73, 0, 'YXZ')
  scene.add(book)
  book.add(hinge)
  // The closed hinge sits where the two 0.0755-thick halves meet.
  const pageTop = 0.047 + 0.057 / 2
  const hingeHeight = 0.104
  hinge.position.z = pageTop
  const bookOrigin = new T.Vector3(0.091, 0.9046 + 0.019 * 0.6 * aboutScale, 4.248)
  const along = new T.Vector3(1, 0, 0).applyQuaternion(book.quaternion)
  const paperColor = '#d7ad74',
    cloth = '#153d3d'
  const bindingParts = new Map()
  function block(parent, x, y, z, w, h, d, color) {
    if (!bindingParts.has(parent)) bindingParts.set(parent, [])
    bindingParts.get(parent).push({ x, y, z, w, h, d, color })
  }
  for (const side of [-1, 1]) {
    const left = side < 0,
      parent = left ? hinge : book,
      z = left ? -hingeHeight : 0
    block(parent, side * 0.308, 0, z, 0.614, 0.84, 0.038, cloth)
    block(parent, side * 0.299, 0, z + 0.047, 0.582, 0.784, 0.057, paperColor)
    for (let j = 0; j < 6; j++) {
      block(
        parent,
        side * 0.298,
        0,
        z + 0.025 + j * 0.0095,
        0.586,
        0.787,
        0.006,
        j % 2 ? '#f8dfae' : '#e6c892'
      )
    }
    block(parent, side * 0.305, 0, z + 0.0197, 0.594, 0.801, 0.001, '#b78b46')
  }
  const spine = new T.Mesh(
    new T.CylinderGeometry(0.039, 0.039, 0.84, 24),
    new T.MeshBasicMaterial({ color: cloth })
  )
  book.add(spine)
  spine.position.set(0.002, 0, 0.034)
  // A fabric bookmark hangs past the fore edge of the page block.
  block(book, 0.456, -0.436, 0.047, 0.051, 0.218, 0.009, '#ab3825')
  block(book, 0.456, -0.541, 0.047, 0.054, 0.018, 0.013, '#f2b151')
  // Each cover and its page edges share a transform, including during opening.
  let upperStack
  for (const [parent, parts] of bindingParts) {
    const blocks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), parts.length)
    const matrix = new T.Matrix4()
    parts.forEach(({ x, y, z, w, h, d, color }, i) => {
      blocks.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
      blocks.setColorAt(i, new T.Color(color))
    })
    if (parent === hinge) upperStack = blocks
    parent.add(blocks)
  }
  const cover = surface(
    1,
    [0, 0, 0],
    0,
    0,
    0.611,
    0.838,
    600,
    ({ c, text, rect, width, height, grain }) => {
      const leather = c.createLinearGradient(0, 0, width, height)
      leather.addColorStop(0, '#16434a')
      leather.addColorStop(0.47, '#296261')
      leather.addColorStop(1, '#12383c')
      rect(leather)
      const gold = '#ffda94'
      rect('#0b25267a', 34, 0, 9, height)
      rect('#b3dbb83d', 44, 0, 4, height)
      c.strokeStyle = gold
      c.lineWidth = 4
      c.strokeRect(64, 33, 502, height - 66)
      c.lineWidth = 1.5
      c.strokeRect(73, 42, 484, height - 84)
      text('About', 314, 244, 158, '#ffe7b1', 600, sans, 'center', 455)
      text(fullName.toUpperCase(), 316, 308, 24, gold, 400, mono, 'center', 429)
      c.save()
      c.translate(315, 583)
      for (let i = 0; i <= 28; i++) {
        const a = (PI * i) / 28
        c.beginPath()
        c.moveTo(Math.cos(a) * 108, -Math.sin(a) * 108)
        const r = i % 2 ? 139 : 171
        c.lineTo(Math.cos(a) * r, -Math.sin(a) * r)
        c.lineWidth = 3
        c.stroke()
      }
      c.fillStyle = gold
      c.beginPath()
      c.arc(0, 0, 92, PI, 2 * PI)
      c.fill()
      for (let i = 0; i < 6; i++) rect(gold, -171 + i * 19, 8 + i * 12, 342 - i * 38, 4)
      c.restore()
      text('BALI, INDONESIA', 315, 742, 25, gold, 400, mono, 'center')
      grain(0.24)
    }
  )
  hinge.add(cover.board)
  cover.board.position.set(-0.308, 0, -hingeHeight - 0.02)
  cover.board.rotation.y = PI
  // Separate thin leaves follow the board with a slight delay.
  const leaves = []
  const paper = document.createElement('canvas')
  paper.width = 384
  paper.height = 512
  const pulp = paper.getContext('2d')
  const fold = pulp.createLinearGradient(0, 0, 384, 0)
  fold.addColorStop(0, '#f2deb6')
  fold.addColorStop(0.27, '#fff2d4')
  fold.addColorStop(0.82, '#f3deb8')
  fold.addColorStop(1, '#b2996f')
  pulp.fillStyle = fold
  pulp.fillRect(0, 0, 384, 512)
  pulp.strokeStyle = '#86684675'
  pulp.strokeRect(24, 23, 329, 466)
  pulp.strokeStyle = '#ab875c44'
  for (let y = 56; y < 480; y += 19) {
    pulp.beginPath()
    pulp.moveTo(46, y)
    pulp.lineTo(335, y)
    pulp.stroke()
  }
  const endpaper = new T.CanvasTexture(paper)
  endpaper.colorSpace = T.SRGBColorSpace
  for (let i = 0; i < 3; i++) {
    const pivot = new T.Group()
    book.add(pivot)
    pivot.position.z = 0.104
    const geo = new T.PlaneGeometry(0.578, 0.776, 30, 1)
    const leaf = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, map: endpaper }))
    pivot.add(leaf)
    leaf.position.set(-0.294, 0, -0.007 * i)
    leaves.push({ pivot, leaf })
  }
  const shadowSheet = document.createElement('canvas')
  shadowSheet.width = shadowSheet.height = 128
  const pen = shadowSheet.getContext('2d'),
    shade = pen.createRadialGradient(64, 64, 6, 64, 64, 65)
  shade.addColorStop(0, '#1f0d06cb')
  shade.addColorStop(0.7, '#1f0d0677')
  shade.addColorStop(1, '#1f0d0600')
  pen.fillStyle = shade
  pen.fillRect(0, 0, 128, 128)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadowSheet),
      transparent: true,
      depthWrite: false,
    })
  )
  shadow.rotation.set(-PI / 2, -1.73, 0, 'YXZ')
  shadow.position.set(0.091, 0.905, 4.248)
  scene.add(shadow)
  function page(side, paint) {
    const part = surface(1, [0, 0, 0], 0, 0, 0.58, 0.779, 480, (g) => {
      const { c, rect, grain, width, height } = g
      rect('#faebc9')
      paint(g)
      const shadow = c.createLinearGradient(side === 1 ? 0 : width, 0, side === 1 ? width : 0, 0)
      shadow.addColorStop(0, '#522f18a6')
      shadow.addColorStop(0.039, '#6f3e1a4d')
      shadow.addColorStop(0.143, '#b48e4a11')
      shadow.addColorStop(0.37, '#fffce421')
      shadow.addColorStop(0.94, '#4c210808')
      shadow.addColorStop(1, '#8f51262e')
      rect(shadow)
      grain(0.1)
    })
    const geo = new T.PlaneGeometry(part.w, part.h, 42, 1)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = 0.5 + (side * pos.getX(i)) / part.w
      pos.setZ(i, 0.017 * (1 - Math.exp(-x * 14)) * (1 - x) + 0.004 * Math.sin(x * Math.PI))
    }
    const parent = side < 0 ? hinge : book
    parent.add(part.board)
    part.board.position.set(0.294 * side, 0, 0.078 - (side < 0 ? hingeHeight : 0))
    part.board.geometry.dispose()
    part.board.geometry = geo
    return part
  }
  const front = page(-1, ({ c, text, rect }) => {
    text('BALI    /    INDONESIA', 240, 69, 19, olive, 400, mono, 'center')
    rect('#995735', 45, 97, 390, 2)
    // Two-color print of the portfolio mascot.
    const blue = '#233e40',
      paper = '#faebc9',
      rust = '#c46237'
    function rounded(x, y, w, h, r, fill) {
      c.fillStyle = fill
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fill()
    }
    c.fillStyle = rust
    c.beginPath()
    c.arc(258, 282, 159, 0, 2 * Math.PI)
    c.fill()
    for (let j = 0; j < 21; j++) rect(paper, 57, 278 + j * 8, 369, 1 + j * 0.23)
    rounded(117, 167, 229, 242, 17, blue)
    rounded(124, 174, 198, 215, 12, paper)
    rounded(139, 190, 169, 142, 19, blue)
    rounded(186, 233, 10, 27, 5, paper)
    rounded(251, 233, 10, 27, 5, paper)
    c.strokeStyle = paper
    c.lineWidth = 6
    c.beginPath()
    c.arc(224, 258, 37, 0.51, Math.PI - 0.51)
    c.stroke()
    rounded(224, 356, 74, 7, 2, blue)
    rounded(146, 352, 14, 14, 7, rust)
    rounded(44, 443, 383, 5, 2, blue)
    rounded(87, 406, 229, 37, 8, blue)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 13; k++) rect(paper, 96 + 16.6 * k, 412 + j * 12, 13, 9)
    rounded(333, 412, 55, 32, 14, blue)
    rect(paper, 358, 416, 4, 10)
    text('Pande Gede Suyoga', 240, 504, 36, ink, 600, sans, 'center')
    text('Adi Gitayana', 240, 544, 36, ink, 600, sans, 'center')
    text('Full Stack Developer', 240, 589, 24, olive, 400, sans, 'center')
  })
  // The illustration travels on the last leaf and settles against the cover.
  leaves[2].pivot.add(front.board)
  front.board.position.z = -0.011
  const restCurve = front.board.geometry.attributes.position.clone()
  const about = page(1, ({ text, rect, wrap }) => {
    text('About', 53, 115, 83, ink, 600)
    rect('#a35937', 55, 144, 361, 3)
    const paragraphs = [
      'Hi, I’m Suyoga, a Full Stack Developer based in Bali, Indonesia.',
      'I’ve built React interfaces, written APIs in PHP and Node.js, and integrated payment services.',
      'I also build tools for fun. Take a look at Projects on the monitor.',
    ]
    let size = 27
    const layout = (paint) =>
      paragraphs.reduce(
        (y, line) => wrap(line, 55, y, 367, size, size * 1.23, ink, 400, paint) + 12,
        181
      )
    while (size > 20 && layout(false) > 562) size--
    layout(true)
    rect('#977653', 55, 537, 361, 1)
    text('OPEN TO WORK', 55, 586, 23, olive, 400, mono)
    text('01', 416, 586, 21, '#94442a', 400, mono, 'right')
  })

  const exp = surface(
    3,
    [2.257, 3.12, -2.443],
    0,
    0,
    1.001,
    1.459,
    550,
    ({ c, text, rect, wrap, grain, hit }) => {
      rect('#efddba')
      c.save()
      c.beginPath()
      c.rect(24, 24, 502, 158)
      c.clip()
      rect('#264353')
      c.fillStyle = '#f18543'
      c.beginPath()
      c.arc(380, 114, 72, 0, PI * 2)
      c.fill()
      for (let [x, y, col] of [
        [310, 61, '#dd9b56'],
        [400, 93, '#b35734'],
        [170, 88, '#172936'],
      ]) {
        c.beginPath()
        c.moveTo(0, 194)
        for (let i = 0; i < 560; i += 2)
          c.lineTo(
            i,
            y + Math.abs(i - x) * 0.43 + Math.sin(i * 0.057) * 5 + Math.sin(i * 0.22) * 1.3
          )
        c.lineTo(560, 194)
        c.fillStyle = col
        c.fill()
      }
      c.restore()
      text('Experience', 33, 245, 62, ink, 600)
      text('Jegstudio    /    Bali, Indonesia', 37, 281, 22, '#713721', 400, mono)
      rect('#856c52', 37, 305, 475, 1)
      text('MAR 2022 — NOV 2026', 37, 348, 19, '#873a21', 400, mono)
      text('Senior Software Engineer', 36, 384, 30, ink, 600)
      wrap(
        'I led a project, reviewed code and planned releases. I built forms and integrated APIs for payments and subscriptions.',
        37,
        421,
        469,
        23,
        29
      )
      text('MAR 2019 — FEB 2022', 37, 553, 19, '#873a21', 400, mono)
      text('Software Engineer', 36, 591, 30, ink, 600)
      wrap(
        'I built responsive interfaces and reusable PHP and JavaScript components, and connected external services.',
        37,
        628,
        470,
        23,
        29
      )
      rect('#856c52', 37, 714, 475, 1)
      text('Work projects  →', 37, 763, 23, ink, 600)
      text('LinkedIn  ↗', 512, 763, 23, ink, 600, sans, 'right')
      hit('work', 'Work projects', 20, 722, 245, 66, '#work-projects')
      hit('linkedin', 'LinkedIn', 296, 722, 237, 66, socials.linkedin)
      grain()
    }
  )
  const kinds = [
    'Interface',
    'Language',
    'Server',
    'Integration',
    'Database',
    'Publishing',
    'Runtime',
    'Automation',
    'Services',
    'UI',
    'Versioning',
    'APIs',
  ]
  surface(
    4,
    [4.207, 2.093, shelfZ + 0.509],
    0,
    0,
    0.654,
    0.143,
    560,
    ({ text, rect, c, height }) => {
      rect('#302d2a')
      for (const x of [29, 531]) {
        c.fillStyle = '#c49657'
        c.beginPath()
        c.arc(x, height / 2, 7, 0, 2 * PI)
        c.fill()
      }
      text('Skills', 280, 91, 90, '#f2d3a1', 500, sans, 'center')
    }
  )
  const stacks = []
  for (let i = 0; i < tech.length; i++) {
    stacks.push(
      surface(
        4,
        [
          4.207 + (i < 6 ? -0.118 : 0.118),
          1.208 + ((11 - i) % 6) * 0.124 + (i < 6 ? 1.017 : 0),
          shelfZ + 0.398,
        ],
        0,
        0,
        0.705,
        0.111,
        880,
        ({ c, rect, text, grain, height }) => {
          const fg = '#fff1cf'
          rect(colors[i])
          const g = c.createLinearGradient(0, 0, 0, height)
          g.addColorStop(0, '#0004')
          g.addColorStop(0.24, '#fff1')
          g.addColorStop(1, '#0004')
          rect(g)
          for (let x of [22, 30, 118, 814, 821]) rect(fg, x, 0, 2, height)
          text(String(i + 1).padStart(2, '0'), 74, 87, 43, fg, 400, mono, 'center')
          text(tech[i], 142, 92, 65, fg, 600, sans, 'left', 490)
          text(kinds[i], 787, 84, 36, fg, 400, mono, 'right')
          grain(0.16)
        }
      )
    )
  }
  // A paged register printed directly on the framed panel.
  const register = surface(
    6,
    plaque.center.toArray(),
    0,
    plaque.incline,
    1.064 * plaque.scale,
    0.812 * plaque.scale,
    960,
    ({ c, text, rect, grain, hit, height: H }) => {
      const gold = '#f2c58a',
        paper = '#fff2d5',
        muted = '#b7d3c8'
      rect('#163531')
      const pages = Math.ceil(certifications.length / 2),
        page = state.certPage || 0
      function seal(cx, cy, scale) {
        c.save()
        c.translate(cx, cy)
        c.scale(scale, scale)
        c.strokeStyle = gold
        c.lineWidth = 4
        c.beginPath()
        for (let k = 0; k < 32; k++) {
          const a = (k * Math.PI) / 16,
            r = k % 2 ? 39 : 45
          c.lineTo(r * Math.cos(a), r * Math.sin(a))
        }
        c.closePath()
        c.stroke()
        c.beginPath()
        c.moveTo(-18, 0)
        c.lineTo(-4, 14)
        c.lineTo(21, -16)
        c.stroke()
        c.restore()
      }
      if (state.stop !== 6) {
        // Gilt inlay on green enamel, with paired hand-cut laurel sprays.
        c.save()
        c.translate(480, H / 2)
        const wash = c.createRadialGradient(-60, -80, 22, 0, 0, 540)
        wash.addColorStop(0, '#275650')
        wash.addColorStop(1, '#0d2928')
        rect(wash, -480, -H / 2, 960, H)
        c.strokeStyle = '#bc955c'
        c.lineWidth = 6
        c.strokeRect(-445, -H / 2 + 35, 890, H - 70)
        for (const side of [-1, 1]) {
          c.save()
          c.scale(side, 1)
          for (const vertical of [-1, 1]) {
            c.save()
            c.translate(412, vertical * (H / 2 - 68))
            c.scale(1, vertical)
            c.beginPath()
            c.moveTo(-90, 0)
            c.lineTo(-30, 0)
            c.lineTo(0, -30)
            c.lineTo(0, -90)
            c.stroke()
            c.rotate(Math.PI / 4)
            rect(gold, -9, -9, 18, 18)
            c.restore()
          }
          c.beginPath()
          c.moveTo(-28, 270)
          c.bezierCurveTo(195, 239, 342, 81, 265, -146)
          c.stroke()
          for (let i = 0; i < 8; i++) {
            const t = 0.09 + i * 0.12,
              u = 1 - t
            const x = -28 * u ** 3 + 585 * u * u * t + 1026 * u * t * t + 265 * t ** 3
            const y = 270 * u ** 3 + 717 * u * u * t + 243 * u * t * t - 146 * t ** 3
            const angle = Math.atan2(
              -31 * u * u - 316 * u * t - 227 * t * t,
              223 * u * u + 294 * u * t - 77 * t * t
            )
            for (const k of [-1, 1]) {
              c.save()
              c.translate(x, y)
              c.rotate(angle + k * 0.68)
              c.fillStyle = k === 1 ? '#d5a569' : '#ffe0a2'
              c.beginPath()
              c.moveTo(0, 0)
              c.quadraticCurveTo(27, -28, 64, 0)
              c.quadraticCurveTo(27, 23, 0, 0)
              c.fill()
              c.restore()
            }
          }
          c.restore()
        }
        for (const x of [-59, 0, 59]) {
          c.save()
          c.translate(x, -245 + Math.abs(x) * 0.19)
          c.rotate(Math.PI / 4)
          const r = x ? 8 : 15
          rect(gold, -r, -r, 2 * r, 2 * r)
          c.restore()
        }
        c.restore()
        seal(480, H / 2, 4.2)
        grain(0.17)
        return
      }
      text('Certifications', 57, 106, 71, paper, 600)
      text('SG', 895, 98, 37, gold, 500, mono, 'right')
      rect(gold, 57, 144, 840, 2)
      certifications.slice(page * 2, page * 2 + 2).forEach(({ title, issuer, url }, i) => {
        const y = 166 + i * 221
        seal(111, y + 96, 1)
        text(issuer, 193, y + 55, 33, muted, 400, mono)
        text(title, 193, y + 118, 49, paper, 600, sans, 'left', 694)
        text('View certificate ↗', 193, y + 171, 35, gold, 500)
        rect('#53716a', 57, y + 207, 840, 2)
        hit('cert' + i, title + ' · ' + issuer, 44, y, 872, 207, url)
      })
      if (pages > 1) {
        text('‹ Previous', 57, H - 48, 35, gold, 500)
        text(fullName, 480, H - 76, 28, muted, 500, sans, 'center', 425)
        text(page + 1 + ' / ' + pages, 480, H - 31, 28, muted, 400, mono, 'center')
        text('Next ›', 899, H - 48, 35, gold, 500, sans, 'right')
        hit('priorCert', 'Previous certificates', 28, H - 112, 310, 106, 'cert-prev')
        hit('nextCert', 'Next certificates', 622, H - 112, 310, 106, 'cert-next')
      } else text(fullName, 480, H - 47, 38, paper, 500, sans, 'center', 834)
      grain(0.12)
    }
  )

  // A single live contact screen on the phone. Hit regions travel with the glass.
  const contact = surface(
    5,
    phoneCenter.toArray(),
    0.34,
    0.26,
    0.314,
    0.632,
    480,
    ({ c, text, rect, hit, height: H }) => {
      function round(x, y, w, h, r, fill) {
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fillStyle = fill
        c.fill()
      }
      const white = '#fff9ed',
        mint = '#96e0cf',
        night = '#0e202b'
      round(0, 0, 480, H, 34, night)
      c.clip()
      const sky = c.createLinearGradient(0, 0, 0, 510)
      ;['#14283e', '#39616c', '#c1846e', '#f4b06d'].forEach((v, i) => sky.addColorStop(i / 3, v))
      rect(sky, 0, 0, 480, 521)
      round(290, 140, 122, 122, 61, '#ffda9f')
      for (const [y, x, col] of [
        [293, 106, '#82606a'],
        [340, 361, '#3d4555'],
        [403, 59, '#223542'],
        [467, 457, night],
      ]) {
        c.beginPath()
        c.moveTo(0, 525)
        for (let i = 0; i <= 480; i += 2)
          c.lineTo(
            i,
            y + Math.abs(i - x) * 0.277 + 5 * Math.sin(i * 0.035 + y) + 2 * Math.cos(i * 0.084)
          )
        c.lineTo(480, 525)
        c.fillStyle = col
        c.fill()
      }
      round(167, 14, 146, 40, 20, '#080d12')
      round(281, 27, 13, 13, 7, '#1e2e3a')
      text(time.format(new Date()).slice(0, 5), 42, 45, 27, white, 600)
      for (let i = 0; i < 4; i++) round(360 + i * 9, 40 - 5 * i, 6, 6 + 5 * i, 2, white)
      round(407, 26, 35, 18, 5, white)
      round(444, 31, 3, 8, 1, white)
      round(413, 30, 25, 10, 2, night)
      round(411, 29, 21, 12, 3, white)
      if (state.stop !== 5) {
        round(167, 432, 146, 146, 73, mint)
        c.fillStyle = night
        c.beginPath()
        c.arc(240, 483, 24, 0, Math.PI * 2)
        c.fill()
        round(198, 515, 84, 36, 18, night)
      } else {
        text('Suyoga Gitayana', 240, 370, 48, white, 600, sans, 'center', 434)
        text('Full Stack Developer', 240, 417, 27, white, 400, sans, 'center')
        text('Bali, Indonesia', 240, 459, 25, mint, 500, sans, 'center')
        const labels = ['Email', 'GitHub', 'LinkedIn']
        for (const [i, [label, url]] of channels.entries()) {
          const y = 506 + i * 131
          if (i) rect('#354854', 32, y, 416, 1.5)
          text(labels[i], 34, y + 47, 24, mint, 500)
          text(
            i ? url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '') : label,
            34,
            y + 93,
            30,
            white,
            500,
            sans,
            'left',
            366
          )
          text('↗', 443, y + 84, 34, mint, 400, sans, 'right')
          hit('contact' + i, label, 18, y, 444, 131, url)
        }
      }
      round(159, H - 26, 162, 7, 4, '#dae7e7')
    }
  )
  // Each monitor view pairs a project summary with a preview or illustration.
  const projectBarHeight = 63
  function display({ c, rect, text, wrap, hit, width: W, height: H }) {
    const tall = H > W,
      x = tall ? 23 : 43,
      w = W - 2 * x,
      p = projects[state.project]
    const white = '#fff7eb',
      grey = '#c3c9d5',
      dark = '#0f1827',
      blue = '#91d4d2'
    const photo = pictures[p.id]
    const screenshot = (px, py, pw, ph) => {
      if (!photo?.naturalWidth) return
      const scale = Math.min(pw / photo.naturalWidth, ph / photo.naturalHeight)
      const dw = photo.naturalWidth * scale,
        dh = photo.naturalHeight * scale
      c.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh)
    }
    function option(id, s, a, y, action, color = amber, size = 22) {
      const len = text(s, a, y, size, color, 500)
      hit(id, s, a - 8, y - 33, len + 16, 49, action)
    }
    rect(dark)
    rect('#1c293d', 0, 0, W, projectBarHeight)
    if (state.preview) {
      option('return', '←  ' + p.name, x, 42, 'preview')
      option('file', 'Full size  ↗', W - x - 124, 42, 'assets/images/' + p.image, white)
      screenshot(x, 73, w, H - 83)
      return
    }
    const work = state.project > 5
    option('personal', 'Personal', x, 41, 'personal', work ? grey : amber)
    option('work', 'Work', x + 124, 41, 'work', work ? amber : grey)
    rect(amber, x + (work ? 124 : 0), projectBarHeight - 3, work ? 54 : 84, 3)
    text('0' + (state.project + 1) + ' / 08', W - x, 41, 19, grey, 400, mono, 'right')
    const bodyWidth = tall ? w : w * 0.493
    text(p.name, x, tall ? 120 : 134, tall ? 48 : 53, white, 600, sans, 'left', bodyWidth)
    text(
      p.tags.join('   ·   '),
      x,
      tall ? 156 : 175,
      tall ? 18 : 19,
      blue,
      400,
      mono,
      'left',
      bodyWidth
    )
    const bottom = wrap(
      p.desc,
      x,
      tall ? 198 : 222,
      bodyWidth,
      tall ? 22 : 23,
      tall ? 29 : 31,
      grey
    )
    const base = H - 81
    if (p.image) {
      const [px, py, pw, ph] = tall
        ? [x, bottom + 2, w, base - bottom - 65]
        : [W - x - w * 0.463, 93, w * 0.463, base - 118]
      screenshot(px, py, pw, ph)
      hit('preview', 'Enlarge ' + p.name + ' preview', px, py, pw, ph, 'preview')
    } else {
      const a = tall ? W / 2 : W * 0.732,
        b = tall ? (bottom + base - 47) / 2 : H * 0.48
      c.save()
      c.translate(a, b)
      const scale = tall ? Math.min(0.86, (base - bottom - 55) / 220) : 1.14
      c.scale(scale, scale)
      c.lineWidth = 3
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.strokeStyle = blue
      if (p.id === 'steam-sales') {
        // A chart motif without invented sales figures.
        for (let i = -4; i <= 4; i++) {
          rect('#2a394a', i * 38, -90, 1, 180)
          rect('#2a394a', -152, i * 22, 304, 1)
        }
        c.beginPath()
        c.moveTo(-152, -62)
        for (const [x, y] of [
          [-108, -16],
          [-67, -59],
          [-22, 19],
          [39, 19],
          [65, 73],
          [107, 6],
          [152, -8],
        ])
          c.lineTo(x, y)
        c.stroke()
        c.fillStyle = amber
        c.beginPath()
        c.arc(65, 73, 7, 0, Math.PI * 2)
        c.fill()
        text('%', 64, 52, 24, amber, 500, mono, 'center')
      } else if (p.id === 'react-pages') {
        for (let i = 2; i >= 0; i--) {
          const x = -151 + i * 29,
            y = -55 - i * 21
          rect(dark, x, y, 240, 160)
          c.strokeRect(x, y, 240, 160)
          rect(blue, x, y + 24, 240, 2)
          for (let j = 0; j < 3; j++) rect(j === 0 ? amber : blue, x + 11 + j * 11, y + 10, 5, 5)
        }
        rect('#23374a', -135, -14, 92, 103)
        rect(amber, -26, -7, 79, 9)
        for (let i = 0; i < 4; i++) rect('#56768a', -26, 21 + 14 * i, i === 3 ? 64 : 98, 5)
        text('</>', -90, 50, 33, blue, 500, mono, 'center')
      } else {
        c.beginPath()
        c.moveTo(-153, 46)
        c.lineTo(153, 46)
        c.stroke()
        c.strokeStyle = amber
        c.beginPath()
        c.moveTo(-112, 46)
        c.bezierCurveTo(-48, 46, -100, -52, -18, -52)
        c.lineTo(101, -52)
        c.stroke()
        for (const [x, y] of [
          [-112, 46],
          [0, 46],
          [112, 46],
          [-18, -52],
          [101, -52],
        ]) {
          c.strokeStyle = y > 0 ? blue : amber
          c.fillStyle = dark
          c.beginPath()
          c.arc(x, y, 13, 0, Math.PI * 2)
          c.fill()
          c.stroke()
        }
      }
      c.restore()
    }
    option(
      'visit',
      p.url.includes('github.com/')
        ? 'Source code ↗'
        : p.id === 'berapi'
          ? 'Docs ↗'
          : work
            ? 'Visit site ↗'
            : 'Live demo ↗',
      x,
      base - 20,
      p.url,
      white
    )
    rect('#3f4959', x, base, w, 1)
    text(tall ? 'Swipe up' : 'Scroll to explore', x, H - 30, 21, grey, 500)
    const step = tall ? 19 : 28
    for (let i = 0; i < projects.length; i++)
      rect(
        i === state.project ? amber : '#5a6476',
        W - x - (projects.length - i) * step,
        H - 40,
        step - 5,
        5
      )
  }
  const wide = surface(2, [0.3426, 2.234, -2.03], -0.036, 0, 2.065, 1.063, 1000, display)
  const portrait = surface(2, [0.3426, 2.234, -2.03], -0.036, 0, 0.655, 1.063, 432, display)
  const vinyl = surface(-1, [-2.447, 1.035, 0.544], 0, PI / 2, 0.94, 0.74, 64, () => {})
  const screen = () => (state.vertical ? portrait : wide)
  // A specular reflection travels across the paper itself, constrained by its UVs.
  const reflections = []
  for (const obj of [cover, exp, contact, register, ...stacks]) {
    const sheen = { value: 0 },
      sweep = { value: 0 }
    reflections.push({ id: obj.stop, sheen, sweep })
    obj.board.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { sheen, sweep })
      shader.fragmentShader =
        'uniform float sheen,sweep;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        float band=1.0-smoothstep(.0,.22,abs(vMapUv.x+.42*vMapUv.y-sweep));
        diffuseColor.rgb+=vec3(1.,.69,.30)*sheen*(.052+band*.21);
      `
        )
    }
  }
  let previousOpen = -1
  function move(open, energy, travel, bookPeek = 0) {
    const ease = T.MathUtils.smoothstep
    front.board.visible = about.board.visible = open > 0
    const angle = ease(open, 0, 0.82)
    const reveal = 1 - Math.cos(angle * PI * 0.5)
    // Move the pivot and the upper stack together until the leaves can fan out.
    const clearance = ease(open, 0, 0.12)
    hinge.position.z = pageTop + (hingeHeight - pageTop) * clearance
    upperStack.position.z = (hingeHeight - pageTop) * (1 - clearance)
    cover.board.position.z = -hinge.position.z - 0.02
    hinge.rotation.y = (PI - 0.137 * bookPeek) * (1 - angle)
    book.position.copy(bookOrigin).addScaledVector(along, -0.303 * 0.6 * aboutScale * (1 - reveal))
    book.scale.setScalar(0.6 * aboutScale)
    shadow.scale.set(0.6 * aboutScale * (0.96 + 0.55 * reveal), 0.69 * aboutScale, 1)
    spine.scale.z = 1 + 1.36 * (1 - angle)
    spine.position.z = 0.034 + (pageTop - 0.034) * (1 - angle)
    cover.board.material.color.setScalar(
      0.93 + 0.09 * energy[1] * (1 - angle) - 0.32 * Math.sin(angle * PI)
    )
    front.board.material.color.setScalar(0.63 + 0.37 * angle)
    about.board.material.color.setScalar(0.53 + 0.47 * ease(open, 0.27, 0.88))
    if (open !== previousOpen)
      leaves.forEach(({ pivot, leaf }, i) => {
        const f = ease(open, 0.12 + 0.078 * i, 0.84 + 0.08 * i)
        leaf.visible = open > 0 && open < 1
        pivot.rotation.y = PI * (1 - f)
        if (i === 2) {
          const print = front.board.geometry.attributes.position
          for (let j = 0; j < print.count; j++) {
            const x = 0.5 - print.getX(j) / 0.58
            const curl = -0.076 * Math.sin(Math.PI * x) * Math.sin(PI * f)
            print.setZ(j, curl + restCurve.getZ(j) * ease(f, 0.8, 1))
          }
          print.needsUpdate = true
        }
        if (!leaf.visible) return
        const a = leaf.geometry.attributes.position
        for (let j = 0; j < a.count; j++) {
          const x = 0.5 - a.getX(j) / 0.578
          a.setZ(j, -0.076 * Math.sin(PI * x) * Math.sin(PI * f))
        }
        a.needsUpdate = true
        leaf.material.color.setScalar(0.95 - 0.29 * Math.sin(f * PI))
      })
    previousOpen = open
    for (const { id, sheen, sweep } of reflections) {
      sheen.value = energy[id]
      sweep.value = travel[id] * 1.92 - 0.25
    }
    // The moving reflection highlights the plaque without cropping its border.
    stacks[0].board.position.z = shelfZ + 0.398 + 0.099 * energy[4]
  }
  // Scroll the rendered pages inside the physical monitor, keeping its frame still.
  let transition = 0,
    restorePage = null
  function scrollPage(o, dir) {
    const material = o.board.material,
      map = material.map,
      sheet = map.image
    const { width: w, height: h } = sheet
    // Upload the pair once. Animate UV offsets instead of repainting and
    // uploading a multi-megapixel canvas for every animation frame.
    const strip = document.createElement('canvas')
    strip.width = w
    const bar = Math.round((projectBarHeight * h) / o.height)
    const body = h - bar
    strip.height = bar + 2 * body
    const c = strip.getContext('2d')
    function copyBody(row) {
      c.drawImage(sheet, 0, bar, w, body, 0, bar + row * body, w, body)
    }
    copyBody(dir > 0 ? 0 : 1)
    o.draw()
    c.drawImage(sheet, 0, 0, w, bar, 0, 0, w, bar)
    copyBody(dir > 0 ? 1 : 0)
    const atlas = new T.CanvasTexture(strip)
    atlas.colorSpace = map.colorSpace
    atlas.minFilter = map.minFilter
    atlas.anisotropy = map.anisotropy
    // Two quads share one draw call. Only the lower quad changes UVs.
    const original = o.board.geometry
    const split = new T.BufferGeometry()
    const x = o.w / 2,
      y = o.h / 2,
      seam = y - (o.h * bar) / h
    const row = (height) => [-x, height, 0, x, height, 0]
    split.setAttribute(
      'position',
      new T.Float32BufferAttribute([...row(y), ...row(seam), ...row(seam), ...row(-y)], 3)
    )
    split.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5])
    const span = body / strip.height
    const uv = new T.Float32BufferAttribute(
      [0, 1, 1, 1, 0, 2 * span, 1, 2 * span, 0, 0, 1, 0, 0, 0, 1, 0],
      2
    )
    split.setAttribute('uv', uv)
    function positionBody(progress) {
      const bottom = span * (dir > 0 ? 1 - progress : progress)
      uv.setY(4, bottom + span)
      uv.setY(5, bottom + span)
      uv.setY(6, bottom)
      uv.setY(7, bottom)
      uv.needsUpdate = true
    }
    o.board.geometry = split
    material.map = atlas
    restorePage = () => {
      material.map = map
      o.board.geometry = original
      split.dispose()
      atlas.dispose()
      restorePage = null
    }
    let start = 0
    function slide(time) {
      if (!start) start = time
      const f = T.MathUtils.smoothstep(time - start, 0, 300)
      positionBody(f)
      transition = f < 1 ? requestAnimationFrame(slide) : 0
      if (!transition) {
        restorePage()
        o.draw()
      }
      invalidate()
    }
    positionBody(0)
    transition = requestAnimationFrame(slide)
  }
  // Draw the first project when the browser is idle. The hidden desktop
  // or portrait plane uses the same typography, image and hit boxes on entry.
  let prepared = null
  function prepareMonitor(renderer, whenIdle) {
    if (!pictures.berapi?.naturalWidth) {
      loadFirstPreview(() =>
        whenIdle(() => {
          if (!state.stop) prepareMonitor(renderer, whenIdle)
        })
      )
      return
    }
    if (state.stop || transition || state.project) return
    const o = screen()
    o.draw()
    renderer.initTexture(o.board.material.map)
    prepared = o
  }
  function paint(all = false, direction = 0) {
    if (transition) {
      cancelAnimationFrame(transition)
      transition = 0
      restorePage()
    }
    wide.board.visible = state.stop === 2 && !state.vertical
    portrait.board.visible = state.stop === 2 && state.vertical
    if (state.stop === 2) {
      if (state.project) loadPreviews()
      else loadFirstPreview()
    }
    for (const o of surfaces) {
      if (o === vinyl || (o.stop === 2 && !o.board.visible)) continue
      if (o === contact && o.ready && !all && o.detailed === (state.stop === 5)) continue
      if ((o === front || o === about) && state.stop !== 1) continue
      if (
        o.ready &&
        !all &&
        o.stop !== 2 &&
        o.stop !== 5 &&
        o.detailed === (o.stop === state.stop && o.stop > 0)
      )
        continue
      if (o === screen() && prepared) {
        const reuse = prepared === o && !state.project && !state.preview && !all
        prepared = null
        if (reuse) {
          o.ready = true
          continue
        }
      }
      if (direction && o === screen()) scrollPage(o, direction)
      else o.draw()
      o.ready = true
    }
    invalidate()
  }
  // Keep the preview out of both the text page and the first room frame.
  // A local script also allows origin-clean canvas textures for file previews.
  function loadFirstPreview(onReady) {
    if (pictures.berapi) return
    const photo = (pictures.berapi = new Image())
    photo.onload = () => {
      if (state.stop === 2 && !state.project && !transition) {
        screen().draw()
        invalidate()
      } else onReady?.()
    }
    const script = document.createElement('script')
    script.src = 'assets/generated/first-preview.js?v=3a5ac6a562f7'
    script.onload = () => {
      photo.src = firstProjectImage
    }
    script.onerror = () => {
      delete pictures.berapi
    }
    document.head.append(script)
  }
  let loading = false
  function loadPreviews() {
    if (loading) return
    loading = true
    const script = document.createElement('script')
    script.src = 'assets/generated/previews.js?v=004e4e6d6334'
    script.onload = () => {
      for (const [id, src] of Object.entries(photos)) {
        const img = (pictures[id] = new Image())
        img.onload = () => {
          if (state.stop === 2 && projects[state.project].id === id && !transition) {
            screen().draw()
            invalidate()
          }
        }
        img.src = src
      }
    }
    script.onerror = () => {
      loading = false
    }
    document.head.append(script)
  }

  return {
    surfaces,
    state,
    paint,
    move,
    prepareMonitor,
    loadPreviews,
    screen,
    about,
    exp,
    register,
    contact,
    focus(id) {
      if (id === focus) return
      focus = id
      if (state.stop === 2 && !transition) screen().draw()
      if (state.stop === 5) contact.draw()
      if (state.stop === 6) register.draw()
      if (state.stop === 3) exp.draw()
      invalidate()
    },
    get selected() {
      return [null, about, screen(), exp, stacks[0], contact, register][state.stop]
    },
  }
}
