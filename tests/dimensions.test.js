import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { dimensionReleases, readDimension, makeDimension, makeDimensionPack } from '../engine/dimensions.js'
import { dimensionBiomes } from '../catalog/dimensions.js'

const encode = (value) => strToU8(JSON.stringify(value))
const decode = (bytes) => JSON.parse(strFromU8(bytes))

// Small synthetic inputs keep tests independent of the upstream archives.
function fixture(project, game, invalid = false) {
  const { type, settings, path } = dimensionReleases[project][game]
  const format = game === '26.3' ? 121 : 129
  const pack = project === 'incendium'
    ? { id: project, min_format: [121, 0], max_format: [129, 0] }
    : { id: project, min_format: format, max_format: format }
  const params = {
    temperature: [0, 1], humidity: 0, continentalness: 0, erosion: [-1, 1],
    depth: 0, weirdness: 0, offset: 0,
  }
  const biomes = [
    { biome: project + ':a', parameters: params },
    { biome: project + ':b', parameters: { ...params, temperature: [-1, 0] } },
    { biome: project + ':a', parameters: { ...params, depth: invalid ? [1, 0] : [0, 1] } },
  ]
  return zipSync({
    'pack.mcmeta': encode({ pack }),
    [path]: encode({ type, generator: {
      type: 'minecraft:noise', settings, biome_source: { type: 'minecraft:multi_noise', biomes },
    } }),
  })
}

test('a single Incendium source serves both targets with version-specific output metadata', async () => {
  const zip = fixture('incendium', '26.4')
  const nested = zipSync({ 'Incendium-example.jar': zip, 'unrelated.jar': new Uint8Array() })
  for (const [game, format] of [['26.3', 121], ['26.4', 129]]) {
    const pack = await readDimension(new Blob([nested]), 'incendium', game)
    assert.equal(pack.version, '6.0.1')
    assert.equal(pack.minecraft, game)
    assert.equal(pack.format, format)
    const files = unzipSync(makeDimensionPack(pack, new Set(['incendium:a']), 'Nether'))
    assert.deepEqual(Object.keys(files).sort(), ['data/minecraft/dimension/the_nether.json', 'pack.mcmeta'])
    assert.deepEqual(decode(files['pack.mcmeta']).pack, {
      id: 'incendium_customizer', min_format: format, max_format: format, description: 'Nether',
    })
    const dimension = decode(files['data/minecraft/dimension/the_nether.json'])
    assert.deepEqual(dimension.generator.biome_source.biomes, [pack.rows[0], pack.rows[2]])
    assert.deepEqual(makeDimension(pack, pack.ids), pack.dimension)
    assert.equal(pack.dimension.generator.biome_source.biomes.length, 3)
  }
})

test('Nullscape rejects wrong targets, bad archives, mismatched sources and invalid selections', async () => {
  const input = fixture('nullscape', '26.3').buffer
  const pack = await readDimension(input, 'nullscape', '26.3')
  await assert.rejects(readDimension(input, 'nullscape', '26.4'), /Nullscape.*26.4/)
  await assert.rejects(readDimension(input, 'incendium', '26.3'), /Incendium/)
  await assert.rejects(readDimension(new Uint8Array([1]), 'nullscape', '26.3'), /Nullscape/)
  await assert.rejects(readDimension(fixture('nullscape', '26.3', true), 'nullscape', '26.3'), /Nullscape/)
  await assert.rejects(readDimension(input, 'nullscape', '26.2'), /26.3 or 26.4/)
  assert.throws(() => makeDimension(pack, []), /at least one/)
  assert.throws(() => makeDimensionPack(pack, ['nullscape:a', 'incendium:b']), /unavailable/)
})

for (const [project, game, length, count, modJar] of [
  ['incendium', '26.3', 21, 13, 'Incendium_v6.0.1+26.4.jar'],
  ['incendium', '26.4', 21, 13, 'Incendium_v6.0.1+26.4.jar'],
  ['nullscape', '26.3', 9, 7, 'Nullscape_26.3_v2.0.1+26.3.jar'],
  ['nullscape', '26.4', 8, 7],
]) {
  const file = `.local/${project}-${game}.zip`
  test(`official ${project} archive on ${game} preserves every selected range`, {
    skip: !existsSync(file) && `No ${file} installed`,
  }, async () => {
    const pack = await readDimension(readFileSync(file), project, game)
    const { path, version } = dimensionReleases[project][game]
    assert.equal(pack.version, version)
    assert.equal(pack.rows.length, length)
    assert.equal(pack.ids.length, count)
    const catalogue = dimensionBiomes.filter(biome => biome.project === project)
    assert.deepEqual(new Set(catalogue.map(biome => biome.id)), new Set(pack.ids))
    assert.equal(pack.format, game === '26.4' ? 129 : 121)
    if (modJar && existsSync(modJar)) {
      const fromJar = await readDimension(readFileSync(modJar), project, game)
      assert.deepEqual(fromJar.dimension, pack.dimension)
    }
    for (const ids of [pack.ids, pack.ids.slice(1, 4), ...pack.ids.map(id => [id])]) {
      const files = unzipSync(makeDimensionPack(pack, ids))
      assert.deepEqual(Object.keys(files).sort(), [path, 'pack.mcmeta'])
      const out = decode(files[path])
      const rows = out.generator.biome_source.biomes
      assert.deepEqual(rows, pack.rows.filter(row => ids.includes(row.biome)))
      assert.deepEqual(new Set(rows.map(row => row.biome)), new Set(ids))
      assert.equal(out.generator.settings, pack.dimension.generator.settings)
      assert.equal(out.type, pack.dimension.type)
    }
  })
}
