import { useState } from 'react'
import { getUserLands } from '../../services/landService'
import { MapPin } from 'lucide-react'
import './Bank.css'

function FarmersTab({ farmers, onDataUpdate }) {
  const [selectedFarmer, setSelectedFarmer] = useState(null)

  const getFarmerStats = (farmerId) => {
    const lands = getUserLands(farmerId)
    const totalArea = lands.reduce((sum, land) => sum + (land.area || 0), 0)
    return {
      landCount: lands.length,
      totalArea: totalArea.toFixed(2)
    }
  }

  if (farmers.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-content">
          <MapPin size={48} className="empty-icon" />
          <h2>Нет зарегистрированных фермеров</h2>
          <p>Фермеры появятся здесь после регистрации</p>
        </div>
      </div>
    )
  }

  return (
    <div className="farmers-tab">
      <div className="section-header">
        <h2>Список фермеров</h2>
        <span className="count-badge">{farmers.length}</span>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Email</th>
              <th>Количество участков</th>
              <th>Общая площадь (га)</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {farmers.map(farmer => {
              const stats = getFarmerStats(farmer.id)
              return (
                <tr key={farmer.id}>
                  <td>{farmer.fullName}</td>
                  <td>{farmer.email}</td>
                  <td>{stats.landCount}</td>
                  <td>{stats.totalArea}</td>
                  <td>
                    <button
                      className="view-button"
                      onClick={() => setSelectedFarmer(selectedFarmer === farmer.id ? null : farmer.id)}
                    >
                      {selectedFarmer === farmer.id ? 'Скрыть' : 'Подробнее'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {selectedFarmer && (
        <div className="farmer-details">
          <h3>Детали фермера</h3>
          {/* Здесь можно добавить детальную информацию о фермере и его участках */}
        </div>
      )}
    </div>
  )
}

export default FarmersTab

