import { bounds, utmProjection } from './geo.js'

const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

/**
 * Рисует слой ровно по контуру поля. Между центрами пикселей снимка цвет
 * сглаживается; места под облаком или снегом остаются прозрачными.
 * channels: массивы значений, valid(i): виден ли пиксель, toRgb(values): цвет.
 */
export function renderOverlay(grid, ring, { channels, valid, toRgb }) {
  const p = utmProjection(grid.epsg)
  const [south, west, north, east] = bounds(ring)
  const top = mercY(north)
  const bottom = mercY(south)
  const ratio = ((east - west) * Math.PI) / 180 / (top - bottom)
  const w = Math.round(ratio >= 1 ? 1000 : 1000 * ratio)
  const h = Math.round(ratio >= 1 ? 1000 / ratio : 1000)
  if (!(w > 0 && h > 0)) return null

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  // Внутри одного поля проекция почти линейна: хватает интерполяции по углам.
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
  return { url: canvas.toDataURL(), bounds: [[south, west], [north, east]] }
}
