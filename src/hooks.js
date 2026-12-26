import { useCallback, useEffect, useRef, useState } from 'react'
import { centroid } from './lib/geo.js'
import { analyzeScene, isUsable, latestClear, ndviHistory, searchScenes } from './services/satellite.js'
import { fetchSoil } from './services/soil.js'
import { fetchWeather } from './services/weather.js'

const DAY = 86400000
const IDLE = { status: 'idle', data: null }
const LOADING = { status: 'loading', data: null }

/** Весь анализ поля. Каждый источник грузится сам и не ломает остальные. */
export function useFieldAnalysis(field) {
  const [image, setImage] = useState(IDLE)
  const [latest, setLatest] = useState(null)
  const [history, setHistory] = useState({ status: 'idle', points: [], progress: 0 })
  const [soil, setSoil] = useState(IDLE)
  const [weather, setWeather] = useState(IDLE)
  const [attempt, setAttempt] = useState(0)
  const pick = useRef(null)
  const ring = field?.ring

  useEffect(() => {
    if (!ring) return
    const abort = new AbortController()
    const { signal } = abort
    const live = (set) => (v) => !signal.aborted && set(v)
    const now = new Date()
    const load = (set, promise) => {
      set(LOADING)
      promise.then(
        (data) => live(set)({ status: data ? 'ready' : 'empty', data }),
        (error) => {
          if (!signal.aborted) console.error(error)
          live(set)({ status: 'error', data: null })
        },
      )
    }

    load(setSoil, fetchSoil(centroid(ring), signal))
    load(setWeather, fetchWeather(centroid(ring), signal))

    setImage(LOADING)
    setLatest(null)
    const pickAtStart = pick.current
    const recent = searchScenes(ring, { from: new Date(now - 75 * DAY), to: now, signal })
    const imageDone = recent
      .then((scenes) => latestClear(scenes, ring, { signal }))
      .then(({ result, skipped }) => {
        live(setLatest)(result)
        if (pick.current !== pickAtStart) return
        live(setImage)({ status: result ? 'ready' : 'empty', data: result, skipped })
      })
      .catch((error) => {
        if (signal.aborted || pick.current !== pickAtStart) return
        console.error(error)
        setImage({ status: 'error', data: null })
      })

    setHistory({ status: 'loading', points: [], progress: 0 })
    const year = searchScenes(ring, { from: new Date(now - 396 * DAY), to: now, maxCloud: 50, signal })
    // История ждёт главный снимок, чтобы не отнимать у него канал.
    Promise.all([year, imageDone])
      .then(([scenes]) =>
        ndviHistory(scenes, ring, {
          signal,
          onPoint: (point, progress) =>
            live(setHistory)((h) => ({ ...h, progress, points: point ? [...h.points, point] : h.points })),
        }),
      )
      .then(() => live(setHistory)((h) => ({ ...h, status: 'ready' })))
      .catch((error) => {
        if (signal.aborted) return
        console.error(error)
        setHistory((h) => ({ ...h, status: 'error' }))
      })

    return () => {
      abort.abort()
      pick.current?.abort()
      pick.current = null
    }
  }, [ring, attempt])

  /** Показать на карте снимок за выбранную на графике дату. */
  const showScene = useCallback(
    (scene) => {
      pick.current?.abort()
      const abort = new AbortController()
      pick.current = abort
      setImage((prev) => ({ ...prev, status: 'loading' }))
      analyzeScene(scene, ring, { signal: abort.signal }).then(
        (data) => !abort.signal.aborted && setImage({ status: isUsable(data) ? 'ready' : 'empty', data }),
        (error) => {
          if (abort.signal.aborted) return
          console.error(error)
          setImage({ status: 'error', data: null })
        },
      )
    },
    [ring],
  )

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { image, latest, history, soil, weather, showScene, retry }
}
