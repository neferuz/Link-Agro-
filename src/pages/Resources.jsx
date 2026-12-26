import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Kpi, Panel, Table } from '../components/ui.jsx'
import { analyzeSite, evaluate } from '../engine.js'
import { date, num } from '../lib/format.js'
import { estimate } from '../lib/files.js'

const START = { metal: 'Медь', area: '', thickness: '20', density: '2.7', grade: '', unit: '%', recovery: '85', price: '' }
const read = (v) => Number(String(v).replace(',', '.'))
const tons = (v) => (v >= 1e6 ? [num(v / 1e6, 2), 'млн т'] : v >= 1000 ? [num(v / 1000, 1), 'тыс. т'] : v >= 1 ? [num(v, 1), 'т'] : [num(v * 1000, 1), 'кг'])

export default function Resources({ sites, update }) {
  const [id, setId] = useState(sites[0]?.id ?? '')
  const [zones, setZones] = useState([])
  const [f, setF] = useState(START)
  const site = sites.find((s) => s.id === id)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  useEffect(() => {
    let live = true
    setZones([])
    if (site) analyzeSite(site).then(({ analysis }) => live && setZones(evaluate(site, analysis).zones.slice(0, 30)), console.error)
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const v = { ...f, area: read(f.area), thickness: read(f.thickness), density: read(f.density), grade: read(f.grade), recovery: read(f.recovery), price: read(f.price) || 0 }
  const ok = [v.area, v.thickness, v.density, v.grade, v.recovery].every((x) => Number.isFinite(x) && x > 0) && v.recovery <= 100 && (v.unit !== '%' || v.grade <= 100) && v.price >= 0
  const r = ok ? estimate(v) : null
  const span = (k) => (r ? `от ${tons(r.low[k]).join(' ')} до ${tons(r.high[k]).join(' ')}` : 'заполните поля')
  const rows = sites.flatMap((s) => (s.estimates ?? []).map((e) => ({ ...e, site: s })))
  const save = () => update(id, (s) => ({ estimates: [{ ...v, id: crypto.randomUUID(), createdAt: new Date().toISOString() }, ...(s.estimates ?? [])] }))
  const field = (k, label, props) => <label>{label}<input value={f[k]} onChange={set(k)} inputMode="decimal" {...props} /></label>
  return (
    <>
      <header className="bar"><h1>Расчёт ресурсов</h1></header>
      <div className="kpis kpis--3">
        <Kpi label="Руда" value={r ? tons(r.base.ore)[0] : '–'} unit={r && tons(r.base.ore)[1]} note={span('ore')} />
        <Kpi label={`${f.metal || 'Металл'} после извлечения`} value={r ? tons(r.base.metal)[0] : '–'} unit={r && tons(r.base.metal)[1]} note={span('metal')} />
        <Kpi label="Стоимость металла" value={r?.base.value ? num(r.base.value / 1e6, 1) : '–'} unit={r?.base.value ? 'млн $' : ''} note={r?.base.value ? `от ${num(r.low.value / 1e6, 1)} до ${num(r.high.value / 1e6, 1)} млн $, без затрат` : 'укажите цену'} />
      </div>
      <div className="cols">
        <Panel title="Исходные данные" className="w5">
          <div className="form form--2">
            <label className="full">Участок<select value={id} onChange={(e) => setId(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="full">Взять площадь из зоны<select value="" disabled={!zones.length} onChange={(e) => setF((x) => ({ ...x, area: String(Number(zones[e.target.value].area.toFixed(2))) }))}><option value="">{zones.length ? 'выберите зону' : 'зоны не найдены или ещё считаются'}</option>{zones.map((z, i) => <option key={z.id} value={i}>Зона {z.id}: {num(z.area, 1)} га</option>)}</select></label>
            {field('metal', 'Металл', { inputMode: 'text', maxLength: 30 })}
            {field('area', 'Площадь, га')}
            {field('thickness', 'Мощность, м')}
            {field('density', 'Плотность, т/м³')}
            {field('grade', 'Содержание')}
            <label>Единица<select value={f.unit} onChange={set('unit')}><option>%</option><option>г/т</option></select></label>
            {field('recovery', 'Извлечение, %')}
            {field('price', `Цена, $ за ${f.unit === '%' ? 'тонну' : 'грамм'}`)}
            <button className="btn btn--main full" disabled={!ok || !site} onClick={save}><Save size={15} />Сохранить расчёт</button>
          </div>
        </Panel>
        <Panel title="Как считается" className="w7">
          <ul className="notes">
            <li>Руда = площадь × мощность × плотность.</li>
            <li>Металл = руда × содержание × извлечение.</li>
            <li>Диапазон: мощность и содержание одновременно на 30 % ниже и на 30 % выше.</li>
          </ul>
          <p className="caution">Это прикидка по вашим числам, а не запасы. Спутник даёт только площадь зоны. Мощность и содержание берутся из бурения и проб, без них результат условный и не годится для решений о вложениях.</p>
        </Panel>
        <Panel title={`Сохранённые расчёты: ${rows.length}`} className="w12 flush">
          {rows.length ? <Table><thead><tr><th>Участок</th><th>Металл</th><th className="r">Площадь, га</th><th className="r">Мощность, м</th><th className="r">Содержание</th><th className="r">Руда</th><th className="r">Металл</th><th>Дата</th><th /></tr></thead><tbody>
            {rows.map((e) => {
              const x = estimate(e).base
              return <tr key={e.id}><td><a href={`#/site/${e.site.id}`}>{e.site.name}</a></td><td>{e.metal}</td><td className="r">{num(e.area, 1)}</td><td className="r">{num(e.thickness, 1)}</td><td className="r">{num(e.grade, 3)} {e.unit}</td><td className="r">{tons(x.ore).join(' ')}</td><td className="r">{tons(x.metal).join(' ')}</td><td>{date(e.createdAt)}</td>
                <td className="r"><button className="x" aria-label={`Удалить расчёт: ${e.site.name}, ${e.metal}`} onClick={() => update(e.site.id, (s) => ({ estimates: s.estimates.filter((y) => y.id !== e.id) }))}>×</button></td></tr>
            })}
          </tbody></Table> : <p className="muted pad">Сохранённых расчётов нет.</p>}
        </Panel>
      </div>
    </>
  )
}
