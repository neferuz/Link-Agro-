import { useState } from 'react'
import { FileText } from 'lucide-react'
import { getUserById } from '../../services/authService'
import { getLandById } from '../../services/landService'
import ApplicationCard from './ApplicationCard'
import './Bank.css'

function ApplicationsTab({ applications, farmers, onDataUpdate }) {
  const [selectedApplication, setSelectedApplication] = useState(null)
  const [filter, setFilter] = useState('all') // all, pending, approved, rejected

  const filteredApplications = applications.filter(app => {
    if (filter === 'all') return true
    return app.status === filter
  })

  const getApplicationWithDetails = (app) => {
    const farmer = getUserById(app.userId)
    const land = app.landId ? getLandById(app.landId) : null
    
    return {
      ...app,
      farmer,
      land
    }
  }

  if (applications.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-content">
          <FileText size={48} className="empty-icon" />
          <h2>Нет заявок</h2>
          <p>Заявки на кредит появятся здесь</p>
        </div>
      </div>
    )
  }

  return (
    <div className="applications-tab">
      <div className="section-header">
        <h2>Кредитные заявки</h2>
        <div className="filter-buttons">
          <button
            className={`filter-button ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Все ({applications.length})
          </button>
          <button
            className={`filter-button ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            На рассмотрении ({applications.filter(a => a.status === 'pending').length})
          </button>
          <button
            className={`filter-button ${filter === 'approved' ? 'active' : ''}`}
            onClick={() => setFilter('approved')}
          >
            Одобрено ({applications.filter(a => a.status === 'approved').length})
          </button>
          <button
            className={`filter-button ${filter === 'rejected' ? 'active' : ''}`}
            onClick={() => setFilter('rejected')}
          >
            Отказано ({applications.filter(a => a.status === 'rejected').length})
          </button>
        </div>
      </div>

      <div className="applications-grid">
        {filteredApplications.map(app => {
          const appWithDetails = getApplicationWithDetails(app)
          return (
            <ApplicationCard
              key={app.id}
              application={appWithDetails}
              isSelected={selectedApplication === app.id}
              onSelect={() => setSelectedApplication(selectedApplication === app.id ? null : app.id)}
              onUpdate={onDataUpdate}
            />
          )
        })}
      </div>
    </div>
  )
}

export default ApplicationsTab

