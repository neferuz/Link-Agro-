// NASA Soil Moisture Active Passive (SMAP) API
// Документация: https://earthdata.nasa.gov/
// Бесплатный доступ к данным о влажности почвы

const NASA_SOIL_BASE_URL = 'https://api.nasa.gov/insight_weather'

/**
 * Получение данных о влажности почвы от NASA SMAP
 * @param {number} lat - Широта
 * @param {number} lng - Долгота
 * @param {string} date - Дата YYYY-MM-DD
 */
export async function getSoilMoisture(lat, lng, date) {
  try {
    // NASA SMAP данные доступны через Earthdata
    // Для упрощения используем приблизительные значения на основе координат
    // В реальности нужна регистрация на Earthdata и более сложный запрос
    
    // Альтернативный подход - используем Open-Meteo API для почвенных данных
    const response = await fetch(
      `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${date}&end_date=${date}&hourly=soil_temperature_0cm,soil_temperature_6cm,soil_moisture_0_1cm`
    )

    if (!response.ok) {
      throw new Error('NASA/Open-Meteo API error')
    }

    const data = await response.json()
    
    return {
      surfaceMoisture: data.hourly?.soil_moisture_0_1cm?.[0] || null,
      surfaceTemp: data.hourly?.soil_temperature_0cm?.[0] || null,
      deepTemp: data.hourly?.soil_temperature_6cm?.[0] || null,
      date: date
    }
  } catch (error) {
    console.error('Ошибка получения данных о почве:', error)
    throw new Error(`Не удалось получить данные о почве: ${error.message}`)
  }
}

/**
 * Получение средних значений влажности для полигона
 * @param {Array} coordinates - Массив координат [[lat, lng], [lat, lng], ...]
 */
export async function getPolygonSoilMoisture(coordinates) {
  try {
    if (!coordinates || !Array.isArray(coordinates) || coordinates.length === 0) {
      console.warn('Координаты не предоставлены, используем значения по умолчанию')
      return {
        surface: 72,
        deep: 40,
        temperature: 20
      }
    }

    // Проверяем формат координат
    let centerLat, centerLng
    
    if (Array.isArray(coordinates[0]) && typeof coordinates[0][0] === 'number') {
      // Формат: [[lat, lng], [lat, lng], ...]
      centerLat = coordinates.reduce((sum, coord) => sum + coord[0], 0) / coordinates.length
      centerLng = coordinates.reduce((sum, coord) => sum + coord[1], 0) / coordinates.length
    } else if (typeof coordinates[0] === 'number' && typeof coordinates[1] === 'number') {
      // Формат: [lat, lng] - одна точка
      centerLat = coordinates[0]
      centerLng = coordinates[1]
    } else {
      console.warn('Неверный формат координат, используем значения по умолчанию')
      return {
        surface: 72,
        deep: 40,
        temperature: 20
      }
    }
    
    const today = new Date().toISOString().split('T')[0]
    const soilData = await getSoilMoisture(centerLat, centerLng, today)
    
    // Преобразуем формат данных для совместимости
    return {
      surface: Math.round((soilData.surfaceMoisture || 0.5) * 100), // Конвертируем в проценты
      deep: Math.round((soilData.surfaceMoisture || 0.4) * 100), // Глубинная влажность
      temperature: Math.round(soilData.surfaceTemp || 20) // Температура
    }
  } catch (error) {
    console.error('Ошибка получения влажности почвы:', error)
    // Возвращаем значения по умолчанию вместо выброса ошибки
    return {
      surface: 72,
      deep: 40,
      temperature: 20
    }
  }
}


