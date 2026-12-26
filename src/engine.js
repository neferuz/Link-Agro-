import { useCallback, useEffect, useState } from 'react'
import { drawLayer } from './lib/layers.js'
import { pixelLatLng } from './lib/overlay.js'
import { changeMask, findZones, scoreMap } from './lib/prospect.js'
import { analyzeScene, bestScene, brightSeason, readPhoto, readSurface, scanScene, searchScenes } from './services/satellite.js'

const DAY = 86400000
const cache = new Map()

/** Анализ участка. Повторный вызов отдаёт готовый результат. */
export function analyzeSite(site, scene) {
  const known = cache.get(site.id)
  if (known && (!scene || known.sceneId === scene.id)) return known.promise
  const entry = { sceneId: scene?.id }
  entry.promise = (async () => {
    const now = new Date()
    const scenes = known ? (await known.promise).scenes : await searchScenes(site.ring, { from: new Date(now - 396 * DAY), to: now })
    if (!scenes.length) throw new Error('Нет ясных снимков, целиком покрывающих участок. Попробуйте уменьшить его.')
    const chosen = scene ?? (await bestScene(scenes.filter((s) => brightSeason(s, site.ring[0][0])), site.ring)) ?? (await bestScene(scenes, site.ring)) ?? scenes[0]
    entry.sceneId = chosen.id
    return { scenes, analysis: await analyzeScene(chosen, site.ring) }
  })()
  cache.set(site.id, entry)
  entry.promise.catch(() => cache.get(site.id) === entry && cache.delete(site.id))
  return entry.promise
}

export function evaluate(site, analysis) {
  const score = scoreMap(analysis.layers, site.target, analysis.grid.width, site.weights)
  const zones = findZones(score, analysis.grid.width, site.threshold).map((z) => {
    const middle = z.pixels.reduce((s, i) => [s[0] + (i % analysis.grid.width), s[1] + Math.floor(i / analysis.grid.width)], [0, 0])
      .map((x) => x / z.pixels.length)
    // Центр вытянутой зоны может лежать вне её: берём ближайший пиксель зоны.
    const near = z.pixels.reduce((a, b) => {
      const d = (i) => ((i % analysis.grid.width) - middle[0]) ** 2 + (Math.floor(i / analysis.grid.width) - middle[1]) ** 2
      return d(b) < d(a) ? b : a
    })
    return { ...z, at: pixelLatLng(analysis.grid, near) }
  })
  return { score, zones }
}

export const summary = (analysis, zones) => ({
  date: analysis.date,
  exposed: analysis.share.exposed,
  zones: zones.length,
  zonesHa: zones.reduce((s, z) => s + z.area, 0),
  best: zones[0]?.mean ?? null,
})

const thumbs = new Map()
export function thumbnail(site, analysis, score) {
  const key = [site.id, site.target, JSON.stringify(site.weights), analysis.scene.id].join()
  if (!thumbs.has(key)) thumbs.set(key, drawLayer('score', { analysis, score, ring: site.ring, size: 96 })?.url)
  return thumbs.get(key)
}

export function useAnalysis(site) {
  const [state, setState] = useState({ status: 'loading' })
  const [run, setRun] = useState({ scene: null, n: 0 })
  useEffect(() => {
    let live = true
    setState((s) => ({ ...s, status: 'loading' }))
    analyzeSite(site, run.scene).then(
      (data) => live && setState({ status: 'ready', ...data }),
      (error) => {
        console.error(error)
        if (live) setState({ status: 'error', error: error.message })
      },
    )
    return () => {
      live = false
    }
    // Контур участка не меняется после создания.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site.id, run])
  const pick = useCallback((scene) => setRun((r) => ({ scene, n: r.n + 1 })), [])
  return { ...state, pick, retry: () => pick(null) }
}

/** Загрузка с состояниями; run = null означает «ещё рано». */
export function useLoad(run, deps) {
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    if (!run) return
    let live = true
    setState({ status: 'loading' })
    run().then(
      (data) => live && setState({ status: 'ready', data }),
      (error) => {
        console.error(error)
        if (live) setState({ status: 'error' })
      },
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

/** Ясный снимок того же сезона в другом году, на той же сетке. */
async function sameSeason(site, scene, year) {
  const middle = new Date(scene.date)
  middle.setUTCFullYear(year)
  const scenes = await searchScenes(site.ring, {
    from: new Date(middle - 30 * DAY), to: new Date(middle.getTime() + 30 * DAY), tile: scene.tile, maxCloud: 35,
  })
  // Чем ближе день года, тем меньше ложных изменений из-за высоты солнца и теней.
  const gap = (s) => Math.abs(Date.parse(s.date) - middle)
  const near = scenes.sort((a, b) => gap(a) - gap(b)).slice(0, 8)
  for (let i = 0; i < near.length; i += 4) {
    const scans = await Promise.all(near.slice(i, i + 4).map((s) => scanScene(s, site.ring)))
    const good = scans.find((s) => s.clear >= 0.9)
    if (good) return good.scene
  }
  return null
}

/** Динамика: сколько поверхности изменилось к каждому году от самого раннего снимка. */
export async function yearlyChange(site, scene, onStep) {
  const last = new Date(scene.date).getUTCFullYear()
  const years = Array.from({ length: last - 2016 }, (_, i) => 2017 + i)
  const surfaces = new Map()
  let done = 0
  const queue = [...years]
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      const year = queue.shift()
      const s = year === last ? scene : await sameSeason(site, scene, year)
      if (s) surfaces.set(year, { date: s.date, ...(await readSurface(s, site.ring)) })
      onStep(++done / years.length)
    }
  }))
  const found = years.filter((y) => surfaces.has(y))
  if (found.length < 2) return []
  const base = surfaces.get(found[0])
  return found.map((year) => {
    const { changed, seen } = changeMask(base.bands, surfaces.get(year).bands)
    return { year, date: surfaces.get(year).date, ha: changed * 0.04, share: seen ? changed / seen : 0 }
  })
}

/** Мониторинг: самый свежий ясный снимок против того же сезона год назад. */
export async function watchSite(site) {
  const now = new Date()
  const recent = (await searchScenes(site.ring, { from: new Date(now - 150 * DAY), to: now })).sort((a, b) => b.date.localeCompare(a.date))
  for (const scene of recent.slice(0, 8)) {
    if ((await scanScene(scene, site.ring)).clear < 0.9) continue
    const old = await sameSeason(site, scene, new Date(scene.date).getUTCFullYear() - 1)
    if (!old) continue
    const [a, b] = await Promise.all([readSurface(old, site.ring), readSurface(scene, site.ring)])
    const { changed, seen } = changeMask(a.bands, b.bands)
    return { checked: now.toISOString(), from: old.date, to: scene.date, ha: changed * 0.04, share: seen ? changed / seen : 0 }
  }
  return { checked: now.toISOString(), none: true }
}

/** Сравнение с прошлым годом того же сезона на той же сетке. */
export async function compareYear(site, analysis, year) {
  const scene = await sameSeason(site, analysis.scene, year)
  if (!scene) return null
  const [old, before, after] = await Promise.all([readSurface(scene, site.ring), readPhoto(scene, site.ring), readPhoto(analysis.scene, site.ring)])
  return { date: scene.date, before, after, ...changeMask(old.bands, analysis.bands) }
}
