import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'

function show(map, view, animate) {
  if (view.ring) map.fitBounds(view.ring, { paddingTopLeft: [30, 70], paddingBottomRight: [30, 60], maxZoom: 17, animate })
  else map.setView(view.center, view.zoom, { animate })
}

export default function FieldMap({ fields, activeId, draft, onDraftPoint, onDraftClose, onSelect, overlay, view }) {
  const box = useRef(null)
  const map = useRef(null)
  const layers = useRef({})
  const handlers = useRef({})
  handlers.current = { draft, onDraftPoint, onDraftClose, onSelect, view }

  useEffect(() => {
    const m = L.map(box.current, { zoomControl: false, doubleClickZoom: false }).setView([41.0, 65.5], 6)
    L.control.zoom({ position: 'topright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(m)
    m.attributionControl.setPrefix(false)
    L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, {
      maxZoom: 19,
      maxNativeZoom: 17,
      attribution: 'Карта: Esri, Maxar. Индексы: Copernicus Sentinel-2',
    }).addTo(m)
    L.tileLayer(`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 17 }).addTo(m)
    layers.current = { overlay: L.layerGroup().addTo(m), fields: L.layerGroup().addTo(m), draft: L.layerGroup().addTo(m) }
    // После ручного сдвига карту больше не возвращаем.
    m.on('dragstart', () => {
      handlers.current.view = null
    })
    m.on('click', (e) => {
      if (handlers.current.draft) handlers.current.onDraftPoint([e.latlng.lat, e.latlng.lng])
    })
    // Карточка карты меняет размер вместе с экраном: возвращаем поле в центр.
    const observer = new ResizeObserver(() => {
      m.invalidateSize({ animate: false })
      if (handlers.current.view) show(m, handlers.current.view, false)
    })
    observer.observe(box.current)
    map.current = m
    return () => {
      observer.disconnect()
      m.remove()
    }
  }, [])

  useEffect(() => {
    if (!view) return
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    show(map.current, view, animate)
  }, [view])

  const drawing = Boolean(draft)
  useEffect(() => {
    const group = layers.current.fields
    group.clearLayers()
    for (const f of fields) {
      const active = f.id === activeId
      const shape = L.polygon(f.ring, {
        color: active ? '#ffffff' : '#ffd84d',
        weight: active ? 3 : 2,
        fillOpacity: active ? 0 : 0.15,
        interactive: !active && !drawing,
      }).addTo(group)
      if (!active && !drawing) {
        const label = document.createElement('span')
        label.textContent = f.name
        shape.bindTooltip(label)
        shape.on('click', () => handlers.current.onSelect(f.id))
      }
    }
  }, [fields, activeId, drawing])

  useEffect(() => {
    const group = layers.current.draft
    group.clearLayers()
    if (!draft) return
    L.polygon(draft, { color: '#ffd84d', weight: 3, fillOpacity: 0.2, interactive: false }).addTo(group)
    draft.forEach((p, i) => {
      const first = i === 0 && draft.length >= 3
      const dot = L.circleMarker(p, {
        radius: first ? 10 : 6, color: '#17271d', weight: 2, fillColor: first ? '#ffd84d' : '#ffffff', fillOpacity: 1,
        interactive: first, bubblingMouseEvents: false,
      }).addTo(group)
      if (first) dot.on('click', () => handlers.current.onDraftClose())
    })
  }, [draft])

  useEffect(() => {
    const group = layers.current.overlay
    group.clearLayers()
    if (overlay) L.imageOverlay(overlay.url, overlay.bounds, { className: 'pixels', alt: 'Слой анализа поля' }).addTo(group)
  }, [overlay])

  // Leaflet сам меняет классы своего узла, поэтому React управляет только обёрткой.
  return (
    <div className={drawing ? 'map-frame map-frame--drawing' : 'map-frame'}>
      <div ref={box} className="map" role="region" aria-label="Карта полей" />
    </div>
  )
}
