import { Clock, RefreshCw, Info } from 'lucide-react'
import './ProcessingStatus.css'

function ProcessingStatus({ polygonId, onRetry, onClose }) {
  return (
    <div className="analytics-panel">
      <div className="panel-header">
        <h2>⏳ Обработка данных</h2>
        <button className="close-btn" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="processing-content">
        <div className="processing-icon">
          <Clock size={64} />
        </div>

        <h3>Данные обрабатываются</h3>
        
        <div className="processing-info">
          <Info size={20} />
          <p>
            AgroMonitoring анализирует спутниковые снимки для вашего участка. 
            Это может занять от нескольких часов до суток.
          </p>
        </div>

        <div className="processing-details">
          <div className="detail-item">
            <span className="detail-label">ID полигона:</span>
            <span className="detail-value">{polygonId}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Статус:</span>
            <span className="detail-value status-processing">В обработке</span>
          </div>
        </div>

        <div className="processing-tips">
          <h4>💡 Что происходит:</h4>
          <ul>
            <li>Спутники Sentinel-2 делают снимки каждые 5 дней</li>
            <li>AgroMonitoring обрабатывает снимки и рассчитывает индексы</li>
            <li>NDVI, EVI, NDWI будут доступны после обработки</li>
          </ul>
          <div className="processing-warning">
            <strong>⚠️ Важно:</strong> Для новых участков обработка может занять от нескольких часов до суток. 
            Если вам нужны данные сразу, попробуйте выбрать участок, который уже был добавлен в AgroMonitoring ранее.
          </div>
        </div>

        <div className="processing-actions">
          <button className="retry-btn" onClick={onRetry}>
            <RefreshCw size={18} />
            Проверить снова
          </button>
          <button className="close-status-btn" onClick={onClose}>
            Закрыть
          </button>
        </div>

        <div className="processing-note">
          <p>
            <strong>Совет:</strong> Вы можете закрыть это окно и вернуться позже. 
            Полигон сохранен на карте.
          </p>
        </div>
      </div>
    </div>
  )
}

export default ProcessingStatus

