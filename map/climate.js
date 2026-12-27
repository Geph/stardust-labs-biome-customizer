// Each multi-noise row covers a box. Its score is the squared distance
// to the box plus offset². Depth stays constant for the entire map.
const axes = ['temperature', 'humidity', 'continentalness', 'erosion', 'weirdness']
const range = value => Array.isArray(value) ? value : [value, value]
const gap = (v, low, high) => v < low ? low - v : v > high ? v - high : 0

// Group similar boxes. The enclosing bounds give a lower bound on all
// scores beneath a node, so distant branches can be skipped entirely.
function tree(items) {
  if (items.length === 1) return items[0]
  let axis = 0
  let widest = -1
  for (let d = 0; d < axes.length; d++) {
    let min = Infinity, max = -Infinity
    for (const item of items) {
      const center = item.low[d] + item.high[d]
      min = Math.min(min, center)
      max = Math.max(max, center)
    }
    if (max - min > widest) {
      widest = max - min
      axis = d
    }
  }
  const center = item => item.low[axis] + item.high[axis]
  items.sort((a, b) => center(a) - center(b))
  const mid = items.length >> 1
  const left = tree(items.slice(0, mid))
  const right = tree(items.slice(mid))
  return {
    low: left.low.map((v, i) => Math.min(v, right.low[i])),
    high: left.high.map((v, i) => Math.max(v, right.high[i])),
    cost: Math.min(left.cost, right.cost),
    order: Math.min(left.order, right.order),
    left, right,
  }
}

export function climateLookup(biomes, rows, depth) {
  const ids = new Map(biomes.map((b, i) => [b.id, i]))
  const root = tree(rows.map(({ biome, parameters: p }, order) => {
    const intervals = axes.map(key => range(p[key]))
    return {
      low: intervals.map(a => a[0]),
      high: intervals.map(a => a[1]),
      cost: gap(depth, ...range(p.depth)) ** 2 + (p.offset ?? 0) ** 2,
      order, index: ids.get(biome),
    }
  }))
  const point = new Float64Array(axes.length)
  let best, score
  function distance(box) {
    let sum = box.cost
    for (let d = 0; d < axes.length && sum <= score; d++) {
      const x = gap(point[d], box.low[d], box.high[d])
      sum += x * x
    }
    return sum
  }
  function visit(box, bound) {
    if (bound > score || (bound === score && box.order >= best.order)) return
    if (!box.left) {
      best = box
      score = bound
      return
    }
    const a = distance(box.left), b = distance(box.right)
    if (a <= b) {
      visit(box.left, a)
      visit(box.right, b)
    } else {
      visit(box.right, b)
      visit(box.left, a)
    }
  }
  return (temperature, humidity, continentalness, erosion, weirdness) => {
    point[0] = temperature
    point[1] = humidity
    point[2] = continentalness
    point[3] = erosion
    point[4] = weirdness
    score = Infinity
    // The previous pixel usually supplies a close upper bound.
    if (best) score = distance(best)
    visit(root, root.left ? 0 : distance(root))
    return best.index
  }
}
