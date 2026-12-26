import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutUser } from '../services/authService'
import { getAllFarmers } from '../services/authService'
import { getAllApplications } from '../services/applicationService'
import { getUserLands } from '../services/landService'
import { LogOut, Map, Users, FileText, Play } from 'lucide-react'
import FarmersTab from '../components/Bank/FarmersTab'
import ApplicationsTab from '../components/Bank/ApplicationsTab'
import VideoModal from '../components/Bank/VideoModal'
import './Dashboard.css'

function BankDashboard() {
  const [user, setUser] = useState(null)
  const [activeTab, setActiveTab] = useState('farmers')
  const [farmers, setFarmers] = useState([])
  const [applications, setApplications] = useState([])
  const [showVideoModal, setShowVideoModal] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const currentUser = getCurrentUser()
    if (!currentUser || (currentUser.role !== 'bank' && currentUser.role !== 'admin')) {
      navigate('/login')
      return
    }

    setUser(currentUser)
    loadData()
  }, [navigate])

  const loadData = () => {
    const allFarmers = getAllFarmers()
    const allApplications = getAllApplications()
    setFarmers(allFarmers)
    setApplications(allApplications)
  }

  const handleLogout = () => {
    if (window.confirm('Вы уверены, что хотите выйти из системы?')) {
      logoutUser()
      navigate('/login')
    }
  }

  if (!user) {
    return <div>Загрузка...</div>
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div className="dashboard-header-left">
          <div className="dashboard-logo">
            <Map size={24} />
            <span>LinkAgro</span>
          </div>
          <div className="dashboard-user">
            <span className="user-name">Панель банка</span>
            <span className="user-email">{user.email}</span>
          </div>
        </div>
        <button className="logout-button" onClick={handleLogout}>
          <LogOut size={18} />
          Выйти
        </button>
      </div>

      <div className="dashboard-tabs">
        <button
          className={`tab-button ${activeTab === 'farmers' ? 'active' : ''}`}
          onClick={() => setActiveTab('farmers')}
        >
          <Users size={18} />
          Фермеры
        </button>
        <button
          className={`tab-button ${activeTab === 'applications' ? 'active' : ''}`}
          onClick={() => setActiveTab('applications')}
        >
          <FileText size={18} />
          Заявки
        </button>
      </div>

      <div className="dashboard-content">
        {activeTab === 'farmers' && (
          <FarmersTab
            farmers={farmers}
            onDataUpdate={loadData}
          />
        )}
        {activeTab === 'applications' && (
          <ApplicationsTab
            applications={applications}
            farmers={farmers}
            onDataUpdate={loadData}
          />
        )}
      </div>

      <VideoModal 
        isOpen={showVideoModal} 
        onClose={() => setShowVideoModal(false)} 
      />

      {!showVideoModal && (
        <button 
          className="video-toggle-button"
          onClick={() => setShowVideoModal(true)}
          title="Показать презентацию"
        >
          <Play size={20} />
          <span>Презентация</span>
        </button>
      )}
    </div>
  )
}

export default BankDashboard

