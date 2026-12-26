import { bounds, utmProjection } from './geo.js'

const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

/**
 * Рисует слой ровно по контуру участка, сглаживая цвет между пикселями.
 * channels: чтение значений, valid(i): виден ли пиксель, toRgb(values): цвет или null.
 */
export function renderOverlay(grid, ring, { channels, valid, toRgb, size = 900 }) {
  const p = utmProjection(grid.epsg)
  const [south, west, north, east] = bounds(ring)
  const top = mercY(north)
  const bottom = mercY(south)
  const ratio = ((east - west) * Math.PI) / 180 / (top - bottom)
  const w = Math.round(ratio >= 1 ? size : size * ratio)
  const h = Math.round(ratio >= 1 ? size / ratio : size)
  if (!(w > 0 && h > 0)) return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const [nw, ne, sw, se] = [[west, north], [east, north], [west, south], [east, south]].map((c) => p.forward(c))
  const sums = channels.map(() => 0)
  for (let r = 0; r < h; r++) {
    const v = (r + 0.5) / h
    for (let c = 0; c < w; c++) {
      const u = (c + 0.5) / w
      const x = (nw[0] * (1 - u) + ne[0] * u) * (1 - v) + (sw[0] * (1 - u) + se[0] * u) * v
      const y = (nw[1] * (1 - u) + ne[1] * u) * (1 - v) + (sw[1] * (1 - u) + se[1] * u) * v
      const fx = (x - grid.x) / grid.res - 0.5
      const fy = (grid.y - y) / grid.res - 0.5
      const near = Math.round(fy) * grid.width + Math.round(fx)
      if (grid.inside[near] && !valid(near)) continue
      const c0 = Math.floor(fx)
      const r0 = Math.floor(fy)
      let weight = 0
      sums.fill(0)
      for (let dr = 0; dr < 2; dr++) {
        for (let dc = 0; dc < 2; dc++) {
          const cc = c0 + dc
          const rr = r0 + dr
          if (cc < 0 || rr < 0 || cc >= grid.width || rr >= grid.height) continue
          const i = rr * grid.width + cc
          if (!valid(i)) continue
          const k = (1 - Math.abs(fx - cc)) * (1 - Math.abs(fy - rr))
          weight += k
          for (let n = 0; n < sums.length; n++) sums[n] += channels[n](i) * k
        }
      }
      if (weight < 1e-6) continue
      const rgb = toRgb(sums.map((s) => s / weight))
      if (!rgb) continue
      const o = (r * w + c) * 4
      img.data[o] = rgb[0]
      img.data[o + 1] = rgb[1]
      img.data[o + 2] = rgb[2]
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.beginPath()
  ring.forEach(([lat, lng]) => ctx.lineTo(((lng - west) / (east - west)) * w, ((top - mercY(lat)) / (top - bottom)) * h))
  ctx.closePath()
  ctx.fill()
  return { url: canvas.toDataURL(), bounds: [[south, west], [north, east]], ratio: w / h }
}

/** Высоты вдоль отрезка А–Б: [{ m, h }], вне участка h = NaN. */
export function profileAlong(grid, height, a, b, steps = 160) {
  const p = utmProjection(grid.epsg)
  const [x0, y0] = p.forward([a[1], a[0]])
  const [x1, y1] = p.forward([b[1], b[0]])
  const len = Math.hypot(x1 - x0, y1 - y0)
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const c = Math.floor((x0 + (x1 - x0) * t - grid.x) / grid.res)
    const r = Math.floor((grid.y - y0 - (y1 - y0) * t) / grid.res)
    return { m: len * t, h: c < 0 || r < 0 || c >= grid.width || r >= grid.height ? NaN : height[r * grid.width + c] }
  })
}

/** Номер пикселя под точкой или −1, если она вне участка. */
export function pixelAt(grid, [lat, lng]) {
  const [x, y] = utmProjection(grid.epsg).forward([lng, lat])
  const c = Math.floor((x - grid.x) / grid.res)
  const r = Math.floor((grid.y - y) / grid.res)
  const i = r * grid.width + c
  return c < 0 || r < 0 || c >= grid.width || r >= grid.height || !grid.inside[i] ? -1 : i
}

/** Координаты центра пикселя. */
export function pixelLatLng(grid, i) {
  const x = grid.x + ((i % grid.width) + 0.5) * grid.res
  const y = grid.y - (Math.floor(i / grid.width) + 0.5) * grid.res
  const [lng, lat] = utmProjection(grid.epsg).inverse([x, y])
  return [lat, lng]
}
