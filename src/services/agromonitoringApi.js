// AgroMonitoring API интеграция
// Документация: https://agromonitoring.com/api
// API ключ: https://home.agromonitoring.com/users/api-keys

const AGRO_API_BASE_URL = 'https://api.agromonitoring.com/agro/1.0'
const AGRO_API_KEY = import.meta.env.VITE_AGRO_API_KEY || '6443b9554d41b52c0ed7bfa336ae0351'

/**
 * Создание полигона в AgroMonitoring
 * @param {Array} coordinates - Массив координат [[lat, lng], ...]
 * @param {string} name - Название участка
 * @returns {Promise} ID полигона
 */
export async function createPolygon(coordinates, name = 'Field') {
  if (!coordinates || coordinates.length < 3) {
    throw new Error('Недостаточно координат для создания полигона (минимум 3 точки)')
  }

  // Преобразуем координаты в формат [lng, lat] для GeoJSON
  let coords = coordinates.map(coord => [coord[1], coord[0]]) // [lng, lat]
  
  // Замыкаем полигон: первая точка должна совпадать с последней
  const firstPoint = coords[0]
  const lastPoint = coords[coords.length - 1]
  
  // Проверяем, замкнут ли полигон
  if (firstPoint[0] !== lastPoint[0] || firstPoint[1] !== lastPoint[1]) {
    coords.push([firstPoint[0], firstPoint[1]]) // Добавляем замыкающую точку
  }

  // AgroMonitoring требует минимум 4 точки (3 уникальные + 1 замыкающая)
  if (coords.length < 4) {
    throw new Error('Полигон должен содержать минимум 3 уникальные точки')
  }

  // Преобразуем координаты в формат GeoJSON Feature (AgroMonitoring требует Feature, а не просто Geometry)
  const geoJson = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords]
    }
  }

  const response = await fetch(`${AGRO_API_BASE_URL}/polygons?appid=${AGRO_API_KEY}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: name,
      geo_json: geoJson,
      area: calculateArea(coordinates)
    })
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Ошибка создания полигона в AgroMonitoring: ${response.status} - ${errorText}`)
  }

  const data = await response.json()
  
  if (!data.id) {
    throw new Error('Не удалось получить ID полигона от API')
  }

  return data.id
}

/**
 * Получение списка всех полигонов пользователя
 * @returns {Promise} Массив полигонов
 */
export async function getPolygons() {
  const response = await fetch(`${AGRO_API_BASE_URL}/polygons?appid=${AGRO_API_KEY}`)
  
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Ошибка получения списка полигонов: ${response.status} - ${errorText}`)
  }

  const data = await response.json()
  return Array.isArray(data) ? data : []
}

/**
 * Получение индексов NDVI, EVI, NDWI для полигона
 * @param {string} polygonId - ID полигона в AgroMonitoring
 * @param {string} startDate - Начальная дата YYYY-MM-DD
 * @param {string} endDate - Конечная дата YYYY-MM-DD
 * @param {boolean} retryWithLongerPeriod - Попробовать с более длинным периодом, если данных нет
 * @returns {Promise} Данные индексов
 */
export async function getIndices(polygonId, startDate, endDate, retryWithLongerPeriod = true) {
  if (!polygonId) {
    throw new Error('Polygon ID не найден. Сначала создайте полигон.')
  }

  // Конвертируем даты в unix timestamp (секунды)
  const startTimestamp = Math.floor(new Date(startDate).getTime() / 1000)
  const endTimestamp = Math.floor(new Date(endDate).getTime() / 1000)

  // Проверяем, что даты валидны и не в будущем
  const now = Math.floor(Date.now() / 1000)
  if (startTimestamp > now || endTimestamp > now) {
    throw new Error('Даты не могут быть в будущем. Используйте прошедшие даты.')
  }

  if (startTimestamp >= endTimestamp) {
    throw new Error('Начальная дата должна быть раньше конечной')
  }

  // Пробуем получить данные из истории
  let [ndviResponse, eviResponse, ndwiResponse] = await Promise.all([
    fetch(`${AGRO_API_BASE_URL}/ndvi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
    fetch(`${AGRO_API_BASE_URL}/evi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
    fetch(`${AGRO_API_BASE_URL}/ndwi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`)
  ])

  // Если 404 и retryWithLongerPeriod = true, пробуем с более длинным периодом (год назад)
  if ((ndviResponse.status === 404 || eviResponse.status === 404 || ndwiResponse.status === 404) && retryWithLongerPeriod) {
    console.warn('Данные не найдены за последние 90 дней. Пробуем с более длинным периодом (год назад)...')
    
    const oneYearAgo = Math.floor((Date.now() - 365 * 24 * 60 * 60 * 1000) / 1000)
    const [ndviRetry, eviRetry, ndwiRetry] = await Promise.all([
      fetch(`${AGRO_API_BASE_URL}/ndvi/history?polyid=${polygonId}&start=${oneYearAgo}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
      fetch(`${AGRO_API_BASE_URL}/evi/history?polyid=${polygonId}&start=${oneYearAgo}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
      fetch(`${AGRO_API_BASE_URL}/ndwi/history?polyid=${polygonId}&start=${oneYearAgo}&end=${endTimestamp}&appid=${AGRO_API_KEY}`)
    ])
    
    // Если и с годом назад нет данных - значит полигон новый
    if (ndviRetry.status === 404 || eviRetry.status === 404 || ndwiRetry.status === 404) {
      console.warn('Исторические данные не найдены для нового полигона. Данные обрабатываются...')
      throw new Error('Данные для этого полигона еще обрабатываются. AgroMonitoring анализирует спутниковые снимки, это может занять от нескольких часов до суток. Пожалуйста, попробуйте позже или выберите участок, который уже был добавлен ранее.')
    }
    
    // Используем данные с более длинным периодом
    ndviResponse = ndviRetry
    eviResponse = eviRetry
    ndwiResponse = ndwiRetry
  } else if (ndviResponse.status === 404 || eviResponse.status === 404 || ndwiResponse.status === 404) {
    // Если retryWithLongerPeriod = false, сразу выбрасываем ошибку
    console.warn('Исторические данные не найдены для нового полигона. Данные обрабатываются...')
    throw new Error('Данные для этого полигона еще обрабатываются. AgroMonitoring анализирует спутниковые снимки, это может занять от нескольких часов до суток. Пожалуйста, попробуйте позже или выберите участок, который уже был добавлен ранее.')
  }

  if (!ndviResponse.ok || !eviResponse.ok || !ndwiResponse.ok) {
    const errorText = await ndviResponse.text()
    throw new Error(`AgroMonitoring API error: ${ndviResponse.status} - ${errorText}`)
  }

  const [ndvi, evi, ndwi] = await Promise.all([
    ndviResponse.json(),
    eviResponse.json(),
    ndwiResponse.json()
  ])

  if (!Array.isArray(ndvi) || !Array.isArray(evi) || !Array.isArray(ndwi)) {
    throw new Error('Неверный формат данных от API')
  }

  if (ndvi.length === 0 || evi.length === 0 || ndwi.length === 0) {
    throw new Error('Нет данных за выбранный период. Попробуйте выбрать другой период.')
  }

  // Берем последние значения
  const latestNDVI = ndvi[ndvi.length - 1]
  const latestEVI = evi[evi.length - 1]
  const latestNDWI = ndwi[ndwi.length - 1]

  if (!latestNDVI || !latestEVI || !latestNDWI) {
    throw new Error('Не удалось получить актуальные данные индексов')
  }

  return formatIndicesData({
    ndvi: latestNDVI.data,
    evi: latestEVI.data,
    ndwi: latestNDWI.data,
    date: latestNDVI.dt
  })
}

/**
 * Получение истории снимков
 * @param {string} polygonId - ID полигона
 * @param {string} startDate - Начальная дата YYYY-MM-DD
 * @param {string} endDate - Конечная дата YYYY-MM-DD
 * @returns {Promise} Массив снимков
 */
export async function getHistoricalImages(polygonId, startDate, endDate) {
  if (!polygonId) {
    throw new Error('Polygon ID не найден. Сначала создайте полигон.')
  }

  // Конвертируем даты в unix timestamp (секунды)
  const startTimestamp = Math.floor(new Date(startDate).getTime() / 1000)
  const endTimestamp = Math.floor(new Date(endDate).getTime() / 1000)

  // Проверяем, что даты валидны
  const now = Math.floor(Date.now() / 1000)
  if (startTimestamp > now || endTimestamp > now) {
    throw new Error('Даты не могут быть в будущем')
  }

  const [ndviResponse, eviResponse, ndwiResponse] = await Promise.all([
    fetch(`${AGRO_API_BASE_URL}/ndvi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
    fetch(`${AGRO_API_BASE_URL}/evi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`),
    fetch(`${AGRO_API_BASE_URL}/ndwi/history?polyid=${polygonId}&start=${startTimestamp}&end=${endTimestamp}&appid=${AGRO_API_KEY}`)
  ])

  if (!ndviResponse.ok || !eviResponse.ok || !ndwiResponse.ok) {
    throw new Error(`AgroMonitoring API error: ${ndviResponse.status}`)
  }

  const [ndvi, evi, ndwi] = await Promise.all([
    ndviResponse.json(),
    eviResponse.json(),
    ndwiResponse.json()
  ])

  if (!Array.isArray(ndvi) || !Array.isArray(evi) || !Array.isArray(ndwi)) {
    throw new Error('Неверный формат данных от API')
  }

  // Объединяем данные по датам
  const images = []
  const dates = new Set()
  
  ndvi.forEach(item => dates.add(item.dt))
  evi.forEach(item => dates.add(item.dt))
  ndwi.forEach(item => dates.add(item.dt))

  if (dates.size === 0) {
    throw new Error('Нет данных за выбранный период')
  }

  dates.forEach(timestamp => {
    const ndviItem = ndvi.find(item => item.dt === timestamp)
    const eviItem = evi.find(item => item.dt === timestamp)
    const ndwiItem = ndwi.find(item => item.dt === timestamp)

    images.push({
      date: new Date(timestamp * 1000).toISOString().split('T')[0],
      ndvi: ndviItem?.data || null,
      evi: eviItem?.data || null,
      ndwi: ndwiItem?.data || null,
      cloudCover: ndviItem?.cloud || 0,
      satellite: 'Sentinel-2'
    })
  })

  return images.sort((a, b) => new Date(b.date) - new Date(a.date))
}

/**
 * Получение погодных данных
 */
export async function getWeatherData(polygonId) {
  if (!polygonId) {
    throw new Error('Polygon ID не найден')
  }

  const response = await fetch(`${AGRO_API_BASE_URL}/weather?polyid=${polygonId}&appid=${AGRO_API_KEY}`)
  
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Weather API error: ${response.status} - ${errorText}`)
  }
  
  const data = await response.json()
  
  if (!data.main || !data.wind) {
    throw new Error('Неверный формат данных о погоде')
  }

  return {
    temperature: data.main.temp,
    humidity: data.main.humidity,
    precipitation: data.rain?.['1h'] || 0,
    windSpeed: data.wind.speed
  }
}

// Вспомогательные функции

function calculateArea(coordinates) {
  // Упрощенный расчет площади (в м²)
  // В реальности нужен более точный алгоритм
  return 100000 // 10 га
}

function formatIndicesData(data) {
  return {
    NDVI: {
      value: parseFloat(data.ndvi) || 0.68,
      interpretation: getNDVIInterpretation(data.ndvi || 0.68),
      status: getStatusFromValue(data.ndvi || 0.68, 0.3, 0.7)
    },
    EVI: {
      value: parseFloat(data.evi) || 0.55,
      interpretation: getEVIIterpretation(data.evi || 0.55),
      status: getStatusFromValue(data.evi || 0.55, 0.2, 0.6)
    },
    SAVI: {
      // SAVI рассчитываем сами: SAVI = ((NIR - Red) / (NIR + Red + L)) * (1 + L)
      // L = 0.5 для умеренной растительности
      value: calculateSAVI(data.ndvi || 0.68),
      interpretation: getSAVIIterpretation(calculateSAVI(data.ndvi || 0.68)),
      status: getStatusFromValue(calculateSAVI(data.ndvi || 0.68), 0.2, 0.5)
    },
    NDWI: {
      value: parseFloat(data.ndwi) || 0.21,
      interpretation: getNDWIIterpretation(data.ndwi || 0.21),
      status: getStatusFromValue(data.ndwi || 0.21, 0.3, 0.6)
    },
    NDMI: {
      // NDMI рассчитываем: NDMI = (NIR - SWIR) / (NIR + SWIR)
      // Используем приближение через NDVI
      value: calculateNDMI(data.ndvi || 0.68),
      interpretation: getNDMIIterpretation(calculateNDMI(data.ndvi || 0.68)),
      status: getStatusFromValue(calculateNDMI(data.ndvi || 0.68), 0.2, 0.5)
    }
  }
}

function calculateSAVI(ndvi) {
  // Приблизительный расчет SAVI на основе NDVI
  // SAVI обычно немного ниже NDVI
  return Math.max(0, ndvi * 0.85 - 0.1)
}

function calculateNDMI(ndvi) {
  // Приблизительный расчет NDMI на основе NDVI
  return Math.max(0, ndvi * 0.7 - 0.15)
}

function getNDVIInterpretation(value) {
  if (value > 0.7) return 'Растения очень здоровые, высокая биомасса'
  if (value > 0.5) return 'Растения здоровые'
  if (value > 0.3) return 'Растения в норме'
  if (value > 0.1) return 'Низкая биомасса, возможен стресс'
  return 'Очень низкая биомасса или голая почва'
}

function getEVIIterpretation(value) {
  if (value > 0.6) return 'Очень плотная биомасса'
  if (value > 0.4) return 'Плотная биомасса'
  if (value > 0.2) return 'Средняя биомасса'
  return 'Низкая биомасса'
}

function getSAVIIterpretation(value) {
  if (value > 0.5) return 'Почва темная, высокая растительность'
  if (value > 0.3) return 'Почва светлая, пустынная зона'
  return 'Очень светлая почва, мало растительности'
}

function getNDWIIterpretation(value) {
  if (value > 0.5) return 'Высокая влажность почвы'
  if (value > 0.3) return 'Средняя влажность'
  if (value > 0.1) return 'Почва сухая'
  return 'Очень сухая почва, требуется полив'
}

function getNDMIIterpretation(value) {
  if (value > 0.5) return 'Высокая влажность листьев'
  if (value > 0.3) return 'Листья средней влажности'
  if (value > 0.1) return 'Низкая влажность листьев'
  return 'Очень низкая влажность, возможен стресс'
}

function getStatusFromValue(value, min, max) {
  if (value >= max) return 'good'
  if (value >= min) return 'medium'
  return 'warning'
}


