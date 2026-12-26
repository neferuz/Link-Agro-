import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, LayoutGrid, LocateFixed, Pencil, Plus, Search, Sprout, Trash2, Undo2, X } from 'lucide-react'
import { Card, Condition, Failed, FieldShape, IndexTile, Moisture, Skeleton, Soil, Tips, WaterTile, Weather } from './components/Cards.jsx'
import FieldMap from './components/FieldMap.jsx'
import NdviChart from './components/NdviChart.jsx'
import { useFieldAnalysis } from './hooks.js'
import { advise } from './lib/advice.js'
import { formatDate, formatIndex, formatNumber } from './lib/format.js'
import { areaHa, bounds, selfIntersects } from './lib/geo.js'
import { LAYERS, ndviClass, palette } from './lib/indices.js'
import { renderOverlay } from './lib/overlay.js'
import { loadFields, saveFields } from './services/fields.js'
import { readPhoto } from './services/satellite.js'

const DAY = 86400000
const MIN_HA = 0.3
const MAX_HA = 3000
const EXAMPLE = [
  [40.85278, 69.00279], [40.8529, 69.00616], [40.85103, 69.0067], [40.84971, 69.00525],
  [40.84953, 69.00311], [40.85083, 69.0035], [40.85181, 69.00321],
]

function draftProblem(ring) {
  if (ring.length < 3) return 'Поставьте хотя бы 3 точки'
  if (selfIntersects(ring)) return 'Линии пересекаются. Уберите последнюю точку'
  const area = areaHa(ring)
  if (area < MIN_HA) return `Слишком маленький участок: нужно от ${formatNumber(MIN_HA)} га`
  const [s, w, n, e] = bounds(ring)
  const tooLong = Math.max(n - s, (e - w) * Math.cos((n * Math.PI) / 180)) * 111 > 12
  if (area > MAX_HA || tooLong) return `Слишком большой участок: до ${formatNumber(MAX_HA, 0)} га и 12 км в длину`
  return null
}

const colorOf = (field) => (field.last ? ndviClass(field.last.ndvi).color : '#8fa397')

/** Сравнение с тем же временем год назад, если такой снимок есть. */
function yearAgo(points, date, value) {
  if (!date || value == null) return null
  const target = Date.parse(date) - 365 * DAY
  const near = points.filter((p) => Math.abs(Date.parse(p.date) - target) <= 21 * DAY)
  if (!near.length) return null
  const past = near.reduce((a, b) => (Math.abs(Date.parse(b.date) - target) < Math.abs(Date.parse(a.date) - target) ? b : a))
  const d = value - past.value
  if (Math.abs(d) < 0.03) return `Как год назад (${formatIndex(past.value)})`
  return `${d > 0 ? 'Выше' : 'Ниже'}, чем год назад (${formatIndex(past.value)})`
}

export default function App() {
  const [fields, setFields] = useState(loadFields)
  const [activeId, setActiveId] = useState(() => fields[0]?.id ?? null)
  const [draft, setDraft] = useState(null)
  const [view, setView] = useState(() => (fields[0] ? { ring: fields[0].ring } : null))
  const [layer, setLayer] = useState('ndvi')
  const [photo, setPhoto] = useState(null)
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')

  const active = fields.find((f) => f.id === activeId)
  const { image, latest, history, soil, weather, showScene, retry } = useFieldAnalysis(active)
  const result = active ? image.data : null
  const stats = image.status === 'ready' ? result?.stats : null
  const problem = draft && draftProblem(draft)
  const mode = active ? 'field' : draft ? 'draw' : 'home'

  const points = useMemo(() => {
    const list = [...history.points]
    if (latest?.stats.ndvi && !list.some((p) => p.date === latest.date)) {
      list.push({ date: latest.date, value: latest.stats.ndvi.mean, scene: latest.scene })
    }
    return list.sort((a, b) => a.date.localeCompare(b.date))
  }, [history.points, latest])
  const at = points.findIndex((p) => p.date === result?.date)

  const settled = image.status !== 'loading' && weather.status !== 'loading' && soil.status !== 'loading'
  const fresh = latest && Date.now() - Date.parse(latest.date) < 45 * DAY
  const tips = settled ? advise({ stats: fresh ? latest.stats : null, weather: weather.data, soil: soil.data }) : null

  useEffect(() => saveFields(fields), [fields])

  // Запоминаем последний NDVI, чтобы показать его в списке полей.
  useEffect(() => {
    if (!latest?.stats.ndvi || !activeId) return
    const last = { ndvi: latest.stats.ndvi.mean, date: latest.date }
    setFields((list) => list.map((f) => (f.id === activeId ? { ...f, last } : f)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest])

  useEffect(() => {
    setPhoto(null)
    if (layer !== 'photo' || !result || !active) return
    const abort = new AbortController()
    readPhoto(result.scene, active.ring, { signal: abort.signal }).then(
      (p) => !abort.signal.aborted && setPhoto(p),
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        setMessage('Не удалось загрузить фото')
        setLayer('ndvi')
      },
    )
    return () => abort.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, result])

  const ring = active?.ring
  const overlay = useMemo(() => {
    if (!ring || !result) return null
    if (layer === 'photo') {
      if (!photo) return null
      const { grid, rgb } = photo
      return renderOverlay(grid, ring, {
        channels: [0, 1, 2].map((k) => (i) => rgb[i * 3 + k]),
        valid: (i) => grid.inside[i] === 1,
        toRgb: (v) => v,
      })
    }
    const values = result.layers[layer]
    const color = palette(layer)
    return renderOverlay(result.grid, ring, { channels: [(i) => values[i]], valid: (i) => Number.isFinite(values[i]), toRgb: ([v]) => color(v) })
  }, [result, layer, photo, ring])

  const open = (field) => {
    setActiveId(field.id)
    setDraft(null)
    setMessage('')
    setLayer('ndvi')
    setView({ ring: field.ring })
    window.scrollTo({ top: 0 })
  }
  const goHome = () => {
    setActiveId(null)
    setDraft(null)
    const all = fields.flatMap((f) => f.ring)
    if (all.length) setView({ ring: all })
  }
  const create = (points_, name) => {
    const field = { id: crypto.randomUUID(), name, ring: points_, area: areaHa(points_), createdAt: new Date().toISOString() }
    setFields((list) => [field, ...list])
    open(field)
  }
  const finishDraft = () => {
    if (draft && !draftProblem(draft)) create(draft, `Поле ${fields.length + 1}`)
  }
  const startDraft = () => {
    setActiveId(null)
    setMessage('')
    setView(null)
    setDraft([])
  }
  const remove = () => {
    if (!window.confirm(`Удалить «${active.name}»? Вернуть его не получится.`)) return
    setFields((list) => list.filter((f) => f.id !== activeId))
    setActiveId(null)
  }

  const search = async (event) => {
    event.preventDefault()
    const text = query.trim()
    if (!text) return
    setMessage('')
    const coords = text.match(/^(-?\d{1,2}(?:\.\d+)?)[\s,;]+(-?\d{1,3}(?:\.\d+)?)$/)
    if (coords && Math.abs(coords[1]) <= 84 && Math.abs(coords[2]) <= 180) {
      setView({ center: [Number(coords[1]), Number(coords[2])], zoom: 15 })
      return
    }
    try {
      const q = new URLSearchParams({ q: text, format: 'jsonv2', limit: '1', 'accept-language': 'ru' })
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}`)
      if (!res.ok) throw new Error(`Nominatim: ${res.status}`)
      const [place] = await res.json()
      if (place) setView({ center: [Number(place.lat), Number(place.lon)], zoom: 14 })
      else setMessage('Место не найдено. Попробуйте район или координаты')
    } catch (error) {
      console.error(error)
      setMessage('Поиск сейчас не отвечает. Введите координаты или найдите место на карте')
    }
  }
  const locate = () => {
    if (!navigator.geolocation) return setMessage('Браузер не умеет определять место')
    navigator.geolocation.getCurrentPosition(
      (p) => setView({ center: [p.coords.latitude, p.coords.longitude], zoom: 16 }),
      () => setMessage('Не удалось определить место. Разрешите доступ к геолокации'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><i><Sprout size={20} aria-hidden="true" /></i>KaralAgros</div>
        <button className="btn btn--main" onClick={startDraft}><Plus size={18} />Добавить поле</button>
        <nav aria-label="Поля">
          <button className="nav" aria-current={mode === 'home' ? 'page' : undefined} onClick={goHome}><LayoutGrid size={18} />Все поля<b>{fields.length}</b></button>
          <ul>
            {fields.map((f) => (
              <li key={f.id}>
                <button className="nav nav--field" aria-current={f.id === activeId ? 'page' : undefined} onClick={() => open(f)}>
                  <FieldShape ring={f.ring} color={colorOf(f)} />
                  <span>{f.name || 'Без названия'}<small>{formatNumber(f.area, 1)} га{f.last ? `, NDVI ${formatIndex(f.last.ndvi)}` : ''}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="side__note">Поля хранятся только в этом браузере</p>
      </aside>

      <main className={`main main--${mode}`}>
        {active && (
          <header className="top" key="top">
            <div className="top__name">
              <h1 className="sr">{active.name || 'Без названия'}</h1>
              <label><span className="sr">Название поля</span>
                <input value={active.name} maxLength={60} size={Math.max(6, active.name.length)}
                  onChange={(e) => setFields((list) => list.map((f) => (f.id === activeId ? { ...f, name: e.target.value } : f)))} />
                <Pencil size={16} aria-hidden="true" />
              </label>
              <p>{formatNumber(active.area, 1)} га</p>
            </div>
            <div className="dates" role="group" aria-label="Дата снимка">
              <button onClick={() => showScene(points[at - 1].scene)} disabled={at < 1} aria-label="Предыдущий снимок"><ChevronLeft size={18} /></button>
              <span aria-live="polite"><small>Снимок со спутника</small>{image.status === 'loading' ? 'Загружаем' : result ? formatDate(result.date) : 'Нет ясного снимка'}</span>
              <button onClick={() => showScene(points[at + 1].scene)} disabled={at < 0 || at >= points.length - 1} aria-label="Следующий снимок"><ChevronRight size={18} /></button>
            </div>
            <button className="btn btn--icon" onClick={remove} aria-label="Удалить поле" title="Удалить поле"><Trash2 size={18} /></button>
          </header>
        )}

        {active && (
          <div className="tiles" key="tiles">
            {Object.keys(LAYERS).map((id) => (
              <IndexTile key={id} id={id} value={stats?.[id]?.mean} active={layer === id} loading={image.status === 'loading'}
                onSelect={() => setLayer(id)} delta={id === 'ndvi' ? yearAgo(points, result?.date, stats?.ndvi?.mean) : null} />
            ))}
            <WaterTile weather={weather} />
          </div>
        )}

        <div className="mapcard" key="map">
          <FieldMap fields={fields} activeId={activeId} draft={draft} overlay={overlay} view={view}
            onDraftPoint={(p) => setDraft((d) => [...d, p])} onDraftClose={finishDraft}
            onSelect={(id) => open(fields.find((f) => f.id === id))} />
          {active && result && (
            <>
              <div className="tabs" role="group" aria-label="Слой на карте">
                {Object.entries(LAYERS).map(([id, l]) => <button key={id} aria-pressed={layer === id} onClick={() => setLayer(id)}>{l.title}</button>)}
                <button aria-pressed={layer === 'photo'} onClick={() => setLayer('photo')}>Фото</button>
              </div>
              <div className="legend">
                {layer === 'photo' ? <span>{photo ? 'Поле в день съёмки' : 'Загружаем фото'}</span> : (
                  <><span>{LAYERS[layer].low}</span><i style={{ background: `linear-gradient(90deg, ${LAYERS[layer].ramp.join(', ')})` }} /><span>{LAYERS[layer].high}</span></>
                )}
              </div>
            </>
          )}
          {active && image.status === 'loading' && <p className="mapcard__wait" role="status"><i className="spinner" />Считаем каждый пиксель поля</p>}
          {!active && (
            <form className="search" onSubmit={search} role="search">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Район, село или координаты" aria-label="Найти место на карте" />
              <button type="submit" aria-label="Найти"><Search size={18} /></button>
              <button type="button" onClick={locate} aria-label="Моё местоположение"><LocateFixed size={18} /></button>
            </form>
          )}
          {mode === 'draw' && (
            <section className="float">
              <h1>Обведите поле</h1>
              <p>Нажимайте на углы поля. Чтобы закончить, нажмите на первую точку или «Готово».</p>
              <p className="float__area">{formatNumber(areaHa(draft), 1)} <small>га</small></p>
              <p className="hint" aria-live="polite">{problem ?? 'Контур готов'}</p>
              <button className="btn btn--main" onClick={finishDraft} disabled={Boolean(problem)}><Check size={18} />Готово</button>
              <div className="pair">
                <button className="btn" onClick={() => setDraft((d) => d.slice(0, -1))} disabled={!draft.length}><Undo2 size={18} />Назад</button>
                <button className="btn" onClick={goHome}><X size={18} />Отмена</button>
              </div>
            </section>
          )}
          {mode === 'home' && !fields.length && (
            <section className="float">
              <h1>Узнайте, как чувствует себя ваше поле</h1>
              <p>Обведите участок на карте. Покажем зелень, влагу, почву и погоду по спутниковым данным. Бесплатно и без регистрации.</p>
              <button className="btn btn--main" onClick={startDraft}><Plus size={18} />Обвести поле</button>
              <button className="btn" onClick={() => create(EXAMPLE, 'Пример поля')}>Посмотреть пример</button>
            </section>
          )}
          {message && <p className="toast" role="alert">{message}</p>}
        </div>

        {mode === 'home' && fields.length > 0 && (
          <section className="overview" key="overview">
            <h1>Все поля <small>{formatNumber(fields.reduce((s, f) => s + f.area, 0), 1)} га</small></h1>
            <ul>
              {fields.map((f) => (
                <li key={f.id}>
                  <button onClick={() => open(f)}>
                    <FieldShape ring={f.ring} color={colorOf(f)} />
                    <span><b>{f.name || 'Без названия'}</b><small>{formatNumber(f.area, 1)} га</small></span>
                    {f.last && <span className="overview__ndvi"><b>{formatIndex(f.last.ndvi)}</b><small>{ndviClass(f.last.ndvi).label}</small></span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {active && (
          <div className="cards" key={active.id}>
            <Card area="condition" title="Состояние поля" busy={image.status === 'loading'}>
              <Condition field={active} image={image} soilTemp={result?.date === latest?.date ? weather.data?.soilTemp : null} onRetry={retry} />
            </Card>
            <Card area="history" title="Как росло поле" note="NDVI за 13 месяцев. Нажмите на точку, чтобы увидеть поле в тот день"
              action={history.status === 'loading' && <span className="chip"><i className="spinner" />{formatNumber(history.progress * 100, 0)} %</span>}>
              {points.length > 1 ? <NdviChart points={points} activeDate={result?.date} onPick={(p) => showScene(p.scene)} />
                : history.status === 'loading' ? <Skeleton rows={6} label="Загружаем историю" />
                : history.status === 'ready' && <p className="note">Ясных снимков для графика не хватило.</p>}
              {history.status === 'error' && <Failed onRetry={retry}>История загрузилась не полностью.</Failed>}
              {points.length > 1 && (
                <details className="table">
                  <summary>Показать таблицей</summary>
                  <table><thead><tr><th>Дата снимка</th><th>NDVI</th></tr></thead>
                    <tbody>{[...points].reverse().map((p) => <tr key={p.date}><td>{formatDate(p.date)}</td><td>{formatIndex(p.value)}</td></tr>)}</tbody></table>
                </details>
              )}
            </Card>
            <Card area="tips" title="Что сделать сейчас">
              {!tips ? <Skeleton rows={5} label="Собираем данные" /> : tips.length ? <Tips tips={tips} /> : <p className="note">Данных пока не хватает.</p>}
            </Card>
            <Card area="weather" title="Погода на 7 дней">
              {weather.status === 'loading' ? <Skeleton rows={6} label="Загружаем погоду" /> : weather.data ? <Weather data={weather.data} />
                : <Failed onRetry={retry}>Сервис погоды не ответил.</Failed>}
            </Card>
            <Card area="moisture" title="Влага в почве">
              {weather.status === 'loading' ? <Skeleton rows={6} label="Загружаем влагу" /> : weather.data ? <Moisture data={weather.data.moisture} />
                : <Failed onRetry={retry}>Сервис погоды не ответил.</Failed>}
            </Card>
            <Card area="soil" title="Состав почвы" note="Слой 0–30 см">
              {soil.status === 'loading' ? <Skeleton rows={6} label="Загружаем состав почвы" /> : soil.data ? <Soil data={soil.data} />
                : soil.status === 'empty' ? <p className="note">Для этого места данных о почве нет.</p>
                : <Failed onRetry={retry}>Сервис данных о почве не ответил.</Failed>}
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
