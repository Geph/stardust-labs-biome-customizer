import { readTerralith } from '../engine/pack.js'
import { readDimension, dimensionReleases } from '../engine/dimensions.js'
import { biomesFor } from '../catalog/index.js'
import { dimensionBiomes } from '../catalog/dimensions.js'

export const versions = {
  '3.0.0': { game: '26.4', release: '7fSOMaiC' },
  '2.6.5': { game: '26.3', release: 'fqnsIp6d' },
}

export const projects = {
  terralith: { name: 'Terralith', world: 'Overworld', file: 'overworld.json' },
  incendium: { name: 'Incendium', world: 'Nether', file: 'the_nether.json' },
  nullscape: { name: 'Nullscape', world: 'End', file: 'the_end.json' },
}

export function releaseFor(version, project) {
  const { game, release } = versions[version]
  if (project !== 'terralith') return dimensionReleases[project][game]
  return {
    version,
    release,
    url:
      'https://cdn.modrinth.com/data/8oi3bsk5/versions/' +
      release +
      '/Terralith_v' +
      version +
      '%2B' +
      game +
      '.zip',
    path: 'data/minecraft/dimension/overworld.json',
  }
}

export const keyFor = (version, project) =>
  project === 'terralith' ? version : project + '-' + versions[version].game
const sets = Object.fromEntries(
  Object.keys(projects).map((key) => [
    key,
    dimensionBiomes.filter((b) => b.project === key).sort((a, b) => a.name.localeCompare(b.name, 'en')),
  ]),
)
export const catalogFor = (version, project) => (project === 'terralith' ? biomesFor(version) : sets[project])

const packs = new Map()
const pending = new Map()
export async function useArchive(input, version, project = 'terralith') {
  const pack =
    project === 'terralith'
      ? await readTerralith(input)
      : await readDimension(input, project, versions[version].game)
  if (project === 'terralith' && pack.version !== version)
    throw new Error(`This is Terralith ${pack.version}. Choose version ${version} or switch game versions.`)
  const all = catalogFor(version, project)
  if (pack.ids.length !== all.length || all.some((b) => !pack.ids.includes(b.id))) {
    throw new Error('This file has a different set of biomes. Choose the original, unmodified release.')
  }
  const value = { ...pack, project }
  packs.set(keyFor(version, project), value)
  return value
}

async function fetchArchive(version, project) {
  const key = keyFor(version, project)
  const input = document.getElementById('archive-' + key)
  if (input) {
    const bytes = Uint8Array.from(atob(input.textContent), (c) => c.charCodeAt(0))
    return useArchive(bytes, version, project)
  }
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    const local = await fetch(`./packs/${key}.zip`)
    if (local.status === 200 && local.headers.get('content-type')?.includes('zip')) {
      return useArchive(await local.blob(), version, project)
    }
  }
  const response = await fetch(releaseFor(version, project).url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error('Modrinth is unavailable.')
  return useArchive(await response.blob(), version, project)
}

export async function loadArchive(version, project = 'terralith') {
  const key = keyFor(version, project)
  if (packs.has(key)) return packs.get(key)
  if (!pending.has(key))
    pending.set(
      key,
      fetchArchive(version, project).finally(() => pending.delete(key)),
    )
  return pending.get(key)
}

export const featured = [
  'alpine_highlands',
  'blooming_valley',
  'bryce_canyon',
  'moonlight_grove',
  'cherry_grove',
  'yosemite_cliffs',
  'tropical_jungle',
  'frozen_peaks',
  'desert_oasis',
  'skylands_summer',
  'volcanic_peaks',
  'amethyst_rainforest',
  'yellowstone',
  'dappled_forest',
  'river',
  'flower_forest',
]
export const presets = [
  ['Alpine spring', ['alpine_highlands', 'blooming_valley', 'cherry_grove', 'frozen_peaks', 'river']],
  ['Enchanted woods', ['moonlight_grove', 'amethyst_rainforest', 'orchid_swamp', 'lush_caves', 'amethyst_canyon']],
  ['Canyon country', ['bryce_canyon', 'desert_spires', 'ancient_sands', 'badlands', 'desert_oasis', 'warm_river']],
  [
    'Northern wilds',
    ['siberian_taiga', 'snowy_plains', 'snowy_maple_forest', 'frozen_river', 'ice_spikes', 'frozen_cliffs'],
  ],
  ['Island hopping', ['tropical_jungle', 'beach', 'alpha_islands', 'warm_ocean', 'mushroom_fields']],
  ['Above the clouds', ['skylands_autumn', 'skylands_summer', 'skylands_spring', 'skylands_winter']],
]
export const slug = (b) => b.id.split(':')[1]
export const presetIds = (all, keys) => keys.map((name) => all.find((b) => slug(b) === name)?.id).filter(Boolean)
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('terralith:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function write(key, data) {
  try {
    localStorage.setItem('terralith:' + key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function randomIds(items, count = 5) {
  const ids = items.map((b) => b.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids.slice(0, count)
}

export const starters = {
  terralith: presets,
  incendium: [
    ['Ash and embers', ['ash_barrens', 'infernal_dunes', 'withered_forest', 'magma_marsh']],
    ['Fungal canopy', ['warped_forest', 'crimson_forest', 'inverted_forest', 'withered_forest']],
    ['The reactor', ['toxic_heap', 'voltaic_heap', 'basalt_deltas']],
    ['Ghost lights', ['quartz_flats', 'soul_sand_valley', 'warped_forest']],
  ],
  nullscape: [
    ['Crystal archipelago', ['the_end', 'crystal_peaks', 'shadowlands', 'small_end_islands']],
    ['Empty horizons', ['the_end', 'void_barrens', 'small_end_islands']],
    ['Overgrown islands', ['the_end', 'infestation', 'end_highlands']],
    ['Midnight', ['shadowlands']],
  ],
}
export function initialIds(version, project) {
  const all = catalogFor(version, project)
  const saved = read(keyFor(version, project))
  return Array.isArray(saved)
    ? [...new Set(saved.filter((id) => all.some((b) => b.id === id)))]
    : presetIds(all, starters[project][0][1])
}
