import { useEffect, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import { num } from '../lib/format.js'
import { RAMPS } from '../lib/layers.js'
import { histogram, quantiles } from '../lib/prospect.js'

/** Таблица, которая на телефоне превращается в карточки с подписями. */
export function Table({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    const heads = [...ref.current.querySelectorAll('thead th')].map((h) => h.textContent)
    ref.current.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => td.setAttribute('data-l', heads[i] ?? '')))
  })
  return <table ref={ref} className="grid-table grid-table--cards">{children}</table>
}

export const Panel = ({ title, aside, className = '', children }) => (
  <section className={`panel ${className}`}><header><h2>{title}</h2>{aside && <div className="panel__aside">{aside}</div>}</header><div className="panel__body">{children}</div></section>
)
export const Loading = ({ children }) => <p className="loading" role="status"><i className="spin" />{children}</p>
export const Failed = ({ children, onRetry }) => (
  <div className="failed" role="alert"><p>{children}</p>{onRetry && <button className="btn" onClick={onRetry}><RotateCw size={14} />Повторить</button>}</div>
)
export const Kpi = ({ label, value, unit, note }) => (
  <div className="kpi"><span>{label}</span><b>{value}{unit && <small> {unit}</small>}</b><em>{note}</em></div>
)
export const Status = ({ children }) => <span className="status" data-s={children}>{children}</span>

function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(400)
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(Math.max(220, e.contentRect.width)))
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return [ref, width]
}

/** Распределение значений слоя по участку. */
export function Histogram({ id, values, threshold }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const h = histogram(values)
  const H = 170
  const base = H - 22
  if (!h) return <p className="muted">Нет открытых пород для расчёта.</p>
  const top = Math.max(...h.counts)
  const total = h.counts.reduce((a, b) => a + b, 0)
  const step = (width - 8) / h.counts.length
  const x = (v) => 4 + ((v - h.min) / (h.max - h.min)) * (width - 8)
  const [mid] = quantiles(values, [0.5])
  const at = (i) => h.min + ((h.max - h.min) * i) / h.counts.length
  return (
    <div ref={ref}>
      <p className="readout">{hover == null ? <>Медиана <b>{num(mid, 2, 2)}</b></> : <><b>{num(at(hover), 2, 2)}…{num(at(hover + 1), 2, 2)}</b> занимает {num((h.counts[hover] / total) * 100, 1)} % открытых пород</>}</p>
      <svg width={width} height={H} role="img" aria-label={`Распределение, медиана ${num(mid, 2)}`} onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => setHover(Math.max(0, Math.min(h.counts.length - 1, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - 4) / step))))}>
        {h.counts.map((c, i) => (
          <rect key={i} x={4 + i * step} width={Math.max(1, step - 1)} y={base - (c / top) * (base - 14)} height={(c / top) * (base - 14)}
            fill={threshold != null && at(i) >= threshold ? '#c4511d' : RAMPS[id][2] === undefined || id === 'score' ? '#9fb0ba' : RAMPS[id][2]} opacity={hover == null || hover === i ? 1 : 0.55} />
        ))}
        <line x1="0" x2={width} y1={base} y2={base} className="axis" />
        {threshold != null && threshold < h.max && threshold > h.min && <><line x1={x(threshold)} x2={x(threshold)} y1="12" y2={base} className="mark" /><text x={x(threshold) - 5} y="20" textAnchor="end">порог</text></>}
        {[0, 0.5, 1].map((t) => <text key={t} x={4 + t * (width - 8)} y={H - 6} textAnchor={['start', 'middle', 'end'][t * 2]}>{num(h.min + (h.max - h.min) * t, 2, 2)}</text>)}
      </svg>
    </div>
  )
}

const WAVES = [['blue', 0.49, 'B2'], ['green', 0.56, 'B3'], ['red', 0.665, 'B4'], ['nir', 0.865, 'B8A'], ['swir16', 1.61, 'B11'], ['swir22', 2.19, 'B12']]

/** Средний спектр: аномальные зоны против фона. */
export function Spectrum({ bands, layers, zones }) {
  const [ref, width] = useWidth()
  const H = 170
  const inZone = new Set(zones.flatMap((z) => z.pixels))
  const pickMedian = (band, test) => quantiles(bands[band].filter((v, i) => Number.isFinite(layers.iron[i]) && test(i)), [0.5])?.[0]
  const rows = WAVES.map(([b, w, code]) => ({ w, code, back: pickMedian(b, (i) => !inZone.has(i)), zone: inZone.size ? pickMedian(b, (i) => inZone.has(i)) : null }))
  if (rows[0].back == null) return <p className="muted">Нет открытых пород для расчёта.</p>
  const top = Math.max(...rows.flatMap((r) => [r.back, r.zone ?? 0])) * 1.12
  const x = (w) => 34 + ((w - 0.45) / 1.8) * (width - 44)
  const y = (v) => H - 24 - (v / top) * (H - 36)
  const path = (k) => rows.map((r, i) => `${i ? 'L' : 'M'}${x(r.w)},${y(r[k])}`).join('')
  return (
    <div ref={ref}>
      <p className="readout legendline"><span><i style={{ background: '#c4511d' }} />Аномальные зоны</span><span><i style={{ background: '#5d7482' }} />Фон участка</span></p>
      <svg width={width} height={H} role="img" aria-label="Отражение по каналам в аномальных зонах и на фоне">
        {[0, 0.5, 1].map((t) => <g key={t}><line x1="34" x2={width - 8} y1={y(top * t * 0.9)} y2={y(top * t * 0.9)} className="grid" /><text x="28" y={y(top * t * 0.9) + 4} textAnchor="end">{num(top * t * 90, 0)}%</text></g>)}
        {rows.map((r, i) => <text key={r.code} x={x(r.w)} y={H - 6} textAnchor="middle">{width < 460 && i === 1 ? '' : r.code}</text>)}
        <path d={path('back')} fill="none" stroke="#5d7482" strokeWidth="2" />
        {inZone.size > 0 && <path d={path('zone')} fill="none" stroke="#c4511d" strokeWidth="2" />}
        {rows.map((r) => (
          <g key={r.code}>
            <title>{`${r.code}, ${r.w} мкм. Фон ${num(r.back * 100)} %${r.zone != null ? `, зоны ${num(r.zone * 100)} %` : ''}`}</title>
            <rect x={x(r.w) - 14} y="0" width="28" height={H - 22} fill="transparent" />
            <circle cx={x(r.w)} cy={y(r.back)} r="4" fill="#5d7482" />
            {r.zone != null && <circle cx={x(r.w)} cy={y(r.zone)} r="4" fill="#c4511d" />}
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Столбцы по годам. */
export function YearBars({ rows }) {
  const [ref, width] = useWidth()
  const H = 190
  const top = Math.max(...rows.map((r) => r.ha), 1)
  const step = (width - 8) / rows.length
  return (
    <div ref={ref}>
      <svg width={width} height={H} role="img" aria-label={rows.map((r) => `${r.year}: ${num(r.ha, 0)} га`).join(', ')}>
        {rows.map((r, i) => {
          const h = (r.ha / top) * (H - 48)
          return (
            <g key={r.year}>
              <title>{`${r.year}: ${num(r.ha, 0)} га, ${num(r.share * 100, 1)} % участка`}</title>
              <rect x={4 + i * step + step * 0.16} width={step * 0.68} y={H - 24 - h} height={Math.max(1, h)} rx="2" fill={i === rows.length - 1 ? '#c4511d' : '#7f9ba6'} />
              <text x={4 + (i + 0.5) * step} y={H - 30 - h} textAnchor="middle" className="strong">{i ? num(r.ha, 0) : 'база'}</text>
              <text x={4 + (i + 0.5) * step} y={H - 7} textAnchor="middle">{r.year}</text>
            </g>
          )
        })}
        <line x1="0" x2={width} y1={H - 24} y2={H - 24} className="axis" />
      </svg>
    </div>
  )
}

/** Разрез рельефа по линии. points: [{ m, h }] */
export function Profile({ points }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const H = 190
  const seen = points.filter((p) => Number.isFinite(p.h))
  if (seen.length < 2) return <p className="muted">Линия проходит вне участка. Проведите её внутри контура.</p>
  const min = Math.min(...seen.map((p) => p.h))
  const max = Math.max(...seen.map((p) => p.h))
  const len = points.at(-1).m
  const x = (m) => 44 + (m / len) * (width - 54)
  const y = (h) => H - 24 - ((h - min) / (max - min || 1)) * (H - 44)
  const line = seen.map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)},${y(p.h).toFixed(1)}`).join('')
  const move = (e) => {
    const m = ((e.clientX - e.currentTarget.getBoundingClientRect().left - 44) / (width - 54)) * len
    setHover(seen.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a)))
  }
  return (
    <div ref={ref}>
      <p className="readout">{hover ? <><b>{num(hover.h, 0)} м</b> на {num(hover.m / 1000, 2)} км от точки А</> : <>Длина <b>{num(len / 1000, 2)} км</b>, перепад <b>{num(max - min, 0)} м</b></>}</p>
      <svg width={width} height={H} role="img" aria-label={`Разрез, перепад ${num(max - min, 0)} м`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[min, (min + max) / 2, max].map((h) => <g key={h}><line x1="44" x2={width - 10} y1={y(h)} y2={y(h)} className="grid" /><text x="38" y={y(h) + 4} textAnchor="end">{num(h, 0)}</text></g>)}
        <path d={`${line}L${x(seen.at(-1).m)},${H - 24}L${x(seen[0].m)},${H - 24}Z`} fill="#e3d3bd" />
        <path d={line} fill="none" stroke="#7a4d28" strokeWidth="2" />
        {hover && <circle cx={x(hover.m)} cy={y(hover.h)} r="5" fill="#fff" stroke="#7a4d28" strokeWidth="2" />}
        <text x="44" y={H - 7}>А</text><text x={width - 10} y={H - 7} textAnchor="end">Б, {num(len / 1000, 1)} км</text>
      </svg>
    </div>
  )
}
