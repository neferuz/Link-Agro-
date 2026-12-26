import { useState, useEffect } from 'react'
import { Calendar, ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react'
import { getHistoricalImages } from '../services/agromonitoringApi'
import './HistoricalImages.css'

function HistoricalImages({ coordinates, polygonId, onClose }) {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedDate, setSelectedDate] = useState(null)
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  })

  useEffect(() => {
    if (polygonId || (coordinates && coordinates.length > 0)) {
      loadHistoricalImages()
    }
  }, [polygonId, dateRange])

  const loadHistoricalImages = async () => {
    if (!polygonId) {
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const data = await getHistoricalImages(
        polygonId,
        dateRange.start,
        dateRange.end
      )
      setImages(data)
    } catch (error) {
      console.error('Ошибка загрузки истории:', error)
      alert(`Ошибка загрузки истории снимков: ${error.message}`)
      setImages([])
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  }

  const getNDVIColor = (value) => {
    const numValue = parseFloat(value)
    if (numValue > 0.7) return '#10b981' // зеленый
    if (numValue > 0.5) return '#84cc16' // желто-зеленый
    if (numValue > 0.3) return '#eab308' // желтый
    if (numValue > 0.1) return '#f97316' // оранжевый
    return '#ef4444' // красный
  }

  return (
    <div className="historical-images-overlay">
      <div className="historical-images-panel">
        <div className="panel-header">
          <div className="header-left">
            <Calendar size={20} />
            <h2>История снимков</h2>
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="date-range-selector">
          <label>
            Начальная дата:
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              max={dateRange.end}
            />
          </label>
          <label>
            Конечная дата:
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              max={new Date().toISOString().split('T')[0]}
            />
          </label>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Загрузка истории снимков...</p>
          </div>
        ) : (
          <div className="images-list">
            {images.length === 0 ? (
              <div className="empty-state">
                <ImageIcon size={48} />
                <p>Нет доступных снимков за выбранный период</p>
              </div>
            ) : (
              images.map((image, index) => (
                <div
                  key={index}
                  className={`image-item ${selectedDate === image.date ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(image.date)}
                >
                  <div className="image-date">
                    <Calendar size={16} />
                    <span>{formatDate(image.date)}</span>
                  </div>
                  <div className="image-indices">
                    <div className="index-item">
                      <span className="index-label">NDVI:</span>
                      <span
                        className="index-value"
                        style={{ color: getNDVIColor(image.ndvi) }}
                      >
                        {image.ndvi}
                      </span>
                    </div>
                    <div className="index-item">
                      <span className="index-label">EVI:</span>
                      <span className="index-value">{image.evi}</span>
                    </div>
                  </div>
                  <div className="image-meta">
                    <span className="satellite">{image.satellite}</span>
                    <span className="cloud-cover">
                      Облачность: {image.cloudCover.toFixed(1)}%
                    </span>
                  </div>
                  {image.thumbnail && (
                    <img src={image.thumbnail} alt={`Снимок ${image.date}`} className="thumbnail" />
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {selectedDate && (
          <div className="selected-date-info">
            <p>Выбрана дата: <strong>{formatDate(selectedDate)}</strong></p>
            <button
              className="apply-btn"
              onClick={() => {
                // Здесь можно загрузить данные для выбранной даты
                onClose()
              }}
            >
              Загрузить данные за эту дату
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default HistoricalImages

