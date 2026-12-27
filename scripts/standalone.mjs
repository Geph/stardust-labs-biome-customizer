import { credits } from './notices.mjs'
// Only --portable is suitable for publishing. The personal build embeds local files.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { unzipSync, zipSync } from 'fflate'
import { build } from 'vite'
import { galleries } from '../src/screens.js'
import { useArchive, versions, projects, keyFor, releaseFor } from '../src/library.js'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const portable = process.argv.includes('--portable')
const destination = portable ? 'Biome Customizer.html' : 'Terralith Customizer.html'
const base64 = (bytes) => Buffer.from(bytes).toString('base64')

async function embeddedArchive(version, project) {
  const key = keyFor(version, project)
  const path = '.local/' + key + '.zip'
  const keep = ['pack.mcmeta', releaseFor(version, project).path]
  const files = unzipSync(readFileSync(path), {
    filter: ({ name }) => keep.includes(name) || new RegExp('^' + project + '[^/]*[.]jar$', 'i').test(name),
  })
  const jar = Object.keys(files).find((name) => /\.jar$/i.test(name))
  const data = jar ? unzipSync(files[jar], { filter: ({ name }) => keep.includes(name) }) : files
  if (keep.some((name) => !data[name])) throw new Error(`Missing dimension or pack metadata in ${path}`)
  const archive = zipSync(Object.fromEntries(keep.map((name) => [name, data[name]])), {
    level: 9,
    mtime: new Date(2000, 0, 1),
  })
  await useArchive(archive, version, project)
  return `<script type="application/octet-stream" id="archive-${key}">${base64(archive)}</script>`
}

const archives = portable
  ? []
  : await Promise.all(
      Object.keys(versions).flatMap((v) => Object.keys(projects).map((p) => embeddedArchive(v, p))),
    )
const images = []
const localWiki = !portable && existsSync('public/screens')
for (const photos of galleries.values()) {
  for (const { src, field } of photos) {
    if (!field && !localWiki) continue
    const pattern = field ? /^\.\/field\/\w+\.webp$/ : /^\.\/screens\/[\w/-]+\.webp$/
    if (!pattern.test(src)) throw new Error(`Unexpected image source: ${src}`)
    const path = (field ? 'docs/' : 'public/') + src
    if (!existsSync(path)) throw new Error(`Missing screenshot: ${path}`)
    if (!portable) {
      images.push(`<script type="application/octet-stream" data-screen="${src}">${base64(readFileSync(path))}</script>`)
    }
  }
}

const { output } = await build({
  define: { 'import.meta.env.VITE_EMBED_FIELD': JSON.stringify(!portable) },
  build: {
    write: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'standalone-resources',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/map/index.js')) {
          const worker = /new Worker\(new URL\(['"]\.\/worker\.js['"],\s*import\.meta\.url\),\s*\{[^}]*\}\)/
          if (!worker.test(code)) throw new Error('Cannot locate the biome map worker')
          return "import MapWorker from './worker.js?worker&inline'\n" + code.replace(worker, 'new MapWorker()')
        }
        if (!portable && id.endsWith('/src/screens.js')) {
          // A card, its expanded panel and the selected list share one Blob URL.
          return (
            code +
            `
          const urls = new Map()
          for (const el of document.querySelectorAll('script[data-screen]')) {
            const raw = atob(el.textContent)
            const bytes = new Uint8Array(raw.length)
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
            urls.set(el.dataset.screen, URL.createObjectURL(new Blob([bytes], {type: 'image/webp'})))
            el.remove()
          }
          for (const group of galleries.values()) for (const shot of group) {
            if (!urls.has(shot.src)) continue
            shot.src = urls.get(shot.src)
            if (shot.field) shot.image = shot.src
          }
        `
          )
        }
      },
    },
  ],
})

// Vite has already inlined imported assets (including fonts). Public SVGs are
// referenced directly from the HTML, CSS and JSX, so resolve those here.
const entry = output.find((file) => file.isEntry)
const css = output.find((file) => file.fileName.endsWith('.css'))
const page = output.find((file) => file.fileName === 'index.html')
if (!entry || !css || !page || output.length !== 3) {
  throw new Error('Unexpected standalone build output: ' + output.map((file) => file.fileName).join(', '))
}
let html = page.source
  .replace(
    /<script [^>]*src="[^"]+\.js"><\/script>/,
    () => `<script type="module">${entry.code.replace(/<\/script/gi, '<\\/script')}</script>`,
  )
  .replace(/<link [^>]*href="[^"]+\.css">/, () => `<style>${css.source}</style>`)
for (const name of readdirSync('public').filter((file) => file.endsWith('.svg'))) {
  const url = 'data:image/svg+xml;base64,' + base64(readFileSync('public/' + name))
  for (const prefix of ['../', './', '/']) html = html.replaceAll(prefix + name, url)
}
if (html.includes(entry.fileName) || html.includes(css.fileName)) throw new Error('Assets were not inlined')
html = html.replace('</body>', () => [...archives, ...images, credits, '</body>'].join('\n'))
if (portable && /<script[^>]+(?:data-screen=|id="archive-|type="application\/octet-stream")/.test(html))
  throw Error('Unexpected embedded resources in public build')
writeFileSync(destination, html)
// GitHub Pages serves /docs on main. Only publish the checked, linked edition.
if (portable) writeFileSync('docs/index.html', html)
console.log(
  `Wrote ${destination}${portable ? ' and docs/index.html' : ''} (${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB) (${portable ? 'linked resources' : 'personal build'}).`,
)
