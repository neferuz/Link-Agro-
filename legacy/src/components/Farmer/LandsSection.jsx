import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, MapPin, Trash2, Eye } from 'lucide-react'
import { addLand, calculateArea, deleteLand } from '../../services/landService'
import AddLandModal from './AddLandModal'
import './Farmer.css'

function LandsSection({ lands, userId, onLandAdded }) {
  const [showAddModal, setShowAddModal] = useState(false)
  const navigate = useNavigate()

  const handleLandAdded = (landData) => {
    const newLand = addLand(userId, landData)
    setShowAddModal(false)
    onLandAdded()
    // Переходим на страницу детального просмотра земли
    navigate(`/land/${newLand.id}`)
  }

  const handleDeleteLand = (landId, landName) => {
    if (window.confirm(`Вы уверены, что хотите удалить участок "${landName}"? Это действие нельзя отменить.`)) {
      deleteLand(landId)
      onLandAdded()
    }
  }

  if (lands.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-content">
          <MapPin size={48} className="empty-icon" />
          <h2>У вас нет добавленных земель</h2>
          <p>Добавьте первый участок для начала работы</p>
          <button className="primary-button" onClick={() => setShowAddModal(true)}>
            <Plus size={18} />
            Добавить землю
          </button>
        </div>

        {showAddModal && (
          <AddLandModal
            onClose={() => setShowAddModal(false)}
            onSave={handleLandAdded}
          />
        )}
      </div>
    )
  }

  return (
    <div className="lands-section">
      <div className="section-header">
        <h2>Мои земли</h2>
        <button className="primary-button" onClick={() => setShowAddModal(true)}>
          <Plus size={18} />
          Добавить землю
        </button>
      </div>

      <div className="lands-grid">
        {lands.map(land => (
          <div key={land.id} className="land-card">
            <div className="land-card-header">
              <h3>{land.name}</h3>
              <div className="land-card-actions">
                <button
                  className="view-land-button"
                  onClick={() => navigate(`/land/${land.id}`)}
                  title="Просмотреть детали"
                >
                  <Eye size={18} />
                </button>
                <button
                  className="delete-land-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDeleteLand(land.id, land.name)
                  }}
                  title="Удалить участок"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            <div className="land-card-body">
              <div className="land-info-item">
                <span className="label">Площадь:</span>
                <span className="value">{land.area} га</span>
              </div>
              {land.location && (
                <div className="land-info-item">
                  <span className="label">Местоположение:</span>
                  <span className="value">{land.location}</span>
                </div>
              )}
              {land.createdAt && (
                <div className="land-info-item">
                  <span className="label">Добавлено:</span>
                  <span className="value">
                    {new Date(land.createdAt).toLocaleDateString('ru-RU')}
                  </span>
                </div>
              )}
              {land.analytics && (
                <div className="land-info-item">
                  <span className="label">Статус:</span>
                  <span className="value analytics-ready">Аналитика готова</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <AddLandModal
          onClose={() => setShowAddModal(false)}
          onSave={handleLandAdded}
        />
      )}
    </div>
  )
}

export default LandsSection

