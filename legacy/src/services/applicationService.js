/**
 * Сервис для работы с кредитными заявками
 */

const STORAGE_KEY = 'linkagro_applications'

// Инициализация
if (!localStorage.getItem(STORAGE_KEY)) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([]))
}

/**
 * Создать заявку на кредит
 */
export function createApplication(applicationData) {
  const applications = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  
  const newApplication = {
    id: Date.now().toString(),
    ...applicationData,
    status: 'pending', // pending, approved, rejected
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    FPZP: null, // Будет рассчитан банком
    bankNotes: null
  }
  
  applications.push(newApplication)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(applications))
  
  return newApplication
}

/**
 * Получить заявки пользователя
 */
export function getUserApplications(userId) {
  const applications = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  return applications.filter(app => app.userId === userId)
}

/**
 * Получить все заявки (для банка)
 */
export function getAllApplications() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

/**
 * Получить заявку по ID
 */
export function getApplicationById(applicationId) {
  const applications = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  return applications.find(app => app.id === applicationId)
}

/**
 * Обновить заявку
 */
export function updateApplication(applicationId, updates) {
  const applications = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const appIndex = applications.findIndex(app => app.id === applicationId)
  
  if (appIndex === -1) {
    throw new Error('Заявка не найдена')
  }
  
  applications[appIndex] = { 
    ...applications[appIndex], 
    ...updates,
    reviewedAt: updates.status !== 'pending' ? new Date().toISOString() : applications[appIndex].reviewedAt
  }
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(applications))
  
  return applications[appIndex]
}

/**
 * Одобрить заявку
 */
export function approveApplication(applicationId, bankUserId, notes = null) {
  return updateApplication(applicationId, {
    status: 'approved',
    reviewedBy: bankUserId,
    bankNotes: notes
  })
}

/**
 * Отклонить заявку
 */
export function rejectApplication(applicationId, bankUserId, notes = null) {
  return updateApplication(applicationId, {
    status: 'rejected',
    reviewedBy: bankUserId,
    bankNotes: notes
  })
}

/**
 * Удалить заявку
 */
export function deleteApplication(applicationId) {
  const applications = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const filteredApplications = applications.filter(app => app.id !== applicationId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredApplications))
  return true
}

