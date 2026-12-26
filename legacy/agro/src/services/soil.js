const PROPS = ['phh2o', 'clay', 'sand', 'silt', 'soc', 'nitrogen']
const DEPTHS = { '0-5cm': 5, '5-15cm': 10, '15-30cm': 15 }

/** Среднее по слою 0–30 см с учётом толщины слоёв. */
export function parseSoil(data) {
  const out = {}
  for (const layer of data.properties?.layers ?? []) {
    let sum = 0
    let weight = 0
    for (const d of layer.depths) {
      const w = DEPTHS[d.label]
      if (w && d.values.mean != null) {
        sum += d.values.mean * w
        weight += w
      }
    }
    out[layer.name] = weight ? sum / weight / layer.unit_measure.d_factor : null
  }
  if (out.phh2o == null || out.clay == null) return null
  return {
    ph: out.phh2o,
    clay: out.clay,
    sand: out.sand,
    silt: out.silt,
    nitrogen: out.nitrogen,
    // Гумус ≈ органический углерод (г/кг) × 1,724
    humus: out.soc == null ? null : (out.soc * 1.724) / 10,
  }
}

export function soilTexture({ clay, sand }) {
  if (clay >= 40) return 'Глина'
  if (clay >= 27) return 'Тяжёлый суглинок'
  if (sand >= 85) return 'Песок'
  if (sand >= 55 && clay < 20) return 'Супесь'
  return 'Суглинок'
}

export async function fetchSoil([lat, lng], signal) {
  const q = new URLSearchParams({ lat: lat.toFixed(5), lon: lng.toFixed(5), value: 'mean' })
  PROPS.forEach((p) => q.append('property', p))
  Object.keys(DEPTHS).forEach((d) => q.append('depth', d))
  const res = await fetch(`https://rest.isric.org/soilgrids/v2.0/properties/query?${q}`, { signal })
  if (!res.ok) throw new Error(`SoilGrids: ${res.status}`)
  return parseSoil(await res.json())
}
