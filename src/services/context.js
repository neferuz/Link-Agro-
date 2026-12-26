import { utmProjection } from '../lib/geo.js'

const memo = new Map()
/** Запоминает ответ; ошибку не запоминает, чтобы можно было повторить. */
function once(key, run) {
  if (!memo.has(key)) {
    memo.set(key, run().catch((error) => {
      memo.delete(key)
      throw error
    }))
  }
  return memo.get(key)
}

/** Каталог шахт и рудников Центральной Азии, собран скриптом build-mines. */
export const mineCatalogue = () => once('mines', async () => {
  const res = await fetch('/mines.json')
  if (!res.ok) throw new Error(`Каталог шахт: ${res.status}`)
  return res.json()
})

export function distanceKm(a, b) {
  const rad = Math.PI / 180
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Объекты каталога вокруг точки, ближние первыми. */
export const nearbyDeposits = (at, km = 60) => once(`d${at}`, async () =>
  (await mineCatalogue()).items.map((x) => ({ ...x, km: distanceKm(at, x.at) })).filter((x) => x.km <= km).sort((a, b) => a.km - b.km))

/** Коренные породы по сводной геологической карте Macrostrat. */
export const bedrock = ([lat, lng]) => once(`g${lat},${lng}`, async () => {
  const res = await fetch(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&response=long`)
  if (!res.ok) throw new Error(`Macrostrat: ${res.status}`)
  return ((await res.json()).success?.data ?? []).map((u) => ({
    id: u.map_id, name: u.name, lith: u.lith, from: u.b_age, to: u.t_age, color: u.color, coarse: u.scale === 'tiny' || u.scale === 'small',
  }))
})

/** Рельеф из открытых тайлов Terrarium на сетке снимка. */
export async function loadRelief(grid) {
  const p = utmProjection(grid.epsg)
  const x1 = grid.x + grid.width * grid.res
  const y1 = grid.y - grid.height * grid.res
  const z = Math.max(grid.width, grid.height) > 600 ? 12 : 13
  const world = 256 * 2 ** z
  const toPx = ([x, y]) => {
    const [lng, lat] = p.inverse([x, y])
    const s = Math.sin((lat * Math.PI) / 180)
    return [((lng + 180) / 360) * world, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world]
  }
  const [nw, ne, sw, se] = [[grid.x, grid.y], [x1, grid.y], [grid.x, y1], [x1, y1]].map(toPx)
  const xs = [nw, ne, sw, se].map((a) => a[0])
  const ys = [nw, ne, sw, se].map((a) => a[1])
  const [tx0, tx1] = [Math.floor((Math.min(...xs) - 1) / 256), Math.floor((Math.max(...xs) + 1) / 256)]
  const [ty0, ty1] = [Math.floor((Math.min(...ys) - 1) / 256), Math.floor((Math.max(...ys) + 1) / 256)]
  const canvas = document.createElement('canvas')
  canvas.width = (tx1 - tx0 + 1) * 256
  canvas.height = (ty1 - ty0 + 1) * 256
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const jobs = []
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      jobs.push(fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`).then(async (r) => {
        if (!r.ok) throw new Error(`Рельеф: ${r.status}`)
        ctx.drawImage(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), (tx - tx0) * 256, (ty - ty0) * 256)
      }))
    }
  }
  await Promise.all(jobs)
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const at = (x, y) => {
    const o = (Math.max(0, Math.min(canvas.height - 1, y)) * canvas.width + Math.max(0, Math.min(canvas.width - 1, x))) * 4
    return px[o] * 256 + px[o + 1] + px[o + 2] / 256 - 32768
  }
  const { width, height: rows, res } = grid
  const all = new Float32Array(width * rows)
  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) / rows
    for (let c = 0; c < width; c++) {
      const u = (c + 0.5) / width
      const mix = (k) => (nw[k] * (1 - u) + ne[k] * u) * (1 - v) + (sw[k] * (1 - u) + se[k] * u) * v
      const x = mix(0) - tx0 * 256 - 0.5
      const y = mix(1) - ty0 * 256 - 0.5
      const [i, j] = [Math.floor(x), Math.floor(y)]
      const [a, b] = [x - i, y - j]
      all[r * width + c] = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    }
  }
  const height = new Float32Array(all.length).fill(NaN)
  const shade = new Float32Array(all.length).fill(NaN)
  let [min, max, slope, n] = [Infinity, -Infinity, 0, 0]
  for (let i = 0; i < all.length; i++) {
    if (!grid.inside[i]) continue
    const c = i % width
    const r = Math.floor(i / width)
    const dx = (all[r * width + Math.min(width - 1, c + 1)] - all[r * width + Math.max(0, c - 1)]) / (2 * res)
    const dy = (all[Math.max(0, r - 1) * width + c] - all[Math.min(rows - 1, r + 1) * width + c]) / (2 * res)
    height[i] = all[i]
    // Свет с северо-запада, высота солнца 45°.
    shade[i] = 0.45 + 0.8 * Math.max(0, (dx - dy + 1.414) / (2 * Math.hypot(dx, dy, 1)))
    min = Math.min(min, all[i])
    max = Math.max(max, all[i])
    slope += (Math.atan(Math.hypot(dx, dy)) * 180) / Math.PI
    n++
  }
  return { height, shade, min, max, slope: slope / n }
}
