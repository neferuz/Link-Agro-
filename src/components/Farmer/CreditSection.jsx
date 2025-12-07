import { useState } from 'react'
import { FileText, Plus, Clock, CheckCircle, XCircle } from 'lucide-react'
import { createApplication } from '../../services/applicationService'
import ApplicationModal from './ApplicationModal'
import './Farmer.css'

function CreditSection({ lands, applications, userId, onApplicationCreated }) {
  const [showApplicationModal, setShowApplicationModal] = useState(false)

  const getStatusBadge = (status) => {
    const statuses = {
      pending: { label: 'На рассмотрении', color: '#f59e0b', icon: Clock },
      approved: { label: 'Одобрено', color: '#10b981', icon: CheckCircle },
      rejected: { label: 'Отказано', color: '#ef4444', icon: XCircle }
    }

    const statusInfo = statuses[status] || statuses.pending
    const Icon = statusInfo.icon

    return (
      <span className="status-badge" style={{ backgroundColor: `${statusInfo.color}15`, color: statusInfo.color, borderColor: statusInfo.color }}>
        <Icon size={14} />
        {statusInfo.label}
      </span>
    )
  }

  const handleApplicationCreated = (applicationData) => {
    createApplication({
      ...applicationData,
      userId
    })
    setShowApplicationModal(false)
    onApplicationCreated()
  }

  if (lands.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-content">
          <FileText size={48} className="empty-icon" />
          <h2>Добавьте земельный участок</h2>
          <p>Для подачи заявки на кредит необходимо добавить хотя бы один участок</p>
        </div>
      </div>
    )
  }

  return (
    <div className="credit-section">
      <div className="section-header">
        <h2>Кредитные заявки</h2>
        <button className="primary-button" onClick={() => setShowApplicationModal(true)}>
          <Plus size={18} />
          Подать заявку на кредит
        </button>
      </div>

      {applications.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-content">
            <FileText size={48} className="empty-icon" />
            <h2>У вас нет заявок</h2>
            <p>Подайте первую заявку на кредит</p>
            <button className="primary-button" onClick={() => setShowApplicationModal(true)}>
              <Plus size={18} />
              Подать заявку
            </button>
          </div>
        </div>
      ) : (
        <div className="applications-list">
          {applications.map(app => (
            <div key={app.id} className="application-card">
              <div className="application-card-header">
                <h3>Заявка #{app.id.slice(-6)}</h3>
                {getStatusBadge(app.status)}
              </div>
              <div className="application-card-body">
                <div className="application-info-item">
                  <span className="label">Участок:</span>
                  <span className="value">{app.landName || 'Не указан'}</span>
                </div>
                <div className="application-info-item">
                  <span className="label">Сумма:</span>
                  <span className="value">{app.amount?.toLocaleString('ru-RU')} сум</span>
                </div>
                <div className="application-info-item">
                  <span className="label">Срок:</span>
                  <span className="value">{app.term} месяцев</span>
                </div>
                <div className="application-info-item">
                  <span className="label">Цель:</span>
                  <span className="value">{app.purpose || 'Не указана'}</span>
                </div>
                {app.createdAt && (
                  <div className="application-info-item">
                    <span className="label">Дата подачи:</span>
                    <span className="value">
                      {new Date(app.createdAt).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                )}
                {app.FPZP !== null && (
                  <div className="application-info-item">
                    <span className="label">ФПЗП:</span>
                    <span className="value fpzp-value">{app.FPZP}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showApplicationModal && (
        <ApplicationModal
          lands={lands}
          onClose={() => setShowApplicationModal(false)}
          onSave={handleApplicationCreated}
        />
      )}
    </div>
  )
}

export default CreditSection

