import { useState } from 'react'
import { MapPin, Hash, X } from 'lucide-react'
import './CoordinateInput.css'

function CoordinateInput({ onCoordinateSubmit, onCadastralSubmit, onClose }) {
  const [activeTab, setActiveTab] = useState('gps')
  const [coordinates, setCoordinates] = useState('')
  const [cadastralNumber, setCadastralNumber] = useState('')

  const handleGPSSubmit = (e) => {
    e.preventDefault()
    // Парсинг координат (формат: lat, lng или lat lng)
    const coords = coordinates.split(/[,\s]+/).map(Number).filter(n => !isNaN(n))
    if (coords.length >= 2) {
      onCoordinateSubmit([coords[0], coords[1]])
      setCoordinates('')
    }
  }

  const handleCadastralSubmit = (e) => {
    e.preventDefault()
    if (cadastralNumber.trim()) {
      onCadastralSubmit(cadastralNumber.trim())
      setCadastralNumber('')
    }
  }

  return (
    <div className="coordinate-input-overlay">
      <div className="coordinate-input-card">
        <div className="card-header">
          <h3>Ввод координат</h3>
          <button className="close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="tabs">
          <button
            className={`tab ${activeTab === 'gps' ? 'active' : ''}`}
            onClick={() => setActiveTab('gps')}
          >
            <MapPin size={16} />
            GPS координаты
          </button>
          <button
            className={`tab ${activeTab === 'cadastral' ? 'active' : ''}`}
            onClick={() => setActiveTab('cadastral')}
          >
            <Hash size={16} />
            Кадастровый номер
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'gps' ? (
            <form onSubmit={handleGPSSubmit}>
              <label>
                Введите координаты (широта, долгота):
                <input
                  type="text"
                  placeholder="41.2995, 69.2401"
                  value={coordinates}
                  onChange={(e) => setCoordinates(e.target.value)}
                />
              </label>
              <p className="hint">Формат: 41.2995, 69.2401 или 41.2995 69.2401</p>
              <button type="submit" className="submit-btn">
                Найти на карте
              </button>
            </form>
          ) : (
            <form onSubmit={handleCadastralSubmit}>
              <label>
                Введите кадастровый номер:
                <input
                  type="text"
                  placeholder="1234567890"
                  value={cadastralNumber}
                  onChange={(e) => setCadastralNumber(e.target.value)}
                />
              </label>
              <p className="hint">Введите номер участка из кадастровой базы</p>
              <button type="submit" className="submit-btn">
                Найти участок
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default CoordinateInput

