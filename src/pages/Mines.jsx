import { useMemo, useState } from 'react'
import { Crosshair, Download } from 'lucide-react'
import GeoMap from '../components/GeoMap.jsx'
import { Failed, Kpi, Loading, Panel, Table } from '../components/ui.jsx'
import { useLoad } from '../engine.js'
import { coord, download, num, toCsv } from '../lib/format.js'
import { COUNTRIES, ORES, TYPES, mineName, oreText } from '../lib/mines.js'
import { mineCatalogue } from '../services/context.js'
import { box, newSite } from '../store.js'

export default function Mines({ add, go }) {
  const [n, setN] = useState(0)
  const { status, data } = useLoad(mineCatalogue, [n])
  const [q, setQ] = useState('')
  const [country, setCountry] = useState('UZ')
  const [type, setType] = useState('')
  const [ore, setOre] = useState('')
  const [named, setNamed] = useState(false)
  const [picked, setPicked] = useState(null)
  const [view, setView] = useState({ center: [41.2, 65.8], zoom: 5.75 })

  const base = useMemo(() => (data?.items ?? []).filter((m) => (!country || m.country === country) && (!type || m.type === type) && (!named || m.name)
    && (!q || mineName(m).toLowerCase().includes(q.toLowerCase()))), [data, country, type, named, q])
  const list = useMemo(() => base.filter((m) => !ore || m.group === ore).sort((a, b) => Boolean(b.name) - Boolean(a.name) || a.name.localeCompare(b.name, 'ru')), [base, ore])
  const dots = useMemo(() => list.map((m) => ({ ...m, color: ORES[m.group].color, active: m.id === picked?.id, title: `${mineName(m)}, ${ORES[m.group].title.toLowerCase()}` })), [list, picked])
  const counts = Object.keys(ORES).map((k) => [k, base.filter((m) => m.group === k).length]).filter(([, c]) => c)
  const pick = (m, move) => {
    setPicked(list.find((x) => x.id === m.id))
    if (move) setView({ center: m.at, zoom: 13 })
  }
  const take = () => {
    const site = newSite(box(picked.at[0], picked.at[1], 0.03, 0.04), mineName(picked), { target: ORES[picked.group].target })
    add(site)
    go(`site/${site.id}`)
  }
  const changeCountry = (e) => {
    setCountry(e.target.value)
    setPicked(null)
    const all = (data?.items ?? []).filter((m) => !e.target.value || m.country === e.target.value)
    if (all.length) setView({ ring: all.map((m) => m.at) })
  }
  const save = () => download('Шахты и рудники.csv', toCsv([['Название', 'Тип', 'Сырьё', 'Подробно', 'Страна', 'Широта', 'Долгота'],
    ...list.map((m) => [mineName(m), TYPES[m.type], ORES[m.group].title, m.ores.join(', '), COUNTRIES[m.country], m.at[0], m.at[1]])]), 'text/csv')
  const of = (...t) => base.filter((m) => t.includes(m.type)).length

  if (status === 'loading') return <Loading>Загружаем каталог шахт</Loading>
  if (status === 'error') return <Failed onRetry={() => setN(n + 1)}>Каталог шахт не загрузился.</Failed>
  return (
    <>
      <header className="bar"><h1>Шахты и рудники</h1><button className="btn" onClick={save} disabled={!list.length}><Download size={15} />Таблица CSV</button></header>
      <div className="kpis">
        <Kpi label="Объекты" value={base.length} note={country ? COUNTRIES[country] : 'пять стран'} />
        <Kpi label="Рудники" value={of('mine')} note="действующие и закрытые" />
        <Kpi label="Стволы и штольни" value={of('shaft', 'adit')} note="подземные выработки" />
        <Kpi label="Карьеры" value={of('quarry')} note="открытая добыча" />
        <Kpi label="Месторождения и промыслы" value={of('deposit', 'field')} note="руда, нефть, газ" />
      </div>
      <div className="filters filters--mines">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Название" aria-label="Поиск по названию" />
        <select value={country} onChange={changeCountry} aria-label="Страна"><option value="">Все страны</option>{Object.entries(COUNTRIES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Тип"><option value="">Любой тип</option>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <label className="check"><input type="checkbox" checked={named} onChange={(e) => setNamed(e.target.checked)} />только с названием</label>
      </div>
      <div className="cols">
        <Panel title="Карта" className="w8 flush"><div className="mapbox mapbox--site"><GeoMap dots={dots} view={view} onMarker={(m) => pick(m)} /></div></Panel>
        <div className="w4 stack">
          {picked && (
            <Panel title={mineName(picked)} aside={<button className="link" onClick={() => setPicked(null)}>Закрыть</button>}>
              <dl className="facts">
                <div><dt>Тип</dt><dd>{TYPES[picked.type]}{picked.closed ? ', закрыт' : ''}</dd></div>
                <div><dt>Сырьё</dt><dd>{oreText(picked)}</dd></div>
                <div><dt>Координаты</dt><dd>{coord(picked.at)}</dd></div>
                <div><dt>Источник</dt><dd><a href={picked.src === 'wd' ? `https://www.wikidata.org/wiki/${picked.id}` : `https://www.openstreetmap.org/${picked.id}`} target="_blank" rel="noreferrer">{picked.src === 'wd' ? 'Wikidata' : 'OpenStreetMap'}</a></dd></div>
              </dl>
              <button className="btn btn--main btn--wide" onClick={take}><Crosshair size={15} />Анализировать со спутника</button>
            </Panel>
          )}
          <Panel title="Сырьё" aside={ore ? <button className="link" onClick={() => setOre('')}>Сбросить</button> : 'нажмите для отбора'} className="grow">
            <ul className="ores">{counts.map(([k, c]) => <li key={k}><button aria-pressed={ore === k} onClick={() => setOre(ore === k ? '' : k)}><i style={{ background: ORES[k].color }} />{ORES[k].title}<b>{c}</b></button></li>)}</ul>
          </Panel>
        </div>
        <Panel title={`Список: ${list.length}`} aside={list.length > 150 ? 'показаны первые 150, остальные в CSV' : null} className="w12 flush">
          <div className="scroll"><Table><thead><tr><th>Название</th><th>Тип</th><th>Сырьё</th><th>Страна</th><th>Координаты</th></tr></thead><tbody>
            {list.slice(0, 150).map((m) => <tr key={m.id} onClick={() => { pick(m, true); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><td><button className="link">{mineName(m)}</button></td><td>{TYPES[m.type]}</td><td><i className="dot" style={{ background: ORES[m.group].color }} />{oreText(m)}</td><td>{COUNTRIES[m.country]}</td><td>{coord(m.at)}</td></tr>)}
          </tbody></Table></div>
        </Panel>
        <p className="muted w12">Данные Wikidata и © участники OpenStreetMap, собраны {data.built}. Каталог неполный: это открытые источники, а не государственный баланс запасов. Всего объектов: {num(data.items.length, 0)}.</p>
      </div>
    </>
  )
}
