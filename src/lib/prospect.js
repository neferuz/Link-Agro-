// Поиск аномалий: чистые функции без сети и браузера.

/** Отношения каналов Sentinel-2, принятые в геологическом дешифрировании. */
export const INDICES = {
  iron: {
    title: 'Оксиды железа', formula: 'B4 / B2',
    about: 'Гематит, гётит и ярозит: бурые и красные поверхности, зоны окисления.',
    calc: (p) => p.red / p.blue,
  },
  clay: {
    title: 'Глины и гидроксилы', formula: 'B11 / B12',
    about: 'Каолинит, алунит, серицит: возможные гидротермальные изменения.',
    calc: (p) => p.swir16 / p.swir22,
  },
  ferrous: {
    title: 'Двухвалентное железо', formula: 'B12 / B8A + B3 / B4',
    about: 'Хлорит, эпидот, амфиболы: тёмные и зеленоватые породы.',
    calc: (p) => p.swir22 / p.nir + p.green / p.red,
  },
  gossan: {
    title: 'Железные шляпы', formula: 'B11 / B4',
    about: 'Окисленные верхушки сульфидных тел на поверхности.',
    calc: (p) => p.swir16 / p.red,
  },
}

/** Какие индексы важны для цели поиска. */
export const TARGETS = {
  cu: { title: 'Медь и молибден', use: ['iron', 'clay'] },
  au: { title: 'Золото и серебро', use: ['iron', 'clay', 'gossan'] },
  pb: { title: 'Свинец и цинк', use: ['gossan', 'iron'] },
  fe: { title: 'Железо', use: ['iron', 'ferrous'] },
  clay: { title: 'Глины и каолин', use: ['clay'] },
  any: { title: 'Общий поиск', use: ['iron', 'clay', 'ferrous', 'gossan'] },
  own: { title: 'Своя модель', use: ['iron', 'clay', 'ferrous', 'gossan'] },
}

export const DEFAULT_WEIGHTS = { iron: 1, clay: 1, ferrous: 0, gossan: 1 }
/** Индексы цели с весами; у «Своей модели» веса задаёт пользователь. */
export function weightsOf(target, weights = DEFAULT_WEIGHTS) {
  const list = TARGETS[target].use.map((k) => [k, target === 'own' ? weights[k] : 1]).filter(([, w]) => w > 0)
  return list.length ? list : [['iron', 1]]
}

export function quantiles(values, ps) {
  const v = Float32Array.from(values.filter(Number.isFinite)).sort()
  return v.length ? ps.map((p) => v[Math.round((v.length - 1) * p)]) : null
}

/** Устойчивые центр и разброс: медиана и MAD, выбросы их не сдвигают. */
export function robust(values) {
  const q = quantiles(values, [0.5])
  if (!q) return null
  const mid = q[0]
  const [mad] = quantiles(values.map((x) => Math.abs(x - mid)), [0.5])
  return { mid, scale: Math.max(mad * 1.4826, 1e-6) }
}

/**
 * Оценка: насколько пиксель выделяется на фоне ЭТОГО участка.
 * Среднее отклонений нужных индексов, сглаженное окном 3×3.
 */
export function scoreMap(layers, target, width, weights) {
  const model = weightsOf(target, weights)
  const names = model.map(([k]) => k)
  const total = model.reduce((s, [, w]) => s + w, 0)
  const n = layers[names[0]].length
  const raw = new Float32Array(n)
  const stats = names.map((k) => robust(layers[k]))
  if (stats.some((s) => !s)) return new Float32Array(n).fill(NaN)
  for (let i = 0; i < n; i++) {
    let sum = 0
    names.forEach((k, j) => {
      sum += model[j][1] * Math.max(-2, Math.min(6, (layers[k][i] - stats[j].mid) / stats[j].scale))
    })
    raw[i] = sum / total
  }
  const out = new Float32Array(n).fill(NaN)
  const height = n / width
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const i = r * width + c
      if (!Number.isFinite(raw[i])) continue
      let sum = 0
      let count = 0
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr
          const cc = c + dc
          if (rr < 0 || cc < 0 || rr >= height || cc >= width) continue
          const x = raw[rr * width + cc]
          if (Number.isFinite(x)) {
            sum += x
            count++
          }
        }
      }
      out[i] = sum / count
    }
  }
  return out
}

/** Связные пятна, где оценка не ниже порога. Крупные и яркие идут первыми. */
export function findZones(score, width, threshold, { minPixels = 12, pixelHa = 0.04 } = {}) {
  const labels = new Int32Array(score.length)
  const height = score.length / width
  const zones = []
  let next = 0
  for (let start = 0; start < score.length; start++) {
    if (labels[start] || !(score[start] >= threshold)) continue
    const label = ++next
    const pixels = [start]
    labels[start] = label
    for (let k = 0; k < pixels.length; k++) {
      const r = Math.floor(pixels[k] / width)
      const c = pixels[k] % width
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr
          const cc = c + dc
          if (rr < 0 || cc < 0 || rr >= height || cc >= width) continue
          const j = rr * width + cc
          if (!labels[j] && score[j] >= threshold) {
            labels[j] = label
            pixels.push(j)
          }
        }
      }
    }
    if (pixels.length < minPixels) continue
    const mean = pixels.reduce((s, i) => s + score[i], 0) / pixels.length
    const peak = pixels.reduce((a, b) => (score[b] > score[a] ? b : a))
    zones.push({ pixels, mean, max: score[peak], peak, area: pixels.length * pixelHa })
  }
  return zones.sort((a, b) => b.mean * Math.sqrt(b.area) - a.mean * Math.sqrt(a.area)).map((z, i) => ({ ...z, id: i + 1 }))
}

export const strength = (score) => (score >= 2.2 ? 'Сильная' : score >= 1.7 ? 'Заметная' : 'Слабая')

/** Маска изменений между двумя снимками; общий сдвиг яркости вычитается. */
export function changeMask(before, after, limit = 0.06) {
  const names = ['red', 'nir', 'swir16']
  const n = after.red.length
  const shift = names.map((b) => quantiles(after[b].map((v, i) => v - before[b][i]), [0.5])?.[0] ?? 0)
  const mask = new Float32Array(n).fill(NaN)
  let changed = 0
  let seen = 0
  for (let i = 0; i < n; i++) {
    let sum = 0
    names.forEach((b, k) => {
      sum += (after[b][i] - before[b][i] - shift[k]) ** 2
    })
    if (!Number.isFinite(sum)) continue
    seen++
    if (Math.sqrt(sum / names.length) >= limit) {
      mask[i] = 1
      changed++
    }
  }
  return { mask, changed, seen }
}

export function histogram(values, bins = 48) {
  const range = quantiles(values, [0.005, 0.995])
  if (!range || range[1] <= range[0]) return null
  const [min, max] = range
  const counts = new Array(bins).fill(0)
  for (const v of values) {
    if (v >= min && v <= max) counts[Math.min(bins - 1, Math.floor(((v - min) / (max - min)) * bins))]++
  }
  return { min, max, counts }
}
