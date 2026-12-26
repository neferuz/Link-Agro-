const fix = (s) => s.replace('-', '−')

export const formatNumber = (v, digits = 1) =>
  v == null || !Number.isFinite(v) ? '–' : fix(v.toLocaleString('ru-RU', { maximumFractionDigits: digits }))

/** Индексы всегда с двумя знаками, чтобы цифры не прыгали. */
export const formatIndex = (v) =>
  v == null || !Number.isFinite(v) ? '–' : fix(v.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '')

export const formatShort = (iso) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')

export const formatWeekday = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short' })
