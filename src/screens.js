import dimensionShots from '../catalog/dimension-screens.json' with { type: 'json' }
import { useSyncExternalStore } from 'react'
import catalog from '../catalog/screenshots.json' with { type: 'json' }

// Each biome maps to a stable list, with the card preview first. The private
// offline build replaces the file paths with object URLs during startup.
export const galleries = new Map(Object.entries({ ...catalog, ...dimensionShots }))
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
  if (shot.src.startsWith('blob:') || import.meta.env?.VITE_LOCAL_SCREENS === 'yes') return shot.src
  const url = new URL(shot.image)
  if (url.hostname === 'cdn.modrinth.com')
    return large ? shot.image : shot.image.replace(/\.(png|jpeg)$/, '_350.webp')
  if (['minecraft.wiki', 'static.wikitide.net'].includes(url.hostname)) {
    const file = url.pathname.split('/').pop()
    url.pathname = url.pathname.replace(/^\/([^/]+)\//, '/$1/thumb/') + '/' + (large ? 960 : 400) + 'px-' + file
  }
  return url.href
}
