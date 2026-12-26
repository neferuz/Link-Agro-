import { useRef, useState } from 'react'
import { Check, FileUp, LocateFixed, Search, Undo2 } from 'lucide-react'
import GeoMap from '../components/GeoMap.jsx'
import { Panel } from '../components/ui.jsx'
import { parseGeoJson, parseKml } from '../lib/files.js'
import { num } from '../lib/format.js'
import { areaHa, bounds, selfIntersects } from '../lib/geo.js'
import { TARGETS } from '../lib/prospect.js'
import { newSite } from '../store.js'

const MIN = 20
const MAX = 20000
function check(ring) {
  if (ring.length < 3) return 'Поставьте хотя бы 3 точки'
  if (selfIntersects(ring)) return 'Линии пересекаются, уберите последнюю точку'
  const a = areaHa(ring)
  if (a < MIN) return `Нужно не меньше ${MIN} га`
  const [s, w, n, e] = bounds(ring)
  if (a > MAX || Math.max(n - s, (e - w) * Math.cos((n * Math.PI) / 180)) * 111 > 20) return `Не больше ${num(MAX, 0)} га и 20 км в длину`
  return null
}

export default function NewSite({ sites, add, go }) {
  const [ring, setRing] = useState([])
  const [name, setName] = useState(`Участок ${sites.length + 1}`)
  const [target, setTarget] = useState('any')
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [view, setView] = useState(null)
  const problem = check(ring)
  const create = () => {
    if (check(ring)) return
    const site = newSite(ring, name.trim() || 'Без названия', { target })
    add(site)
    go(`site/${site.id}`)
  }
  const file = useRef(null)
  const load = async (e) => {
    const [f] = e.target.files
    e.target.value = ''
    if (!f) return
    if (f.size > 5e6) return setMessage('Файл больше 5 МБ')
    try {
      const text = await f.text()
      const found = /\.kml$/i.test(f.name) ? parseKml(text) : parseGeoJson(text)
      if (!found.length) return setMessage('В файле нет контуров')
      if (found.length === 1) {
        setRing(found[0].ring)
        setView({ ring: found[0].ring })
        if (found[0].name) setName(found[0].name.slice(0, 60))
        return setMessage('')
      }
      const good = found.filter((x) => !check(x.ring)).slice(0, 50)
      good.forEach((x, i) => add(newSite(x.ring, x.name.slice(0, 60) || `Контур ${i + 1}`, { target })))
      if (good.length) go('sites')
      else setMessage('Контуры не подходят по размеру или форме')
    } catch (error) {
      console.error(error)
      setMessage('Не удалось прочитать файл. Подходят GeoJSON и KML')
    }
  }
  const find = async (event) => {
    event.preventDefault()
    setMessage('')
    const m = query.trim().match(/^(-?\d{1,2}(?:\.\d+)?)[\s,;]+(-?\d{1,3}(?:\.\d+)?)$/)
    if (m && Math.abs(m[1]) <= 80 && Math.abs(m[2]) <= 180) return setView({ center: [Number(m[1]), Number(m[2])], zoom: 13 })
    if (!query.trim()) return
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', 'accept-language': 'ru' })}`)
      if (!res.ok) throw new Error(`Nominatim: ${res.status}`)
      const [p] = await res.json()
      if (p) setView({ center: [Number(p.lat), Number(p.lon)], zoom: 13 })
      else setMessage('Место не найдено')
    } catch (error) {
      console.error(error)
      setMessage('Поиск не отвечает. Введите координаты')
    }
  }
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => setView({ center: [p.coords.latitude, p.coords.longitude], zoom: 14 }), () => setMessage('Нет доступа к геолокации'))
  return (
    <>
      <header className="bar"><h1>Новый участок</h1></header>
      <div className="cols">
        <Panel title="Отметьте углы участка на карте" className="w9 flush"><div className="mapbox mapbox--tall"><GeoMap draft={ring} view={view} onPoint={(p) => setRing((r) => [...r, p])} onClose={create} /></div></Panel>
        <Panel title="Параметры" className="w3">
          <div className="form">
            <form onSubmit={find}><label htmlFor="q">Найти место</label><div className="row"><input id="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Город или координаты" /><button className="btn btn--sq" aria-label="Найти"><Search size={15} /></button><button type="button" className="btn btn--sq" onClick={locate} aria-label="Моё место"><LocateFixed size={15} /></button></div>{message && <p className="warn" role="alert">{message}</p>}</form>
            <input ref={file} type="file" accept=".geojson,.json,.kml" hidden onChange={load} /><button className="btn" onClick={() => file.current.click()}><FileUp size={15} />Загрузить GeoJSON или KML</button>
            <label>Название<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
            <label>Что ищем<select value={target} onChange={(e) => setTarget(e.target.value)}>{Object.entries(TARGETS).filter(([k]) => k !== 'own').map(([k, t]) => <option key={k} value={k}>{t.title}</option>)}</select></label>
            <p className="big">{num(areaHa(ring), 0)} <small>га</small></p>
            <p className="muted" aria-live="polite">{problem ?? 'Контур готов'}</p>
            <button className="btn btn--main" onClick={create} disabled={Boolean(problem)}><Check size={15} />Создать и посчитать</button>
            <button className="btn" onClick={() => setRing((r) => r.slice(0, -1))} disabled={!ring.length}><Undo2 size={15} />Убрать точку</button>
            <p className="muted">Лучше всего анализ работает там, где породы открыты: горы, пустыни, карьеры. Под лесом и посевами спутник пород не видит.</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
