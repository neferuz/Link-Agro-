import { fromUrl } from 'geotiff'
import { bounds, pointInRing, utmProjection } from '../lib/geo.js'
import { INDICES } from '../lib/prospect.js'

// Sentinel-2 L2A из открытого каталога Earth Search. Ключи не нужны.
const STAC_URL = 'https://earth-search.aws.element84.com/v1/search'
const RES = 20
const BANDS = { blue: 'blue', green: 'green', red: 'red', nir: 'nir08', swir16: 'swir16', swir22: 'swir22' }
const ASSETS = [...Object.values(BANDS), 'scl', 'visual']
const FIELDS = [
  'id', 'properties.datetime', 'properties.eo:cloud_cover', 'properties.proj:epsg', 'properties.proj:code',
  'properties.s2:processing_baseline', 'properties.earthsearch:boa_offset_applied',
  'assets.red.proj:transform', 'assets.red.proj:shape', ...ASSETS.map((b) => `assets.${b}.href`),
]

const project = (ring, epsg) => {
  const p = utmProjection(epsg)
  return ring.map(([lat, lng]) => p.forward([lng, lat]))
}

/**
 * С baseline 04.00 к яркости добавлен сдвиг 1000. Каталог его вычитает, но не вычел у снимков
 * до марта 2022. Позже флаг false встречается и на исправленных снимках (янв.–март 2025), верить ему нельзя.
 */
export const boaOffset = (p) =>
  Number(p['s2:processing_baseline']) >= 4 && !p['earthsearch:boa_offset_applied'] && p.datetime < '2022-03-01' ? 1000 : 0

function toScene(feature, ring) {
  const p = feature.properties
  const epsg = p['proj:epsg'] ?? Number(String(p['proj:code'] ?? '').split(':')[1])
  const red = feature.assets.red
  if (!epsg || !red?.['proj:transform']) return null
  const [, , originX, , , originY] = red['proj:transform']
  const size = red['proj:shape'][0] * 10
  const [x0, y0, x1, y1] = bounds(project(ring, epsg))
  if (x0 < originX + 40 || x1 > originX + size - 40 || y1 > originY - 40 || y0 < originY - size + 40) return null
  return {
    id: feature.id,
    date: p.datetime,
    cloud: p['eo:cloud_cover'],
    epsg,
    originX,
    originY,
    tile: `${epsg}:${originX}:${originY}`,
    offset: boaOffset(p),
    urls: Object.fromEntries(ASSETS.map((b) => [b, feature.assets[b]?.href])),
  }
}

/** Снимки, целиком покрывающие участок: самые ясные первыми. */
export async function searchScenes(ring, { from, to, maxCloud = 25, tile, signal }) {
  const res = await fetch(STAC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      collections: ['sentinel-2-l2a'],
      intersects: { type: 'Polygon', coordinates: [[...ring, ring[0]].map(([lat, lng]) => [lng, lat])] },
      datetime: `${from.toISOString()}/${to.toISOString()}`,
      query: { 'eo:cloud_cover': { lt: maxCloud } },
      sortby: [{ field: 'properties.eo:cloud_cover', direction: 'asc' }],
      fields: { include: FIELDS, exclude: ['links', 'geometry'] },
      limit: 100,
    }),
  })
  if (!res.ok) throw new Error(`Каталог снимков не отвечает (${res.status})`)
  const scenes = (await res.json()).features.map((f) => toScene(f, ring)).filter((s) => s && (!tile || s.tile === tile))
  const days = new Set()
  return scenes.filter((s) => {
    const day = s.date.slice(0, 10)
    return days.has(day) ? false : days.add(day)
  })
}

/** Сетка пикселей 20 м вокруг участка. */
export function makeGrid(scene, ring) {
  const utm = project(ring, scene.epsg)
  const [x0, y0, x1, y1] = bounds(utm)
  const col = Math.floor((x0 - scene.originX) / RES)
  const row = Math.floor((scene.originY - y1) / RES)
  const width = Math.ceil((x1 - scene.originX) / RES) - col
  const height = Math.ceil((scene.originY - y0) / RES) - row
  const grid = {
    epsg: scene.epsg, res: RES, width, height,
    x: scene.originX + col * RES,
    y: scene.originY - row * RES,
    window: [col, row, col + width, row + height],
    inside: new Uint8Array(width * height),
  }
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (pointInRing(grid.x + (c + 0.5) * RES, grid.y - (r + 0.5) * RES, utm)) grid.inside[r * width + c] = 1
    }
  }
  return grid
}

async function readWindow(url, grid, { signal, res = RES, interleave = false } = {}) {
  const tiff = await fromUrl(url, {}, signal)
  const full = await tiff.getImage(0)
  const level = Math.round(Math.log2(res / (109800 / full.getWidth())))
  const image = level > 0 ? await tiff.getImage(level) : full
  const k = RES / res
  return image.readRasters({ window: grid.window.map((v) => v * k), interleave, signal })
}

const HIDDEN = new Set([0, 1, 3, 8, 9, 10, 11]) // пусто, брак, тени, облака, снег

/** Быстрая проверка снимка по маске SCL: что видно и сколько открытого грунта. */
export async function scanScene(scene, ring, signal) {
  const grid = makeGrid(scene, ring)
  const [scl] = await readWindow(scene.urls.scl, grid, { signal })
  let total = 0
  let clear = 0
  let bare = 0
  grid.inside.forEach((inside, i) => {
    if (!inside) return
    total++
    if (!HIDDEN.has(scl[i])) clear++
    if (scl[i] === 5) bare++
  })
  return { scene, clear: total ? clear / total : 0, bare: total ? bare / total : 0 }
}

/** Высокое солнце, короткие тени: апрель–сентябрь на севере, октябрь–март на юге. */
export function brightSeason(scene, lat) {
  const month = Number(scene.date.slice(5, 7))
  return (month >= 4 && month <= 9) === lat >= 0
}

/** Лучший снимок для геологии: ясный и с максимумом открытого грунта. */
export async function bestScene(scenes, ring, { signal, tries = 8, need = 0.9 } = {}) {
  const scans = await Promise.all(scenes.slice(0, tries).map((s) => scanScene(s, ring, signal)))
  const good = scans.filter((s) => s.clear >= need)
  return good.sort((a, b) => b.bare + b.clear - a.bare - a.clear)[0]?.scene ?? null
}

/** Читает каналы и считает индексы на открытых породах участка. */
export async function analyzeScene(scene, ring, { signal } = {}) {
  const grid = makeGrid(scene, ring)
  const names = Object.keys(BANDS)
  const [scl, ...raw] = await Promise.all(
    [scene.urls.scl, ...names.map((n) => scene.urls[BANDS[n]])].map((url) => readWindow(url, grid, { signal }).then((x) => x[0])),
  )
  const size = grid.width * grid.height
  const empty = () => new Float32Array(size).fill(NaN)
  const bands = Object.fromEntries(names.map((n) => [n, empty()]))
  const layers = Object.fromEntries(Object.keys(INDICES).map((n) => [n, empty()]))
  const count = { total: 0, hidden: 0, green: 0, water: 0, exposed: 0 }
  const p = {}

  for (let i = 0; i < size; i++) {
    if (!grid.inside[i]) continue
    count.total++
    // В глубокой тени отношения каналов случайны и дают ложные аномалии.
    const dark = (raw[3][i] - scene.offset) < 800 && (raw[4][i] - scene.offset) < 1200
    if (HIDDEN.has(scl[i]) || raw.some((b) => b[i] === 0) || (dark && scl[i] !== 6)) {
      count.hidden++
      continue
    }
    names.forEach((n, k) => {
      p[n] = Math.max(0.0005, (raw[k][i] - scene.offset) / 10000)
      bands[n][i] = p[n]
    })
    if (scl[i] === 6 || (p.green > p.swir16 && p.swir16 < 0.1)) count.water++
    else if ((p.nir - p.red) / (p.nir + p.red) >= 0.25) count.green++
    else {
      count.exposed++
      for (const [name, index] of Object.entries(INDICES)) layers[name][i] = index.calc(p)
    }
  }
  const share = Object.fromEntries(Object.entries(count).map(([k, n]) => [k, count.total ? n / count.total : 0]))
  return { scene, date: scene.date, grid, bands, layers, share, pixels: count.total }
}

/** Только каналы, нужные для поиска изменений: вдвое меньше загрузки. */
export async function readSurface(scene, ring, { signal } = {}) {
  const grid = makeGrid(scene, ring)
  const names = ['red', 'nir', 'swir16']
  const [scl, ...raw] = await Promise.all(
    [scene.urls.scl, ...names.map((n) => scene.urls[BANDS[n]])].map((url) => readWindow(url, grid, { signal }).then((x) => x[0])),
  )
  const bands = Object.fromEntries(names.map((n) => [n, new Float32Array(scl.length).fill(NaN)]))
  for (let i = 0; i < scl.length; i++) {
    if (!grid.inside[i] || HIDDEN.has(scl[i]) || raw.some((b) => b[i] === 0)) continue
    names.forEach((n, k) => {
      bands[n][i] = (raw[k][i] - scene.offset) / 10000
    })
  }
  return { grid, bands }
}

/** Фото участка 10 м на пиксель. */
export async function readPhoto(scene, ring, { signal } = {}) {
  const grid = makeGrid(scene, ring)
  const rgb = await readWindow(scene.urls.visual, grid, { signal, res: 10, interleave: true })
  const width = grid.width * 2
  const inside = new Uint8Array(width * grid.height * 2)
  for (let i = 0; i < inside.length; i++) {
    inside[i] = grid.inside[Math.floor(i / width / 2) * grid.width + Math.floor((i % width) / 2)]
  }
  return { grid: { ...grid, res: 10, width, height: grid.height * 2, inside }, rgb }
}
