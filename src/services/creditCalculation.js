/**
 * Сервис для расчета ФПЗП (Финальный Показатель Пригодности для Кредитования)
 * и связанных индексов
 */

/**
 * Расчет ИПЗ (Индекс Пригодности Земли)
 * @param {Object} soilData - Данные о почве
 * @param {Object} moistureData - Данные о влажности
 * @returns {number} ИПЗ (0-100)
 */
export function calculateIPZ(soilData, moistureData) {
  // Индекс качества почвы (0-100)
  let soilQuality = 70 // Базовая оценка
  
  if (soilData) {
    // Оценка типа почвы
    const soilTypeScore = {
      'Суглинистая': 80,
      'Чернозем': 90,
      'Песчаная': 60,
      'Глинистая': 70,
      'Суглинок': 80
    }
    
    const typeScore = soilTypeScore[soilData.type] || 70
    
    // Оценка pH
    let pHScore = 70
    if (soilData.pH >= 6.5 && soilData.pH <= 7.5) {
      pHScore = 90 // Нейтральная - отлично
    } else if (soilData.pH >= 6.0 && soilData.pH <= 8.0) {
      pHScore = 75 // Приемлемая
    } else {
      pHScore = 50 // Проблемная
    }
    
    // Оценка питательных веществ
    let nutrientsScore = 60
    if (soilData.nitrogen && soilData.nitrogen.includes('50–75')) {
      nutrientsScore = 70
    }
    if (soilData.potassium && soilData.potassium.includes('средний')) {
      nutrientsScore += 10
    }
    if (soilData.phosphorus && soilData.phosphorus.includes('низкий')) {
      nutrientsScore -= 20
    }
    
    // Риск засоления
    let salinizationPenalty = 0
    if (soilData.salinizationRisk && soilData.salinizationRisk.includes('высокий')) {
      salinizationPenalty = -30
    } else if (soilData.salinizationRisk && soilData.salinizationRisk.includes('средний')) {
      salinizationPenalty = -15
    }
    
    soilQuality = (typeScore * 0.3 + pHScore * 0.3 + nutrientsScore * 0.4) + salinizationPenalty
    soilQuality = Math.max(0, Math.min(100, soilQuality))
  }
  
  // Индекс водного риска (0-100)
  let waterRisk = 50 // Базовая оценка
  
  if (moistureData) {
    const ndwi = moistureData.ndwi || 0
    const surfaceMoisture = moistureData.surface || 0
    const deepMoisture = moistureData.deep || 0
    
    // NDWI < 0.3 указывает на низкую влажность
    let ndwiScore = 50
    if (ndwi < 0.2) {
      ndwiScore = 20 // Критическая нехватка
    } else if (ndwi < 0.3) {
      ndwiScore = 35 // Низкая влажность
    } else if (ndwi < 0.5) {
      ndwiScore = 60 // Умеренная
    } else {
      ndwiScore = 80 // Хорошая
    }
    
    // Влажность почвы
    let moistureScore = 50
    const avgMoisture = (surfaceMoisture + deepMoisture) / 2
    if (avgMoisture < 30) {
      moistureScore = 25 // Критическая
    } else if (avgMoisture < 50) {
      moistureScore = 40 // Низкая
    } else if (avgMoisture < 70) {
      moistureScore = 65 // Умеренная
    } else {
      moistureScore = 85 // Хорошая
    }
    
    waterRisk = (ndwiScore * 0.6 + moistureScore * 0.4)
  }
  
  // ИПЗ = 0.5 × Индекс почвы + 0.5 × Водный риск
  const IPZ = (0.5 * soilQuality) + (0.5 * waterRisk)
  
  return Math.round(IPZ * 10) / 10
}

/**
 * Расчет ИПК (Индекс Пригодности Культуры)
 * @param {Object} cropData - Данные о культуре и урожайности
 * @returns {number} ИПК (0-100)
 */
export function calculateIPK(cropData) {
  // Индекс потенциальной рентабельности (0-100)
  let profitabilityScore = 70
  
  if (cropData) {
    // ML-прогноз потенциала
    const mlForecast = cropData.potential || 70
    profitabilityScore = mlForecast
    
    // Прогноз урожайности
    if (cropData.yieldForecast) {
      // Высокая урожайность (> 4 т/га) = хорошо
      if (cropData.yieldForecast > 4.0) {
        profitabilityScore += 10
      } else if (cropData.yieldForecast > 3.0) {
        profitabilityScore += 5
      } else if (cropData.yieldForecast < 2.0) {
        profitabilityScore -= 15
      }
    }
    
    profitabilityScore = Math.max(0, Math.min(100, profitabilityScore))
  }
  
  // Индекс необходимых инвестиций/риска (0-100)
  // Высокий риск = низкий балл
  let investmentRiskScore = 70
  
  if (cropData) {
    // Анализ необходимых инвестиций
    const needsIrrigation = cropData.needsIrrigation || false
    const needsFertilizers = cropData.needsFertilizers || false
    const needsEquipment = cropData.needsEquipment || false
    
    let riskPenalty = 0
    if (needsIrrigation) riskPenalty -= 20
    if (needsFertilizers) riskPenalty -= 15
    if (needsEquipment) riskPenalty -= 10
    
    investmentRiskScore = 70 + riskPenalty
    investmentRiskScore = Math.max(0, Math.min(100, investmentRiskScore))
  }
  
  // ИПК = 0.6 × Потенциал урожая + 0.4 × Риск/Затраты
  const IPK = (0.6 * profitabilityScore) + (0.4 * investmentRiskScore)
  
  return Math.round(IPK * 10) / 10
}

/**
 * Расчет ИПФ (Индекс Пригодности Фермера)
 * @param {Object} farmerData - Данные о фермере
 * @returns {number} ИПФ (0-100)
 */
export function calculateIPF(farmerData) {
  // Если данных нет - ставим 70 (нейтральная оценка)
  if (!farmerData || !farmerData.experience) {
    return 70
  }
  
  let score = 70
  
  // Опыт работы (годы)
  const experience = farmerData.experience || 0
  if (experience >= 10) {
    score += 15
  } else if (experience >= 5) {
    score += 10
  } else if (experience >= 2) {
    score += 5
  }
  
  // Кредитная история
  if (farmerData.creditHistory) {
    if (farmerData.creditHistory === 'excellent') {
      score += 15
    } else if (farmerData.creditHistory === 'good') {
      score += 10
    } else if (farmerData.creditHistory === 'poor') {
      score -= 20
    }
  }
  
  // Количество успешных урожаев
  if (farmerData.successfulHarvests) {
    const harvests = farmerData.successfulHarvests
    if (harvests >= 5) {
      score += 10
    } else if (harvests >= 3) {
      score += 5
    }
  }
  
  return Math.max(0, Math.min(100, Math.round(score * 10) / 10))
}

/**
 * Расчет ФПЗП (Финальный Показатель Пригодности для Кредитования)
 * @param {Object} data - Все данные для расчета
 * @returns {Object} Результат расчета с деталями
 */
export function calculateFPZP(data) {
  const { soilData, moistureData, cropData, farmerData } = data
  
  // Расчет индексов
  const IPZ = calculateIPZ(soilData, moistureData)
  const IPK = calculateIPK(cropData)
  const IPF = calculateIPF(farmerData)
  
  // ФПЗП = 0.4 × ИПЗ + 0.4 × ИПК + 0.2 × ИПФ
  const FPZP = (0.4 * IPZ) + (0.4 * IPK) + (0.2 * IPF)
  const roundedFPZP = Math.round(FPZP * 10) / 10
  
  // Определение статуса
  let status = 'rejected'
  let recommendation = 'Отказ'
  let color = 'red'
  
  if (roundedFPZP >= 70) {
    status = 'approved'
    recommendation = 'Можно одобрить'
    color = 'green'
  } else if (roundedFPZP >= 50) {
    status = 'conditional'
    recommendation = 'Условное одобрение'
    color = 'yellow'
  } else {
    status = 'rejected'
    recommendation = 'Риск'
    color = 'red'
  }
  
  return {
    FPZP: roundedFPZP,
    IPZ,
    IPK,
    IPF,
    status,
    recommendation,
    color,
    details: {
      soilQuality: IPZ > 55 ? 'Хорошая' : 'Требует внимания',
      waterRisk: IPZ < 50 ? 'Высокий' : 'Умеренный',
      cropPotential: IPK >= 70 ? 'Высокий' : 'Средний',
      farmerReliability: IPF >= 70 ? 'Надежный' : 'Требует проверки'
    }
  }
}

