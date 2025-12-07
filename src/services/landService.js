/**
 * Сервис для работы с земельными участками
 */

const STORAGE_KEY = 'linkagro_lands'

// Инициализация
if (!localStorage.getItem(STORAGE_KEY)) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([]))
}

/**
 * Добавить земельный участок
 */
export function addLand(userId, landData) {
  const lands = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  
  const newLand = {
    id: Date.now().toString(),
    userId,
    ...landData,
    createdAt: new Date().toISOString(),
    analytics: null // Будет заполнено после анализа
  }
  
  lands.push(newLand)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lands))
  
  return newLand
}

/**
 * Получить все участки пользователя
 */
export function getUserLands(userId) {
  const lands = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  return lands.filter(land => land.userId === userId)
}

/**
 * Получить участок по ID
 */
export function getLandById(landId) {
  const lands = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  return lands.find(land => land.id === landId)
}

/**
 * Обновить участок
 */
export function updateLand(landId, updates) {
  const lands = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const landIndex = lands.findIndex(l => l.id === landId)
  
  if (landIndex === -1) {
    throw new Error('Участок не найден')
  }
  
  lands[landIndex] = { ...lands[landIndex], ...updates }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lands))
  
  return lands[landIndex]
}

/**
 * Удалить участок
 */
export function deleteLand(landId) {
  const lands = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const filteredLands = lands.filter(l => l.id !== landId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredLands))
  return true
}

/**
 * Получить все участки (для банка)
 */
export function getAllLands() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

/**
 * Рассчитать площадь полигона (в гектарах)
 */
export function calculateArea(latlngs) {
  if (!latlngs || latlngs.length < 3) return 0
  
  // Формула Гаусса для расчета площади многоугольника
  let area = 0
  const R = 6371000 // Радиус Земли в метрах
  
  for (let i = 0; i < latlngs.length; i++) {
    const j = (i + 1) % latlngs.length
    const lat1 = latlngs[i][0] * Math.PI / 180
    const lon1 = latlngs[i][1] * Math.PI / 180
    const lat2 = latlngs[j][0] * Math.PI / 180
    const lon2 = latlngs[j][1] * Math.PI / 180
    
    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2))
  }
  
  area = Math.abs(area * R * R / 2)
  
  // Конвертация в гектары (1 га = 10000 м²)
  return Math.round((area / 10000) * 100) / 100
}

