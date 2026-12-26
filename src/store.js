import { useCallback, useEffect, useState } from 'react'
import { areaHa } from './lib/geo.js'
import { INDICES, TARGETS } from './lib/prospect.js'

const KEY = 'karals_sites'
export const STATUSES = ['Новый', 'Анализ', 'Полевая проверка', 'Пробы', 'Закрыт']

export const box = (lat, lng, h, w) => [[lat + h, lng - w], [lat + h, lng + w], [lat - h, lng + w], [lat - h, lng - w]]
export function newSite(ring, name, extra = {}) {
  return {
    id: crypto.randomUUID(), name, ring, area: areaHa(ring), target: 'any', status: 'Новый', threshold: 1.5,
    tasks: [], samples: [], createdAt: new Date().toISOString(), ...extra,
  }
}
// Известные месторождения: на них видно, как работает анализ.
const examples = () => [
  newSite(box(40.815, 69.65, 0.035, 0.05), 'Кальмакыр', { target: 'cu', status: 'Анализ', demo: true }),
  newSite(box(41.5, 64.575, 0.04, 0.06), 'Мурунтау', { target: 'au', demo: true }),
]

const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180
const str = (v, d = '') => (typeof v === 'string' ? v.slice(0, 300) : typeof v === 'number' ? String(v) : d)

/** Проверяет участки из резервной копии; лишние и битые поля отбрасывает. */
export function readBackup(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : data?.sites
  if (!Array.isArray(list)) throw new Error('Это не резервная копия Karals')
  const now = new Date().toISOString()
  const when = (v) => (Number.isNaN(Date.parse(v)) ? now : v)
  return list.filter((s) => s && typeof s.id === 'string' && Array.isArray(s.ring) && s.ring.length >= 3 && s.ring.every(point)).map((s) => newSite(s.ring, str(s.name, 'Без названия'), {
    id: s.id,
    target: Object.hasOwn(TARGETS, s.target) ? s.target : 'any',
    status: STATUSES.includes(s.status) ? s.status : 'Новый',
    threshold: s.threshold >= 1 && s.threshold <= 2.5 ? s.threshold : 1.5,
    ...(s.weights && Object.keys(INDICES).every((k) => s.weights[k] >= 0 && s.weights[k] <= 3) ? { weights: Object.fromEntries(Object.keys(INDICES).map((k) => [k, s.weights[k]])) } : {}),
    createdAt: when(s.createdAt),
    tasks: (Array.isArray(s.tasks) ? s.tasks : []).filter((t) => t && t.text).map((t) => ({ id: str(t.id) || crypto.randomUUID(), text: str(t.text), done: t.done === true, createdAt: when(t.createdAt) })),
    samples: (Array.isArray(s.samples) ? s.samples : []).filter((p) => p && point(p.at)).map((p) => ({ id: str(p.id) || crypto.randomUUID(), at: p.at, code: str(p.code), element: str(p.element), value: str(p.value), unit: str(p.unit, '%'), createdAt: when(p.createdAt) })),
    estimates: (Array.isArray(s.estimates) ? s.estimates : []).filter((e) => e && ['area', 'thickness', 'density', 'grade', 'recovery'].every((k) => Number.isFinite(e[k]))).map((e) => ({
      id: str(e.id) || crypto.randomUUID(), metal: str(e.metal), unit: e.unit === '%' ? '%' : 'г/т', area: e.area, thickness: e.thickness, density: e.density, grade: e.grade, recovery: e.recovery, price: Number.isFinite(e.price) ? e.price : 0, createdAt: when(e.createdAt) })),
  }))
}

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY))
    if (Array.isArray(v)) return v
  } catch (error) {
    console.warn('Не удалось прочитать участки', error)
  }
  return examples()
}

export function useSites() {
  const [sites, setSites] = useState(load)
  const [saved, setSaved] = useState(true)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(sites))
      setSaved(true)
    } catch (error) {
      console.error(error)
      setSaved(false)
    }
  }, [sites])
  // Другая вкладка изменила данные: подхватываем, чтобы не затереть их.
  useEffect(() => {
    const on = (e) => e.key === KEY && e.newValue && setSites((now) => (JSON.stringify(now) === e.newValue ? now : JSON.parse(e.newValue)))
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])
  const update = useCallback((id, patch) => {
    setSites((list) => list.map((s) => (s.id === id ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)))
  }, [])
  const add = useCallback((site) => setSites((list) => [site, ...list]), [])
  const remove = useCallback((id) => setSites((list) => list.filter((s) => s.id !== id)), [])
  /** Добавляет только новые участки: существующие не перезаписываются. */
  const restore = useCallback((list) => setSites((now) => [...now, ...list.filter((s) => !now.some((x) => x.id === s.id))]), [])
  return { sites, saved, update, add, remove, restore }
}
