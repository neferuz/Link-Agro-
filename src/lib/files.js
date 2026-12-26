// Импорт и экспорт геоданных. Файлы чужие, поэтому всё проверяется.

const clean = (coords) => {
  let ring = coords.map(([lng, lat]) => [Number(lat), Number(lng)]).filter(([a, b]) => Math.abs(a) <= 85 && Math.abs(b) <= 180)
  const last = ring.at(-1)
  if (ring.length > 1 && ring[0][0] === last[0] && ring[0][1] === last[1]) ring = ring.slice(0, -1)
  const step = Math.ceil(ring.length / 400)
  return step > 1 ? ring.filter((_, i) => i % step === 0) : ring
}

export function parseGeoJson(text) {
  const out = []
  const walk = (node, name) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'FeatureCollection') node.features?.forEach((f) => walk(f, name))
    else if (node.type === 'Feature') walk(node.geometry, String(node.properties?.name ?? node.properties?.NAME ?? name))
    else if (node.type === 'GeometryCollection') node.geometries?.forEach((g) => walk(g, name))
    else if (node.type === 'Polygon') out.push({ name, ring: clean(node.coordinates[0]) })
    else if (node.type === 'MultiPolygon') node.coordinates.forEach((p, i) => out.push({ name: i ? `${name} ${i + 1}` : name, ring: clean(p[0]) }))
  }
  walk(JSON.parse(text), '')
  return out.filter((x) => x.ring.length >= 3)
}

export function parseKml(text) {
  const xml = new DOMParser().parseFromString(text, 'text/xml')
  if (xml.querySelector('parsererror')) throw new Error('KML повреждён')
  return [...xml.getElementsByTagNameNS('*', 'Polygon')].map((p) => {
    let node = p.parentNode
    while (node && node.localName !== 'Placemark') node = node.parentNode
    const name = [...(node?.children ?? [])].find((c) => c.localName === 'name')?.textContent.trim() ?? ''
    const raw = p.getElementsByTagNameNS('*', 'coordinates')[0]?.textContent ?? ''
    return { name, ring: clean(raw.trim().split(/\s+/).map((t) => t.split(','))) }
  }).filter((x) => x.ring.length >= 3)
}

const xml = (s) => String(s).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const toGpx = (points) => `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Karals" xmlns="http://www.topografix.com/GPX/1/1">
${points.map((p) => `<wpt lat="${p.at[0].toFixed(6)}" lon="${p.at[1].toFixed(6)}"><name>${xml(p.name)}</name><desc>${xml(p.text)}</desc></wpt>`).join('\n')}
</gpx>`

/** Руда и металл. Неизвестность: мощность и содержание ±30 %. */
export function estimate({ area, thickness, density, grade, unit, recovery, price }) {
  const at = (k) => {
    const ore = area * 10000 * thickness * k * density
    const share = unit === '%' ? (grade * k) / 100 : (grade * k) / 1e6 // г/т и ppm
    const metal = ore * share * (recovery / 100)
    return { ore, metal, value: price ? metal * price * (unit === '%' ? 1 : 1e6) : null }
  }
  return { low: at(0.7), base: at(1), high: at(1.3) }
}
