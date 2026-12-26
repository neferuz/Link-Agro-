import proj4 from 'proj4'

// Точки поля везде хранятся как [lat, lng].

export const utmProjection = (epsg) => {
  const zone = epsg % 100
  const south = Math.floor(epsg / 100) === 327
  return proj4(`+proj=utm +zone=${zone}${south ? ' +south' : ''} +datum=WGS84 +units=m +no_defs`)
}

/** Площадь многоугольника в гектарах (сферическая формула). */
export function areaHa(ring) {
  if (ring.length < 3) return 0
  const R = 6371008.8
  const rad = Math.PI / 180
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [lat1, lng1] = ring[i]
    const [lat2, lng2] = ring[(i + 1) % ring.length]
    sum += (lng2 - lng1) * rad * (2 + Math.sin(lat1 * rad) + Math.sin(lat2 * rad))
  }
  return Math.abs((sum * R * R) / 2) / 10000
}

export function bounds(points) {
  const a = points.map((p) => p[0])
  const b = points.map((p) => p[1])
  return [Math.min(...a), Math.min(...b), Math.max(...a), Math.max(...b)]
}

export function centroid(ring) {
  const [s, w, n, e] = bounds(ring)
  // Центр масс; для вырожденных фигур берём центр рамки.
  let area = 0
  let lat = 0
  let lng = 0
  for (let i = 0; i < ring.length; i++) {
    const y1 = ring[i][0] - s
    const x1 = ring[i][1] - w
    const next = ring[(i + 1) % ring.length]
    const y2 = next[0] - s
    const x2 = next[1] - w
    const cross = x1 * y2 - x2 * y1
    area += cross
    lat += (y1 + y2) * cross
    lng += (x1 + x2) * cross
  }
  if (Math.abs(area) < 1e-14) return [(s + n) / 2, (w + e) / 2]
  return [s + lat / (3 * area), w + lng / (3 * area)]
}

export function pointInRing(x, y, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const segmentsCross = (a, b, c, d) => {
  const side = (p, q, r) => Math.sign((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]))
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

/** Пересекает ли контур сам себя («восьмёрка»). */
export function selfIntersects(ring) {
  const n = ring.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (segmentsCross(ring[i], ring[i + 1], ring[j], ring[(j + 1) % n])) return true
    }
  }
  return false
}
