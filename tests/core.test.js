import test from 'node:test'
import assert from 'node:assert/strict'
import { areaHa, centroid, pointInRing, selfIntersects, utmProjection } from '../src/lib/geo.js'
import { changeMask, findZones, INDICES, robust, scoreMap } from '../src/lib/prospect.js'
import { toCsv } from '../src/lib/format.js'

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

test('индексы: отношения каналов', () => {
  const p = { red: 0.3, blue: 0.15, green: 0.2, nir: 0.4, swir16: 0.5, swir22: 0.4 }
  near(INDICES.iron.calc(p), 2, 1e-9)
  near(INDICES.clay.calc(p), 1.25, 1e-9)
  near(INDICES.ferrous.calc(p), 1 + 0.2 / 0.3, 1e-9)
})

test('медиана не сдвигается выбросом', () => near(robust([1, 2, 3, 4, 1000]).mid, 3, 1e-9))

test('находит заложенную аномалию и только её', () => {
  const w = 40
  const layer = Float32Array.from({ length: w * w }, (_, i) => 1 + ((i * 7919) % 13) / 100)
  for (let r = 10; r < 16; r++) for (let c = 20; c < 26; c++) layer[r * w + c] = 2
  layer[0] = NaN
  const score = scoreMap({ clay: layer }, 'clay', w)
  assert.ok(Number.isNaN(score[0]))
  const zones = findZones(score, w, 2)
  assert.equal(zones.length, 1)
  assert.ok(zones[0].pixels.length >= 36 && zones[0].pixels.length <= 64)
  assert.ok(zones[0].pixels.includes(12 * w + 22))
  assert.equal(findZones(new Float32Array(w * w).fill(NaN), w, 1).length, 0)
})

test('изменения: общий сдвиг яркости не считается', () => {
  const a = Float32Array.from({ length: 100 }, () => 0.2)
  const b = a.map((v, i) => v + 0.03 + (i < 10 ? 0.2 : 0))
  const r = changeMask({ red: a, nir: a, swir16: a }, { red: b, nir: b, swir16: b })
  assert.equal(r.changed, 10)
  assert.equal(r.seen, 100)
})

test('сезон с высоким солнцем', async () => {
  const { brightSeason } = await import('../src/services/satellite.js')
  assert.equal(brightSeason({ date: '2026-07-01' }, 41), true)
  assert.equal(brightSeason({ date: '2026-02-19' }, 41), false)
  assert.equal(brightSeason({ date: '2026-01-10' }, -20), true)
})

test('CSV защищён от формул', () => assert.ok(toCsv([['=1+1', 'a"b']]).includes(`"'=1+1";"a""b"`)))

test('каталог: сырьё распознаётся, дубли убираются', async () => {
  const { group, merge } = await import('../scripts/build-mines.mjs')
  assert.equal(group('медные руды'), 'copper')
  assert.equal(group('Свинцово-цинковый рудник'), 'pbzn')
  assert.equal(group('угольный разрез Ангренский'), 'coal')
  assert.equal(group('Шахта №9'), 'other')
  const a = { id: 'Q1', src: 'wd', name: 'Рудник', at: [41, 69], ores: [], type: 'mine' }
  assert.equal(merge([a, { ...a, id: 'way/1', src: 'osm', at: [41.001, 69] }, { ...a, id: 'way/2', src: 'osm', at: [43, 69] }]).length, 2)
  assert.equal(merge([a, { ...a, id: 'way/3', src: 'osm', name: 'Другое имя', at: [45, 69], wd: 'Q1' }]).length, 1)
})

test('импорт GeoJSON: порядок координат, замыкание, мусор', async () => {
  const { parseGeoJson, toGpx, estimate } = await import('../src/lib/files.js')
  const poly = { type: 'Polygon', coordinates: [[[69, 41], [69.1, 41], [69.1, 41.1], [69, 41]]] }
  const [x] = parseGeoJson(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Лицензия' }, geometry: poly }] }))
  assert.deepEqual(x, { name: 'Лицензия', ring: [[41, 69], [41, 69.1], [41.1, 69.1]] })
  assert.deepEqual(parseGeoJson('{"type":"Point","coordinates":[1,2]}'), [])
  assert.throws(() => parseGeoJson('не json'))
  assert.ok(toGpx([{ at: [41, 69], name: '<a>', text: '&' }]).includes('<name>&#60;a&#62;</name><desc>&#38;</desc>'))
  // 1 га × 10 м × 2,5 т/м³ = 250 000 т; 1 % меди = 2500 т; 2 г/т золота = 0,5 т
  const base = { area: 1, thickness: 10, density: 2.5, recovery: 100 }
  near(estimate({ ...base, grade: 1, unit: '%', price: 9000 }).base.metal, 2500, 1e-6)
  near(estimate({ ...base, grade: 1, unit: '%', price: 9000 }).base.value, 22.5e6, 1e-3)
  near(estimate({ ...base, grade: 2, unit: 'г/т', price: 80 }).base.metal, 0.5, 1e-9)
  near(estimate({ ...base, grade: 2, unit: 'г/т', price: 80 }).base.value, 40e6, 1e-3)
})

test('своя модель: вес 0 выключает индекс', async () => {
  const { weightsOf } = await import('../src/lib/prospect.js')
  assert.deepEqual(weightsOf('own', { iron: 0, clay: 2, ferrous: 0, gossan: 0 }), [['clay', 2]])
  assert.deepEqual(weightsOf('cu'), [['iron', 1], ['clay', 1]])
})

test('резервная копия: битое отбрасывается', async () => {
  const { readBackup } = await import('../src/store.js')
  const good = { id: 'a', name: 'А', ring: square, target: 'cu', status: 'Пробы', tasks: [{ id: '1', text: 'т' }, null], samples: [{ at: ['x', 1] }] }
  const out = readBackup(JSON.stringify({ sites: [good, { id: 'b', ring: [[1, 2]] }, null, { ...good, id: 'c', target: 'constructor', status: 'x' }] }))
  assert.deepEqual(out.map((s) => [s.id, s.target, s.status]), [['a', 'cu', 'Пробы'], ['c', 'any', 'Новый']])
  assert.equal(out[0].tasks.length, 1)
  assert.equal(out[0].samples.length, 0)
  assert.throws(() => readBackup('{"x":1}'))
})

test('сдвиг яркости вычитается только там, где каталог его не убрал', async () => {
  const { boaOffset } = await import('../src/services/satellite.js')
  const p = (datetime, applied, base = '05.11') => ({ datetime, 's2:processing_baseline': base, 'earthsearch:boa_offset_applied': applied })
  assert.equal(boaOffset(p('2022-02-10T06:00:00Z', false, '04.00')), 1000)
  assert.equal(boaOffset(p('2025-02-14T06:00:00Z', false)), 0)
  assert.equal(boaOffset(p('2026-08-21T06:00:00Z', true)), 0)
  assert.equal(boaOffset(p('2021-08-21T06:00:00Z', false, '03.01')), 0)
})
