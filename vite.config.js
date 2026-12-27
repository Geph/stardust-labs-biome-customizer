import { defineConfig } from 'vite'
import { existsSync, createReadStream } from 'node:fs'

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

export default defineConfig({
  base: './',
  define: {
    'import.meta.env.VITE_LOCAL_SCREENS': JSON.stringify(
      process.env.NODE_ENV === 'development' && existsSync('public/screens') ? 'yes' : 'no',
    ),
  },
  plugins: [{ name: 'local-terralith', configureServer: serveLocal, configurePreviewServer: serveLocal }],
})
