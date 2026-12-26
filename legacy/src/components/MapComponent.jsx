import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { MapContainer, TileLayer, useMap, Polygon, FeatureGroup, Marker, Popup } from 'react-leaflet'
import { EditControl } from 'react-leaflet-draw'
import L from 'leaflet'
import 'leaflet-draw'
import { Plus, Minus, Hexagon, Square, MapPin } from 'lucide-react'
import './MapComponent.css'

// Фикс для иконок Leaflet
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// Создаем кастомную иконку для местоположения пользователя
const userLocationIcon = L.divIcon({
  className: 'user-location-marker',
  html: '<div class="user-location-pulse"></div><div class="user-location-dot"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
})

// Фикс для ошибки readableArea в leaflet-draw
// Применяем после загрузки модуля
setTimeout(() => {
  if (L.GeometryUtil && L.GeometryUtil.readableArea) {
    const originalReadableArea = L.GeometryUtil.readableArea
    L.GeometryUtil.readableArea = function(area, type) {
      // Исправляем ошибку когда type не определен
      if (!type) {
        type = 'metric'
      }
      try {
        return originalReadableArea.call(this, area, type)
      } catch (e) {
        // Fallback если все равно ошибка
        if (type === 'metric') {
          return (area / 10000).toFixed(2) + ' га'
        } else {
          return (area / 4046.86).toFixed(2) + ' акров'
        }
      }
    }
  }
}, 100)

// Компонент для визуализации heatmap внутри полигона
function HeatmapOverlay({ positions, activeLayer }) {
  const map = useMap()
  const overlayRef = useRef(null)
  const lastPositionsRef = useRef(null)
  const lastLayerRef = useRef(null)

  useEffect(() => {
    if (!positions || positions.length < 3) {
      // Удаляем overlay если позиций нет
      if (overlayRef.current) {
        map.removeLayer(overlayRef.current)
        overlayRef.current = null
      }
      lastPositionsRef.current = null
      return
    }

    // Проверяем, изменились ли позиции или слой
    const positionsChanged = JSON.stringify(positions) !== JSON.stringify(lastPositionsRef.current)
    const layerChanged = activeLayer !== lastLayerRef.current

    // Обновляем только если что-то изменилось
    if (!positionsChanged && !layerChanged && overlayRef.current) {
      return // Ничего не изменилось, не пересоздаем overlay
    }

    const bounds = L.latLngBounds(positions)
    
    // Удаляем старый overlay перед созданием нового
    if (overlayRef.current) {
      map.removeLayer(overlayRef.current)
      overlayRef.current = null
    }
    
    // Создаем canvas для heatmap
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 600
    const ctx = canvas.getContext('2d')
    
    // Создаем градиент для heatmap
    const gradient = ctx.createRadialGradient(
      canvas.width / 2, 
      canvas.height / 2, 
      0,
      canvas.width / 2, 
      canvas.height / 2, 
      Math.max(canvas.width, canvas.height) / 2
    )
    
    // Цвета в зависимости от слоя
    if (activeLayer === 'ndvi' || activeLayer === 'satellite') {
      gradient.addColorStop(0, 'rgba(16, 185, 129, 0.7)')
      gradient.addColorStop(0.4, 'rgba(234, 179, 8, 0.6)')
      gradient.addColorStop(0.7, 'rgba(249, 115, 22, 0.6)')
      gradient.addColorStop(1, 'rgba(239, 68, 68, 0.6)')
    } else if (activeLayer === 'moisture') {
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0.7)')
      gradient.addColorStop(0.5, 'rgba(34, 197, 94, 0.6)')
      gradient.addColorStop(1, 'rgba(239, 68, 68, 0.6)')
    } else if (activeLayer === 'stress') {
      gradient.addColorStop(0, 'rgba(239, 68, 68, 0.7)')
      gradient.addColorStop(0.5, 'rgba(249, 115, 22, 0.6)')
      gradient.addColorStop(1, 'rgba(234, 179, 8, 0.6)')
    } else {
      gradient.addColorStop(0, 'rgba(102, 126, 234, 0.5)')
      gradient.addColorStop(1, 'rgba(118, 75, 162, 0.5)')
    }

    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Создаем новый overlay
    const imageOverlay = L.imageOverlay(canvas.toDataURL(), bounds, {
      opacity: 0.6,
      interactive: false
    })
    imageOverlay.addTo(map)
    overlayRef.current = imageOverlay

    // Сохраняем текущие значения
    lastPositionsRef.current = positions
    lastLayerRef.current = activeLayer

    return () => {
      if (overlayRef.current) {
        map.removeLayer(overlayRef.current)
        overlayRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positions, activeLayer]) // map не в зависимостях

  return null
}

// Компонент для определения местоположения пользователя
function UserLocation({ onLocationFound, onLocationInfoUpdate }) {
  const map = useMap()
  const [location, setLocation] = useState(null)
  const [locationInfo, setLocationInfo] = useState(null)

  const getLocation = async () => {
    // Запрашиваем местоположение пользователя
    // Предупреждение браузера о geolocation - это нормально, требуется пользовательский жест
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords
          const userLocation = [latitude, longitude]
          
          // Центрируем карту только если местоположение еще не установлено
          if (!location) {
            map.setView(userLocation, 13)
          }
          
          setLocation(userLocation)
          onLocationFound?.(userLocation)

          // Получаем информацию о местоположении (reverse geocoding)
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`
            )
            const data = await response.json()
            
            if (data.address) {
              const country = data.address.country || 'Неизвестно'
              const city = data.address.city || data.address.town || data.address.village || data.address.state || 'Неизвестно'
              const info = { country, city, fullAddress: data.display_name }
              setLocationInfo(info)
              onLocationInfoUpdate?.(info)
            }
          } catch (error) {
            console.error('Ошибка получения информации о местоположении:', error)
          }
        },
        (error) => {
          console.warn('Ошибка получения местоположения:', error)
          // Если не удалось получить местоположение, используем Ташкент по умолчанию
          const defaultLocation = [41.2995, 69.2401]
          setLocation(defaultLocation)
          onLocationFound?.(defaultLocation)
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      )
    } else {
      // Если геолокация не поддерживается, используем Ташкент
      const defaultLocation = [41.2995, 69.2401]
      setLocation(defaultLocation)
      onLocationFound?.(defaultLocation)
    }
  }

  useEffect(() => {
    getLocation()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Запускаем только один раз при монтировании

  // Слушаем событие для обновления местоположения
  useEffect(() => {
    const handleRefreshLocation = () => {
      getLocation()
    }
    window.addEventListener('refreshLocation', handleRefreshLocation)
    return () => window.removeEventListener('refreshLocation', handleRefreshLocation)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Запускаем только один раз

  if (!location) return null

  return (
    <>
      <Marker position={location} icon={userLocationIcon}>
        <Popup>
          <div className="location-popup">
            <strong>📍 Ваше местоположение</strong>
            {locationInfo && (
              <>
                <p><strong>Город:</strong> {locationInfo.city}</p>
                <p><strong>Страна:</strong> {locationInfo.country}</p>
                <p className="location-coords">
                  {location[0].toFixed(6)}, {location[1].toFixed(6)}
                </p>
              </>
            )}
          </div>
        </Popup>
      </Marker>
    </>
  )
}

function MapUpdater({ selectedArea, activeLayer, analyticsData }) {
  const map = useMap()
  const lastSelectedAreaRef = useRef(null)
  
  useEffect(() => {
    // Центрируем карту только при выборе нового участка (не при каждом рендере)
    if (selectedArea && selectedArea.latlngs) {
      // Проверяем, изменился ли участок
      const currentAreaKey = JSON.stringify(selectedArea.latlngs)
      const lastAreaKey = lastSelectedAreaRef.current ? JSON.stringify(lastSelectedAreaRef.current.latlngs) : null
      
      if (currentAreaKey !== lastAreaKey) {
        const bounds = L.latLngBounds(selectedArea.latlngs)
        // Используем setTimeout чтобы избежать конфликта с другими обновлениями карты
        setTimeout(() => {
          map.fitBounds(bounds, { padding: [50, 50], animate: true })
        }, 100)
        lastSelectedAreaRef.current = selectedArea
      }
    } else {
      lastSelectedAreaRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedArea]) // map не в зависимостях

  return null
}

// Компонент для работы с рисованием
function DrawControl({ onCreated, getPolygonColor }) {
  const map = useMap()
  const featureGroupRef = useRef(null)
  const drawControlRef = useRef(null)
  const drawHandlerRef = useRef(null)

  useEffect(() => {
    if (!map) return

    // Фикс для ошибки readableArea в leaflet-draw (выполняем только один раз)
    if (L.GeometryUtil && L.GeometryUtil.readableArea && !L.GeometryUtil._readableAreaFixed) {
      const originalReadableArea = L.GeometryUtil.readableArea
      L.GeometryUtil.readableArea = function(area, type) {
        if (!type) {
          type = 'metric'
        }
        try {
          return originalReadableArea.call(this, area, type)
        } catch (e) {
          if (type === 'metric') {
            return (area / 10000).toFixed(2) + ' га'
          } else {
            return (area / 4046.86).toFixed(2) + ' акров'
          }
        }
      }
      L.GeometryUtil._readableAreaFixed = true // Помечаем, что фикс применен
    }

    // Создаем FeatureGroup
    const featureGroup = new L.FeatureGroup()
    map.addLayer(featureGroup)
    featureGroupRef.current = featureGroup

    // Настройки для рисования
    const drawOptionsConfig = {
      polygon: {
        allowIntersection: false,
        showArea: true, // Включаем обратно после фикса
        metric: true,
        shapeOptions: {
          color: '#ffffff',
          fillColor: getPolygonColor(),
          fillOpacity: 0.4,
          weight: 3
        }
      },
      rectangle: {
        metric: true,
        shapeOptions: {
          color: '#ffffff',
          fillColor: getPolygonColor(),
          fillOpacity: 0.4,
          weight: 3
        }
      },
      circle: false,
      marker: false,
      circlemarker: false,
      polyline: false
    }

    // Создаем Draw Control
    const drawControl = new L.Control.Draw({
      position: 'topright',
      draw: drawOptionsConfig,
      edit: {
        featureGroup: featureGroup,
        remove: true
      }
    })

    map.addControl(drawControl)
    drawControlRef.current = drawControl

    // Обработчик создания фигуры
    const handleDrawCreated = (e) => {
      const { layer } = e
      let latlngs = layer.getLatLngs()[0].map(ll => [ll.lat, ll.lng])
      
      // Убеждаемся, что полигон замкнут (первая точка = последняя)
      const firstPoint = latlngs[0]
      const lastPoint = latlngs[latlngs.length - 1]
      
      if (firstPoint[0] !== lastPoint[0] || firstPoint[1] !== lastPoint[1]) {
        latlngs.push([firstPoint[0], firstPoint[1]]) // Замыкаем полигон
      }
      
      // Минимум 4 точки (3 уникальные + 1 замыкающая)
      if (latlngs.length < 4) {
        alert('Полигон должен содержать минимум 3 точки. Пожалуйста, нарисуйте полигон с большим количеством точек.')
        map.removeLayer(layer)
        return
      }
      
      // Передаем только координаты, без Leaflet объектов
      onCreated({
        type: 'polygon',
        latlngs: latlngs.map(coord => [coord[0], coord[1]]) // Простой массив координат
      })

      // Добавляем в FeatureGroup для возможности редактирования
      featureGroup.addLayer(layer)
    }

    map.on(L.Draw.Event.CREATED, handleDrawCreated)

    // Обработчик для запуска рисования из кнопок
    const handleStartDrawing = (event) => {
      const { type } = event.detail
      if (drawControl && drawControl._toolbars && drawControl._toolbars.draw) {
        // Отключаем все активные режимы рисования
        if (drawControl._toolbars.draw._modes.polygon && drawControl._toolbars.draw._modes.polygon.handler) {
          drawControl._toolbars.draw._modes.polygon.handler.disable()
        }
        if (drawControl._toolbars.draw._modes.rectangle && drawControl._toolbars.draw._modes.rectangle.handler) {
          drawControl._toolbars.draw._modes.rectangle.handler.disable()
        }
        
        // Включаем нужный режим
        if (type === 'polygon' && drawControl._toolbars.draw._modes.polygon && drawControl._toolbars.draw._modes.polygon.handler) {
          drawControl._toolbars.draw._modes.polygon.handler.enable()
        } else if (type === 'rectangle' && drawControl._toolbars.draw._modes.rectangle && drawControl._toolbars.draw._modes.rectangle.handler) {
          drawControl._toolbars.draw._modes.rectangle.handler.enable()
        }
      }
    }

    window.addEventListener('startDrawing', handleStartDrawing)
    drawHandlerRef.current = handleStartDrawing

    return () => {
      if (drawControlRef.current) {
        map.removeControl(drawControlRef.current)
      }
      if (featureGroupRef.current) {
        map.removeLayer(featureGroupRef.current)
      }
      map.off(L.Draw.Event.CREATED, handleDrawCreated)
      if (drawHandlerRef.current) {
        window.removeEventListener('startDrawing', drawHandlerRef.current)
      }
    }
  }, [map, getPolygonColor, onCreated])

  return null
}

// Компонент кастомных контролов карты
function MapControls({ onStartDrawing }) {
  const map = useMap()
  const [zoom, setZoom] = useState(map.getZoom())

  useEffect(() => {
    const updateZoom = () => setZoom(map.getZoom())
    map.on('zoomend', updateZoom)
    return () => map.off('zoomend', updateZoom)
  }, [map])

  const handleZoomIn = () => {
    map.zoomIn()
  }

  const handleZoomOut = () => {
    map.zoomOut()
  }

  const handleDrawPolygon = () => {
    window.dispatchEvent(new CustomEvent('startDrawing', { detail: { type: 'polygon' } }))
    onStartDrawing?.('polygon')
  }

  const handleDrawRectangle = () => {
    window.dispatchEvent(new CustomEvent('startDrawing', { detail: { type: 'rectangle' } }))
    onStartDrawing?.('rectangle')
  }

  return (
    <div className="map-custom-controls">
      {/* Кнопки зума */}
      <div className="map-control-group">
        <button 
          className="map-control-button" 
          onClick={handleZoomIn}
          title="Увеличить"
        >
          <Plus size={18} />
        </button>
        <button 
          className="map-control-button" 
          onClick={handleZoomOut}
          title="Уменьшить"
        >
          <Minus size={18} />
        </button>
      </div>

      {/* Кнопки рисования */}
      <div className="map-control-group">
        <button 
          className="map-control-button" 
          onClick={handleDrawPolygon}
          title="Нарисовать полигон"
        >
          <Hexagon size={18} />
        </button>
        <button 
          className="map-control-button" 
          onClick={handleDrawRectangle}
          title="Нарисовать прямоугольник"
        >
          <Square size={18} />
        </button>
      </div>
    </div>
  )
}

function MapComponent({ onAreaSelect, selectedArea, activeLayer = 'satellite', analyticsData, onLocationUpdate, locationInfo, onRequestLocation, showToolbar = false }) {
  const mapRef = useRef(null)
  const [userLocation, setUserLocation] = useState(null)
  const [mapCenter, setMapCenter] = useState([41.2995, 69.2401]) // Ташкент по умолчанию

  const getPolygonColor = () => {
    switch (activeLayer) {
      case 'ndvi':
        return '#10b981' // зеленый для NDVI
      case 'moisture':
        return '#3b82f6' // синий для влажности
      case 'stress':
        return '#ef4444' // красный для стресса
      default:
        return '#667eea'
    }
  }


  const tileLayerUrl = useMemo(() => {
    switch (activeLayer) {
      case 'satellite':
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      case 'ndvi':
        // В реальности это будет кастомный слой с NDVI данными
        return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
      default:
        // Используем стандартную OpenStreetMap карту - чистую и красивую
        return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    }
  }, [activeLayer])

  const polygonPathOptions = useMemo(() => ({
    color: '#ffffff',
    fillColor: getPolygonColor(),
    fillOpacity: 0.5,
    weight: 3
  }), [getPolygonColor])

  const drawOptions = {
    draw: {
      polygon: {
        allowIntersection: false,
        showArea: true,
        shapeOptions: {
          color: '#ffffff',
          fillColor: getPolygonColor(),
          fillOpacity: 0.4,
          weight: 3
        }
      },
      rectangle: {
        shapeOptions: {
          color: '#ffffff',
          fillColor: getPolygonColor(),
          fillOpacity: 0.4,
          weight: 3
        }
      },
      circle: false,
      marker: false,
      circlemarker: false,
      polyline: false
    }
  }

  return (
    <div className="map-container">
      <MapContainer
        center={mapCenter}
        zoom={userLocation ? 13 : 11}
        style={{ height: '100%', width: '100%' }}
        ref={mapRef}
        whenCreated={(mapInstance) => {
          mapRef.current = mapInstance
        }}
        zoomControl={false}
        scrollWheelZoom={true}
      >
        <MapControls onStartDrawing={(type) => {
          // Обработчик для начала рисования
          console.log('Начало рисования:', type)
        }} />
        <TileLayer
          key={activeLayer}
          url={tileLayerUrl}
          attribution={activeLayer === 'satellite' 
            ? '&copy; <a href="https://www.esri.com/">Esri</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          }
          updateWhenZooming={false}
          updateWhenIdle={true}
          maxZoom={19}
        />
        
        <DrawControl
          onCreated={onAreaSelect}
          getPolygonColor={getPolygonColor}
        />

        {selectedArea && selectedArea.latlngs && (
          <>
            <Polygon
              key={`polygon-${JSON.stringify(selectedArea.latlngs)}`}
              positions={selectedArea.latlngs}
              pathOptions={polygonPathOptions}
            />
            {/* Heatmap overlay внутри полигона */}
            <HeatmapOverlay 
              key={`heatmap-${activeLayer}-${JSON.stringify(selectedArea.latlngs)}`}
              positions={selectedArea.latlngs}
              activeLayer={activeLayer}
            />
          </>
        )}

        <UserLocation 
          onLocationFound={(location) => {
            setUserLocation(location)
            setMapCenter(location)
            onLocationUpdate?.(location)
          }}
          onLocationInfoUpdate={(info) => {
            onLocationUpdate?.(null, info)
          }}
        />

        <MapUpdater 
          selectedArea={selectedArea}
          activeLayer={activeLayer}
          analyticsData={analyticsData}
        />
      </MapContainer>

    </div>
  )
}

export default MapComponent

