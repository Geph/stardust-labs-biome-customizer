// Small illustrative cutaways. Use each selected biome's palette and landmarks,
// including a lava channel in the Nether and detached islands in the End.
export function buildRealm(biomes, seed, n, height) {
  const end = biomes[0].project === 'nullscape'
  const blocks = new Uint32Array(n * n * height)
  let state = seed + 789
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  function put(x, y, z, c) {
    if (x < 0 || x >= n || y < 0 || y >= height || z < 0 || z >= n) return
    const light = 0.82 + 0.25 * rand()
    const channel = (n) => Math.min(255, Math.round((n & 255) * light))
    blocks[(x * n + z) * height + y] = (channel(c >> 16) << 16) | (channel(c >> 8) << 8) | channel(c)
  }
  const origin = [
    [13, 16, 15],
    [37, 38, 13],
    [40, 9, 11],
    [10, 43, 10],
    [25, 28, 6],
    [49, 23, 5],
    [26, 48, 5],
    [7, 29, 6],
    [29, 8, 5],
    [49, 49, 4],
  ]
  const islands = origin.slice(0, Math.max(end ? 5 : 1, biomes.length)).map(([x, z, r], i) => {
    const b = biomes[i % biomes.length]
    return { x, z, r, b, color: parseInt(b.color.slice(1), 16), base: 14 + ((i * 7) % 10) }
  })
  function spire(x, y, z, h, c, tip) {
    for (let j = 0; j < h; j++) {
      const r = j < h * 0.55 ? 1 : 0
      for (let u = -r; u <= r; u++)
        for (let v = -r; v <= r; v++) if (u * v === 0) put(x + u, y + j, z + v, j === h - 1 ? tip : c)
    }
  }
  function fungus(x, y, z, c, up = 1) {
    const h = 5 + Math.floor(5 * rand())
    for (let t = 1; t < h; t++) put(x, y + up * t, z, 0x553144)
    for (let u = -2; u <= 2; u++)
      for (let v = -2; v <= 2; v++) {
        if (Math.abs(u * v) === 4) continue
        put(x + u, y + up * h, z + v, c)
        if (Math.max(Math.abs(u), Math.abs(v)) < 2) put(x + u, y + up * (h + 1), z + v, c)
        else if (rand() < 0.55) put(x + u, y + up * (h - 1), z + v, rand() < 0.23 ? 0xffbd55 : c)
      }
  }
  const features = []
  for (let x = 0; x < n; x++)
    for (let z = 0; z < n; z++) {
      const field = Math.sin(x * 0.53 + seed) + Math.cos(z * 0.39 + seed * 0.61) + Math.cos(x * 0.33 + z * 0.7)
      let nearest,
        d = Infinity
      for (const a of islands) {
        const dist = Math.hypot(x - a.x, z - a.z) / a.r
        if (dist < d) {
          nearest = a
          d = dist
        }
      }
      const {
        b: { id, category },
        color,
        base,
      } = nearest
      if (end) {
        if (d > 1 + field * 0.045) continue
        const peak = id.includes('peaks')
        const high = base + Math.round(field + (peak ? 13 : 3) * (1 - d))
        const low = base - Math.round(3 + 9 * Math.max(0, 1 - d) ** 0.75)
        const dark = /crystal|infestation|void_|shadow/.test(id)
        for (let y = low; y <= high; y++) {
          put(x, y, z, y >= high - 1 ? color : dark ? (y > base - 4 ? 0x494352 : 0x312941) : 0xe3d894)
        }
        if (d > 0.85) continue
        if (peak && rand() < 0.06)
          features.push(() => spire(x, high, z, 3 + Math.floor(rand() * 9), 0xac71ea, 0xf9c9ff))
        if (id === 'minecraft:the_end' && d > 0.53 && d < 0.72 && x % 6 === 1 && z % 5 === 3)
          features.push(() => spire(x, high, z, 11 + Math.floor(9 * rand()), 0x29233c, 0xeb96ff))
        if (/infestation|shadowlands|highlands/.test(id) && rand() < 0.022)
          features.push(() => {
            const c = id.includes('infestation') ? 0x212432 : id.includes('shadowlands') ? 0xcac1b2 : 0x884387
            spire(x, high, z, 7, c, 0xd7b1ea)
            put(x + 1, high + 3, z, c)
            for (let j = 3; j <= 5; j++) put(x + 2, high + j, z, c)
          })
      } else {
        const river = Math.abs(x - z - 6 * Math.sin(z * 0.19 + seed))
        const hill = Math.max(0, 1 - (x + z) / 62)
        const h = 9 + Math.floor(Math.min(1, river / 11) * (5 + hill * 12 + field * 1.6 + Math.sin(x * 0.22) * 2))
        const lava = river < 3 + field * 0.7 || (id.endsWith('marsh') && field < 0)
        const rock = category === 'Crags' ? 0x514857 : 0x843938
        for (let y = 0; y <= (lava ? 9 : h); y++)
          put(
            x,
            y,
            z,
            lava && y >= 7 ? (rand() < 0.24 ? 0xffb329 : 0xff6414) : y < 3 ? 0x342e3b : y < h - 2 ? rock : color,
          )
        if (lava || x < 3 || z < 3 || x > 52 || z > 52) continue
        if (category === 'Forests' && rand() < 0.021) {
          if (id.includes('inverted'))
            features.push(() => {
              for (let i = -3; i <= 3; i++)
                for (let j = -3; j <= 3; j++) for (let k = 0; k < 2; k++) put(x + i, h + 16 + k, z + j, 0x7f3a4c)
              fungus(x, h + 16, z, color, -1)
            })
          else if (id.includes('withered'))
            features.push(() => {
              spire(x, h, z, 9, 0x342e39, 0x59495d)
              for (let i = 0; i < 3; i++) put(x + i, h + 4 + i, z, 0x342e39)
            })
          else features.push(() => fungus(x, h, z, id.includes('crimson') ? 0xbe2537 : color))
        } else if (category === 'Crags' && rand() < 0.055)
          features.push(() =>
            spire(x, h, z, 4 + Math.floor(rand() * 10), color, id.includes('voltaic') ? 0xdb9fff : color),
          )
        else if (rand() < 0.028) put(x, h + 1, z, /soul_|quartz/.test(id) ? 0x60fafa : 0xff9933)
      }
    }
  for (const f of features) f()
  return blocks
}
