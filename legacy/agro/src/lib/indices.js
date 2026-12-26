const ratio = (a, b) => (a + b > 0 ? (a - b) / (a + b) : NaN)

export const ndvi = (nir, red) => ratio(nir, red)
export const ndmi = (nir08, swir) => ratio(nir08, swir)
export const ndre = (nir08, redEdge) => ratio(nir08, redEdge)

// Классы Sentinel-2 SCL, по которым нельзя судить о растениях.
const CLOUD = new Set([1, 3, 8, 9, 10])
export const pixelKind = (scl) => {
  if (scl === 0) return 'empty'
  if (CLOUD.has(scl)) return 'cloud'
  return scl === 11 ? 'snow' : 'ok'
}

export function stats(values) {
  const v = Array.from(values).filter(Number.isFinite).sort((a, b) => a - b)
  if (!v.length) return null
  const mean = v.reduce((s, x) => s + x, 0) / v.length
  const std = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length)
  const q = (p) => v[Math.round((v.length - 1) * p)]
  return { mean, std, p10: q(0.1), p90: q(0.9), count: v.length }
}

export const LAYERS = {
  ndvi: {
    title: 'Растения',
    code: 'NDVI',
    hint: 'Сколько на поле живой зелени',
    min: 0,
    max: 0.9,
    low: 'голая земля',
    high: 'густая зелень',
    ramp: ['#8c5a3c', '#c98f4e', '#f0d264', '#a9cf52', '#4c9f3c', '#12602f'],
  },
  ndmi: {
    title: 'Влага',
    code: 'NDMI',
    hint: 'Сколько воды в листьях',
    min: -0.3,
    max: 0.5,
    low: 'сухо',
    high: 'влажно',
    ramp: ['#a4492b', '#df9a57', '#f2e3bd', '#8fc6d6', '#3885b8', '#123f7d'],
  },
  ndre: {
    title: 'Хлорофилл',
    code: 'NDRE',
    hint: 'Косвенный признак питания азотом',
    min: 0,
    max: 0.6,
    low: 'мало',
    high: 'много',
    ramp: ['#7a3b69', '#c0678a', '#f1c9a5', '#c3d86b', '#5da345', '#175c36'],
  },
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

export function colorFor(layer, value) {
  const { min, max, ramp } = LAYERS[layer]
  const t = Math.min(1, Math.max(0, (value - min) / (max - min))) * (ramp.length - 1)
  const i = Math.min(ramp.length - 2, Math.floor(t))
  const a = hex(ramp[i])
  const b = hex(ramp[i + 1])
  return a.map((x, k) => Math.round(x + (b[k] - x) * (t - i)))
}

/** Таблица из 256 готовых цветов: быстрее, чем считать каждый пиксель. */
export function palette(layer) {
  const { min, max } = LAYERS[layer]
  const table = Array.from({ length: 256 }, (_, i) => colorFor(layer, min + ((max - min) * i) / 255))
  return (v) => table[Math.max(0, Math.min(255, Math.round(((v - min) / (max - min)) * 255)))]
}

const LEVELS = {
  ndvi: [[0.2, 'Голая земля'], [0.4, 'Слабая зелень'], [0.6, 'Средняя зелень'], [Infinity, 'Густая зелень']],
  ndmi: [[0, 'Мало воды'], [0.2, 'Умеренно'], [Infinity, 'Воды достаточно']],
  ndre: [[0.2, 'Мало'], [0.4, 'Средне'], [Infinity, 'Много']],
}
export const levelOf = (layer, value) => LEVELS[layer].find(([to]) => value < to)[1]

export const NDVI_CLASSES = [
  { id: 'bare', label: 'Голая земля', to: 0.2, color: '#a8703f' },
  { id: 'weak', label: 'Слабая зелень', to: 0.4, color: '#edc94f' },
  { id: 'medium', label: 'Средняя', to: 0.6, color: '#9cc74c' },
  { id: 'dense', label: 'Густая', to: Infinity, color: '#2c8038' },
]

export const ndviClass = (v) => NDVI_CLASSES.find((c) => v < c.to)

/** Доля каждого класса среди видимых пикселей поля. */
export function zones(values) {
  const v = Array.from(values).filter(Number.isFinite)
  return NDVI_CLASSES.map((c) => ({
    ...c,
    share: v.length ? v.filter((x) => ndviClass(x) === c).length / v.length : 0,
  }))
}
