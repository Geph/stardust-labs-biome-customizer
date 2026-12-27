import { defineConfig } from 'vite'
import { existsSync, createReadStream, copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Original archives are local inputs only. Never copy them into public/ or dist/.
function serveLocal(server) {
  server.middlewares.use((req, res, next) => {
    const match = req.url?.match(/^\/packs\/(3\.0\.0|2\.6\.5|(?:incendium|nullscape)-26\.[34])\.zip$/)
    if (!match) return next()
    const path = '.local/' + match[1] + '.zip'
    res.setHeader('Cache-Control', 'no-store')
    if (!existsSync(path)) {
      res.statusCode = 204
      return res.end()
    }
    res.setHeader('Content-Type', 'application/zip')
    createReadStream(path).pipe(res)
  })
}

// The only tracked source for the field images is the Pages directory.
function serveField(server) {
  server.middlewares.use((req, res, next) => {
    if (/^\/field\/\w+\.webp$/.test(req.url)) req.url = '/docs' + req.url
    next()
  })
}

// Do not ship personal wiki caches from public/screens in the static build.
function copyAssets({ dir }) {
  for (const name of readdirSync('public').filter((f) => f.endsWith('.svg'))) {
    copyFileSync(join('public', name), join(dir, name))
  }
  mkdirSync(join(dir, 'field'), { recursive: true })
  for (const name of readdirSync('docs/field').filter((f) => /^\w+\.webp$/.test(f))) {
    copyFileSync(join('docs/field', name), join(dir, 'field', name))
  }
}

export default defineConfig({
  base: './',
  build: { copyPublicDir: false },
  define: {
    'import.meta.env.VITE_LOCAL_SCREENS': JSON.stringify(
      process.env.NODE_ENV === 'development' && existsSync('public/screens') ? 'yes' : 'no',
    ),
  },
  plugins: [
    { name: 'local-terralith', configureServer: serveLocal, configurePreviewServer: serveLocal },
    { name: 'field-photos', configureServer: serveField, writeBundle: copyAssets },
  ],
})
