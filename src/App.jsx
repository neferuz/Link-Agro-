import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Login from './components/Auth/Login'
import Register from './components/Auth/Register'
import FarmerDashboard from './pages/FarmerDashboard'
import BankDashboard from './pages/BankDashboard'
import LandDetails from './pages/LandDetails'
import Documentation from './pages/Documentation'
import { getCurrentUser, getCurrentUserRole, registerUser } from './services/authService'
import './App.css'

// Создаем тестового пользователя банка при первом запуске
function initializeTestBankUser() {
  const users = JSON.parse(localStorage.getItem('linkagro_users') || '[]')
  const bankUserExists = users.find(u => u.email === 'bank@linkagro.com')
  
  if (!bankUserExists) {
    const bankUser = {
      id: 'bank-user-001',
      fullName: 'Банк Агрокредит',
      email: 'bank@linkagro.com',
      password: 'bank123',
      role: 'bank',
      createdAt: new Date().toISOString(),
      lands: [],
      applications: []
    }
    users.push(bankUser)
    localStorage.setItem('linkagro_users', JSON.stringify(users))
  }
}

function App() {
  useEffect(() => {
    initializeTestBankUser()
  }, [])

  const ProtectedRoute = ({ children, requiredRole = null }) => {
    const user = getCurrentUser()
    const userRole = getCurrentUserRole()

    if (!user) {
      return <Navigate to="/login" replace />
    }

    if (requiredRole && userRole !== requiredRole) {
      return <Navigate to="/login" replace />
    }

    return children
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/docs" element={<Documentation />} />
        <Route
          path="/farmer"
          element={
            <ProtectedRoute>
              <FarmerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bank"
          element={
            <ProtectedRoute requiredRole="bank">
              <BankDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/land/:landId"
          element={
            <ProtectedRoute>
              <LandDetails />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  )
}

export default App
