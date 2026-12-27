import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { biomesFor } from '../catalog/index.js'
import { makeDatapack, readTerralith } from '../engine/pack.js'

const dimension = 'data/minecraft/dimension/overworld.json'
const preset = 'data/minecraft/worldgen/multi_noise_biome_source_parameter_list/overworld.json'

function contents(bytes) {
  const files = unzipSync(bytes)
  assert.deepEqual(Object.keys(files).sort(), [dimension, preset, 'pack.mcmeta'])
  return Object.fromEntries(Object.entries(files).map(([name, data]) => [name, JSON.parse(strFromU8(data))]))
}

// A small independent fixture keeps the tests usable without a local game or
// the non-redistributable archives. Both real releases are exercised below.
function fixture(format = 129) {
  const parameters = {
    temperature: [-1, 1], humidity: [-1, 1], continentalness: [-1, 1],
    weirdness: [-1, 1], erosion: [-1, 1], depth: 0, offset: 0,
  }
  const biomes = [
    { biome: 'minecraft:forest', parameters },
    { biome: 'terralith:tundra', parameters: { ...parameters, temperature: [-1, -0.5] } },
    { biome: 'minecraft:forest', parameters: { ...parameters, depth: [0.1, 0.2] } },
  ]
  return zipSync({
    'pack.mcmeta': strToU8(JSON.stringify({ pack: { id: 'terralith', min_format: format, max_format: format } })),
    [dimension]: strToU8(JSON.stringify({
      type: 'minecraft:overworld',
      generator: {
        type: 'minecraft:noise', settings: 'minecraft:overworld',
        biome_source: { type: 'minecraft:multi_noise', biomes },
      },
    })),
  })
}

test('a nested mod bundle yields a minimal ZIP with all selected climate ranges', async () => {
  const pack = await readTerralith(new Blob([zipSync({
    'Terralith-example.jar': fixture(),
    'unrelated.jar': new Uint8Array([1]),
  })]))
  const selection = new Set(['minecraft:forest'])
  const files = contents(makeDatapack(pack, selection, 'My forest 🌲'))
  assert.deepEqual(files['pack.mcmeta'].pack, {
    id: 'terralith_customizer', min_format: 129, max_format: 129, description: 'My forest 🌲',
  })
  const expected = [pack.rows[0], pack.rows[2]]
  assert.deepEqual(files[dimension].generator.biome_source.biomes, expected)
  assert.deepEqual(files[preset]['lithostitched:biomes'], expected)
  assert.equal(files[preset]['lithostitched:migration_biome'], 'minecraft:forest')
  assert.equal(pack.rows.length, 3)
  assert.equal(pack.dimension.generator.biome_source.biomes.length, 3)
})

test('empty or stale selections and incompatible input produce helpful errors', async () => {
  const pack = await readTerralith(fixture().buffer)
  assert.throws(() => makeDatapack(pack, []), /at least one/)
  assert.throws(() => makeDatapack(pack, [...pack.ids, 'terralith:missing']), /unavailable/)
  await assert.rejects(readTerralith(new Uint8Array([1, 2, 3])), /original Terralith/)
  await assert.rejects(readTerralith(zipSync({ 'fake.json': new Uint8Array() })), /original Terralith/)
  await assert.rejects(readTerralith(fixture(120)), /original Terralith/)
})

for (const [version, minecraft, format, count, rows] of [
  ['3.0.0', '26.4', 129, 130, 1145],
  ['2.6.5', '26.3', 121, 146, 1708],
]) {
  const path = `.local/${version}.zip`
  test(`official Terralith ${version} archive exports both Overworld sources`, {
    skip: !existsSync(path) && `No ${path} installed`,
  }, async () => {
    const pack = await readTerralith(readFileSync(path))
    assert.equal(pack.version, version)
    assert.equal(pack.minecraft, minecraft)
    assert.equal(pack.format, format)
    assert.equal(pack.ids.length, count)
    assert.deepEqual(new Set(biomesFor(version).map(b => b.id)), new Set(pack.ids))
    assert.equal(pack.rows.length, rows)
    assert.equal(pack.ids.includes('terralith:moonlight_grove'), true)
    assert.equal(pack.ids.includes('terralith:mirage_isles'), version === '2.6.5')
    for (const ids of [
      ['terralith:moonlight_grove'],
      ['minecraft:plains', 'terralith:cave/thermal_caves', 'terralith:skylands_winter'],
      pack.ids,
    ]) {
      const exported = contents(makeDatapack(pack, ids))
      const expected = pack.rows.filter(row => ids.includes(row.biome))
      assert.equal(exported['pack.mcmeta'].pack.min_format, format)
      assert.equal(exported['pack.mcmeta'].pack.max_format, format)
      assert.equal(exported[dimension].generator.settings, 'minecraft:overworld')
      assert.deepEqual(exported[dimension].generator.biome_source.biomes, expected)
      assert.deepEqual(exported[preset]['lithostitched:biomes'], expected)
      assert.equal(exported[preset]['lithostitched:migration_biome'], expected.at(-1).biome)
      assert.deepEqual(new Set(expected.map(row => row.biome)), new Set(ids))
    }
  })
}
