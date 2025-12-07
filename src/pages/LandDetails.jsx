import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getLandById, updateLand } from '../services/landService'
import { getCurrentUser } from '../services/authService'
import { getIndicesStatistics as getSentinelHubIndices } from '../services/sentinelHubApi'
import { getPolygonSoilMoisture } from '../services/nasaSoilApi'
import MapComponent from '../components/MapComponent'
import AnalyticsPanel from '../components/AnalyticsPanel'
import Toolbar from '../components/Toolbar'
import { ArrowLeft, Loader } from 'lucide-react'
import './LandDetails.css'

function LandDetails() {
  const { landId } = useParams()
  const navigate = useNavigate()
  const [land, setLand] = useState(null)
  const [analyticsData, setAnalyticsData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [activeLayer, setActiveLayer] = useState('satellite')

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      navigate('/login')
      return
    }

    loadLand()
  }, [landId, navigate])

  const loadLand = () => {
    const landData = getLandById(landId)
    if (!landData) {
      navigate('/farmer')
      return
    }

    setLand(landData)
    console.log('📊 Загружена земля:', landData)

    // Если аналитика уже есть, показываем её
    if (landData.analytics) {
      console.log('✅ Аналитика уже есть в данных земли')
      setAnalyticsData(landData.analytics)
    } else {
      // Если аналитики нет, загружаем её
      console.log('🔄 Аналитики нет, начинаем загрузку...')
      loadAnalytics(landData)
    }
  }

  const loadAnalytics = async (landData) => {
    if (!landData.latlngs || landData.latlngs.length < 3) {
      return
    }

    setIsLoading(true)

    try {
      // Получаем индексы из Sentinel Hub
      const indices = await getSentinelHubIndices(landData.latlngs)
      
      // Получаем данные о влажности почвы
      let soilMoisture = { surface: 72, deep: 40, temperature: 20 } // Значения по умолчанию
      try {
        if (landData.latlngs && landData.latlngs.length > 0) {
          // Передаем весь массив координат полигона
          soilMoisture = await getPolygonSoilMoisture(landData.latlngs)
        }
      } catch (error) {
        console.warn('Не удалось получить данные о влажности почвы:', error)
        // Используем значения по умолчанию
      }

      // Формируем аналитику
      const analytics = {
        indices: indices,
        soil: {
          type: 'Суглинистая',
          pH: 7.1,
          pHStatus: 'нейтральная',
          nitrogen: '50–75 кг/га',
          potassium: 'средний уровень',
          phosphorus: 'низкий',
          salinizationRisk: 'высокий',
          structure: 'удовлетворительная'
        },
        moisture: {
          surface: soilMoisture?.surface || 72,
          deep: soilMoisture?.deep || 40,
          ndwiStatus: indices.NDWI?.interpretation || 'Влажность умеренная',
          temperature: soilMoisture?.temperature || 20
        },
        weather: null,
        problems: ['Высокий риск засоления почвы из-за низкой влажности'],
        yield: {
          potential: 57,
          recommendedCrops: ['Пшеница', 'Хлопок', 'Ячмень'],
          forecasts: {
            wheat: 4.1,
            cotton: 3.2,
            barley: 3.8
          }
        }
      }

      setAnalyticsData(analytics)
      console.log('✅ Аналитика успешно загружена и установлена:', analytics)

      // Сохраняем аналитику в землю
      updateLand(landId, { analytics })
      console.log('💾 Аналитика сохранена в базу данных')
    } catch (error) {
      console.error('Ошибка загрузки аналитики:', error)
      // Даже при ошибке показываем базовую аналитику
      const basicAnalytics = {
        indices: {
          NDVI: { value: 0.5, interpretation: 'Растительность умеренная', status: 'normal' },
          EVI: { value: 0.4, interpretation: 'Биомасса средняя', status: 'normal' },
          SAVI: { value: 0.3, interpretation: 'Растительность слабая', status: 'low' },
          NDWI: { value: 0.3, interpretation: 'Влажность умеренная', status: 'normal' },
          NDMI: { value: 0.35, interpretation: 'Листья средней влажности', status: 'normal' }
        },
        soil: {
          type: 'Не определен',
          pH: 7.0,
          pHStatus: 'нейтральная',
          nitrogen: '50–75 кг/га',
          potassium: 'средний уровень',
          phosphorus: 'низкий',
          salinizationRisk: 'средний',
          structure: 'удовлетворительная'
        },
        moisture: {
          surface: 50,
          deep: 30,
          ndwiStatus: 'Не определен',
          temperature: 20
        },
        weather: null,
        problems: [],
        yield: {
          potential: 50,
          recommendedCrops: ['Пшеница', 'Хлопок'],
          forecasts: {
            wheat: 3.0,
            cotton: 2.5
          }
        }
      }
      setAnalyticsData(basicAnalytics)
      console.log('✅ Показана базовая аналитика из-за ошибки:', basicAnalytics)
    } finally {
      setIsLoading(false)
    }
  }

  if (!land) {
    return (
      <div className="land-details-loading">
        <Loader size={32} className="spinner" />
        <p>Загрузка...</p>
      </div>
    )
  }

  // Преобразуем latlngs в формат для MapComponent
  const selectedArea = land.latlngs ? {
    type: 'polygon',
    latlngs: land.latlngs
  } : null

  return (
    <div className="land-details-page">
      <div className="land-details-header">
        <div className="land-details-header-content">
          <div className="land-details-header-top">
            <button className="back-button" onClick={() => navigate('/farmer')}>
              <ArrowLeft size={18} />
              Назад
            </button>
            <div className="land-details-title">
              <h1>{land.name}</h1>
              <div className="land-meta">
                <span className="land-meta-item">
                  <span className="meta-label">Площадь:</span>
                  <span className="meta-value">{land.area} га</span>
                </span>
                <span className="land-meta-divider">•</span>
                <span className="land-meta-item">
                  <span className="meta-label">Местоположение:</span>
                  <span className="meta-value">{land.location}</span>
                </span>
              </div>
            </div>
          </div>
          <div className="land-details-header-toolbar">
            <Toolbar
              activeLayer={activeLayer}
              onLayerChange={setActiveLayer}
              onClearSelection={() => {}}
              onOpenCoordinateInput={() => {}}
              onStartDrawing={() => {}}
              onShowHistory={() => {}}
              hasSelectedArea={false}
            />
          </div>
        </div>
      </div>

      <div className="land-details-content">
        <div className="land-details-main">
          <div className="land-details-map-section">
            <div className="land-details-map">
              <MapComponent
                onAreaSelect={() => {}}
                selectedArea={selectedArea}
                activeLayer={activeLayer}
                analyticsData={analyticsData}
                showToolbar={false}
              />
            </div>
          </div>

          <div className="land-details-sidebar">
            {isLoading ? (
              <div className="analytics-loading">
                <Loader size={24} className="spinner" />
                <p>Загрузка аналитики...</p>
              </div>
            ) : analyticsData ? (
              <AnalyticsPanel data={analyticsData} isLoading={false} />
            ) : (
              <div className="analytics-empty">
                <p>Аналитика будет загружена автоматически</p>
                <button 
                  className="primary-button" 
                  onClick={() => loadAnalytics(land)}
                  style={{ marginTop: '16px' }}
                >
                  Загрузить аналитику
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default LandDetails

