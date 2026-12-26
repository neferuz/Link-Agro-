import { useEffect, useRef, useState } from 'react'
import { formatDate, formatIndex, formatShort } from '../lib/format.js'

const H = 250
const PAD = { l: 34, r: 16, t: 34, b: 28 }

export default function NdviChart({ points, activeDate, onPick }) {
  const box = useRef(null)
  const [width, setWidth] = useState(700)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const t0 = Date.parse(points[0].date)
  const t1 = Date.parse(points.at(-1).date)
  const x = (d) => PAD.l + ((Date.parse(d) - t0) / (t1 - t0 || 1)) * (width - PAD.l - PAD.r)
  const y = (v) => H - PAD.b - Math.max(0, Math.min(1, v)) * (H - PAD.t - PAD.b)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const area = `${line}L${x(points.at(-1).date)},${y(0)}L${x(points[0].date)},${y(0)}Z`
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a))
  const active = points.find((p) => p.date === activeDate)
  const shown = hover ?? active

  const months = []
  const step = width < 520 ? 2 : 1
  const cursor = new Date(t0)
  cursor.setUTCDate(1)
  cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  while (cursor.getTime() < t1) {
    if (cursor.getUTCMonth() % step === 0) months.push(cursor.toISOString())
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }
  const nearest = (event) => {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left
    return points.reduce((a, b) => (Math.abs(x(b.date) - px) < Math.abs(x(a.date) - px) ? b : a))
  }
  const tipX = shown && Math.max(70, Math.min(width - 70, x(shown.date)))

  return (
    <div className="chart" ref={box}>
      <svg width={width} height={H} role="group" aria-label="История NDVI за 13 месяцев"
        onPointerMove={(e) => setHover(nearest(e))} onPointerLeave={() => setHover(null)} onClick={(e) => onPick(nearest(e))}>
        <defs>
          <linearGradient id="ndvi-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2f9e5b" stopOpacity=".28" />
            <stop offset="1" stopColor="#2f9e5b" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={width - PAD.r} y1={y(v)} y2={y(v)} className="chart__grid" />
            {v * 2 === Math.round(v * 2) && <text x={PAD.l - 10} y={y(v) + 4} textAnchor="end">{v === 0.5 ? '0,5' : v}</text>}
          </g>
        ))}
        {months.map((m) => (
          <text key={m} x={x(m)} y={H - 6} textAnchor="middle">
            {new Date(m).toLocaleDateString('ru-RU', { month: 'short', timeZone: 'UTC' }).replace('.', '')}
          </text>
        ))}
        <path d={area} fill="url(#ndvi-area)" />
        {shown && <line x1={x(shown.date)} x2={x(shown.date)} y1={y(1)} y2={y(0)} className="chart__cross" />}
        <path d={line} className="chart__line" />
        {points.map((p) => (
          <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={p === shown ? 7 : 4.5}
            className={p === active ? 'chart__dot chart__dot--active' : 'chart__dot'}
            tabIndex={0} role="button" aria-label={`${formatDate(p.date)}, NDVI ${formatIndex(p.value)}. Показать на карте`}
            onFocus={() => setHover(p)} onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onPick(p)
              }
            }} />
        ))}
        {peak !== shown && (!shown || Math.abs(x(peak.date) - x(shown.date)) > 130) && (
          <text x={x(peak.date)} y={y(peak.value) - 14} textAnchor="middle" className="chart__peak">пик {formatIndex(peak.value)}</text>
        )}
      </svg>
      {shown && (
        <p className="chart__tip" style={{ left: tipX }}><b>{formatIndex(shown.value)}</b> {formatShort(shown.date)}</p>
      )}
    </div>
  )
}
