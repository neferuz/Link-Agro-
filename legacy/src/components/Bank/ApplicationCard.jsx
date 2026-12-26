import { useState, useEffect } from 'react'
import { Clock, CheckCircle, XCircle, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { getLandById } from '../../services/landService'
import { calculateFPZP } from '../../services/creditCalculation'
import { approveApplication, rejectApplication, updateApplication, deleteApplication } from '../../services/applicationService'
import { getCurrentUser } from '../../services/authService'
import ApplicationDetails from './ApplicationDetails'
import './Bank.css'

function ApplicationCard({ application, isSelected, onSelect, onUpdate }) {
  const [fpzpData, setFpzpData] = useState(null)
  const [isCalculating, setIsCalculating] = useState(false)

  useEffect(() => {
    if (isSelected && !application.FPZP && application.land) {
      calculateFPZPForApplication()
    } else if (application.FPZP) {
      // Если ФПЗП уже рассчитан, используем его
      setFpzpData({
        FPZP: application.FPZP,
        status: application.status === 'approved' ? 'approved' : 
                application.status === 'rejected' ? 'rejected' : 'conditional',
        recommendation: application.recommendation || 'Требует расчета'
      })
    }
  }, [isSelected, application])

  const calculateFPZPForApplication = async () => {
    setIsCalculating(true)
    
    try {
      const land = application.land || getLandById(application.landId)
      if (!land || !land.analytics) {
        // Если нет аналитики, используем базовые данные
        const basicData = {
          soilData: {
            type: 'Суглинистая',
            pH: 7.1,
            salinizationRisk: 'средний'
          },
          moistureData: {
            ndwi: 0.3,
            surface: 50,
            deep: 40
          },
          cropData: {
            potential: 70,
            yieldForecast: 3.5
          },
          farmerData: {
            experience: 5
          }
        }
        
        const result = calculateFPZP(basicData)
        setFpzpData(result)
        
        // Сохраняем результат в заявку
        updateApplication(application.id, {
          FPZP: result.FPZP,
          recommendation: result.recommendation
        })
      } else {
        // Используем реальные данные аналитики
        const analytics = land.analytics
        const result = calculateFPZP({
          soilData: analytics.soil,
          moistureData: analytics.moisture,
          cropData: {
            potential: analytics.yield?.potential || 70,
            yieldForecast: analytics.yield?.forecasts?.wheat || 3.5
          },
          farmerData: {
            experience: 5 // Можно получить из данных фермера
          }
        })
        
        setFpzpData(result)
        updateApplication(application.id, {
          FPZP: result.FPZP,
          recommendation: result.recommendation
        })
      }
    } catch (error) {
      console.error('Ошибка расчета ФПЗП:', error)
    } finally {
      setIsCalculating(false)
    }
  }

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

  const handleApprove = () => {
    const currentUser = getCurrentUser()
    if (confirm('Одобрить эту заявку?')) {
      approveApplication(application.id, currentUser.id)
      onUpdate()
    }
  }

  const handleReject = () => {
    const currentUser = getCurrentUser()
    if (confirm('Отклонить эту заявку?')) {
      rejectApplication(application.id, currentUser.id)
      onUpdate()
    }
  }

  const handleDelete = (e) => {
    e.stopPropagation()
    if (confirm('Вы уверены, что хотите удалить эту заявку? Это действие нельзя отменить.')) {
      deleteApplication(application.id)
      onUpdate()
    }
  }

  return (
    <div className={`application-card-bank ${isSelected ? 'expanded' : ''}`}>
      <div className="application-card-header-bank" onClick={onSelect}>
        <div className="application-card-title">
          <h3>Заявка #{application.id.slice(-6)}</h3>
          {getStatusBadge(application.status)}
        </div>
        <div className="application-card-summary">
          <div className="summary-item">
            <span className="label">Фермер:</span>
            <span className="value">{application.farmer?.fullName || 'Неизвестно'}</span>
          </div>
          <div className="summary-item">
            <span className="label">Сумма:</span>
            <span className="value">{application.requestedAmount?.toLocaleString('ru-RU') || application.amount?.toLocaleString('ru-RU')} сум</span>
          </div>
          {application.FPZP && (
            <div className="summary-item">
              <span className="label">ФПЗП:</span>
              <span className="value fpzp-value">{application.FPZP}</span>
            </div>
          )}
        </div>
        <div className="application-card-actions">
          <button 
            className="delete-application-button"
            onClick={handleDelete}
            title="Удалить заявку"
          >
            <Trash2 size={18} />
          </button>
          <button className="expand-button">
            {isSelected ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
        </div>
      </div>

      {isSelected && (
        <div className="application-card-body-bank">
          {isCalculating ? (
            <div className="calculating">Расчет ФПЗП...</div>
          ) : (
            <ApplicationDetails
              application={application}
              fpzpData={fpzpData}
              onApprove={handleApprove}
              onReject={handleReject}
              onCalculateFPZP={calculateFPZPForApplication}
            />
          )}
        </div>
      )}
    </div>
  )
}

export default ApplicationCard

