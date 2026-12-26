import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import GeoMap from '../components/GeoMap.jsx'
import { Kpi, Loading, Panel, Status, Table } from '../components/ui.jsx'
import { analyzeSite, evaluate, summary, thumbnail } from '../engine.js'
import { date, num, pct } from '../lib/format.js'
import { TARGETS, strength } from '../lib/prospect.js'
import { STATUSES } from '../store.js'

/** По очереди считает участки, у которых ещё нет картинки или итога. */
export function useThumbs(sites, update) {
  const [thumbs, setThumbs] = useState({})
  const [current, setCurrent] = useState(null)
  const ids = sites.map((s) => s.id).join()
  useEffect(() => {
    let live = true
    ;(async () => {
      for (const site of sites) {
        if (!live) return
        setCurrent(site.name)
        try {
          const { analysis } = await analyzeSite(site)
          const { score, zones } = evaluate(site, analysis)
          if (!live) return
          setThumbs((t) => ({ ...t, [site.id]: thumbnail(site, analysis, score) }))
          update(site.id, { last: summary(analysis, zones), failed: false })
        } catch {
          if (live) update(site.id, { failed: true })
        }
      }
      if (live) setCurrent(null)
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])
  return { thumbs, current }
}

export function SitesTable({ sites, thumbs = {}, go }) {
  return (
    <div className="scroll">
      <Table>
        <thead><tr><th /><th>Участок</th><th>Цель</th><th>Статус</th><th className="r">Площадь, га</th><th className="r">Открытые породы</th><th className="r">Зоны</th><th className="r">Зоны, га</th><th>Лучшая зона</th><th>Снимок</th></tr></thead>
        <tbody>
          {sites.map((s) => (
            <tr key={s.id} onClick={() => go(`site/${s.id}`)}>
              <td className="thumb">{thumbs[s.id] ? <img src={thumbs[s.id]} alt="" /> : <i />}</td>
              <td><a href={`#/site/${s.id}`} onClick={(e) => e.stopPropagation()}>{s.name || 'Без названия'}</a>{s.demo && <small> пример</small>}</td>
              <td>{TARGETS[s.target].title}</td>
              <td><Status>{s.status}</Status></td>
              <td className="r">{num(s.area, 0)}</td>
              <td className="r">{pct(s.last?.exposed)}</td>
              <td className="r">{s.last?.zones ?? '–'}</td>
              <td className="r">{num(s.last?.zonesHa, 0)}</td>
              <td>{s.failed ? 'Ошибка загрузки' : s.last?.best ? `${strength(s.last.best)}, ${num(s.last.best, 1, 1)}` : s.last ? 'не найдена' : 'считаем'}</td>
              <td>{s.last ? date(s.last.date) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}

export default function Overview({ sites, update, go }) {
  const { thumbs, current } = useThumbs(sites, update)
  const sum = (f) => sites.reduce((a, s) => a + (f(s) || 0), 0)
  const tasks = sites.flatMap((s) => s.tasks.filter((t) => !t.done).map((t) => ({ ...t, site: s })))
  const ranked = [...sites].sort((a, b) => (b.last?.zonesHa ?? -1) - (a.last?.zonesHa ?? -1))
  const shapeKey = sites.map((s) => s.id + s.name).join()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shapes = useMemo(() => sites.map((s) => ({ id: s.id, ring: s.ring, name: s.name, color: '#ffd23f' })), [shapeKey])
  const view = useMemo(() => (shapes.length ? { ring: shapes.flatMap((s) => s.ring) } : null), [shapes])
  const most = Math.max(1, ...STATUSES.map((x) => sites.filter((s) => s.status === x).length))
  return (
    <>
      <header className="bar"><h1>Обзор</h1>{current && <Loading>Считаем: {current}</Loading>}<button className="btn btn--main" onClick={() => go('new')}><Plus size={15} />Новый участок</button></header>
      <div className="kpis">
        <Kpi label="Участки" value={sites.length} note={`${sites.filter((s) => s.status !== 'Закрыт').length} в работе`} />
        <Kpi label="Изучаемая площадь" value={num(sum((s) => s.area) / 100, 1)} unit="км²" note={`${num(sum((s) => s.area), 0)} га`} />
        <Kpi label="Аномальные зоны" value={sum((s) => s.last?.zones)} note={`${num(sum((s) => s.last?.zonesHa), 0)} га к проверке`} />
        <Kpi label="Открытые задачи" value={tasks.length} note={`${sum((s) => s.tasks.filter((t) => t.done).length)} выполнено`} />
        <Kpi label="Пробы" value={sum((s) => s.samples.length)} note={`${sum((s) => s.samples.filter((p) => p.value !== '').length)} с результатом`} />
      </div>
      <div className="cols">
        <Panel title="Карта участков" className="w8 flush"><div className="mapbox mapbox--mid"><GeoMap shapes={shapes} view={view} onShape={(id) => go(`site/${id}`)} /></div></Panel>
        <div className="w4 stack">
          <Panel title="Участки по статусам">
            <ul className="bars">{STATUSES.map((x) => {
              const n = sites.filter((s) => s.status === x).length
              return <li key={x}><span>{x}</span><i><b style={{ width: `${(n / most) * 100}%` }} /></i><em>{n}</em></li>
            })}</ul>
          </Panel>
          <Panel title="Ближайшие задачи" aside={<a href="#/works">Все работы</a>} className="grow">
            {tasks.length ? <ul className="lines">{tasks.slice(0, 6).map((t) => <li key={t.id}><a href={`#/site/${t.site.id}`}>{t.text}</a><small>{t.site.name}</small></li>)}</ul>
              : <p className="muted">Открытых задач нет. Добавьте их из списка зон на странице участка.</p>}
          </Panel>
        </div>
        <Panel title="Рейтинг участков" aside="по площади аномальных зон" className="w12 flush"><SitesTable sites={ranked} thumbs={thumbs} go={go} /></Panel>
      </div>
    </>
  )
}
