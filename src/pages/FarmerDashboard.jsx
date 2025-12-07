import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutUser } from '../services/authService'
import { getUserLands } from '../services/landService'
import { getUserApplications } from '../services/applicationService'
import { LogOut, Map, CreditCard, Plus, FileText } from 'lucide-react'
import LandsSection from '../components/Farmer/LandsSection'
import CreditSection from '../components/Farmer/CreditSection'
import './Dashboard.css'

function FarmerDashboard() {
  const [user, setUser] = useState(null)
  const [activeTab, setActiveTab] = useState('lands')
  const [lands, setLands] = useState([])
  const [applications, setApplications] = useState([])
  const navigate = useNavigate()

  useEffect(() => {
    const currentUser = getCurrentUser()
    if (!currentUser) {
      navigate('/login')
      return
    }

    setUser(currentUser)
    loadData(currentUser.id)
  }, [navigate])

  const loadData = (userId) => {
    const userLands = getUserLands(userId)
    const userApplications = getUserApplications(userId)
    setLands(userLands)
    setApplications(userApplications)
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
            <span className="user-name">{user.fullName}</span>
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
          className={`tab-button ${activeTab === 'lands' ? 'active' : ''}`}
          onClick={() => setActiveTab('lands')}
        >
          <Map size={18} />
          Мои земли
        </button>
        <button
          className={`tab-button ${activeTab === 'credit' ? 'active' : ''}`}
          onClick={() => setActiveTab('credit')}
        >
          <CreditCard size={18} />
          Кредит
        </button>
      </div>

      <div className="dashboard-content">
        {activeTab === 'lands' && (
          <LandsSection
            lands={lands}
            userId={user.id}
            onLandAdded={() => loadData(user.id)}
          />
        )}
        {activeTab === 'credit' && (
          <CreditSection
            lands={lands}
            applications={applications}
            userId={user.id}
            onApplicationCreated={() => loadData(user.id)}
          />
        )}
      </div>
    </div>
  )
}

export default FarmerDashboard

