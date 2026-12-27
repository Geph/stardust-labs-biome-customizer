import { climateLookup } from './climate.js'

// Illustrative, reproducible gradient noise. These fields are independent of
// Minecraft's seed generator, density functions and terrain blending.
function noiseField(seed) {
  let state = 1
  for (const c of String(seed)) state = Math.imul(state, 31) + c.charCodeAt(0)
  const order = Uint8Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = Math.floor(state / 4294967296 * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const dx = Float64Array.from(order, n => Math.cos(n * Math.PI / 128))
  const dy = Float64Array.from(order, n => Math.sin(n * Math.PI / 128))
  const dot = (i, j, x, y) => {
    const k = (order[i & 255] + j) & 255
    return dx[k] * x + dy[k] * y
  }
  const fade = x => x * x * x * (x * (6 * x - 15) + 10)
  return (x, y) => {
    const u = Math.floor(x), v = Math.floor(y)
    x -= u
    y -= v
    const fx = fade(x), fy = fade(y)
    const a = dot(u, v, x, y) * (1 - fx) + dot(u + 1, v, x - 1, y) * fx
    const b = dot(u, v + 1, x, y - 1) * (1 - fx) + dot(u + 1, v + 1, x - 1, y - 1) * fx
    return a + (b - a) * fy
  }
}

function material({ id, color, category }) {
  const rgb = parseInt(color.slice(1), 16)
  return {
    r: rgb >> 16, g: (rgb >> 8) & 255, b: rgb & 255,
    water: /(?:ocean|river)$/.test(id),
    forest: category === 'Forests' || category === 'Jungles',
  }
}

export function render({ biomes, rows, seed, size, depth }) {
  const indices = new Uint16Array(size * size)
  const pixels = new Uint8ClampedArray(size * size * 4)
  const heights = new Float32Array(indices.length)
  const palette = biomes.map(material)
  const lookup = climateLookup(biomes, rows, depth)
  const noise = noiseField(seed)
  const field = (x, y) => {
    let value = 0, amplitude = 1.52
    for (let i = 0; i < 5; i++) {
      value += amplitude * noise(x, y)
      const u = x
      x = 1.8 * x + y + 19
      y = 1.8 * y - u - 7
      amplitude *= 0.48
    }
    return value
  }

  for (let i = 0; i < indices.length; i++) {
    const x = (i % size + 0.5) / size, y = (Math.floor(i / size) + 0.5) / size
    // Warp the coordinates so each climate follows the same organic contours.
    const u = x + 0.032 * field(4 * x + 49, 4 * y + 18)
    const v = y + 0.032 * field(4 * x + 71, 4 * y + 76)
    const t = field(2.6 * u + 11, 2.6 * v + 13)
    const h = field(3.4 * u + 28, 3.4 * v + 85)
    const c = field(3 * u + 55, 3 * v + 91) * 1.1 + 0.08
    const e = field(4 * u + 90, 4 * v + 11)
    const w = field(5 * u + 23, 5 * v + 50)
    const index = biomes.length === 1 ? 0 : lookup(t, h, c, e, w)
    indices[i] = index

    // Raised ridges, eroded hillsides and fine relief, even in a single-biome world.
    const peaks = 1 - 3 * Math.abs(Math.abs(w) - 2 / 3)
    const relief = 1 - Math.abs(field(12 * u, 12 * v))
    const hill = (1 - e * 0.7) * (0.22 * peaks + 0.34 * relief)
    heights[i] = palette[index].water ? c * 0.23 + hill * 0.12 : c * 0.45 + hill
  }

  // Northwest hillshade and a thin edge between biomes keep adjacent
  // greens readable without painting a legend over the landscape.
  for (let i = 0; i < indices.length; i++) {
    const x = i % size
    const west = x ? i - 1 : i, east = x + 1 < size ? i + 1 : i
    const north = i >= size ? i - size : i, south = i + size < indices.length ? i + size : i
    const id = indices[i]
    const m = palette[id]
    const slope = heights[east] - heights[west] + heights[south] - heights[north]
    const grain = noise((x + 0.33) * 0.73, (i + 0.65) * 0.51) * (m.forest ? 0.31 : 0.10)
    const boundary = indices[north] !== id || indices[west] !== id
    const light = 0.30 * Math.tanh(slope * size / 145) + 0.13 * heights[i] + grain
    const rim = boundary ? (m.water ? 0.26 : -0.13) : 0
    const shade = 1 + light + rim
    const warm = Math.max(0, light) * 28
    pixels[4 * i] = m.r * shade + warm
    pixels[4 * i + 1] = m.g * shade + warm
    pixels[4 * i + 2] = m.b * shade + Math.max(0, -light) * 29
    pixels[4 * i + 3] = 255
  }
  return { pixels, indices }
}
