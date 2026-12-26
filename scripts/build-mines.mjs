// Собирает public/mines.json из Wikidata (CC0) и OpenStreetMap (ODbL).
// Запуск: npm run mines
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const COUNTRIES = { UZ: 'Q265', KZ: 'Q232', KG: 'Q813', TJ: 'Q863', TM: 'Q874' }
const HEADERS = { 'User-Agent': 'mine-catalogue-build/1.0' }

const GROUPS = [
  ['gold', /золот|gold|oltin/i], ['uranium', /уран|uran/i], ['copper', /мед(ь|н|ист)|copper|халькопирит|борнит|\bmis\b/i],
  ['pbzn', /свин|цинк|lead|zinc|галенит|сфалерит/i], ['coal', /угол|угл|coal|ko.?mir/i], ['iron', /желез|iron|магнетит|гематит/i],
  ['silver', /серебр|silver|kumush/i], ['rare', /лити|молибден|вольфрам|wolfram|molybd|редкозем|ртут|олов|никел|кобальт|хром|марган|титан|сурьм|tungsten|lithium|nickel|chrom|mangan|mercury|antimony|bauxite|боксит/i],
  ['fuel', /нефт|\bneft|газ(?!ет)|\boil\b|\bgas\b/i], ['stone', /грави[йя]|щеб|пес(ок|чан)|извест|мрамор|гранит|глин|камен|гипс|gravel|sand|stone|marble|aggregate|clay|granite|gypsum|limestone|marmor/i],
  ['salts', /сол[ьяе]|фосф|флюор|асбест|бор(ат|н)|salt|phosph|fluor|boron|asbest/i],
]
export const group = (text) => GROUPS.find(([, re]) => re.test(text))?.[0] ?? 'other'

/** При 429 ждёт столько, сколько просит сервер, и пробует ещё раз. */
async function polite(url, options, name) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, options)
    if (res.ok) return res.json()
    if ((res.status !== 429 && res.status !== 504) || i === 2) throw new Error(`${name}: ${res.status}`)
    const wait = Math.min(60, Number(res.headers.get('retry-after')) || 15)
    console.log(`${name}: ${res.status}, ждём ${wait} с`)
    await new Promise((r) => setTimeout(r, wait * 1000))
  }
}

const distance = (a, b) => {
  const k = Math.cos((a[0] * Math.PI) / 180)
  return Math.hypot(a[0] - b[0], (a[1] - b[1]) * k) * 111
}

async function wikidata(code, q) {
  const query = `SELECT DISTINCT ?i ?iLabel ?c ?rLabel ?k WHERE {
    VALUES ?k { wd:Q820477 wd:Q188040 wd:Q15104915 wd:Q2484195 wd:Q211748 wd:Q1349255 }
    ?i wdt:P17 wd:${q}; wdt:P625 ?c; wdt:P31/wdt:P279* ?k . OPTIONAL { ?i wdt:P1056 ?r }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "ru,uz,kk,ky,en". } }`
  const body = await polite(`https://query.wikidata.org/sparql?${new URLSearchParams({ query })}`, { headers: { ...HEADERS, Accept: 'application/sparql-results+json' } }, `Wikidata ${code}`)
  const items = new Map()
  for (const b of body.results.bindings) {
    const m = b.c.value.match(/Point\((\S+) (\S+)\)/)
    if (!m) continue
    const id = b.i.value.split('/').pop()
    const x = items.get(id) ?? { id, src: 'wd', country: code, at: [Number(m[2]), Number(m[1])], name: /^Q\d+$/.test(b.iLabel.value) ? '' : b.iLabel.value, ores: new Set(), kinds: new Set() }
    if (b.rLabel && !/^Q\d+$/.test(b.rLabel.value)) x.ores.add(b.rLabel.value.toLowerCase())
    x.kinds.add(b.k.value.split('/').pop())
    items.set(id, x)
  }
  return [...items.values()].map(({ kinds, ...x }) => ({
    ...x, ores: [...x.ores],
    type: kinds.has('Q211748') || kinds.has('Q1349255') ? 'field' : kinds.has('Q188040') ? 'quarry' : kinds.has('Q820477') ? 'mine' : 'deposit',
  }))
}

async function osm(code) {
  const data = `[out:json][timeout:45];area["ISO3166-1"="${code}"][admin_level=2]->.a;(nwr["industrial"="mine"](area.a);nwr["man_made"~"^(mineshaft|adit)$"](area.a);nwr["landuse"="quarry"]["name"](area.a);nwr["landuse"="quarry"]["resource"](area.a););out tags center;`
  const body = await polite('https://overpass-api.de/api/interpreter', { method: 'POST', headers: HEADERS, body: new URLSearchParams({ data }) }, `Overpass ${code}`)
  return body.elements.map((e) => ({
    id: `${e.type}/${e.id}`, src: 'osm', country: code, at: [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon],
    name: e.tags['name:ru'] ?? e.tags.name ?? '',
    ores: (e.tags.resource ?? e.tags['mineshaft:resource'] ?? '').split(';').map((s) => s.trim().replaceAll('_', ' ')).filter(Boolean),
    type: { mineshaft: 'shaft', adit: 'adit' }[e.tags.man_made] ?? (e.tags.landuse === 'quarry' ? 'quarry' : 'mine'),
    closed: e.tags.disused === 'yes' || e.tags.abandoned === 'yes' || undefined, wd: e.tags.wikidata,
  })).filter((x) => Number.isFinite(x.at[0]))
}

export function merge(list) {
  const out = []
  const ids = new Set(list.filter((x) => x.src === 'wd').map((x) => x.id))
  for (const { wd, ...x } of list) {
    if (wd && ids.has(wd)) continue
    const same = x.name && out.some((o) => o.name.toLowerCase() === x.name.toLowerCase() && distance(o.at, x.at) < 3)
    if (same) continue
    out.push({ ...x, at: x.at.map((v) => Number(v.toFixed(5))), group: group([...x.ores, x.name].join(' ')) })
  }
  return out
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const codes = Object.keys(COUNTRIES)
  // Внутри каждого сервиса запросы идут по одному: серверы общие и бесплатные.
  const oneByOne = async (run) => {
    const all = []
    for (const c of codes) all.push(await run(c))
    return all
  }
  const [wd, map] = await Promise.all([oneByOne((c) => wikidata(c, COUNTRIES[c])), oneByOne(osm)])
  const items = merge([...wd.flat(), ...map.flat()])
  await writeFile(new URL('../public/mines.json', import.meta.url), JSON.stringify({ built: new Date().toISOString().slice(0, 10), items }))
  const count = (k) => Object.entries(Object.groupBy(items, (x) => x[k])).map(([g, v]) => `${g} ${v.length}`).join(', ')
  console.log(items.length, '|', count('country'), '|', count('group'), '|', count('type'), '| named', items.filter((x) => x.name).length)
}
