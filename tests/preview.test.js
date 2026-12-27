import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dimensionBiomes } from '../catalog/dimensions.js'
import { biomes as overworld, biomesFor } from '../catalog/index.js'
import { galleries } from '../src/screens.js'
import { presets, presetIds } from '../src/library.js'
import { buildLandscape, ceiling, width } from '../src/preview/terrain.js'
import { surface, paint } from '../src/preview/raster.js'
import { existsSync } from 'node:fs'

const biomes = [...overworld, ...dimensionBiomes]

test('screenshots have distinct files, direct sources and credits, with explicit gaps', () => {
  const missing = biomes
    .filter((b) => !galleries.has(b.id))
    .map((b) => b.id)
    .sort()
  assert.deepEqual(missing, [
    'terralith:cave/caves',
    'terralith:cave/coral_caves',
    'terralith:old_growth_snowy_taiga',
    'terralith:tundra',
  ])
  const occupied = new Set(),
    images = new Set()
  for (const [id, photos] of galleries) {
    assert.ok(biomes.some((b) => b.id === id) && photos.length)
    for (const { src, image, url, credit, license } of photos) {
      assert.ok(src.startsWith('./screens/' + id.replace(':', '/')))
      assert.ok((!existsSync('public/screens') || existsSync('public/' + src)) && !occupied.has(src))
      assert.ok(credit && license && !images.has(image))
      assert.equal(new URL(image).protocol, 'https:')
      assert.equal(new URL(url).protocol, 'https:')
      occupied.add(src)
      images.add(image)
    }
  }
})

test('every biome has a renderable model', () => {
  for (const biome of biomes) {
    const voxels = buildLandscape([biome])
    assert.equal(voxels.length, ceiling * width * width)
    assert.ok(
      voxels.some((x) => x > 0),
      biome.id,
    )
  }
})

test('starter worlds work in both releases and render at oblique and right angles', () => {
  let image
  const canvas = {
    width: 260,
    height: 220,
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (frame) => {
        image = frame.data
      },
    }),
  }
  for (const [name, slugs] of presets) {
    const ids = presetIds(biomesFor('3.0.0'), slugs)
    assert.equal(ids.length, slugs.length, name)
    assert.deepEqual(presetIds(biomesFor('2.6.5'), slugs), ids, name)
    const list = biomes.filter((b) => ids.includes(b.id))
    const model = buildLandscape(list, 0)
    assert.deepEqual(model, buildLandscape(list, 0))
    assert.notDeepEqual(model, buildLandscape(list, 1))
    const faces = surface(model)
    for (let i = 0; i < 8; i++) {
      paint(canvas, faces, (i * Math.PI) / 4)
      assert.ok(image.filter((x) => x > 0).length > 20000, name)
    }
  }
})
