import {
  CircleCheck, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, Info, Leaf,
  RotateCw, Sparkles, Sun, Thermometer, TriangleAlert, Wind,
} from 'lucide-react'
import { verdict } from '../lib/advice.js'
import { formatIndex, formatNumber, formatWeekday } from '../lib/format.js'
import { LAYERS, levelOf, zones } from '../lib/indices.js'
import { soilTexture } from '../services/soil.js'

export function Card({ title, note, area, children, busy, action }) {
  return (
    <section className={`card card--${area}`} aria-busy={busy || undefined}>
      <header className="card__head">
        <div><h2>{title}</h2>{note && <p>{note}</p>}</div>
        {action}
      </header>
      {children}
    </section>
  )
}

export const Skeleton = ({ rows = 4, label }) => (
  <div className="skeleton" role="status">
    <span className="sr">{label}</span>
    {Array.from({ length: rows }, (_, i) => <i key={i} style={{ width: `${100 - i * 13}%` }} />)}
  </div>
)

export const Failed = ({ children, onRetry }) => (
  <div className="failed" role="alert">
    <p>{children}</p>
    <button className="btn" onClick={onRetry}><RotateCw size={16} />Повторить</button>
  </div>
)

const KPI_ICON = { ndvi: Leaf, ndmi: Droplets, ndre: Sparkles }

/** Плитка индекса. Нажатие переключает слой карты. */
export function IndexTile({ id, value, active, onSelect, loading, delta }) {
  const layer = LAYERS[id]
  const Icon = KPI_ICON[id]
  const at = Math.min(100, Math.max(0, ((value - layer.min) / (layer.max - layer.min)) * 100))
  return (
    <button className={`tile tile--${id}`} aria-pressed={active} onClick={onSelect} disabled={!loading && value == null}>
      <span className="tile__top"><i className="tile__icon"><Icon size={18} /></i>{layer.title}<small>{layer.code}</small></span>
      {loading ? <Skeleton rows={2} label="Загружаем" /> : value == null ? <span className="tile__empty">Нет ясного снимка</span> : (
        <>
          <span className="tile__value">{formatIndex(value)}<em>{levelOf(id, value)}</em></span>
          <span className="gauge" style={{ background: `linear-gradient(90deg, ${layer.ramp.join(', ')})` }}><i style={{ left: `${at}%` }} /></span>
          <span className="tile__foot">{delta ?? layer.hint}</span>
        </>
      )}
    </button>
  )
}

export function WaterTile({ weather }) {
  const w = weather.data
  return (
    <div className="tile tile--water">
      <span className="tile__top"><i className="tile__icon"><Thermometer size={18} /></i>Почва сейчас</span>
      {weather.status === 'loading' ? <Skeleton rows={2} label="Загружаем" /> : !w ? <span className="tile__empty">Нет данных</span> : (
        <>
          <span className="tile__value">{formatNumber(w.soilTemp)}°<em>на глубине 6 см</em></span>
          <span className="tile__pair">
            <span><Droplets size={15} /> {formatNumber(w.moisture.mid * 100, 0)} % влаги</span>
            <span><Wind size={15} /> {formatNumber(w.wind)} м/с</span>
          </span>
          <span className="tile__foot">Воздух {formatNumber(w.air)} °C</span>
        </>
      )}
    </div>
  )
}

const R = 58
const LEN = 2 * Math.PI * R

export function Condition({ field, image, soilTemp, onRetry }) {
  if (image.status === 'loading') return <Skeleton rows={7} label="Ищем ясный снимок и считаем пиксели" />
  if (image.status === 'error') return <Failed onRetry={onRetry}>Не удалось загрузить снимок. Проверьте интернет.</Failed>
  const result = image.data
  if (image.status !== 'ready' || !result?.stats.ndvi) {
    return (
      <p className="note">{image.skipped?.snow > image.skipped?.cloud
        ? 'На последних снимках поле под снегом. Выберите более раннюю дату на графике.'
        : 'Ясного снимка нет: мешали облака. Выберите другую дату на графике.'}</p>
    )
  }
  const parts = zones(result.layers.ndvi)
  let start = 0
  return (
    <div className="condition">
      <p className="condition__verdict">{verdict(result.stats.ndvi, soilTemp)}</p>
      <div className="condition__body">
        <svg viewBox="0 0 150 150" className="donut" role="img" aria-label={parts.map((z) => `${z.label} ${Math.round(z.share * 100)} %`).join(', ')}>
          <circle cx="75" cy="75" r={R} className="donut__track" />
          {parts.filter((z) => z.share > 0.004).map((z) => {
            const offset = start
            start += z.share
            const gap = z.share > 0.99 ? 0 : 2
            return <circle key={z.id} cx="75" cy="75" r={R} stroke={z.color} className="donut__part"
              strokeDasharray={`${Math.max(1, z.share * LEN - gap)} ${LEN}`} strokeDashoffset={-offset * LEN} />
          })}
          <text x="75" y="78" className="donut__value">{formatNumber(field.area, 1)}</text>
          <text x="75" y="96" className="donut__unit">га</text>
        </svg>
        <ul className="zones">
          {parts.map((z) => (
            <li key={z.id}><i style={{ background: z.color }} /><span>{z.label}</span><b>{formatNumber(z.share * field.area * result.share.ok, 1)} га</b></li>
          ))}
        </ul>
      </div>
      {result.share.ok < 0.98 && <p className="hint">Видно {formatNumber(result.share.ok * 100, 0)} % поля, остальное под облаком, тенью или снегом.</p>}
    </div>
  )
}

const TIP_ICON = { warn: TriangleAlert, info: Info, ok: CircleCheck }

export const Tips = ({ tips }) => (
  <ul className="tips">
    {tips.map((t) => {
      const Icon = TIP_ICON[t.level]
      return <li key={t.title} className={`tip tip--${t.level}`}><i><Icon size={18} aria-hidden="true" /></i><div><h3>{t.title}</h3><p>{t.text}</p></div></li>
    })}
  </ul>
)

function weatherIcon(code) {
  if (code === 0) return [Sun, 'ясно']
  if (code <= 2) return [CloudSun, 'малооблачно']
  if (code === 3) return [Cloud, 'облачно']
  if (code <= 48) return [CloudFog, 'туман']
  if (code <= 57) return [CloudDrizzle, 'морось']
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return [CloudSnow, 'снег']
  if (code >= 95) return [CloudLightning, 'гроза']
  return [CloudRain, 'дождь']
}

export function Weather({ data }) {
  const low = Math.min(...data.days.map((d) => d.min))
  const high = Math.max(...data.days.map((d) => d.max))
  const span = high - low || 1
  const most = Math.max(data.rain, data.et0, 1)
  return (
    <>
      <ol className="days">
        {data.days.map((d, i) => {
          const [Icon, text] = weatherIcon(d.code)
          return (
            <li key={d.date}>
              <span>{i === 0 ? 'сегодня' : formatWeekday(d.date)}</span>
              <Icon size={24} aria-label={text} className={d.code <= 2 ? 'sunny' : ''} />
              <b>{formatNumber(d.max, 0)}°</b>
              <span className="days__bar"><i style={{ top: `${((high - d.max) / span) * 100}%`, bottom: `${((d.min - low) / span) * 100}%` }} /></span>
              <span>{formatNumber(d.min, 0)}°</span>
              <small className={d.rain >= 0.1 ? 'wet' : ''}>{d.rain >= 0.1 ? `${formatNumber(d.rain)} мм` : 'сухо'}</small>
            </li>
          )
        })}
      </ol>
      <dl className="balance">
        <div><dt>Осадки за 7 дней</dt><dd>{formatNumber(data.rain, 0)} мм</dd><span><i style={{ width: `${(data.rain / most) * 100}%`, background: 'var(--water)' }} /></span></div>
        <div><dt>Испарится</dt><dd>{formatNumber(data.et0, 0)} мм</dd><span><i style={{ width: `${(data.et0 / most) * 100}%`, background: 'var(--sun)' }} /></span></div>
      </dl>
    </>
  )
}

export function Moisture({ data }) {
  const rows = [['0–1 см', data.top], ['3–9 см', data.mid], ['9–27 см', data.deep]]
  return (
    <>
      <ul className="strata">
        {rows.map(([depth, v]) => (
          <li key={depth}>
            <span>{depth}</span><b>{v == null ? '–' : `${formatNumber(v * 100, 0)} %`}</b>
            <i style={{ width: `${Math.min(100, ((v ?? 0) / 0.5) * 100)}%` }} />
          </li>
        ))}
      </ul>
      <p className="hint">Доля воды в объёме почвы по модели Open-Meteo. Полив отдельного поля она не видит.</p>
    </>
  )
}

export function Soil({ data }) {
  const parts = [['Глина', data.clay, '#8a5530'], ['Пыль', data.silt, '#c08a55'], ['Песок', data.sand, '#e8c58c']]
  const ph = Math.min(100, Math.max(0, ((data.ph - 4) / 6) * 100))
  return (
    <div className="soil">
      <p className="soil__type">{soilTexture(data)}</p>
      <div className="soil__mix" aria-hidden="true">{parts.map(([n, v, c]) => <i key={n} style={{ flexGrow: v, background: c }} />)}</div>
      <ul className="soil__legend">{parts.map(([n, v, c]) => <li key={n}><i style={{ background: c }} />{n} <b>{formatNumber(v, 0)} %</b></li>)}</ul>
      <div className="soil__ph">
        <p><span>Кислотность</span><b>pH {formatNumber(data.ph)}</b></p>
        <span className="gauge gauge--ph"><i style={{ left: `${ph}%` }} /></span>
        <p className="hint"><span>кислая</span><span>нейтральная</span><span>щелочная</span></p>
      </div>
      <dl className="soil__facts">
        <div><dt>Гумус</dt><dd>{formatNumber(data.humus)} %</dd></div>
        <div><dt>Общий азот</dt><dd>{formatNumber(data.nitrogen)} г/кг</dd></div>
      </dl>
      <p className="hint">Модель SoilGrids, точность 250 м. Перед внесением удобрений сдайте пробу в лабораторию.</p>
    </div>
  )
}

/** Маленький контур поля для списка. */
export function FieldShape({ ring, color = '#2f9e5b' }) {
  const lats = ring.map((p) => p[0])
  const lngs = ring.map((p) => p[1])
  const south = Math.min(...lats)
  const north = Math.max(...lats)
  const west = Math.min(...lngs)
  const k = Math.cos((south * Math.PI) / 180)
  const w = (Math.max(...lngs) - west) * k
  const h = north - south
  const s = 28 / Math.max(w, h)
  const d = ring.map(([lat, lng]) => `${20 + ((lng - west) * k - w / 2) * s},${20 + (north - lat - h / 2) * s}`).join(' ')
  return <svg viewBox="0 0 40 40" className="shape" aria-hidden="true"><polygon points={d} fill={color} fillOpacity=".3" stroke={color} strokeWidth="2" strokeLinejoin="round" /></svg>
}
