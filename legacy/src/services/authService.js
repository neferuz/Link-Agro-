/**
 * Сервис для работы с авторизацией и пользователями
 * В реальном приложении здесь будут запросы к API
 */

// Локальное хранилище для демонстрации
const STORAGE_KEY = 'linkagro_users'
const CURRENT_USER_KEY = 'linkagro_current_user'
const USER_ROLE_KEY = 'linkagro_user_role'

// Инициализация хранилища
if (!localStorage.getItem(STORAGE_KEY)) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([]))
}

/**
 * Регистрация нового пользователя
 */
export function registerUser(userData) {
  const users = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  
  // Проверка на существующий email
  if (users.find(u => u.email === userData.email)) {
    throw new Error('Пользователь с таким email уже существует')
  }
  
  const newUser = {
    id: Date.now().toString(),
    ...userData,
    role: 'farmer', // По умолчанию фермер
    createdAt: new Date().toISOString(),
    lands: [],
    applications: []
  }
  
  users.push(newUser)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
  
  // Автоматический вход после регистрации
  loginUser(userData.email, userData.password)
  
  return newUser
}

/**
 * Авторизация пользователя
 */
export function loginUser(email, password) {
  const users = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  let user = users.find(u => u.email === email && u.password === password)

  // Только локальная разработка (npm run dev): пускаем с любым логином и паролем.
  // В production-сборке этот блок не работает.
  if (!user && import.meta.env.DEV) {
    user = users.find(u => u.email === email)

    if (!user) {
      user = {
        id: Date.now().toString(),
        fullName: email.split('@')[0],
        email,
        password,
        role: email.toLowerCase().startsWith('bank') ? 'bank' : 'farmer',
        createdAt: new Date().toISOString(),
        lands: [],
        applications: []
      }
      users.push(user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
    }
  }
  
  if (!user) {
    throw new Error('Неверный email или пароль')
  }
  
  // Сохраняем текущего пользователя
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
  localStorage.setItem(USER_ROLE_KEY, user.role)
  
  return user
}

/**
 * Выход из системы
 */
export function logoutUser() {
  localStorage.removeItem(CURRENT_USER_KEY)
  localStorage.removeItem(USER_ROLE_KEY)
}

/**
 * Получить текущего пользователя
 */
export function getCurrentUser() {
  const userStr = localStorage.getItem(CURRENT_USER_KEY)
  if (!userStr) return null
  return JSON.parse(userStr)
}

/**
 * Получить роль текущего пользователя
 */
export function getCurrentUserRole() {
  return localStorage.getItem(USER_ROLE_KEY) || null
}

/**
 * Обновить данные пользователя
 */
export function updateUser(userId, updates) {
  const users = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const userIndex = users.findIndex(u => u.id === userId)
  
  if (userIndex === -1) {
    throw new Error('Пользователь не найден')
  }
  
  users[userIndex] = { ...users[userIndex], ...updates }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
  
  // Обновляем текущего пользователя, если это он
  const currentUser = getCurrentUser()
  if (currentUser && currentUser.id === userId) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(users[userIndex]))
  }
  
  return users[userIndex]
}

/**
 * Получить всех пользователей (для банка)
 */
export function getAllUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

/**
 * Получить всех фермеров
 */
export function getAllFarmers() {
  const users = getAllUsers()
  return users.filter(u => u.role === 'farmer')
}

/**
 * Получить пользователя по ID
 */
export function getUserById(userId) {
  const users = getAllUsers()
  return users.find(u => u.id === userId)
}

