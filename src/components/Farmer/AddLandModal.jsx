import { useState } from 'react'
import { X } from 'lucide-react'
import MapComponent from '../MapComponent'
import { calculateArea } from '../../services/landService'
import './Farmer.css'

function AddLandModal({ onClose, onSave }) {
  const [name, setName] = useState('')
  const [selectedArea, setSelectedArea] = useState(null)
  const [location, setLocation] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  const handleAreaSelect = async (polygon) => {
    // Сохраняем только координаты, без Leaflet объектов
    const cleanPolygon = {
      type: polygon.type,
      latlngs: polygon.latlngs.map(coord => [coord[0], coord[1]])
    }
    setSelectedArea(cleanPolygon)
    const area = calculateArea(cleanPolygon.latlngs)
    
    // Здесь можно добавить получение местоположения через reverse geocoding
    // Пока используем координаты
    if (cleanPolygon.latlngs && cleanPolygon.latlngs.length > 0) {
      const center = cleanPolygon.latlngs[0]
      setLocation(`${center[0].toFixed(4)}, ${center[1].toFixed(4)}`)
    }
  }

  const handleSave = () => {
    if (!name.trim()) {
      alert('Введите название участка')
      return
    }

    if (!selectedArea) {
      alert('Выберите участок на карте')
      return
    }

    const area = calculateArea(selectedArea.latlngs)
    
    // Извлекаем только координаты, без циклических ссылок Leaflet
    const latlngs = selectedArea.latlngs.map(coord => [coord[0], coord[1]])
    
    onSave({
      name: name.trim(),
      area,
      location: location || 'Не указано',
      latlngs: latlngs // Сохраняем только массив координат
    })
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Добавить земельный участок</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label>Название участка</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Поле №1"
            />
          </div>

          <div className="form-group">
            <label>Нарисуйте полигон на карте</label>
            <div className="map-container-modal">
              <MapComponent
                onAreaSelect={handleAreaSelect}
                selectedArea={selectedArea}
                activeLayer="satellite"
                analyticsData={null}
                showToolbar={false}
              />
            </div>
            {selectedArea && (
              <div className="area-info">
                <p>Площадь: {calculateArea(selectedArea.latlngs)} га</p>
              </div>
            )}
          </div>

          {location && (
            <div className="form-group">
              <label>Местоположение</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Координаты или адрес"
              />
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="secondary-button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary-button" onClick={handleSave}>
            Сохранить
          </button>
        </div>
      </div>
    </div>
  )
}

export default AddLandModal

