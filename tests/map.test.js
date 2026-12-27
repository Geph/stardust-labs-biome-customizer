import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { biomesFor } from '../catalog/index.js'
import { readTerralith } from '../engine/pack.js'
import { generateMap } from '../map/index.js'
import { climateLookup } from '../map/climate.js'

const biomes = [{ id: 'cold', color: '#98abee' }, { id: 'warm', color: '#eaa75c' }]
function row(biome, temperature, depth = 0, offset = 0) {
  return {
    biome,
    parameters: {
      temperature, depth, offset, humidity: [-2, 2],
      continentalness: [-2, 2], erosion: [-2, 2], weirdness: [-2, 2],
    },
  }
}
const rows = [row('warm', [0, 1]), row('cold', [-1, 0]), row('cave', [-1, 1], [0.35, 1])]

test('nearest climate honors source order at ties and compares squared offsets', () => {
  const lookup = climateLookup(biomes, rows.slice(0, 2), 0)
  assert.equal(lookup(-0.1, 0, 0, 0, 0), 0)
  assert.equal(lookup(0, 0, 0, 0, 0), 1)
  const weighted = climateLookup(biomes, [row('cold', 0, 0, 0.25), row('warm', 0.5)], 0)
  assert.equal(weighted(0.1, 0, 0, 0, 0), 0)
  assert.equal(weighted(0.2, 0, 0, 0, 0), 1)
})

test('image and hover indices are stable and follow the selected list order', async () => {
  const input = { biomes, rows, seed: 'grove', size: 48 }
  const a = await generateMap(input)
  const b = await generateMap(input)
  assert.deepEqual(a, b)
  assert.equal(a.indices.length, 48 ** 2)
  assert.equal(a.pixels.length, 48 ** 2 * 4)
  assert.deepEqual(new Set(a.indices), new Set([0, 1]))
  for (let i = 0; i < a.indices.length; i++) {
    assert.equal(a.pixels[4 * i + 3], 255)
    assert.equal(a.pixels[4 * i] > a.pixels[4 * i + 2], a.indices[i] === 1)
  }
  const c = await generateMap({ ...input, seed: 'rain' })
  assert.notDeepEqual(a.indices, c.indices)
})

test('underground uses cave ranges and singleton previews have relief', async () => {
  const options = { rows, depth: 1, size: 48 }
  const caves = await generateMap({ ...options, biomes: [...biomes, { id: 'cave', color: '#997766' }] })
  assert.deepEqual(new Set(caves.indices), new Set([2]))
  const single = await generateMap({ ...options, biomes: [biomes[1]] })
  assert.deepEqual(new Set(single.indices), new Set([0]))
  assert.ok(new Set(single.pixels.filter((_, i) => i % 4 === 1)).size > 10)
})

test('invalid selections and aborted previews do not generate images', async () => {
  await assert.rejects(generateMap({ biomes: [], rows }), /Select/)
  await assert.rejects(generateMap({ biomes, rows: [] }), /Missing climate/)
  await assert.rejects(generateMap({ biomes, rows, size: 0 }), RangeError)
  await assert.rejects(generateMap({ biomes, rows, signal: AbortSignal.abort() }), { name: 'AbortError' })
})

for (const version of ['2.6.5', '3.0.0']) {
  const file = `.local/${version}.zip`
  test(`${version} climate index agrees with exhaustive nearest-row lookup`, { skip: !existsSync(file) }, async () => {
    const { rows } = await readTerralith(readFileSync(file))
    const biomes = biomesFor(version)
    const axes = ['temperature', 'humidity', 'continentalness', 'erosion', 'weirdness', 'depth']
    for (const depth of [0, 0.65]) {
      const nearest = climateLookup(biomes, rows, depth)
      for (let i = 1; i <= 50; i++) {
        const sample = [5, 7, 11, 13, 17].map(v => Math.sin(i * v) * 0.94)
        const coords = [...sample, depth]
        let best = Infinity, expected
        for (const { parameters: p, biome } of rows) {
          let distance = p.offset ** 2
          axes.forEach((key, j) => {
            const [lo, hi] = Array.isArray(p[key]) ? p[key] : [p[key], p[key]]
            distance += Math.max(lo - coords[j], coords[j] - hi, 0) ** 2
          })
          if (distance < best) {
            best = distance
            expected = biome
          }
        }
        assert.equal(biomes[nearest(...sample)].id, expected)
      }
    }
  })
}
