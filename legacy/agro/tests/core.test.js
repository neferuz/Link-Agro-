import test from 'node:test'
import assert from 'node:assert/strict'
import { areaHa, centroid, pointInRing, selfIntersects, utmProjection } from '../src/lib/geo.js'
import { colorFor, ndvi, pixelKind, stats, zones } from '../src/lib/indices.js'
import { advise } from '../src/lib/advice.js'
import { parseSoil } from '../src/services/soil.js'

const square = [[40.852, 69], [40.852, 69.006], [40.848, 69.006], [40.848, 69]]
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`)

test('площадь совпадает с площадью в UTM', () => {
  const p = utmProjection(32642)
  const xy = square.map(([lat, lng]) => p.forward([lng, lat]))
  const utm = Math.abs(xy.reduce((s, [x, y], i) => {
    const [x2, y2] = xy[(i + 1) % xy.length]
    return s + x * y2 - x2 * y
  }, 0)) / 20000
  near(areaHa(square), utm, utm * 0.005)
  near(areaHa([...square].reverse()), areaHa(square), 1e-9)
})

test('геометрия', () => {
  const [lat, lng] = centroid(square)
  near(lat, 40.85, 1e-6)
  near(lng, 69.003, 1e-6)
  assert.equal(pointInRing(1, 1, [[0, 0], [2, 0], [2, 2], [0, 2]]), true)
  assert.equal(pointInRing(3, 1, [[0, 0], [2, 0], [2, 2], [0, 2]]), false)
  assert.equal(selfIntersects(square), false)
  assert.equal(selfIntersects([[0, 0], [2, 2], [0, 2], [2, 0]]), true)
})

test('индексы и маска', () => {
  near(ndvi(4000, 1000), 0.6, 1e-9)
  assert.ok(Number.isNaN(ndvi(0, 0)))
  assert.deepEqual([0, 4, 9, 11].map(pixelKind), ['empty', 'ok', 'cloud', 'snow'])
  assert.equal(stats([NaN]), null)
  near(stats([0.2, NaN, 0.4]).mean, 0.3, 1e-9)
  near(zones([0.1, 0.3, 0.5, 0.7, NaN]).reduce((s, z) => s + z.share, 0), 1, 1e-9)
  assert.deepEqual(colorFor('ndvi', -5), [0x8c, 0x5a, 0x3c])
  assert.deepEqual(colorFor('ndvi', 5), [0x12, 0x60, 0x2f])
})

test('почва: единицы и отсутствие данных', () => {
  const layer = (name, d_factor, mean) => ({ name, unit_measure: { d_factor }, depths: ['0-5cm', '5-15cm', '15-30cm'].map((label) => ({ label, values: { mean } })) })
  const s = parseSoil({ properties: { layers: [layer('phh2o', 10, 75), layer('clay', 10, 300), layer('soc', 10, 100)] } })
  near(s.ph, 7.5, 1e-9)
  near(s.clay, 30, 1e-9)
  near(s.humus, 1.724, 1e-9)
  assert.equal(parseSoil({ properties: { layers: [layer('phh2o', 10, null)] } }), null)
})

test('подсказки', () => {
  const cold = { minTemp: -4, rain: 0, et0: 5, soilTemp: 2 }
  const crop = { ndvi: { mean: 0.5, p10: 0.45, p90: 0.55 }, ndmi: { mean: 0.2 } }
  const bare = { ndvi: { mean: 0.1, p10: 0.05, p90: 0.15 }, ndmi: { mean: -0.2 } }
  const titles = (x) => advise(x).map((t) => t.title)
  assert.ok(titles({ stats: crop, weather: cold }).includes('Возможен заморозок'))
  assert.ok(!titles({ stats: bare, weather: cold }).includes('Возможен заморозок'))
  assert.ok(!titles({ stats: bare }).includes('Растениям может не хватать воды'))
  assert.deepEqual(advise({}), [])
})
