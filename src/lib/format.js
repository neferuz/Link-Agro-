const fix = (s) => s.replace('-', '−')
export const num = (v, max = 1, min = 0) =>
  v == null || !Number.isFinite(v) ? '–' : fix(v.toLocaleString('ru-RU', { maximumFractionDigits: max, minimumFractionDigits: min }))
export const pct = (v, d = 0) => (v == null ? '–' : `${num(v * 100, d)} %`)
export const date = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
export const coord = ([lat, lng]) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`
export function plural(n, one, few, many) {
  const a = n % 10
  const b = n % 100
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many
}

const cell = (v) => {
  let s = String(v ?? '')
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`
  return `"${s.replaceAll('"', '""')}"`
}
export const toCsv = (rows) => `\ufeff${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name.replace(/[\\/:*?"<>|]/g, '_')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
