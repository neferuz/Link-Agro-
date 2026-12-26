import { INDICES, quantiles } from './prospect.js'
import { renderOverlay } from './overlay.js'

export const RAMPS = {
  score: ['#dfe5e8', '#f2e3b3', '#f0b04f', '#d8602a', '#8c1d18'],
  iron: ['#f6efdf', '#efc48a', '#d9803f', '#a83c1e', '#5f1410'],
  clay: ['#f1f0f7', '#c9c3e6', '#9385cc', '#5f48a8', '#331a70'],
  ferrous: ['#f0f4e8', '#bfd9a8', '#79b27d', '#2f8069', '#0e4a4d'],
  gossan: ['#f7f2e6', '#e6d08d', '#c49d3c', '#8a6420', '#4b3110'],
  relief: ['#3f7f5f', '#a9c487', '#ead9a0', '#b98a5c', '#f4f1ee'],
}

export const LAYER_LIST = [
  { id: 'score', title: 'Перспективность', formula: 'сводная оценка', about: 'Где признаки выбранной цели выделяются на фоне участка.' },
  ...Object.entries(INDICES).map(([id, x]) => ({ id, ...x })),
  { id: 'swir', title: 'Геология в SWIR', formula: 'B12, B8A, B4', about: 'Ложные цвета: разные породы получают разные оттенки.' },
  { id: 'relief', title: 'Рельеф', formula: 'высота и тени', about: 'Склоны, уступы карьеров, линейные структуры.' },
  { id: 'photo', title: 'Фото', formula: 'B4, B3, B2', about: 'Участок в естественных цветах в день съёмки.' },
]

export const css = (id) => `linear-gradient(90deg, ${RAMPS[id].join(',')})`
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

export function ramp(id, min, max) {
  const stops = RAMPS[id].map(hex)
  const table = Array.from({ length: 256 }, (_, i) => {
    const t = (i / 255) * (stops.length - 1)
    const k = Math.min(stops.length - 2, Math.floor(t))
    return stops[k].map((a, n) => Math.round(a + (stops[k + 1][n] - a) * (t - k)))
  })
  return (v) => table[Math.max(0, Math.min(255, Math.round(((v - min) / (max - min || 1)) * 255)))]
}

export function layerRange(id, values) {
  if (id === 'score') return [-0.5, 2.5]
  return quantiles(values, [0.02, 0.98]) ?? [0, 1]
}

export function drawLayer(id, { analysis, score, relief, photo, ring, size, range }) {
  const { grid, bands, layers } = analysis
  if (id === 'photo') {
    if (!photo) return null
    return renderOverlay(photo.grid, ring, {
      size, channels: [0, 1, 2].map((k) => (i) => photo.rgb[i * 3 + k]), valid: (i) => photo.grid.inside[i] === 1, toRgb: (v) => v,
    })
  }
  if (id === 'swir') {
    const parts = [bands.swir22, bands.nir, bands.red]
    const limits = parts.map((b) => quantiles(b, [0.02, 0.98]) ?? [0, 1])
    return renderOverlay(grid, ring, {
      size, channels: parts.map((b) => (i) => b[i]), valid: (i) => Number.isFinite(bands.red[i]),
      toRgb: (v) => v.map((x, k) => Math.max(0, Math.min(255, ((x - limits[k][0]) / (limits[k][1] - limits[k][0])) * 255))),
    })
  }
  if (id === 'relief') {
    if (!relief) return null
    const color = ramp('relief', relief.min, relief.max)
    return renderOverlay(grid, ring, {
      size, channels: [(i) => relief.height[i], (i) => relief.shade[i]], valid: (i) => Number.isFinite(relief.height[i]),
      toRgb: ([h, s]) => color(h).map((x) => Math.min(255, x * s)),
    })
  }
  const values = id === 'score' ? score : layers[id]
  const color = ramp(id, ...(range ?? layerRange(id, values)))
  return renderOverlay(grid, ring, { size, channels: [(i) => values[i]], valid: (i) => Number.isFinite(values[i]), toRgb: ([v]) => color(v) })
}

export function drawMask(grid, ring, on, rgb, size) {
  return renderOverlay(grid, ring, {
    size, channels: [(i) => (on(i) ? 1 : 0)], valid: (i) => grid.inside[i] === 1, toRgb: ([v]) => (v >= 0.5 ? rgb : null),
  })
}
