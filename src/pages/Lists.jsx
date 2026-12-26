import { useRef, useState } from 'react'
import { DatabaseBackup, Download, Plus, Upload } from 'lucide-react'
import { Panel, Table } from '../components/ui.jsx'
import { coord, date, download, num, toCsv } from '../lib/format.js'
import { centroid } from '../lib/geo.js'
import { TARGETS } from '../lib/prospect.js'
import { STATUSES, readBackup } from '../store.js'
import { SitesTable, useThumbs } from './Overview.jsx'

export function Registry({ sites, update, restore, go }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [target, setTarget] = useState('')
  const [sort, setSort] = useState('zonesHa')
  const { thumbs } = useThumbs(sites, update)
  const value = { zonesHa: (s) => s.last?.zonesHa ?? -1, area: (s) => s.area, best: (s) => s.last?.best ?? -1, created: (s) => Date.parse(s.createdAt) }[sort]
  const list = sites.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()) && (!status || s.status === status) && (!target || s.target === target))
    .sort((a, b) => value(b) - value(a))
  const file = useRef(null)
  const [message, setMessage] = useState('')
  const backup = () => download(`Karals ${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'karals', version: 1, sites }), 'application/json')
  const load = async (e) => {
    const [f] = e.target.files
    e.target.value = ''
    if (!f) return
    try {
      const found = readBackup(await f.text())
      const fresh = found.filter((s) => !sites.some((x) => x.id === s.id))
      restore(fresh)
      setMessage(`Добавлено участков: ${fresh.length}. Уже были здесь: ${found.length - fresh.length}.`)
    } catch (error) {
      console.error(error)
      setMessage('Файл не подошёл: нужна резервная копия Karals в формате JSON.')
    }
  }
  const save = () => download('Участки.csv', toCsv([
    ['Участок', 'Цель', 'Статус', 'Площадь, га', 'Открытые породы, %', 'Зоны', 'Зоны, га', 'Центр', 'Снимок'],
    ...list.map((s) => [s.name, TARGETS[s.target].title, s.status, num(s.area, 1), s.last ? num(s.last.exposed * 100, 0) : '', s.last?.zones, s.last ? num(s.last.zonesHa, 1) : '', coord(centroid(s.ring)), s.last ? date(s.last.date) : '']),
  ]), 'text/csv')
  return (
    <>
      <header className="bar"><h1>Участки</h1><input ref={file} type="file" accept=".json,application/json" hidden onChange={load} /><button className="btn" onClick={backup} disabled={!sites.length}><DatabaseBackup size={15} />Резервная копия</button><button className="btn" onClick={() => file.current.click()}><Upload size={15} />Восстановить</button><button className="btn" onClick={save} disabled={!list.length}><Download size={15} />Таблица CSV</button><button className="btn btn--main" onClick={() => go('new')}><Plus size={15} />Новый участок</button></header>
      {message && <p className="message" role="status">{message}</p>}
      <div className="filters">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Название участка" aria-label="Поиск по названию" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус"><option value="">Любой статус</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Цель"><option value="">Любая цель</option>{Object.entries(TARGETS).map(([k, t]) => <option key={k} value={k}>{t.title}</option>)}</select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортировка"><option value="zonesHa">Сначала больше зон, га</option><option value="best">Сначала сильные зоны</option><option value="area">Сначала крупные</option><option value="created">Сначала новые</option></select>
      </div>
      <Panel title={`Найдено: ${list.length}`} className="flush">{list.length ? <SitesTable sites={list} thumbs={thumbs} go={go} /> : <p className="muted pad">Участков с такими условиями нет.</p>}</Panel>
    </>
  )
}

export function Works({ sites, update }) {
  const [done, setDone] = useState(false)
  const tasks = sites.flatMap((s) => s.tasks.map((t) => ({ ...t, site: s }))).filter((t) => done || !t.done)
  const samples = sites.flatMap((s) => s.samples.map((p) => ({ ...p, site: s })))
  const toggle = (t) => update(t.site.id, (s) => ({ tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))
  const save = () => download('Пробы.csv', toCsv([['Участок', 'Проба', 'Координаты', 'Элемент', 'Содержание', 'Единица', 'Дата'],
    ...samples.map((p) => [p.site.name, p.code, coord(p.at), p.element, p.value, p.unit, date(p.createdAt)])]), 'text/csv')
  return (
    <>
      <header className="bar"><h1>Работы и пробы</h1><button className="btn" onClick={save} disabled={!samples.length}><Download size={15} />Пробы CSV</button></header>
      <div className="cols">
        <Panel title="Задачи" className="w6 flush" aside={<label className="check"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />с выполненными</label>}>
          {tasks.length ? <Table><thead><tr><th /><th>Задача</th><th>Участок</th><th>Создана</th></tr></thead><tbody>
            {tasks.map((t) => <tr key={t.id}><td><input type="checkbox" checked={t.done} onChange={() => toggle(t)} aria-label={`Выполнено: ${t.text}`} /></td><td>{t.text}</td><td><a href={`#/site/${t.site.id}`}>{t.site.name}</a></td><td>{date(t.createdAt)}</td></tr>)}
          </tbody></Table> : <p className="muted pad">Задач нет. Их удобно создавать из списка зон на странице участка.</p>}
        </Panel>
        <Panel title="Журнал проб" className="w6 flush">
          {samples.length ? <Table><thead><tr><th>Проба</th><th>Участок</th><th>Элемент</th><th className="r">Содержание</th><th>Координаты</th></tr></thead><tbody>
            {samples.map((p) => <tr key={p.id}><td>{p.code}</td><td><a href={`#/site/${p.site.id}`}>{p.site.name}</a></td><td>{p.element}</td><td className="r">{p.value === '' ? 'в лаборатории' : `${p.value} ${p.unit}`}</td><td>{coord(p.at)}</td></tr>)}
          </tbody></Table> : <p className="muted pad">Проб нет. Добавьте первую на странице участка, вкладка «Работы».</p>}
        </Panel>
      </div>
    </>
  )
}
