import { unzipSync, zipSync, strToU8 } from 'fflate'
import { makeDatapack, makeOverworld } from './pack.js'
import { makeDimension, makeDimensionPack } from './dimensions.js'

export const selectedDimension = (pack, ids) =>
  pack.project === 'terralith' ? makeOverworld(pack, ids) : makeDimension(pack, ids)

// Each exporter validates the chosen IDs and preserves its dimension's ranges.
// The combined archive adds exactly one metadata file for the common target.
export function combine(entries, title) {
  if (!entries.length) throw new Error('Choose at least one dimension.')
  const { format, minecraft } = entries[0].pack
  const files = {}
  for (const { pack, ids } of entries) {
    if (pack.minecraft !== minecraft || pack.format !== format)
      throw new Error('All dimensions must target the same Minecraft version.')
    const encode = pack.project === 'terralith' ? makeDatapack : makeDimensionPack
    const zip = encode(pack, ids, title)
    if (entries.length === 1) return zip
    for (const [path, bytes] of Object.entries(unzipSync(zip))) {
      if (path === 'pack.mcmeta') continue
      if (Object.hasOwn(files, path)) throw new Error('Choose each dimension only once.')
      files[path] = bytes
    }
  }
  files['pack.mcmeta'] = strToU8(
    JSON.stringify({
      pack: {
        id:
          'biomes_' +
          entries
            .map((e) => e.pack.project)
            .sort()
            .join('_'),
        min_format: format,
        max_format: format,
        description: title.trim() || 'Custom biomes',
      },
    }),
  )
  return zipSync(files)
}
