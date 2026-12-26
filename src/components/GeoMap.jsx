import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const BASES = { World_Imagery: 'Спутник', World_Topo_Map: 'Топокарта' }

function show(map, view) {
  if (view.ring) map.fitBounds(view.ring, { padding: [24, 24], maxZoom: 17, animate: false })
  else map.setView(view.center, view.zoom, { animate: false })
}
const text = (s) => {
  const el = document.createElement('span')
  el.textContent = s
  return el
}
const pin = (cls, label = '') => {
  const el = text(label)
  el.className = cls
  return L.divIcon({ className: 'pin', html: el, iconSize: [22, 22] })
}

export default function GeoMap({ shapes = [], overlays = [], markers = [], dots, line, measure, capture, probe, draft, view, onPoint, onClose, onShape, onMarker, opacity = 1 }) {
  const box = useRef(null)
  const map = useRef(null)
  const groups = useRef({})
  const live = useRef({})
  const [base, setBase] = useState('World_Imagery')
  live.current = { capture, onPoint, onClose, onShape, onMarker }
  const viewRef = useRef(view)

  useEffect(() => {
    const m = L.map(box.current, { zoomControl: false, doubleClickZoom: false, zoomSnap: 0.25, zoomDelta: 1 }).setView([41.2, 65.5], 6)
    L.control.zoom({ position: 'topright' }).addTo(m)
    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(m)
    m.attributionControl.setPrefix(false)
    for (const k of ['base', 'image', 'shapes', 'dots', 'line', 'tools', 'markers', 'draft']) groups.current[k] = L.layerGroup().addTo(m)
    m.on('click', (e) => live.current.onPoint?.([e.latlng.lat, e.latlng.lng]))
    m.on('dragstart', () => {
      viewRef.current = null
    })
    const observer = new ResizeObserver(() => {
      m.invalidateSize({ animate: false })
      if (viewRef.current) show(m, viewRef.current)
    })
    observer.observe(box.current)
    // На бумаге карта уже, чем на экране: перед печатью вписываем участок заново.
    const el = box.current
    const paper = (width, height) => {
      el.style.width = width
      el.style.height = height
      m.invalidateSize({ animate: false })
      if (viewRef.current) show(m, viewRef.current)
    }
    const before = () => paper('716px', '500px')
    const after = () => paper('', '')
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    map.current = m
    return () => {
      observer.disconnect()
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
      m.remove()
    }
  }, [])

  useEffect(() => {
    const g = groups.current.base
    g.clearLayers()
    L.tileLayer(`${ESRI}/${base}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 17, attribution: 'Esri, Maxar | Copernicus Sentinel-2' }).addTo(g)
    if (base === 'World_Imagery') L.tileLayer(`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 17 }).addTo(g)
  }, [base])

  useEffect(() => {
    viewRef.current = view
    if (view) show(map.current, view)
  }, [view])

  useEffect(() => {
    const g = groups.current.image
    g.clearLayers()
    overlays.filter(Boolean).forEach((o) => L.imageOverlay(o.url, o.bounds, { opacity: o.solid ? 1 : opacity }).addTo(g))
  }, [overlays, opacity])

  useEffect(() => {
    const g = groups.current.shapes
    g.clearLayers()
    for (const s of shapes) {
      const p = L.polygon(s.ring, { color: s.color ?? '#ffffff', weight: 2, fillOpacity: s.id ? 0.18 : 0, interactive: Boolean(s.id) }).addTo(g)
      if (s.id) {
        p.bindTooltip(text(s.name), { permanent: true, direction: 'top', className: 'maplabel' })
        p.on('click', () => live.current.onShape?.(s.id))
      }
    }
  }, [shapes])

  useEffect(() => {
    const g = groups.current.markers
    g.clearLayers()
    for (const k of markers) {
      const m = L.marker(k.at, { icon: pin(`pin__${k.kind}`, k.label), keyboard: false, zIndexOffset: k.kind === 'zone' ? 500 : 0 }).addTo(g)
      m.bindTooltip(text(k.title))
      m.on('click', (e) => {
        // Во время выбора точки значки не должны перехватывать нажатие.
        if (live.current.capture) live.current.onPoint([e.latlng.lat, e.latlng.lng])
        else if (k.id != null) live.current.onMarker?.(k)
      })
    }
  }, [markers])

  // Много точек рисуем на canvas: сотни значков в DOM тормозят карту.
  useEffect(() => {
    const g = groups.current.dots
    g.clearLayers()
    const renderer = L.canvas()
    for (const d of dots ?? []) {
      const c = L.circleMarker(d.at, { renderer, radius: d.active ? 10 : 5.5, color: d.active ? '#1a252c' : '#fff', weight: d.active ? 3 : 1.5, fillColor: d.color, fillOpacity: 1, bubblingMouseEvents: false }).addTo(g)
      c.bindTooltip(text(d.title))
      c.on('click', () => live.current.onMarker?.(d))
    }
  }, [dots])

  useEffect(() => {
    const g = groups.current.line
    g.clearLayers()
    if (!line?.length) return
    L.polyline(line, { color: '#fff', weight: 5, interactive: false }).addTo(g)
    L.polyline(line, { color: '#0d5563', weight: 3, interactive: false }).addTo(g)
    line.forEach((p, i) => L.marker(p, { icon: pin('pin__zone pin__end', 'АБ'[i]), interactive: false }).addTo(g))
  }, [line])

  useEffect(() => {
    const g = groups.current.tools
    g.clearLayers()
    if (measure?.length) {
      L.polygon(measure, { color: '#ffd23f', weight: 2, dashArray: '5 4', fillOpacity: 0.1, interactive: false }).addTo(g)
      measure.forEach((p) => L.circleMarker(p, { radius: 4, color: '#1a252c', weight: 2, fillColor: '#ffd23f', fillOpacity: 1, interactive: false }).addTo(g))
    }
    if (probe) L.circleMarker(probe, { radius: 8, color: '#fff', weight: 3, fillColor: '#0d5563', fillOpacity: 1, interactive: false }).addTo(g)
  }, [measure, probe])

  useEffect(() => {
    const g = groups.current.draft
    g.clearLayers()
    if (!draft) return
    L.polygon(draft, { color: '#ffd23f', weight: 2, fillOpacity: 0.15, interactive: false }).addTo(g)
    draft.forEach((p, i) => {
      const first = i === 0 && draft.length > 2
      const dot = L.circleMarker(p, { radius: first ? 9 : 5, color: '#1a252c', weight: 2, fillColor: first ? '#ffd23f' : '#fff', fillOpacity: 1, interactive: first, bubblingMouseEvents: false }).addTo(g)
      if (first) dot.on('click', () => live.current.onClose?.())
    })
  }, [draft])

  return (
    <div className={`geomap ${draft || capture ? 'geomap--draw' : ''}`}>
      <div ref={box} className="geomap__box" role="region" aria-label="Карта" />
      <div className="seg geomap__base" role="group" aria-label="Подложка">
        {Object.entries(BASES).map(([k, t]) => <button key={k} aria-pressed={base === k} onClick={() => setBase(k)}>{t}</button>)}
      </div>
    </div>
  )
}
