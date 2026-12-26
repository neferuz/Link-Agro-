import { useState } from 'react'
import { ListPlus, Radar } from 'lucide-react'
import { Kpi, Loading, Panel, Table } from '../components/ui.jsx'
import { watchSite } from '../engine.js'
import { date, num, pct } from '../lib/format.js'

const level = (w) => (!w ? 'Не проверен' : w.failed ? 'Ошибка' : w.none ? 'Нет снимка' : w.share >= 0.05 ? 'Сильные изменения' : w.share >= 0.01 ? 'Есть изменения' : 'Спокойно')

export default function Monitor({ sites, update }) {
  const [busy, setBusy] = useState(null)
  const check = async (list) => {
    for (const site of list) {
      setBusy(site.id)
      try {
        update(site.id, { watch: await watchSite(site) })
      } catch (error) {
        console.error(error)
        update(site.id, { watch: { checked: new Date().toISOString(), failed: true } })
      }
    }
    setBusy(null)
  }
  const task = (s) => update(s.id, (x) => ({ tasks: [{ id: crypto.randomUUID(), text: `Проверить изменения: ${num(s.watch.ha, 0)} га к ${date(s.watch.to)}`, done: false, createdAt: new Date().toISOString() }, ...x.tasks] }))
  const ok = sites.filter((s) => s.watch && !s.watch.none && !s.watch.failed)
  const name = sites.find((s) => s.id === busy)?.name
  return (
    <>
      <header className="bar"><h1>Мониторинг</h1>{busy && <Loading>Проверяем: {name}</Loading>}<button className="btn btn--main" onClick={() => check(sites)} disabled={Boolean(busy) || !sites.length}><Radar size={15} />Проверить все</button></header>
      <div className="kpis">
        <Kpi label="Под наблюдением" value={sites.length} note={`${ok.length} проверено`} />
        <Kpi label="Изменилось за год" value={num(ok.reduce((a, s) => a + s.watch.ha, 0), 0)} unit="га" note="по всем участкам" />
        <Kpi label="Сильные изменения" value={ok.filter((s) => s.watch.share >= 0.05).length} note="больше 5 % площади" />
        <Kpi label="Спокойно" value={ok.filter((s) => s.watch.share < 0.01).length} note="меньше 1 % площади" />
      </div>
      <Panel title="Участки" className="flush" aside="свежий снимок против того же сезона год назад">
        {sites.length ? <div className="scroll"><Table><thead><tr><th>Участок</th><th>Состояние</th><th className="r">Изменилось, га</th><th className="r">Доля</th><th>Было</th><th>Стало</th><th>Проверен</th><th /></tr></thead><tbody>
          {sites.map((s) => {
            const w = s.watch
            const good = w && !w.none && !w.failed
            return (
              <tr key={s.id}><td><a href={`#/site/${s.id}`}>{s.name}</a></td><td><span className="status" data-w={level(w)}>{busy === s.id ? 'Проверяем' : level(w)}</span></td>
                <td className="r">{good ? num(w.ha, 0) : '–'}</td><td className="r">{good ? pct(w.share, 1) : '–'}</td><td>{good ? date(w.from) : '–'}</td><td>{good ? date(w.to) : '–'}</td><td>{w ? date(w.checked) : '–'}</td>
                <td className="r"><button className="link" disabled={Boolean(busy)} onClick={() => check([s])}>Проверить</button>{good && w.ha >= 1 && <button className="link" onClick={() => task(s)} aria-label={`Создать задачу: ${s.name}`}><ListPlus size={14} /> В задачи</button>}</td></tr>
            )
          })}
        </tbody></Table></div> : <p className="muted pad">Участков пока нет. Добавьте их из раздела «Шахты и рудники».</p>}
      </Panel>
      <p className="muted" style={{ marginTop: 10 }}>Изменения видны от 20 м. Поздней осенью и зимой тени длиннее, поэтому точность ниже. Причиной могут быть добыча, отвалы, стройка, вода, снег или растительность. Проверка запускается кнопкой, сама по расписанию она не идёт.</p>
    </>
  )
}
