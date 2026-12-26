import { useEffect, useMemo, useState } from 'react'
import { ChartColumn, Download, MapPin, Plus, Printer, Ruler, Spline, Trash2 } from 'lucide-react'
import GeoMap from '../components/GeoMap.jsx'
import { Failed, Histogram, Kpi, Loading, Panel, Profile, Spectrum, YearBars } from '../components/ui.jsx'
import { compareYear, evaluate, summary, useAnalysis, useLoad, yearlyChange } from '../engine.js'
import { coord, date, download, num, pct, plural, toCsv } from '../lib/format.js'
import { toGpx } from '../lib/files.js'
import { areaHa, centroid } from '../lib/geo.js'
import { LAYER_LIST, css, drawLayer, drawMask, layerRange } from '../lib/layers.js'
import { pixelAt, profileAlong, renderOverlay } from '../lib/overlay.js'
import { DEFAULT_WEIGHTS, INDICES, TARGETS, strength, weightsOf } from '../lib/prospect.js'
import { ORES, TYPES, mineName } from '../lib/mines.js'
import { bedrock, distanceKm, loadRelief, nearbyDeposits } from '../services/context.js'
import { readPhoto } from '../services/satellite.js'
import { STATUSES } from '../store.js'

const TABS = { layers: 'Слои', zones: 'Зоны', geology: 'Геология', works: 'Работы' }
const COPPER = [196, 81, 29]

function Compare({ site, analysis }) {
  const last = new Date(analysis.date).getUTCFullYear() - 1
  const years = Array.from({ length: last - 2016 }, (_, i) => 2017 + i)
  const [year, setYear] = useState(2018)
  const [cut, setCut] = useState(50)
  const [mark, setMark] = useState(true)
  const [n, setN] = useState(0)
  const { status, data } = useLoad(() => compareYear(site, analysis, year), [site.id, analysis, year, n])
  const pics = useMemo(() => {
    if (!data) return null
    const photo = (p) => renderOverlay(p.grid, site.ring, { channels: [0, 1, 2].map((k) => (i) => p.rgb[i * 3 + k]), valid: (i) => p.grid.inside[i] === 1, toRgb: (v) => v })
    return { before: photo(data.before), after: photo(data.after), mask: drawMask(analysis.grid, site.ring, (i) => data.mask[i] === 1, COPPER) }
  }, [data, analysis, site.ring])
  return (
    <Panel title="Было и стало" className="w12" aside={<>
      <label className="check"><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} />изменения</label>
      <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Год для сравнения">{years.map((y) => <option key={y}>{y}</option>)}</select></>}>
      {status === 'loading' ? <Loading>Ищем снимок {year} года того же сезона</Loading> : status === 'error' ? <Failed onRetry={() => setN(n + 1)}>Не удалось загрузить старый снимок.</Failed>
        : !data ? <p className="muted">За {year} год ясного снимка нет. Выберите другой год.</p> : (
          <div className="compare">
            <div className="compare__view" style={{ aspectRatio: pics.after.ratio, maxWidth: 620 * pics.after.ratio }}>
              <img src={pics.after.url} alt={`Участок ${date(analysis.date)}`} />
              {mark && pics.mask && <img src={pics.mask.url} alt="" className="compare__mask" />}
              <img src={pics.before.url} alt={`Участок ${date(data.date)}`} style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }} />
              <i style={{ left: `${cut}%` }} /><b>{date(data.date)}</b><b className="right">{date(analysis.date)}</b>
              <input type="range" min="0" max="100" value={cut} onChange={(e) => setCut(Number(e.target.value))} aria-label="Граница между снимками" />
            </div>
            <dl className="facts">
              <div><dt>Поверхность изменилась</dt><dd>{num(data.changed * 0.04, 0)} га</dd></div>
              <div><dt>Доля видимой площади</dt><dd>{pct(data.changed / data.seen, 1)}</dd></div>
              <div><dt>Снимок «было»</dt><dd>{date(data.date)}</dd></div>
              <div><dt>Снимок «стало»</dt><dd>{date(analysis.date)}</dd></div>
              <p className="muted"><span className="noprint">Тяните границу на снимке. </span>Меняться могут карьеры, отвалы, дороги, постройки, а ещё вода и растительность.</p>
            </dl>
          </div>
        )}
    </Panel>
  )
}

function Years({ site, analysis, update }) {
  const [step, setStep] = useState(null)
  const [failed, setFailed] = useState(false)
  const ready = site.years?.scene === analysis.scene.id ? site.years.rows : null
  const run = async () => {
    setFailed(false)
    setStep(0)
    try {
      const rows = await yearlyChange(site, analysis.scene, setStep)
      update(site.id, { years: { scene: analysis.scene.id, rows } })
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    setStep(null)
  }
  return (
    <Panel title="Динамика по годам" className="w6" aside={ready?.length ? `изменилось с ${ready[0].year} года, га` : null}>
      {step != null ? <Loading>Сравниваем снимки разных лет: {pct(step)}</Loading> : failed ? <Failed onRetry={run}>Не все снимки загрузились.</Failed>
        : ready ? (ready.length ? <><YearBars rows={ready} /><p className="muted">Каждый год сравнивается с первым. Значение может и снижаться: например, склон снова похож на прежний или сменилась влажность грунта.</p></> : <p className="muted">Ясных снимков за разные годы не хватило.</p>)
        : <div className="ask"><p className="muted">Покажет, как разрастались карьер, отвалы и дороги с 2017 года. Нужно прочитать снимок за каждый год.</p><button className="btn" onClick={run}><ChartColumn size={15} />Посчитать по годам</button></div>}
    </Panel>
  )
}

function Works({ site, update, picking, setPicking, point }) {
  const [text, setText] = useState('')
  const [form, setForm] = useState({ code: '', element: 'Cu', value: '', unit: '%' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const addTask = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    update(site.id, (s) => ({ tasks: [{ id: crypto.randomUUID(), text: text.trim(), done: false, createdAt: new Date().toISOString() }, ...s.tasks] }))
    setText('')
  }
  const addSample = (e) => {
    e.preventDefault()
    update(site.id, (s) => ({ samples: [{ ...form, code: form.code.trim() || `П-${s.samples.length + 1}`, id: crypto.randomUUID(), at: point, createdAt: new Date().toISOString() }, ...s.samples] }))
    setForm({ ...form, code: '', value: '' })
    setPicking(false)
  }
  return (
    <>
      <h3>Задачи</h3>
      <form className="row" onSubmit={addTask}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Новая задача" aria-label="Новая задача" /><button className="btn btn--sq" aria-label="Добавить задачу"><Plus size={15} /></button></form>
      <ul className="lines">{site.tasks.map((t) => (
        <li key={t.id}><label className="check"><input type="checkbox" checked={t.done} onChange={() => update(site.id, (s) => ({ tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} /><span className={t.done ? 'done' : ''}>{t.text}</span></label>
          <button className="x" onClick={() => update(site.id, (s) => ({ tasks: s.tasks.filter((x) => x.id !== t.id) }))} aria-label={`Удалить задачу: ${t.text}`}>×</button></li>
      ))}</ul>
      <h3>Пробы</h3>
      <form className="form" onSubmit={addSample}>
        <button type="button" className="btn" aria-pressed={picking} onClick={() => setPicking(!picking)}><MapPin size={15} />{point ? coord(point) : picking ? 'Нажмите точку на карте' : 'Указать место на карте'}</button>
        <div className="row"><input value={form.code} onChange={set('code')} placeholder="№ пробы" aria-label="Номер пробы" /><input value={form.element} onChange={set('element')} placeholder="Элемент" aria-label="Элемент" required /></div>
        <div className="row"><input value={form.value} onChange={set('value')} placeholder="Содержание" aria-label="Содержание" inputMode="decimal" /><select value={form.unit} onChange={set('unit')} aria-label="Единица"><option>%</option><option>г/т</option><option>ppm</option></select><button className="btn btn--main" disabled={!point}>Добавить</button></div>
      </form>
      <ul className="lines">{site.samples.map((p) => <li key={p.id}><span><b>{p.code}</b> {p.element} {p.value === '' ? 'в лаборатории' : `${p.value} ${p.unit}`}<small>{coord(p.at)}</small></span>
        <button className="x" onClick={() => update(site.id, (s) => ({ samples: s.samples.filter((x) => x.id !== p.id) }))} aria-label={`Удалить пробу ${p.code}`}>×</button></li>)}</ul>
    </>
  )
}

/** Готовит карту под размер листа, ждёт подложку (до 5 с) и открывает печать. */
async function printReport() {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms))
  window.dispatchEvent(new Event('beforeprint'))
  await pause(300)
  for (let i = 0; i < 50 && document.querySelector('.leaflet-tile:not(.leaflet-tile-loaded)'); i++) await pause(100)
  await pause(300) // плавное появление плиток
  window.print()
}

export default function Site({ site, update, remove, go }) {
  const { status, analysis, scenes, error, pick, retry } = useAnalysis(site)
  const [layer, setLayer] = useState('score')
  const [tab, setTab] = useState('layers')
  const [opacity, setOpacity] = useState(0.85)
  const [view, setView] = useState({ ring: site.ring })
  const [picking, setPicking] = useState(false)
  const [point, setPoint] = useState(null)
  const [line, setLine] = useState(null) // null: выключено, [] и [А]: ждём точки, [А, Б]: готово
  const middle = useMemo(() => centroid(site.ring), [site.ring])
  const deposits = useLoad(() => nearbyDeposits(middle), [site.id])
  const rocks = useLoad(() => bedrock(middle), [site.id])
  const relief = useLoad(analysis ? () => loadRelief(analysis.grid) : null, [analysis])
  const photo = useLoad(analysis && layer === 'photo' ? () => readPhoto(analysis.scene, site.ring) : null, [analysis, layer === 'photo'])
  const { score, zones } = useMemo(() => (analysis ? evaluate(site, analysis) : { zones: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis, site.target, site.threshold, site.weights])

  useEffect(() => {
    if (analysis) update(site.id, { last: summary(analysis, zones), failed: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis, zones])

  const image = useMemo(() => analysis && drawLayer(layer, { analysis, score, relief: relief.data, photo: photo.data, ring: site.ring }), [analysis, score, layer, relief.data, photo.data, site.ring])
  const mask = useMemo(() => {
    if (!analysis || !zones.length || layer === 'score') return null
    const set = new Set(zones.flatMap((z) => z.pixels))
    return { ...drawMask(analysis.grid, site.ring, (i) => set.has(i), COPPER), solid: true }
  }, [analysis, zones, layer, site.ring])
  const overlays = useMemo(() => [image, tab === 'zones' ? mask : null], [image, mask, tab])
  const shapes = useMemo(() => [{ ring: site.ring }], [site.ring])
  const markers = useMemo(() => [
    ...zones.slice(0, 10).map((z) => ({ kind: 'zone', id: z.id, at: z.at, label: z.id, title: `Зона ${z.id}: ${num(z.area)} га, оценка ${num(z.mean, 1, 1)}` })),
    ...(deposits.data ?? []).map((d) => ({ kind: 'mine', at: d.at, label: '', title: `${mineName(d)}, ${ORES[d.group].title.toLowerCase()}` })),
    ...site.samples.map((p) => ({ kind: 'sample', at: p.at, label: '', title: `Проба ${p.code}: ${p.element}` })),
    ...(point ? [{ kind: 'sample', at: point, label: '', title: 'Место новой пробы' }] : []),
  ], [zones, deposits.data, site.samples, point])

  const info = LAYER_LIST.find((l) => l.id === layer)
  const values = layer === 'score' ? score : analysis?.layers[layer]
  const range = values && layerRange(layer, values)
  const drawing = line && line.length < 2
  const [measure, setMeasure] = useState(null)
  const [probe, setProbe] = useState(null)
  const spot = useMemo(() => {
    if (!probe || !analysis) return null
    const i = pixelAt(analysis.grid, probe)
    return i < 0 ? { out: true } : { i, score: score[i], height: relief.data?.height[i] }
  }, [probe, analysis, score, relief.data])
  const onPoint = (p) => {
    if (drawing) setLine([...line, p])
    else if (picking) {
      setPoint(p)
      setPicking(false)
    } else if (measure) setMeasure([...measure, p])
    else setProbe(p)
  }
  const path = measure?.slice(1).reduce((s, p, i) => s + distanceKm(measure[i], p), 0) ?? 0
  const section = useMemo(() => (line?.length === 2 && relief.data ? profileAlong(analysis.grid, relief.data.height, ...line) : null), [line, relief.data, analysis])
  const zonesHa = zones.reduce((s, z) => s + z.area, 0)
  const near = deposits.data?.[0]
  const zoom = (z) => setView({ center: z.at, zoom: 16 })
  const plan = (z) => update(site.id, (s) => ({ tasks: [{ id: crypto.randomUUID(), text: `Проверить зону ${z.id} (${coord(z.at)})`, done: false, createdAt: new Date().toISOString() }, ...s.tasks] }))
  const rows = zones.map((z) => [z.id, z.at[0].toFixed(5), z.at[1].toFixed(5), num(z.area, 2), num(z.mean, 2), num(z.max, 2), strength(z.mean)])
  const csv = () => download(`${site.name} зоны.csv`, toCsv([['Зона', 'Широта', 'Долгота', 'Площадь, га', 'Оценка', 'Максимум', 'Сила'], ...rows]), 'text/csv')
  const gpx = () => download(`${site.name}.gpx`, toGpx([
    ...zones.map((z) => ({ at: z.at, name: `Зона ${z.id}`, text: `${num(z.area)} га, оценка ${num(z.mean, 2)}` })),
    ...site.samples.map((p) => ({ at: p.at, name: `Проба ${p.code}`, text: p.element })),
  ]), 'application/gpx+xml')
  const geojson = () => download(`${site.name}.geojson`, JSON.stringify({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { name: site.name, target: TARGETS[site.target].title }, geometry: { type: 'Polygon', coordinates: [[...site.ring, site.ring[0]].map(([a, b]) => [b, a])] } },
    ...zones.map((z) => ({ type: 'Feature', properties: { zone: z.id, area_ha: z.area, score: z.mean, max: z.max }, geometry: { type: 'Point', coordinates: [z.at[1], z.at[0]] } })),
  ] }), 'application/geo+json')

  return (
    <>
      <header className="bar bar--site">
        <h1 className="sr">{site.name}</h1>
        <input className="title" value={site.name} maxLength={60} aria-label="Название участка" onChange={(e) => update(site.id, { name: e.target.value })} />
        <label>Цель<select value={site.target} onChange={(e) => update(site.id, { target: e.target.value })}>{Object.entries(TARGETS).map(([k, t]) => <option key={k} value={k}>{t.title}</option>)}</select></label>
        <label>Статус<select value={site.status} onChange={(e) => update(site.id, { status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Снимок<select value={analysis?.scene.id ?? ''} disabled={status !== 'ready'} onChange={(e) => pick(scenes.find((s) => s.id === e.target.value))}>
          {!analysis && <option value="">загружаем</option>}
          {[...(scenes ?? [])].sort((a, b) => b.date.localeCompare(a.date)).map((s) => <option key={s.id} value={s.id}>{date(s.date)}</option>)}</select></label>
        <button className="btn" onClick={printReport} disabled={!analysis}><Printer size={15} />Отчёт</button>
        <button className="btn btn--sq" aria-label="Удалить участок" title="Удалить участок" onClick={() => {
          if (window.confirm(`Удалить «${site.name}» вместе с задачами и пробами? Вернуть не получится.`)) {
            remove(site.id)
            go('')
          }
        }}><Trash2 size={15} /></button>
      </header>

      <div className="kpis">
        <Kpi label="Площадь" value={num(site.area / 100, 1)} unit="км²" note={`${num(site.area, 0)} га`} />
        <Kpi label="Открытые породы" value={pct(analysis?.share.exposed)} note={analysis ? `зелень ${pct(analysis.share.green)}, вода ${pct(analysis.share.water)}, тени ${pct(analysis.share.hidden)}` : 'считаем'} />
        <Kpi label="Аномальные зоны" value={analysis ? zones.length : '–'} note={analysis ? `${num(zonesHa, 0)} га, ${pct(zonesHa / site.area, 1)} участка` : 'считаем'} />
        <Kpi label="Лучшая зона" value={num(zones[0]?.mean, 1, 1)} note={zones[0] ? `${strength(zones[0].mean)}, ${num(zones[0].area)} га` : analysis ? 'не найдена' : 'считаем'} />
        <Kpi label="Рельеф" value={relief.data ? `${num(relief.data.min, 0)}–${num(relief.data.max, 0)}` : '–'} unit="м" note={relief.data ? `средний уклон ${num(relief.data.slope, 0)}°` : relief.status === 'error' ? 'не загрузился' : 'считаем'} />
        <Kpi label="Известный объект рядом" value={near ? num(near.km, 1) : '–'} unit={near && 'км'} note={near ? mineName(near) : deposits.status === 'loading' ? 'ищем' : deposits.status === 'error' ? 'не загрузилось' : 'в 60 км не найден'} />
      </div>

      <div className="cols">
        <Panel title={info.title} className="w8 flush" aside={range && RAMPABLE.has(layer) ? <span className="scale">{num(range[0], 2, 1)}<i style={{ background: css(layer) }} />{num(range[1], 2, 1)}</span> : info.formula}>
          <div className="mapbox mapbox--site">
            <GeoMap shapes={shapes} overlays={overlays} markers={markers} view={view} opacity={opacity}
              line={line} measure={measure} probe={probe} capture={Boolean(drawing || picking || measure)} onPoint={onPoint} onMarker={(k) => { setTab('zones'); setView({ center: k.at, zoom: 16 }) }} />
            <button className="btn maptool" aria-pressed={Boolean(measure)} onClick={() => { setMeasure(measure ? null : []); setProbe(null) }}><Ruler size={15} />Линейка</button>
            {measure && <div className="mapcard"><b>{measure.length < 2 ? 'Отмечайте точки на карте' : `${num(path, 2)} км`}</b>{measure.length > 2 && <span>Площадь контура {num(areaHa(measure), 1)} га</span>}{measure.length > 0 && <button className="link" onClick={() => setMeasure([])}>Начать заново</button>}</div>}
            {spot && !measure && <div className="mapcard"><header><b>{coord(probe)}</b><button className="x" onClick={() => setProbe(null)} aria-label="Закрыть">×</button></header>
              {spot.out ? <span>Точка вне участка</span> : <><dl>
                <div><dt>Перспективность</dt><dd>{num(spot.score, 2, 2)}</dd></div>
                {Object.entries(INDICES).map(([k, x]) => <div key={k}><dt>{x.title}</dt><dd>{num(analysis.layers[k][spot.i], 2, 2)}</dd></div>)}
                <div><dt>Высота</dt><dd>{num(spot.height, 0)} м</dd></div></dl>
                {!Number.isFinite(spot.score) && <span>Здесь зелень, вода или тень: породы не видно</span>}
                <button className="link" onClick={() => { setPoint(probe); setTab('works'); setProbe(null) }}>Взять здесь пробу</button></>}</div>}
            {drawing && <p className="mapnote" role="status">Нажмите на карте точку {line.length ? 'Б' : 'А'}</p>}
            {status === 'loading' && <div className="veil"><Loading>Читаем каналы спутника и считаем индексы</Loading></div>}
            {status === 'error' && <div className="veil"><Failed onRetry={retry}>{error}</Failed></div>}
            {status === 'ready' && ((layer === 'photo' && photo.status === 'loading') || (layer === 'relief' && relief.status === 'loading')) && <div className="veil"><Loading>Загружаем слой</Loading></div>}
          </div>
        </Panel>

        <section className="panel w4 inspector">
          <div className="tabs" role="tablist">{Object.entries(TABS).map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}{k === 'zones' && analysis ? ` ${zones.length}` : ''}</button>)}</div>
          <div className="inspector__body">
            {tab === 'layers' && <>
              {site.target === 'own' && <fieldset className="weights"><legend>Вес индексов в вашей модели</legend>{Object.entries(INDICES).map(([k, x]) => {
                const w = (site.weights ?? DEFAULT_WEIGHTS)[k]
                return <label className="slider" key={k}>{x.title} <b>{w ? num(w, 1) : 'не учитывать'}</b><input type="range" min="0" max="3" step="0.5" value={w} onChange={(e) => update(site.id, { weights: { ...DEFAULT_WEIGHTS, ...site.weights, [k]: Number(e.target.value) } })} /></label>
              })}</fieldset>}
              <ul className="layers">{LAYER_LIST.map((l) => (
                <li key={l.id}><button aria-pressed={layer === l.id} onClick={() => setLayer(l.id)}><i className={`swatch swatch--${l.id}`} style={RAMPABLE.has(l.id) || l.id === 'relief' ? { background: css(l.id) } : undefined} /><span><b>{l.title}</b><small>{l.about}</small></span></button></li>
              ))}</ul>
              <label className="slider">Порог аномалии <b>{num(site.threshold, 1, 1)}</b><input type="range" min="1" max="2.5" step="0.1" value={site.threshold} onChange={(e) => update(site.id, { threshold: Number(e.target.value) })} /></label>
              <label className="slider">Плотность слоя <b>{pct(opacity)}</b><input type="range" min="0.2" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></label>
            </>}
            {tab === 'zones' && <>
              <div className="row"><button className="btn" onClick={csv} disabled={!zones.length}><Download size={15} />CSV</button><button className="btn" onClick={geojson} disabled={!analysis}><Download size={15} />GeoJSON</button><button className="btn" onClick={gpx} disabled={!zones.length}><Download size={15} />GPX</button><button className="btn" onClick={() => setView({ ring: site.ring })}>Весь участок</button></div>
              {zones.length ? <table className="grid-table"><thead><tr><th>№</th><th className="r">га</th><th className="r">Оценка</th><th>Сила</th><th /></tr></thead><tbody>
                {zones.slice(0, 40).map((z) => <tr key={z.id} onClick={() => zoom(z)}><td><button className="link" onClick={() => zoom(z)}>{z.id}</button></td><td className="r">{num(z.area)}</td><td className="r">{num(z.mean, 1, 1)}</td><td>{strength(z.mean)}</td>
                  <td className="r">{site.tasks.some((t) => t.text.includes(coord(z.at))) ? <small>в задачах</small> : <button className="link" onClick={(e) => { e.stopPropagation(); plan(z) }}>В задачи</button>}</td></tr>)}
              </tbody></table> : <p className="muted">{analysis ? 'Выше порога ничего нет. Уменьшите порог на вкладке «Слои».' : 'Считаем зоны'}</p>}
            </>}
            {tab === 'geology' && <>
              <h3>Коренные породы</h3>
              {rocks.status === 'loading' ? <Loading>Загружаем</Loading> : rocks.status === 'error' ? <p className="muted">Macrostrat не ответил.</p> : rocks.data.length ? <ul className="lines">{rocks.data.map((r) => <li key={r.id}><span><i className="dot" style={{ background: r.color }} /><b>{r.name}</b><small>{num(r.from, 0)}–{num(r.to, 0)} млн лет{r.coarse ? ', мелкомасштабная карта' : ''}</small></span></li>)}</ul> : <p className="muted">Для этого места данных нет.</p>}
              <h3>Рудники и месторождения в 60 км</h3>
              {deposits.status === 'loading' ? <Loading>Ищем в каталоге</Loading> : deposits.status === 'error' ? <p className="muted">Каталог не загрузился.</p> : deposits.data.length ? <table className="grid-table"><tbody>{deposits.data.slice(0, 40).map((d) => <tr key={d.id} onClick={() => setView({ center: d.at, zoom: 14 })}><td><b>{mineName(d)}</b><small className="block">{TYPES[d.type]}, {ORES[d.group].title.toLowerCase()}</small></td><td className="r">{num(d.km)} км</td></tr>)}</tbody></table> : <p className="muted">Известных объектов не найдено. Справочник неполный.</p>}
            </>}
            {tab === 'works' && <Works site={site} update={update} picking={picking} setPicking={setPicking} point={point} key={site.samples.length} />}
          </div>
        </section>

        {analysis && <>
          <Panel title={`Распределение: ${(values ? info : LAYER_LIST[0]).title.toLowerCase()}`} className="w4"><Histogram id={values ? layer : 'score'} values={values ?? score} threshold={!values || layer === 'score' ? site.threshold : null} /></Panel>
          <Panel title="Спектр пород" className="w4"><Spectrum bands={analysis.bands} layers={analysis.layers} zones={zones} /></Panel>
          <Panel title="Вывод" className="w4">
            <ul className="notes">
              <li>{zones.length ? `Найдено ${zones.length} ${plural(zones.length, 'зона', 'зоны', 'зон')} общей площадью ${num(zonesHa, 0)} га. Начните с зоны 1: ${coord(zones[0].at)}.` : 'Зон выше порога нет.'}</li>
              <li>Признаки цели «{TARGETS[site.target].title}»: {weightsOf(site.target, site.weights).map(([k]) => LAYER_LIST.find((l) => l.id === k).title.toLowerCase()).join(', ')}.</li>
              {analysis.share.exposed < 0.5 && <li>Породы открыты только на {pct(analysis.share.exposed)} площади, оценка неполная.</li>}
            </ul>
            <p className="caution">Это признаки на поверхности, а не доказательство руды. Оценка показывает отличие от фона участка, поэтому дороги, отвалы и постройки тоже могут выделяться. Нужны осмотр и пробы.</p>
          </Panel>
          <Years site={site} analysis={analysis} update={update} />
          <Panel title="Профиль рельефа" className="w6" aside={line && <button className="link" onClick={() => setLine(null)}>Убрать линию</button>}>
            {section ? <Profile points={section} /> : <div className="ask"><p className="muted">Разрез горы, карьера или отвала по линии А–Б. Высоты взяты из открытой модели рельефа, свежая выработка в ней может не отражаться.</p>
              <button className="btn" disabled={!relief.data} onClick={() => { setLine([]); setPicking(false); setMeasure(null); setProbe(null); setLayer('relief'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Spline size={15} />Провести линию</button></div>}
          </Panel>
          <Compare site={site} analysis={analysis} />
          <section className="print w12"><h2>Аномальные зоны</h2><table className="grid-table"><thead><tr>{['Зона', 'Широта', 'Долгота', 'га', 'Оценка', 'Максимум', 'Сила'].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.slice(0, 30).map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table></section>
        </>}
      </div>
    </>
  )
}
const RAMPABLE = new Set(['score', 'iron', 'clay', 'ferrous', 'gossan'])
