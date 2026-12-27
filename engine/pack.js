import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const OVERWORLD = 'data/minecraft/dimension/overworld.json'
const PRESET = 'data/minecraft/worldgen/multi_noise_biome_source_parameter_list/overworld.json'
const RELEASES = new Map([
  [129, { version: '3.0.0', minecraft: '26.4' }],
  [121, { version: '2.6.5', minecraft: '26.3' }],
])
const UNSUPPORTED = 'Choose the original Terralith 3.0.0 (26.4) or 2.6.5 (26.3) ZIP, JAR, or EXTRACT_ME bundle.'
const MAX_BYTES = 32 * 1024 * 1024

// Inflate only the metadata, Overworld and (for an EXTRACT_ME bundle) one
// Terralith jar. Other mods, structures and assets never need to be unpacked.
function readFiles(bytes, allowBundle = true) {
  let jar
  let remaining = MAX_BYTES
  const files = unzipSync(bytes, {
    filter({ name, originalSize }) {
      if (allowBundle && /^terralith[^/]*\.jar$/i.test(name)) {
        if (jar) throw new Error(UNSUPPORTED)
        jar = name
      } else if (name !== 'pack.mcmeta' && name !== OVERWORLD) {
        return false
      }
      remaining -= originalSize
      if (remaining < 0) throw new Error(UNSUPPORTED)
      return true
    },
  })
  return jar ? readFiles(files[jar], false) : files
}

function validRange(value) {
  return (
    Number.isFinite(value) ||
    (Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) && value[0] <= value[1])
  )
}

const axes = ['temperature', 'humidity', 'continentalness', 'erosion', 'weirdness', 'depth']
function validRow({ biome, parameters }) {
  return (
    typeof biome === 'string' &&
    /^(minecraft|terralith):[a-z0-9_/]+$/.test(biome) &&
    Number.isFinite(parameters?.offset) &&
    axes.every((axis) => validRange(parameters[axis]))
  )
}

/** Read the original archive locally. Accepts a File, ArrayBuffer or Uint8Array. */
export async function readTerralith(input) {
  if ((input?.size ?? input?.byteLength) > MAX_BYTES) throw new Error(UNSUPPORTED)
  const bytes = input instanceof Blob ? await input.arrayBuffer() : input
  try {
    const files = readFiles(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))
    const { pack } = JSON.parse(strFromU8(files['pack.mcmeta']))
    const format = pack.min_format
    const release = RELEASES.get(format)
    if (pack.id !== 'terralith' || !release || pack.max_format !== format) throw new Error()

    // The 3.0.0 Lithostitched preset still contains some retired variants.
    // The actual dimension is authoritative for both the picker and export.
    const dimension = JSON.parse(strFromU8(files[OVERWORLD]))
    const source = dimension.generator.biome_source
    const rows = source.biomes
    if (source.type !== 'minecraft:multi_noise' || !Array.isArray(rows) || !rows.length || !rows.every(validRow))
      throw new Error()
    const ids = [...new Set(rows.map((row) => row.biome))]
    return { ...release, format, ids, rows, dimension }
  } catch (cause) {
    throw new Error(UNSUPPORTED, { cause })
  }
}

const json = (value) => strToU8(JSON.stringify(value))

/** Preserve the dimension and its climate ranges in source order. */
export function makeOverworld(pack, selectedIds) {
  const selected = new Set(selectedIds)
  if (!selected.size) throw new Error('Choose at least one biome to export.')
  const { dimension } = pack
  const rows = pack.rows.filter((row) => selected.has(row.biome))
  if (new Set(rows.map((row) => row.biome)).size !== selected.size) {
    throw new Error('Some selected biomes are unavailable in this Terralith version.')
  }

  // Keep each selected biome's original climate ranges in order. Minecraft
  // automatically uses the nearest remaining range for every climate sample.
  const generator = dimension.generator
  return {
    ...dimension,
    generator: {
      ...generator,
      biome_source: { ...generator.biome_source, biomes: rows },
    },
  }
}

/** Build a higher-priority Overworld overlay. The original pack stays installed. */
export function makeDatapack(pack, selectedIds, title = '') {
  const selected = new Set(selectedIds)
  const dimension = makeOverworld(pack, selected)
  const rows = dimension.generator.biome_source.biomes
  const { format } = pack
  const metadata = {
    id: 'terralith_customizer',
    min_format: format,
    max_format: format,
    description:
      title.trim() || `Terralith ${pack.version} · ${selected.size} biome${selected.size === 1 ? '' : 's'}`,
  }
  return zipSync({
    'pack.mcmeta': json({ pack: metadata }),
    [OVERWORLD]: json(dimension),
    [PRESET]: json({
      preset: 'minecraft:overworld',
      // Lithostitched detects a corresponding inline list by its final biome.
      'lithostitched:migration_biome': rows.at(-1).biome,
      'lithostitched:biomes': rows,
    }),
  })
}
