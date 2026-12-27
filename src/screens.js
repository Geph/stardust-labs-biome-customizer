import dimensionShots from '../catalog/dimension-screens.json' with { type: 'json' }
import { useSyncExternalStore } from 'react'
import catalog from '../catalog/screenshots.json' with { type: 'json' }
import { biomes, biomesFor } from '../catalog/index.js'
import { dimensionBiomes } from '../catalog/dimensions.js'

// Pages and Vite use relative links. The downloadable HTML has no sibling
// files, so it loads the same captures from Pages. A private build embeds them.
const fieldBase =
  typeof location !== 'undefined' && location.protocol === 'file:' && !import.meta.env?.VITE_EMBED_FIELD
    ? 'https://geph.github.io/stardust-labs-biome-customizer/field/'
    : './field/'
const album = import.meta.env?.VITE_FIELD_ALBUM === 'yes'
const currentOverworld = new Set(biomesFor('3.0.0').map((b) => b.id))
function fieldPhoto({ id, project }) {
  const folder = { incendium: 'Incendium', nullscape: 'Nullscape' }[project] || 'Terralith'
  const version = !project && !currentOverworld.has(id) ? '26.3' : '26.4.1'
  const stem = id.replace(/[:/]/g, '__')
  const src = album ? './' + folder + '/' + stem + '.png' : fieldBase + stem + '.webp'
  return {
    field: true,
    src,
    image: src,
    url: album
      ? './index.html#' + folder
      : 'https://github.com/Geph/stardust-labs-biome-customizer#preview-and-image-credits',
    credit: 'Minecraft Java ' + version + ' · Seed 321',
    license: 'Minecraft Field Survey · Screenshots © Mojang Studios',
  }
}

// Keep personal uploads first, then the survey, then linked alternatives.
export const galleries = new Map()
for (const biome of [...biomes, ...dimensionBiomes]) {
  const additional = catalog[biome.id] || dimensionShots[biome.id] || []
  galleries.set(biome.id, [fieldPhoto(biome), ...additional])
}
const current = new Map(galleries)
const listeners = new Set()
const empty = []
function subscribe(notify) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}
export function useGallery(id) {
  return useSyncExternalStore(subscribe, () => current.get(id) || empty)
}

// If a field photo fails to load, keep the card, viewer and credit in sync.
// Remove it for this session only and preserve a personal upload, if present.
export function skipMissingPhoto(id, shot) {
  const photos = galleries.get(id)
  if (!shot.field || photos.length < 2 || !photos.includes(shot)) return false
  galleries.set(id, photos.filter((item) => item !== shot))
  current.set(id, current.get(id).filter((item) => item !== shot))
  for (const notify of listeners) notify()
  return true
}

function replace(id, blob) {
  const previous = current.get(id)?.[0]
  const original = galleries.get(id) || empty
  current.set(id, blob ? [{ src: URL.createObjectURL(blob), local: true }, ...original] : original)
  for (const notify of listeners) notify()
  if (previous?.local) URL.revokeObjectURL(previous.src)
}

// Only user-added screenshots go into browser storage. File URLs can have
// restricted storage in some browsers, so allow session-only use as well.
const database =
  typeof window === 'undefined'
    ? null
    : new Promise((resolve) => {
        try {
          const opening = indexedDB.open('terralith-personal-screenshots', 1)
          opening.onupgradeneeded = () => opening.result.createObjectStore('pictures')
          opening.onsuccess = () => {
            const db = opening.result
            const tx = db.transaction('pictures')
            const cursor = tx.objectStore('pictures').openCursor()
            cursor.onsuccess = () => {
              const row = cursor.result
              if (!row) return
              if (row.value instanceof Blob) replace(row.key, row.value)
              row.continue()
            }
            tx.oncomplete = () => resolve(db)
            tx.onabort = () => resolve(null)
          }
          opening.onblocked = opening.onerror = () => resolve(null)
        } catch {
          resolve(null)
        }
      })

export async function setScreenshot(id, file) {
  if (file) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024)
      throw new Error('Choose a PNG, JPEG or WebP under 20 MB.')
    const img = new Image()
    img.src = URL.createObjectURL(file)
    try {
      await img.decode()
    } catch {
      throw new Error('This image could not be opened.')
    } finally {
      URL.revokeObjectURL(img.src)
    }
  }
  const db = await database
  replace(id, file)
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('pictures', 'readwrite')
      const store = tx.objectStore('pictures')
      if (file) store.put(file, id)
      else store.delete(id)
      tx.oncomplete = () => resolve(true)
      tx.onabort = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

// Remote builds request only the width needed for the current view.
// Personal builds replace paths with Blob URLs before rendering.
export function photoURL(shot, large = false) {
  if (shot.field || shot.src.startsWith('blob:') || import.meta.env?.VITE_LOCAL_SCREENS === 'yes') return shot.src
  const url = new URL(shot.image)
  if (url.hostname === 'cdn.modrinth.com')
    return large ? shot.image : shot.image.replace(/\.(png|jpeg)$/, '_350.webp')
  if (['minecraft.wiki', 'static.wikitide.net'].includes(url.hostname)) {
    const file = url.pathname.split('/').pop()
    url.pathname = url.pathname.replace(/^\/([^/]+)\//, '/$1/thumb/') + '/' + (large ? 960 : 400) + 'px-' + file
  }
  return url.href
}
