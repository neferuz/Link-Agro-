import { fromUrl } from 'geotiff'
import { bounds, pointInRing, utmProjection } from '../lib/geo.js'
import { ndmi, ndre, ndvi, pixelKind, stats } from '../lib/indices.js'

// Sentinel-2 L2A из открытого каталога Earth Search. Ключи не нужны.
const STAC_URL = 'https://earth-search.aws.element84.com/v1/search'
const BANDS = ['red', 'nir', 'scl', 'rededge1', 'nir08', 'swir16', 'visual']
const FIELDS = [
  'id',
  'properties.datetime',
  'properties.eo:cloud_cover',
  'properties.proj:epsg',
  'properties.proj:code',
  'properties.s2:processing_baseline',
  'properties.earthsearch:boa_offset_applied',
  'assets.red.proj:transform',
  'assets.red.proj:shape',
  ...BANDS.map((b) => `assets.${b}.href`),
]

const project = (ring, epsg) => {
  const p = utmProjection(epsg)
  return ring.map(([lat, lng]) => p.forward([lng, lat]))
}

function toScene(feature, ring) {
  const p = feature.properties
  const epsg = p['proj:epsg'] ?? Number(String(p['proj:code'] ?? '').split(':')[1])
  const red = feature.assets.red
  if (!epsg || !red?.['proj:transform']) return null
  const [, , originX, , , originY] = red['proj:transform']
  const size = red['proj:shape'][0] * 10
  const [x0, y0, x1, y1] = bounds(project(ring, epsg))
  const margin = 40
  const contains =
    x0 > originX + margin && x1 < originX + size - margin && y1 < originY - margin && y0 > originY - size + margin
  if (!contains) return null
  // С baseline 04.00 к значениям добавлен сдвиг 1000; каталог обычно уже вычел его.
  const shifted = Number(p['s2:processing_baseline']) >= 4 && !p['earthsearch:boa_offset_applied']
  return {
    id: feature.id,
    date: p.datetime,
    cloud: p['eo:cloud_cover'],
    epsg,
    originX,
    originY,
    offset: shifted ? 1000 : 0,
    urls: Object.fromEntries(BANDS.map((b) => [b, feature.assets[b]?.href])),
  }
}

/** Снимки, целиком покрывающие поле: новые первыми, не больше одного на день. */
export async function searchScenes(ring, { from, to, maxCloud = 70, signal }) {
  const coordinates = [[...ring, ring[0]].map(([lat, lng]) => [lng, lat])]
  let body = {
    collections: ['sentinel-2-l2a'],
    intersects: { type: 'Polygon', coordinates },
    datetime: `${from.toISOString()}/${to.toISOString()}`,
    query: { 'eo:cloud_cover': { lt: maxCloud } },
    sortby: [{ field: 'properties.datetime', direction: 'desc' }],
    fields: { include: FIELDS, exclude: ['links', 'geometry'] },
    limit: 100,
  }
  const byDay = new Map()
  for (let page = 0; page < 8 && body; page++) {
    const res = await fetch(STAC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok) throw new Error(`Каталог снимков не отвечает (${res.status})`)
    const data = await res.json()
    for (const feature of data.features) {
      const scene = toScene(feature, ring)
      if (!scene) continue
      const day = scene.date.slice(0, 10)
      if (!byDay.has(day)) byDay.set(day, scene)
    }
    body = data.links?.find((l) => l.rel === 'next')?.body
  }
  return [...byDay.values()]
}

/** Сетка пикселей вокруг поля, выровненная по 20 м, чтобы все каналы совпали. */
function makeGrid(scene, ring, res) {
  const utm = project(ring, scene.epsg)
  const [x0, y0, x1, y1] = bounds(utm)
  const col = Math.floor((x0 - scene.originX) / 20)
  const row = Math.floor((scene.originY - y1) / 20)
  const cols = Math.ceil((x1 - scene.originX) / 20) - col
  const rows = Math.ceil((scene.originY - y0) / 20) - row
  const k = 20 / res
  const grid = {
    epsg: scene.epsg,
    res,
    width: cols * k,
    height: rows * k,
    x: scene.originX + col * 20,
    y: scene.originY - row * 20,
    window20: [col, row, col + cols, row + rows],
  }
  grid.inside = new Uint8Array(grid.width * grid.height)
  for (let r = 0; r < grid.height; r++) {
    for (let c = 0; c < grid.width; c++) {
      const inside = pointInRing(grid.x + (c + 0.5) * res, grid.y - (r + 0.5) * res, utm)
      grid.inside[r * grid.width + c] = inside ? 1 : 0
    }
  }
  return grid
}

async function readWindow(url, grid, res, { signal, interleave = false } = {}) {
  const tiff = await fromUrl(url, {}, signal)
  const full = await tiff.getImage(0)
  const level = Math.round(Math.log2(res / (109800 / full.getWidth())))
  const image = level > 0 ? await tiff.getImage(level) : full
  const k = 20 / res
  return image.readRasters({ window: grid.window20.map((v) => v * k), interleave, signal })
}

/** Растягивает канал 20 м на сетку grid (повтором пикселей). */
function sampler(band, grid) {
  const k = 20 / grid.res
  const cols = grid.width / k
  return (r, c) => band[Math.floor(r / k) * cols + Math.floor(c / k)]
}

/**
 * Считает индексы по каждому пикселю поля.
 * detail=false читает только NDVI с шагом 20 м (для графика).
 */
export async function analyzeScene(scene, ring, { detail = true, signal } = {}) {
  const res = detail ? 10 : 20
  const grid = makeGrid(scene, ring, res)
  const read = (band, r) => readWindow(scene.urls[band], grid, r, { signal }).then((x) => x[0])
  const [red, nir, scl, edge, nir08, swir] = await Promise.all([
    read('red', res),
    read('nir', res),
    read('scl', 20),
    ...(detail ? [read('rededge1', 20), read('nir08', 20), read('swir16', 20)] : []),
  ])

  const size = grid.width * grid.height
  const layers = { ndvi: new Float32Array(size).fill(NaN) }
  if (detail) {
    layers.ndmi = new Float32Array(size).fill(NaN)
    layers.ndre = new Float32Array(size).fill(NaN)
  }
  const sclAt = sampler(scl, grid)
  const at = detail && { edge: sampler(edge, grid), nir08: sampler(nir08, grid), swir: sampler(swir, grid) }
  const fix = (v) => Math.max(0, v - scene.offset)
  const seen = { ok: 0, cloud: 0, snow: 0, empty: 0 }

  for (let r = 0; r < grid.height; r++) {
    for (let c = 0; c < grid.width; c++) {
      const i = r * grid.width + c
      if (!grid.inside[i]) continue
      const kind = red[i] === 0 && nir[i] === 0 ? 'empty' : pixelKind(sclAt(r, c))
      seen[kind]++
      if (kind !== 'ok') continue
      layers.ndvi[i] = ndvi(fix(nir[i]), fix(red[i]))
      if (at) {
        const n = fix(at.nir08(r, c))
        layers.ndmi[i] = ndmi(n, fix(at.swir(r, c)))
        layers.ndre[i] = ndre(n, fix(at.edge(r, c)))
      }
    }
  }

  const total = seen.ok + seen.cloud + seen.snow + seen.empty
  const share = Object.fromEntries(Object.entries(seen).map(([k, n]) => [k, total ? n / total : 0]))
  return {
    scene,
    date: scene.date,
    grid,
    layers,
    share,
    stats: Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, stats(v)])),
  }
}

export const isUsable = (result) => result.share.ok >= 0.7

/** Быстрая проверка облаков и снега над полем: читает только маску SCL. */
async function fieldVisibility(scene, ring, signal) {
  const grid = makeGrid(scene, ring, 20)
  const [scl] = await readWindow(scene.urls.scl, grid, 20, { signal })
  const seen = { ok: 0, cloud: 0, snow: 0, empty: 0 }
  let total = 0
  grid.inside.forEach((inside, i) => {
    if (!inside) return
    seen[pixelKind(scl[i])]++
    total++
  })
  return Object.fromEntries(Object.entries(seen).map(([k, n]) => [k, total ? n / total : 0]))
}

/** Самый свежий снимок, на котором поле реально видно. */
export async function latestClear(scenes, ring, { signal, tries = 12 } = {}) {
  const skipped = { cloud: 0, snow: 0 }
  for (const scene of scenes.slice(0, tries)) {
    const share = await fieldVisibility(scene, ring, signal)
    if (isUsable({ share })) return { result: await analyzeScene(scene, ring, { signal }), skipped }
    skipped[share.snow > share.cloud ? 'snow' : 'cloud']++
  }
  return { result: null, skipped }
}

/** История NDVI: по одному ясному снимку на каждые полмесяца. */
export async function ndviHistory(scenes, ring, { signal, onPoint }) {
  const buckets = new Map()
  for (const s of scenes) {
    const key = s.date.slice(0, 7) + (Number(s.date.slice(8, 10)) > 15 ? 'b' : 'a')
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(s)
  }
  const queue = [...buckets.values()]
  let done = 0
  const worker = async () => {
    while (queue.length) {
      const candidates = queue.shift().sort((a, b) => a.cloud - b.cloud).slice(0, 2)
      let point = null
      for (const scene of candidates) {
        try {
          const r = await analyzeScene(scene, ring, { detail: false, signal })
          if (isUsable(r)) {
            point = { date: scene.date, value: r.stats.ndvi.mean, scene }
            break
          }
        } catch (error) {
          if (signal?.aborted) throw error
          console.warn('Снимок пропущен', scene.id, error)
        }
      }
      onPoint(point, ++done / buckets.size)
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker))
}

/** Цветное фото поля в естественных цветах. */
export async function readPhoto(scene, ring, { signal } = {}) {
  const grid = makeGrid(scene, ring, 10)
  const rgb = await readWindow(scene.urls.visual, grid, 10, { signal, interleave: true })
  return { grid, rgb }
}
