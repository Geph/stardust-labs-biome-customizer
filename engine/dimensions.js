import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const formats = new Map([['26.3', 121], ['26.4', 129]])
const root = 'https://cdn.modrinth.com/data/'
const nether = {
  name: 'Incendium',
  version: '6.0.1',
  release: 'VovE1MLR',
  url: root + 'q9hZRo4d/versions/VovE1MLR/Incendium_v6.0.1%2B26.4.zip',
  resourceURL: root + 'q9hZRo4d/versions/VovE1MLR/Incendium_RP_v6.0.1%2B26.4.zip',
  path: 'data/minecraft/dimension/the_nether.json',
  type: 'minecraft:the_nether',
  settings: 'minecraft:nether',
}
function end(release, game) {
  return {
    name: 'Nullscape',
    version: '2.0.1',
    release,
    url: root + `LPjGiSO4/versions/${release}/Nullscape_v2.0.1%2B${game}.zip`,
    path: 'data/minecraft/dimension/the_end.json',
    type: 'minecraft:the_end',
    settings: 'minecraft:end',
  }
}

// Incendium's 26.4 overlay leaves its 26.3 dimension table unchanged.
// Nullscape ships different tables for the two versions.
export const dimensionReleases = {
  incendium: { '26.3': nether, '26.4': nether },
  nullscape: { '26.3': end('BJjbILcf', '26.3'), '26.4': end('kH65SjXk', '26.4') },
}

const MAX_BYTES = 32 * 1024 * 1024
const axes = ['temperature', 'humidity', 'continentalness', 'erosion', 'weirdness', 'depth']

function validRange(value) {
  return Number.isFinite(value) || (
    Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) && value[0] <= value[1]
  )
}

function supports(pack, format) {
  // These targets are both minor release zero. Incendium encodes [major, minor]
  // while Nullscape uses an integer for all minors of a major release.
  const [lo, minor = 0] = [pack.min_format].flat()
  const [hi] = [pack.max_format].flat()
  return Number.isInteger(lo) && Number.isInteger(hi) && format <= hi &&
    (format > lo || (format === lo && minor === 0))
}

function unpack(bytes, path, jarPattern) {
  let jar
  let available = MAX_BYTES
  const files = unzipSync(bytes, {
    filter({ name, originalSize }) {
      if (jarPattern?.test(name)) {
        if (jar) throw new Error('Multiple matching JARs.')
        jar = name
      } else if (name !== 'pack.mcmeta' && name !== path) {
        return false
      }
      if ((available -= originalSize) < 0) throw new Error('Archive too large.')
      return true
    },
  })
  return jar ? unpack(files[jar], path) : files
}

/** Accept the corresponding official datapack ZIP, mod JAR or EXTRACT_ME bundle. */
export async function readDimension(input, project, game) {
  const format = formats.get(game)
  const release = dimensionReleases[project]?.[game]
  if (!format || !release) throw new Error('Choose Incendium or Nullscape for Minecraft Java 26.3 or 26.4.')
  const message = `Choose the original ${release.name} ${release.version} ZIP or JAR for Minecraft Java ${game}.`
  if ((input?.size ?? input?.byteLength) > MAX_BYTES) throw new Error(message)
  const data = input instanceof Blob ? await input.arrayBuffer() : input
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
    const files = unpack(bytes, release.path, new RegExp('^' + project + '[^/]*[.]jar$', 'i'))
    const { pack } = JSON.parse(strFromU8(files['pack.mcmeta']))
    if (pack.id !== project || !supports(pack, format)) throw new Error('Incompatible release.')
    const dimension = JSON.parse(strFromU8(files[release.path]))
    const { generator } = dimension
    const source = generator.biome_source
    if (dimension.type !== release.type || generator.type !== 'minecraft:noise' ||
        generator.settings !== release.settings || source.type !== 'minecraft:multi_noise') {
      throw new Error('Unexpected dimension settings.')
    }
    const rows = source.biomes
    const biomeId = new RegExp('^(minecraft|' + project + '):[a-z0-9_./-]+$')
    if (!Array.isArray(rows) || !rows.length || !rows.every(({ biome, parameters }) =>
      biomeId.test(biome) && Number.isFinite(parameters?.offset) && axes.every(axis => validRange(parameters[axis]))
    )) throw new Error('Invalid climate table.')
    const ids = [...new Set(rows.map(row => row.biome))]
    return { project, version: release.version, minecraft: game, format, ids, rows, dimension }
  } catch (cause) {
    throw new Error(message, { cause })
  }
}

/** Return the dimension JSON object. Keep repeated ranges and their original order. */
export function makeDimension(pack, selectedIds) {
  const selected = new Set(selectedIds)
  if (!selected.size) throw new Error('Choose at least one biome to export.')
  const biomes = pack.rows.filter(row => selected.has(row.biome))
  if (new Set(biomes.map(row => row.biome)).size !== selected.size) {
    throw new Error('Some selected biomes are unavailable in this dimension.')
  }
  const { generator } = pack.dimension
  return {
    ...pack.dimension,
    generator: { ...generator, biome_source: { ...generator.biome_source, biomes } },
  }
}

/** No secondary preset is used by these two releases. The base pack stays enabled. */
export function makeDimensionPack(pack, selectedIds, title = '') {
  const release = dimensionReleases[pack.project][pack.minecraft]
  const dimension = makeDimension(pack, selectedIds)
  const metadata = {
    id: pack.project + '_customizer',
    min_format: pack.format,
    max_format: pack.format,
    description: title.trim() || `${release.name} ${pack.version} · Custom biomes`,
  }
  return zipSync({
    'pack.mcmeta': strToU8(JSON.stringify({ pack: metadata })),
    [release.path]: strToU8(JSON.stringify(dimension)),
  })
}
