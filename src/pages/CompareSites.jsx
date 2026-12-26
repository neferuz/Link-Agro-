import { useEffect, useMemo, useState } from 'react'
import { Failed, Loading, Panel } from '../components/ui.jsx'
import { analyzeSite, evaluate } from '../engine.js'
import { date, num, pct } from '../lib/format.js'
import { LAYER_LIST, css, drawLayer, layerRange } from '../lib/layers.js'
import { INDICES, TARGETS, quantiles } from '../lib/prospect.js'

const LAYERS = LAYER_LIST.filter((l) => l.id === 'score' || INDICES[l.id] || l.id === 'swir')

export default function CompareSites({ sites }) {
  const [ids, setIds] = useState(() => sites.slice(0, 3).map((s) => s.id))
  const [layer, setLayer] = useState('clay')
  const [data, setData] = useState({})
  const chosen = sites.filter((s) => ids.includes(s.id))
  const key = chosen.map((s) => s.id).join()

  useEffect(() => {
    let live = true
    chosen.forEach((s) => analyzeSite(s).then(
      ({ analysis }) => live && setData((d) => ({ ...d, [s.id]: { analysis, ...evaluate(s, analysis) } })),
      (error) => {
        console.error(error)
        if (live) setData((d) => ({ ...d, [s.id]: { failed: true } }))
      },
    ))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const ready = chosen.filter((s) => data[s.id]?.analysis)
  // Общая шкала: один цвет значит одно и то же на всех участках.
  const range = useMemo(() => {
    if (!INDICES[layer]) return undefined
    const all = ready.map((s) => layerRange(layer, data[s.id].analysis.layers[layer]))
    return all.length ? [Math.min(...all.map((r) => r[0])), Math.max(...all.map((r) => r[1]))] : undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, data, key])
  const images = useMemo(() => Object.fromEntries(ready.map((s) => [s.id, drawLayer(layer, { analysis: data[s.id].analysis, score: data[s.id].score, ring: s.ring, size: 420, range })])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layer, data, key, range])
  const medians = (id) => ready.map((s) => quantiles(data[s.id].analysis.layers[id], [0.5])?.[0] ?? 0)
  const toggle = (id) => setIds((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id].slice(-4)))

  return (
    <>
      <header className="bar"><h1>Сравнение участков</h1><label>Слой<select value={layer} onChange={(e) => setLayer(e.target.value)}>{LAYERS.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label></header>
      <div className="chips" role="group" aria-label="Участки для сравнения, до четырёх">{sites.map((s) => <button key={s.id} className="btn" aria-pressed={ids.includes(s.id)} onClick={() => toggle(s.id)}>{s.name}</button>)}</div>
      {range && <p className="scale scale--page">Общая шкала {num(range[0], 2, 2)}<i style={{ background: css(layer) }} />{num(range[1], 2, 2)}</p>}
      {!chosen.length && <p className="muted">Выберите участки, до четырёх сразу.</p>}
      <div className="versus">
        {chosen.map((s) => {
          const d = data[s.id]
          return (
            <Panel key={s.id} title={<a href={`#/site/${s.id}`}>{s.name}</a>} aside={TARGETS[s.target].title}>
              {!d ? <Loading>Считаем участок</Loading> : d.failed ? <Failed>Снимок не загрузился.</Failed> : <>
                <div className="versus__pic">{images[s.id] && <img src={images[s.id].url} alt={`${s.name}: слой`} />}</div>
                <dl className="facts">
                  <div><dt>Площадь</dt><dd>{num(s.area / 100, 1)} км²</dd></div>
                  <div><dt>Открытые породы</dt><dd>{pct(d.analysis.share.exposed)}</dd></div>
                  <div><dt>Аномальные зоны</dt><dd>{d.zones.length}, {num(d.zones.reduce((a, z) => a + z.area, 0), 0)} га</dd></div>
                  {Object.entries(INDICES).map(([k, x]) => {
                    const all = medians(k)
                    const v = quantiles(d.analysis.layers[k], [0.5])?.[0]
                    return <div key={k} className={v === Math.max(...all) && all.length > 1 ? 'best' : ''}><dt>{x.title}</dt><dd>{num(v, 2, 2)}</dd></div>
                  })}
                  <div><dt>Снимок</dt><dd>{date(d.analysis.date)}</dd></div>
                </dl></>}
            </Panel>
          )
        })}
      </div>
      <p className="muted">Для индексов показана медиана по открытым породам, самое высокое значение выделено. Оценка и зоны считаются относительно своего участка, поэтому между участками сравнивайте индексы, а не число зон.</p>
    </>
  )
}
