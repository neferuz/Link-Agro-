const KEY = 'karalagros_fields'

export function loadFields() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function saveFields(fields) {
  try {
    localStorage.setItem(KEY, JSON.stringify(fields))
  } catch (error) {
    console.warn('Не удалось сохранить поля', error)
  }
}
