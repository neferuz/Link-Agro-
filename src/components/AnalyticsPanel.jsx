import { X, Loader2, TrendingUp, AlertTriangle, Droplet, Sprout, Cloud, Wind, Thermometer, Wheat, Flower, Leaf } from 'lucide-react'
import './AnalyticsPanel.css'

function AnalyticsPanel({ data, isLoading, onClose }) {
  // Логируем данные для отладки
  if (data && data.indices) {
    console.log('AnalyticsPanel получил данные:', data.indices)
  }
  
  if (isLoading) {
    return (
      <div className="analytics-panel">
        <div className="loading-state">
          <Loader2 className="spinner" size={48} />
          <p>Анализ спутниковых данных...</p>
          <p className="loading-subtitle">Запрос к Sentinel-2, Landsat-8, Planet Labs</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const getStatusColor = (status) => {
    switch (status) {
      case 'high':
      case 'good': return '#059669'
      case 'normal': return '#6b7280'
      case 'low':
      case 'warning': return '#f59e0b'
      case 'danger': return '#dc2626'
      default: return '#6b7280'
    }
  }

  const getStatusBg = (status) => {
    switch (status) {
      case 'high':
      case 'good': return '#d1fae5'
      case 'normal': return '#f3f4f6'
      case 'low':
      case 'warning': return '#fef3c7'
      case 'danger': return '#fee2e2'
      default: return '#f3f4f6'
    }
  }

  const getCropIcon = (crop) => {
    const cropLower = crop.toLowerCase()
    if (cropLower.includes('пшениц') || cropLower.includes('wheat')) {
      return Wheat
    } else if (cropLower.includes('хлопок') || cropLower.includes('cotton')) {
      return Flower
    } else if (cropLower.includes('ячмен') || cropLower.includes('barley')) {
      return Sprout
    }
    return Leaf
  }

  return (
    <div className="analytics-panel">
      <div className="panel-header">
        <h2>Result Automation</h2>
        <button className="close-btn" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="panel-content">
        <div className="section">
          <div className="section-header">
            <Sprout size={20} />
            <h3>Agronomy Indices</h3>
          </div>
          <div className="indices-table">
            <div className="table-header">
              <span>Индекс</span>
              <span>Значение</span>
              <span>Интерпретация</span>
            </div>
            {Object.entries(data.indices || {})
              .filter(([key]) => {
                // Фильтруем только индексы, исключаем служебные поля
                const validIndices = ['NDVI', 'EVI', 'SAVI', 'NDWI', 'NDMI']
                return validIndices.includes(key)
              })
              .map(([key, value]) => {
                // Проверяем, что value существует и имеет нужную структуру
                if (!value || typeof value !== 'object' || value.value === undefined) {
                  console.warn(`Некорректные данные для индекса ${key}:`, value)
                  return null
                }
                
                return (
                  <div key={key} className="table-row">
                    <span className="index-name">{key}</span>
                    <span className="index-value">
                      {typeof value.value === 'number' ? value.value.toFixed(2) : 'N/A'}
                    </span>
                    <span 
                      className="index-interpretation"
                      style={{
                        color: getStatusColor(value.status),
                        backgroundColor: getStatusBg(value.status),
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '12px'
                      }}
                    >
                      {value.interpretation || 'Нет данных'}
                    </span>
                  </div>
                )
              })}
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <TrendingUp size={20} />
            <h3>Soil Analysis</h3>
          </div>
          <div className="soil-grid">
            <div className="soil-item">
              <span className="soil-label">Тип почвы:</span>
              <span className="soil-value">{data.soil.type}</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">pH:</span>
              <span className="soil-value">{data.soil.pH} ({data.soil.pHStatus})</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">Азот:</span>
              <span className="soil-value">{data.soil.nitrogen}</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">Калий:</span>
              <span className="soil-value">{data.soil.potassium}</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">Фосфор:</span>
              <span className="soil-value">{data.soil.phosphorus}</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">Риск засоления:</span>
              <span className="soil-value">{data.soil.salinizationRisk}</span>
            </div>
            <div className="soil-item">
              <span className="soil-label">Структура:</span>
              <span className="soil-value">{data.soil.structure}</span>
            </div>
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <Droplet size={20} />
            <h3>Moisture Analysis</h3>
          </div>
          <div className="moisture-content">
            <div className="moisture-bar">
              <div className="moisture-item">
                <span>Влажность поверхности:</span>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${data.moisture.surface}%`, backgroundColor: '#3b82f6' }}
                  />
                  <span className="progress-text">{data.moisture.surface}%</span>
                </div>
              </div>
              <div className="moisture-item">
                <span>Глубинная влага:</span>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${data.moisture.deep}%`, backgroundColor: '#10b981' }}
                  />
                  <span className="progress-text">{data.moisture.deep}%</span>
                </div>
              </div>
            </div>
            <div className="moisture-status">
              <AlertTriangle size={16} />
              <span>{data.moisture.ndwiStatus}</span>
            </div>
          </div>
        </div>

        {data.weather && (
          <div className="section">
            <div className="section-header">
              <Cloud size={20} />
              <h3>Weather Conditions</h3>
            </div>
            <div className="weather-grid">
              <div className="weather-item">
                <Thermometer size={18} />
                <div>
                  <span className="weather-label">Температура</span>
                  <span className="weather-value">
                    {data.weather?.temperature !== undefined ? Math.round(data.weather.temperature) : 'N/A'}°C
                  </span>
                </div>
              </div>
              <div className="weather-item">
                <Droplet size={18} />
                <div>
                  <span className="weather-label">Влажность воздуха</span>
                  <span className="weather-value">
                    {data.weather?.humidity !== undefined ? data.weather.humidity : 'N/A'}%
                  </span>
                </div>
              </div>
              <div className="weather-item">
                <Cloud size={18} />
                <div>
                  <span className="weather-label">Осадки</span>
                  <span className="weather-value">
                    {data.weather?.precipitation !== undefined ? data.weather.precipitation.toFixed(1) : 'N/A'} мм
                  </span>
                </div>
              </div>
              <div className="weather-item">
                <Wind size={18} />
                <div>
                  <span className="weather-label">Скорость ветра</span>
                  <span className="weather-value">
                    {data.weather?.windSpeed !== undefined ? data.weather.windSpeed.toFixed(1) : 'N/A'} м/с
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="section">
          <div className="section-header">
            <AlertTriangle size={20} />
            <h3>Identified Problems</h3>
          </div>
          <ul className="problems-list">
            {data.problems.map((problem, idx) => (
              <li key={idx}>{problem}</li>
            ))}
          </ul>
        </div>

        <div className="section">
          <div className="section-header">
            <TrendingUp size={20} />
            <h3>Yield Forecast</h3>
          </div>
          <div className="yield-content">
            <div className="yield-potential">
              <span>Потенциал земли:</span>
              <div className="potential-score">
                <div className="score-bar">
                  <div 
                    className="score-fill" 
                    style={{ width: `${data.yield.potential}%` }}
                  />
                </div>
                <span className="score-value">{data.yield.potential}/100</span>
              </div>
            </div>
            <div className="recommended-crops">
              <span>Рекомендуемые культуры:</span>
              <div className="crops-list">
                {data.yield.recommendedCrops.map((crop, idx) => {
                  const CropIcon = getCropIcon(crop)
                  return (
                    <span key={idx} className="crop-badge">
                      <CropIcon size={16} />
                      {crop}
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="forecasts">
              <div className="forecast-item">
                <span>Прогноз урожайности пшеницы:</span>
                <strong>{data.yield.forecasts.wheat} т/га</strong>
              </div>
              <div className="forecast-item">
                <span>Прогноз хлопка:</span>
                <strong>{data.yield.forecasts.cotton} т/га</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="area-info">
          <span>Площадь участка: <strong>{data.area} га</strong></span>
        </div>
      </div>
    </div>
  )
}

export default AnalyticsPanel

