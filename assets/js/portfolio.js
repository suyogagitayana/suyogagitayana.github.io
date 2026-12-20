const projects = [
  {
    id: 'berapi',
    name: 'berAPI',
    desc: 'Test a frontend before the backend is ready. berAPI runs locally and lets you set custom responses, simulate slow requests and errors, and test rate limits.',
    caseStudy: true,
    tags: ['Node.js', 'Developer Tool'],
    url: 'https://suyogagitayana.github.io/berapi/',
    image: 'berapi.jpg',
  },
  {
    id: 'kepoai',
    name: 'kepoAI',
    desc: 'Follow OpenAI, Claude and Gemini updates in one place. Filter news by provider, check official service reports and browse past Codex reset announcements.',
    caseStudy: true,
    tags: ['JavaScript', 'Python'],
    url: 'https://suyogagitayana.github.io/kepoai/',
    image: 'kepoai.jpg',
  },
  {
    id: 'tcg-engine',
    name: 'TCG Engine',
    desc: 'See how changing a deck affects your opening hand. Compare draw probabilities, track round results and explore possible tournament outcomes.',
    caseStudy: true,
    tags: ['Tool', 'Calculators'],
    url: 'https://suyogagitayana.github.io/tcg-engine/',
    image: 'tcg-engine.jpg',
  },
  {
    id: 'steam-sales',
    name: 'Steam Sales',
    desc: 'Explore Steam sales with interactive charts. Use filters to narrow the results and compare sales trends across the games you’re interested in.',
    tags: ['React', 'Data Visualization'],
    url: 'https://suyogagitayana.github.io/steam-sale/',
    image: null,
  },
  {
    id: 'react-pages',
    name: 'React Pages',
    desc: 'A starting point for React projects on GitHub Pages. The template includes the setup needed to build and publish a static site.',
    tags: ['React', 'Template'],
    url: 'https://github.com/suyogagitayana/react-pages',
    image: null,
  },
  {
    id: 'git-switch',
    name: 'Git Switch',
    desc: 'A desktop tool for switching GitHub accounts. Move between personal and work projects without running Git configuration commands each time.',
    tags: ['Tool', 'Desktop', 'Git'],
    url: 'https://github.com/suyogagitayana/github-switch',
    image: null,
  },
  {
    id: 'gutenverse',
    name: 'Gutenverse',
    desc: 'Gutenverse extends the WordPress block editor. I worked on blocks and forms and helped prepare releases.',
    tags: ['WordPress', 'React'],
    url: 'https://gutenverse.com/',
    image: 'gutenverse.png',
  },
  {
    id: 'jnews',
    name: 'JNews',
    desc: 'A WordPress theme for news and magazine sites, designed to help editors manage and publish articles while keeping pages fast.',
    tags: ['WordPress', 'PHP'],
    url: 'https://jnews.io/',
    image: 'jnews.png',
  },
]
const experience =
  '<h3 class="experience-company">Jegstudio <span>Bali, Indonesia · Full-time · On-site</span></h3> <article class="experience-role"> <p class="experience-date"><time datetime="2022-03">Mar 2022</time> — <time datetime="2026-11">Nov 2026</time></p> <div> <h4>Senior Software Engineer</h4> <p>I led a project at Jegstudio, planned development work, reviewed code and coordinated releases. I built forms and integrated APIs for subscriptions, payments and customer accounts. I also worked on performance, accessibility and browser compatibility.</p> </div> </article> <article class="experience-role"> <p class="experience-date"><time datetime="2019-03">Mar 2019</time> — <time datetime="2022-02">Feb 2022</time></p> <div> <h4>Software Engineer</h4> <p>I built responsive interfaces and backend features with PHP, JavaScript, HTML and CSS. I created reusable components, connected external services and fixed bugs across shared codebases.</p> </div> </article> <a class="text-link" href="https://www.linkedin.com/in/suyogagitayana/" target="_blank" rel="noopener noreferrer">Full experience on LinkedIn <span aria-hidden="true">↗</span></a>'
const $ = (selector) => document.querySelector(selector)
const socials = {
  github: 'https://github.com/suyogagitayana',
  linkedin: 'https://www.linkedin.com/in/suyogagitayana/',
  email: 'suyoga.code@gmail.com',
}
const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Makassar',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
function tick() {
  $('time').textContent = time.format(new Date())
}
tick()
setInterval(tick, 1000)

// Local stereo rain bed and slow electric-piano chords, start on the first gesture if autoplay is blocked.
let audio,
  master,
  playing = false,
  playChord,
  chordTimer

// Classic scripts also work when opening index.html directly from disk.
async function windowRain() {
  const encoded = await new Promise((resolve, reject) => {
    const script = loadScript('assets/generated/window-rain.js?v=f3598c635a58')
    script.onload = () => {
      resolve(script.rain)
      script.remove()
    }
    script.onerror = reject
  })
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))
  const loop = audio.createBufferSource()
  loop.buffer = await audio.decodeAudioData(bytes.buffer)
  loop.loop = true
  const level = audio.createGain()
  level.gain.setValueAtTime(0, audio.currentTime)
  level.gain.linearRampToValueAtTime(0.58, audio.currentTime + 1.2)
  loop.connect(level).connect(master)
  loop.start()
}

function ambience() {
  master = audio.createGain()
  master.gain.value = 0
  master.connect(audio.destination)
  windowRain().catch(() => console.warn('Rain unavailable, continuing with piano.'))
  // A soft fundamental with enough overtones to carry on small speakers.
  const piano = audio.createPeriodicWave([0, 0, 0, 0, 0], [0, 1, 0.31, 0.12, 0.055])
  let index = 0
  playChord = () => {
    const notes = [
      [41, 48, 57, 60, 64, 67],
      [40, 47, 55, 59, 62, 67],
      [38, 45, 53, 57, 60, 64],
      [36, 43, 52, 55, 59, 62],
    ][index++ % 4]
    notes.forEach((note, i) => {
      const start = audio.currentTime + (i < 4 ? i * 0.083 : i === 4 ? 1.32 : 2.655)
      const osc = audio.createOscillator(),
        gain = audio.createGain()
      osc.setPeriodicWave(piano)
      osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12)
      gain.gain.setValueAtTime(0, start)
      const peak = i < 2 ? 0.066 : 0.058
      gain.gain.linearRampToValueAtTime(peak, start + 0.055)
      gain.gain.exponentialRampToValueAtTime(peak * 0.32, start + 1.65)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 5.8)
      osc.connect(gain).connect(master)
      osc.start(start)
      osc.stop(start + 6)
    })
    chordTimer = setTimeout(playChord, 5300)
  }
}
let pause
function playWhenReady() {
  if (!playing || audio.state !== 'running' || chordTimer) return
  if (!master) ambience()
  playChord()
  master.gain.setTargetAtTime(0.75, audio.currentTime, 0.18)
}
function startSound() {
  if (!playing || !window.AudioContext) return
  clearTimeout(pause)
  if (!audio) {
    audio = new AudioContext()
    audio.onstatechange = playWhenReady
  }
  if (audio.state === 'running') playWhenReady()
  else if (navigator.userActivation?.isActive !== false) audio.resume().catch(() => {})
}
function toggleSound() {
  playing = !playing
  if (playing) startSound()
  else if (audio) {
    clearTimeout(chordTimer)
    chordTimer = null
    master?.gain.setTargetAtTime(0, audio.currentTime, 0.086)
    pause = setTimeout(() => audio.suspend(), 500)
  }
  $('#sound').setAttribute('aria-pressed', String(playing))
  $('#sound').title = playing ? 'Pause ambience' : 'Play ambience'
  document.dispatchEvent(new Event('ambience'))
}
$('#sound').onclick = toggleSound
function unlock(e) {
  if (e.target.closest?.('#sound') || !playing || audio?.state === 'running') return
  startSound()
}
for (const event of ['pointerdown', 'pointerup', 'keydown', 'click'])
  document.addEventListener(event, unlock)

// All routes render in the room. A second, linear document supports text-only reading.
const names = ['Home', 'About', 'Projects', 'Experience', 'Skills', 'Contact', 'Certifications']
const stops = ['hero', 'about', 'projects', 'experience', 'skills', 'contact', 'certifications']
// Add credentials here. The framed display pages through pairs automatically.
const fullName = 'Pande Gede Suyoga Adi Gitayana'
const certifications = [
  {
    title: 'Frontend Developer (React)',
    issuer: 'HackerRank',
    url: 'https://www.hackerrank.com/certificates/5a170364c3f2',
  },
  {
    title: 'Node (Basic)',
    issuer: 'HackerRank',
    url: 'https://www.hackerrank.com/certificates/62a215af9a92',
  },
]
const tech = [
  'React',
  'JavaScript',
  'PHP',
  'REST APIs',
  'MySQL',
  'WordPress',
  'Node.js',
  'Python',
  'Backend',
  'Frontend',
  'GitHub',
  'AI Integration',
]
const intro =
  'I’m based in Bali, Indonesia. I’ve built interfaces with React, developed APIs with PHP and Node.js, and integrated payment and subscription services. I also build small tools for fun. You’ll find a few of them below.'
const external = (url, label) =>
  '<a target="_blank" rel="noopener noreferrer" href="' + url + '">' + label + ' ↗</a>'
const channels = [
  ['suyoga.code@gmail.com', 'mailto:' + socials.email],
  ['GitHub', socials.github],
  ['LinkedIn', socials.linkedin],
]
const plain = $('#plain')
// Keep case studies out of the 3D startup path, including on file://.
let caseFile
async function fillStudy(details) {
  if (!details.open || details.querySelector('article')) return
  const status = details.querySelector('div')
  status.textContent = 'Loading case study…'
  if (!caseFile)
    caseFile = new Promise((resolve, reject) => {
      const script = loadScript('assets/js/case-studies.js?v=9fb5fd4bb17a')
      script.onload = resolve
      script.onerror = reject
    })
  try {
    await caseFile
    status.innerHTML = stories[details.dataset.project]
  } catch {
    caseFile = null
    status.textContent = 'Couldn’t load this case study. Close and reopen it to try again.'
  }
}
let textOnly = false
function showText(forced = false) {
  textOnly = forced || textOnly
  $('#studio').hidden = true
  document.title = 'Suyoga Gitayana — Full Stack Developer'
  plain.hidden = false
  plain.innerHTML =
    (textOnly
      ? '<img src="assets/images/studio.webp?v=572b089a455b" alt="Suyoga’s coding room">'
      : '<a href="#hero">← Return to the 3D studio</a>') +
    '<div class="profile"><h1>' +
    fullName +
    '</h1><p class="role">Full Stack Developer</p><p>' +
    intro +
    '</p>' +
    '<div class="contact-row"><span>Open to work</span>' +
    channels.map(([label, url]) => external(url, label)).join('') +
    '</div></div>' +
    '<h2>Projects</h2>' +
    projects
      .map(
        (p) =>
          '<section class="project"><h3>' +
          p.name +
          '</h3><p>' +
          p.desc +
          '</p>' +
          '<div class="tools">' +
          p.tags.join(' · ') +
          '</div>' +
          external(p.url, 'Visit ' + p.name) +
          (p.caseStudy
            ? '<details data-project="' +
              p.id +
              '"><summary>Read case study</summary><div></div></details>'
            : p.image
              ? '<img loading="lazy" decoding="async" src="assets/images/' +
                p.image +
                '" alt="' +
                p.name +
                '">'
              : '') +
          '</section>'
      )
      .join('') +
    '<h2>Experience</h2>' +
    experience +
    '<h2>Skills</h2><p>' +
    tech.join(' · ') +
    '</p><h2>Certifications</h2><p>' +
    fullName +
    '</p>' +
    certifications.map((c) => '<p>' + external(c.url, c.title) + ' · ' + c.issuer + '</p>').join('')
  plain.querySelectorAll('details').forEach((d) => (d.ontoggle = () => fillStudy(d)))
  plain.querySelectorAll('img').forEach((img) => (img.loading = 'lazy'))
  plain.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
  if (textOnly && location.hash.startsWith('#story-')) {
    const i = projects.findIndex((p) => p.id === location.hash.slice(7))
    const details = plain.querySelectorAll('details')[i]
    if (details) {
      details.open = true
      details.scrollIntoView()
    }
  } else window.scrollTo(0, 0)
}
