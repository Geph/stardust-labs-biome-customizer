import { render } from './render.js'

// Optional AbortSignal lets the caller discard a stale image on selection changes.
export async function generateMap({ biomes, rows, seed = 0, size = 384, depth = 0, signal }) {
  signal?.throwIfAborted()
  if (!Number.isInteger(size) || size < 1 || size > 1024) {
    throw new RangeError('Map size must be between 1 and 1024 pixels.')
  }
  if (!biomes.length) throw new Error('Select a biome to preview this map.')

  const selected = new Set(biomes.map(b => b.id))
  // The underground view samples the middle of the cave ranges common to
  // both packs. Literal depth 1 corresponds to the deepest layer in 2.6.5.
  const options = {
    biomes, rows: rows.filter(r => selected.has(r.biome)), seed, size,
    depth: biomes[0].project === 'nullscape' ? [0, 2, -2][depth] : depth === 1 ? 0.65 : 0,
  }
  if (!options.rows.length) throw new Error('Missing climate data for the selected biomes.')
  if (typeof Worker === 'undefined') return render(options)

  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  let abort
  try {
    return await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal?.addEventListener('abort', abort, { once: true })
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = event => reject(new Error(event.message || 'Map generation failed.'))
      worker.postMessage(options)
    })
  } finally {
    worker.terminate()
    signal?.removeEventListener('abort', abort)
  }
}
