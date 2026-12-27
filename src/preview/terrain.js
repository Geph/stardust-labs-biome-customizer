import { buildRealm } from './realms.js'
// A miniature landscape assembled from the selected environment types.
// One voxel is a model unit, independent of the actual Overworld's scale.
export const width = 56
export const ceiling = 56
const N = width,
  sea = 9
const clamp = (v) => Math.min(1, Math.max(0, v))

function randomGenerator(seed) {
  let state = seed + 212
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
}

function material(biome) {
  const { id, category } = biome
  const water = /river|ocean|swamp|ice_marsh|oasis|yellowstone/.test(id)
  const arid = category === 'Deserts' || /badlands|mesa|ancient|arid|painted/.test(id)
  const sky = category === 'Skylands'
  const snow = category === 'Snowy' || /frozen|ice_|jagged|glacial|winter/.test(id)
  const volcanic = /volcanic/.test(id)
  const peaks = /peaks|cliffs|mountain|spire|caldera|chasm/.test(id)
  const hill = category === 'Mountains' || /highland|canyon|badlands|hill/.test(id)
  const forest = sky || /Forests|Jungles/.test(category) || /forest|grove|taiga|pine|shield|jungle/.test(id)
  const pink = /cherry|sakura|spring/.test(id)
  const purple = /amethyst|lavender|moonlight/.test(id)
  const autumn = /autumn|maple|dappled/.test(id)
  const fir =
    /taiga|pine|old_growth|grove|shield|wint|moonlight|yosemite|highland/.test(id) &&
    !pink &&
    !autumn &&
    !/birch/.test(id)
  const flowers = /flower|meadow|bloom|spring|cherry|sakura|orchid/.test(id)
  const cave = category === 'Caves'
  const grass = /savanna|steppe|brushland/.test(id)
    ? 0xd3bb54
    : purple
      ? 0x8f7ac2
      : /pale_garden/.test(id)
        ? 0xb0afa5
        : /jungle/.test(id)
          ? 0x73b236
          : fir
            ? 0x79a143
            : 0x96c248
  const sand = /badlands|bryce|red_|scarlet|ancient|mesa/.test(id) ? 0xd37c3c : 0xfad685
  const waterColor = /yellowstone|warm|oasis/.test(id)
    ? 0x31cfc9
    : /swamp/.test(id)
      ? 0x56937c
      : /ocean/.test(id)
        ? 0x278ad6
        : 0x3cafeb
  const stone = /granite|scarlet/.test(id)
    ? 0xa65a47
    : /white/.test(id)
      ? 0xeee4d4
      : /basalt/.test(id) || volcanic
        ? 0x4c4854
        : 0x92969d
  return {
    id,
    water,
    arid,
    volcanic,
    snow,
    peaks,
    hill,
    forest,
    pink,
    purple,
    autumn,
    fir,
    flowers,
    cave,
    sky,
    grass,
    sand,
    stone,
    waterColor,
    color: parseInt(biome.color.slice(1), 16),
  }
}

function tint(rgb, k) {
  return (
    (Math.min(255, (rgb >> 16) * k) << 16) |
    (Math.min(255, ((rgb >> 8) & 255) * k) << 8) |
    Math.min(255, (rgb & 255) * k)
  )
}

export function buildLandscape(biomes, seed = 0) {
  if (biomes[0]?.project) return buildRealm(biomes, seed, N, ceiling)
  const random = randomGenerator(seed)
  const pick = (arr) => arr[Math.floor(random() * arr.length)]
  const blocks = new Uint32Array(N * N * ceiling)
  const heights = new Uint8Array(N * N)
  const plots = new Array(N * N)
  const index = (x, y, z) => (x * N + z) * ceiling + y
  function set(x, y, z, color, variance = 0.12) {
    if (x < 0 || z < 0 || x >= N || z >= N || y >= ceiling || y < 0) return
    blocks[index(x, y, z)] = tint(color, 1 + (random() - 0.5) * variance * 2)
  }
  const materials = biomes.map(material)
  const waters = materials.filter((m) => m.water)
  const land = materials.filter((m) => !m.water && !m.cave)
  const caves = materials.filter((m) => m.cave)
  // High ground at the back keeps meadows, flowers and trees in view.
  const rank = (m) => m.peaks * 12 + m.hill * 4 + m.forest * 2 - m.flowers * 3 + m.fir + m.pink * 2
  land.sort((a, b) => rank(b) - rank(a))
  const pool = land.length ? land : waters.length ? waters : caves
  const sites = [
    [12, 12],
    [11, 37],
    [40, 13],
    [41, 44],
    [22, 25],
    [53, 26],
    [28, 53],
    [2, 23],
    [25, 3],
    [32, 33],
  ]
  const centers = pool.map((m, i) => ({ m, x: sites[i][0], z: sites[i][1] }))
  const phase = seed * 0.77
  function field(x, z) {
    return (
      0.96 * Math.sin(x * 0.27 + z * 0.09 + phase) +
      0.72 * Math.cos(z * 0.33 + x * 0.18) +
      0.52 * Math.sin(0.55 * z + 0.3 * x) +
      0.44 * Math.cos(0.6 * x - 0.41 * z + phase)
    )
  }
  function peak(x, z) {
    const cone = (a, b, h, r) => h - Math.hypot(x - a, z - b) * r
    return Math.max(0, cone(13, 12, 22, 1.18), cone(8, 23, 14, 1.15), cone(24, 9, 15, 1.2))
  }

  for (let x = 0; x < N; x++)
    for (let z = 0; z < N; z++) {
      const i = x * N + z,
        f = field(x, z)
      let closest,
        best = Infinity
      for (const center of centers) {
        const d = (center.x - x - 0.9 * f) ** 2 + (center.z - z - field(z, x)) ** 2
        if (d < best) {
          best = d
          closest = center
        }
      }
      let m = closest.m
      const t = (x + z) / 2
      const river = Math.abs(x - z - (5 + 8 * Math.sin(t * 0.18 + phase) + 3 * Math.cos(t * 0.32))) * 0.707
      const curve = river - (3.95 + 0.88 * Math.sin(0.33 * t) + 0.28 * f)
      const channel = waters.length && land.length
      const waterline = sea + Math.round(12 * clamp((24 - t) / 8))
      if (channel && curve < 0 && t >= 17) m = waters[Math.floor(((t - 17) / 39) * waters.length)]
      const high = Math.max(0, 1 - t / 62),
        p = peak(x, z)
      let h = 1.4 + high * 3.3 + f * 0.75 + 1.4 * Math.sin(0.16 * z - 0.08 * x)
      if (m.peaks || m.hill || m.arid) {
        const lift = m.peaks ? 1 : m.hill ? 0.59 : 0.3
        h += Math.max(0, (p + f * 1.3 - 1.4) * lift)
        if (m.arid) h = Math.floor(h * 0.53) * 1.75
        if (m.volcanic && p > 17) h -= (p - 17) * 1.9
      }
      if (channel) {
        const mix = 0.98 * clamp((t - 14) / 6) * clamp(1 - curve / 7)
        h = (1 - mix) * h + mix * (waterline - sea)
      }
      let height = sea + 1 + Math.floor(Math.max(0, h + random() * 0.76))
      if (m.water) height = channel ? waterline : sea
      if (m.cave) height = sea + Math.round((f + 3) * 1.1 + (t < 28 ? p * 0.47 : 0))
      // Stepped terraces, pillars and ice spires break up the ridgelines.
      if (/bryce|eroded|spires|ice_spikes|stony_spires/.test(m.id) && !(channel && curve < 3)) {
        const d = Math.hypot((x % 13) - 6, ((z + (x > 25 ? 5 : 0)) % 14) - 7)
        height += Math.round((10 + field(z, x) * 2) * clamp(1.95 - d * 0.42))
      }
      let floor = 0
      if (m.sky) {
        const radius =
          Math.min(
            Math.hypot(x - 15, z - 14) - 14,
            Math.hypot(x - 41, z - 12) - 10,
            Math.hypot(x - 14, z - 43) - 10,
            Math.hypot(x - 38, z - 40) - 13,
          ) + f
        if (radius > 0) {
          plots[i] = { m, bare: true }
          continue
        }
        height += x < 30 && z < 30 ? 10 : x > 30 && z > 30 ? 0 : 5
        floor = Math.max(0, Math.floor(height - 3 + radius * 0.86))
      }
      const island =
        !channel &&
        m.water &&
        !/ocean/.test(m.id) &&
        (/river/.test(m.id) ? curve > 0 : f > 0.53 && Math.hypot(x - 28, z - 28) > 13)
      if (island) height += Math.max(1, Math.floor(2 + f))
      if (!channel && m.water && m.snow && f > 1) height += Math.floor((f - 1) * 4)
      const rock = (m.peaks || m.hill) && height + random() * 3 > (m.peaks ? 16 : 20)
      const snowy = m.snow && (!rock || height + f * 2.1 + random() * 3.5 > 24 || random() < 0.17)
      const shore = (channel && curve < 1.5 && random() < 0.74) || /beach|shore/.test(m.id)
      let top = m.water
        ? m.snow
          ? 0xabdcff
          : m.waterColor
        : snowy
          ? 0xf8fcff
          : m.arid
            ? m.sand
            : rock
              ? m.stone
              : shore
                ? 0xe3d29c
                : m.cave
                  ? m.color
                  : m.grass
      if (m.volcanic && (p > 18 || Math.abs(x - z + f * 2 - 2) < 1.4)) top = 0xff7114
      if (m.water && !island) {
        if (height > sea && m.snow) top = 0xe9fbff
        if (random() < 0.04) top = tint(top, 1.29)
      }
      if (island) top = m.snow ? 0xf7fbff : /oasis/.test(m.id) ? m.sand : m.grass
      for (let y = floor; y <= height; y++) {
        let c = y === 0 ? 0x423d41 : y < 4 ? 0x635957 : y < 6 ? 0x82604c : 0x965e36
        if ((rock && y > 9) || (m.peaks && y > 12)) c = m.stone
        if (m.arid && y >= 6) c = [3, 4].includes(y % 8) ? 0xf6ca90 : tint(m.sand, 0.76 + (y % 4) * 0.089)
        if (m.water && !island && (y >= height - 3 || x === N - 1 || z === N - 1))
          c = tint(top, 0.78 + (0.25 * y) / height)
        if ((m.sky && y < height - 2) || (m.cave && y > 7)) c = m.stone
        if (y === height) c = top
        set(x, y, z, c, m.water || snowy ? 0.05 : 0.115)
      }
      heights[i] = height
      plots[i] = {
        m,
        bare: (m.water && !island) || rock || shore || (m.snow && !m.forest),
        bank: (channel && curve < 3.25) || (island && /river/.test(m.id) && curve < 3.25),
      }
    }
  function tree(x, y, z, m) {
    const { fir, pink, purple, autumn, snow } = m
    const wood = /birch/.test(m.id) ? 0xf8eed0 : pink ? 0x60302b : 0x684029
    const color =
      fir && !purple
        ? pick([0x255f3f, 0x1d5037, 0x236442, 0x286449])
        : pink
          ? pick([0xff98bc, 0xffb0c7, 0xf681a9])
          : purple
            ? pick([0x8956c5, 0x9f81df, 0x73569f])
            : autumn
              ? pick([0xd8481b, 0xffb326, 0xff6520])
              : pick([0x4c942c, 0x63a62d, 0x458934])
    const size = fir ? 9 + Math.floor(random() * 7) : 6 + Math.floor(random() * 4)
    for (let h = 1; h < size; h++) set(x, y + h, z, wood)
    const foliage = (u, h, v, c) => {
      set(u, h, v, c, 0.16)
      if (snow && random() < 0.78) set(u, h + 1, v, 0xf9ffff, 0.04)
    }
    if (fir) {
      for (let j = 0; j < size - 3; j++) {
        const r = j === 0 ? 0 : Math.min(3, Math.floor(j * 0.16) + (j % 3 === 0 ? 2 : 1))
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++) {
            if (Math.abs(a) + Math.abs(b) > r + random() * 1.3) continue
            foliage(x + a, y + size - j, z + b, tint(color, 1.22 - j * 0.028))
          }
      }
    } else {
      const tuft = (u, h, v, r) => {
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++)
            for (let j = -2; j <= 1; j++) {
              if (Math.hypot(a, b, j * 1.5) > r + random() * 0.85) continue
              foliage(u + a, h + j, v + b, tint(color, 1 + j * 0.07))
            }
      }
      tuft(x, y + size, z, 3)
      for (let k = 0; k < 3; k++) {
        const theta = (k + random() * 0.48) * 2.09
        tuft(x + Math.round(2.7 * Math.cos(theta)), y + size - 2, z + Math.round(2.7 * Math.sin(theta)), 2)
      }
    }
  }
  const trees = []
  for (let attempt = 0; attempt < 660; attempt++) {
    const x = 3 + Math.floor(random() * (N - 6)),
      z = 3 + Math.floor(random() * (N - 6)),
      i = x * N + z
    const { m, bare, bank } = plots[i]
    if (bare || bank || m.cave || m.arid || m.peaks || x + z > 84 || (!m.forest && random() > 0.035)) continue
    const spacing = m.fir ? 6.2 : m.flowers && !m.pink ? 13 : 8.4
    if (trees.some(([u, v]) => Math.hypot(u - x, v - z) < spacing)) continue
    trees.push([x, z])
    tree(x, heights[i], z, m)
  }
  for (let x = 0; x < N; x++)
    for (let z = 0; z < N; z++) {
      const i = x * N + z,
        y = heights[i] + 1,
        { m, bare } = plots[i]
      if (bare || blocks[index(x, y, z)]) continue
      if (m.arid) {
        if (random() < 0.006) for (let j = 0; j < 3; j++) set(x, y + j, z, 0x4c942b)
      } else if (m.cave) {
        if (random() < 0.05) for (let j = 0; j < random() * 6; j++) set(x, y + j, z, j % 3 ? 0x68616b : m.color)
      } else if ((m.flowers && random() < 0.135) || (!m.snow && random() < 0.018)) {
        set(x, y, z, pick([0xfff9eb, 0xffce2b, 0xff6672, 0xffaccc, 0xe47ad7, 0xffffff]), 0.05)
      } else if (!m.snow && random() < 0.11) set(x, y, z, tint(m.grass, 0.82))
    }
  // A cutaway in the base shows selected underground environments.
  if (caves.length)
    for (let x = 0; x < N; x++)
      for (let z = 0; z < N; z++) {
        const d = Math.min(x, z, N - 1 - x, N - 1 - z)
        const m = caves[Math.floor(((x + z) / 112) * caves.length)]
        for (let y = 1; y < 7; y++) {
          if (Math.sin((x + z) * 0.21) > -0.65 && d < 7 && y > 1 + random() * 1.8 && y < 7 - random() * 2) {
            blocks[index(x, y, z)] = 0
          } else if (d < 8) set(x, y, z, tint(m.color, (d === 0 ? 0.8 : 0.58) + random() * 0.5))
        }
      }
  return blocks
}
