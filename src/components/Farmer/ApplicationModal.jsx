import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { getCurrentUser } from '../../services/authService'
import './Farmer.css'

const CREDIT_PURPOSES = [
  'Покупка семян',
  'Удобрения',
  'Ирригация',
  'Техника',
  'Оборотные средства'
]

const LEGAL_STATUSES = ['ИП', 'ООО', 'ФХ']
const IRRIGATION_TYPES = ['Капельное', 'Полив дождеванием', 'Нет']
const WATER_SOURCES = ['Скважина', 'Канал', 'Река']

function ApplicationModal({ lands, onClose, onSave }) {
  const currentUser = getCurrentUser()
  
  const [formData, setFormData] = useState({
    // Секция 1: Основная информация
    fullName: currentUser?.fullName || '',
    legalStatus: '',
    innOgrn: '',
    phone: '',
    email: currentUser?.email || '',
    cadastralNumber: '',
    
    // Параметры кредита
    landId: '',
    amount: '',
    purpose: '',
    term: '12',
    hasCollateral: false,
    collateralType: '',
    
    // Секция 2.2: План севооборота
    plannedCrop: '',
    plannedArea: '',
    expectedYield: '',
    expectedPrice: '',
    
    // Секция 2.3: Ирригация
    irrigationType: '',
    waterSource: '',
    irrigationPlan: '',
    droughtMitigationPlan: '',
    
    // Секция 3: Финансовое обоснование
    phosphorusFertilizers: '',
    nitrogenFertilizers: '',
    irrigationFunding: '',
    otherWorkingCapital: '',
    expectedNetIncome: ''
  })

  useEffect(() => {
    // Автозаполнение данных пользователя
    if (currentUser) {
      setFormData(prev => ({
        ...prev,
        fullName: currentUser.fullName || prev.fullName,
        email: currentUser.email || prev.email
      }))
    }
  }, [currentUser])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    if (!formData.landId) {
      alert('Выберите участок')
      return
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      alert('Введите корректную сумму')
      return
    }

    if (!formData.purpose) {
      alert('Выберите цель кредита')
      return
    }

    if (!formData.fullName || !formData.legalStatus || !formData.innOgrn) {
      alert('Заполните основную информацию о заявителе')
      return
    }

    const selectedLand = lands.find(l => l.id === formData.landId)
    
    onSave({
      // Основная информация
      fullName: formData.fullName,
      legalStatus: formData.legalStatus,
      innOgrn: formData.innOgrn,
      phone: formData.phone,
      email: formData.email,
      cadastralNumber: formData.cadastralNumber,
      
      // Параметры кредита
      landId: formData.landId,
      landName: selectedLand?.name || 'Неизвестный участок',
      amount: parseFloat(formData.amount),
      purpose: formData.purpose,
      term: parseInt(formData.term),
      hasCollateral: formData.hasCollateral,
      collateralType: formData.collateralType || null,
      
      // План севооборота
      plannedCrop: formData.plannedCrop,
      plannedArea: formData.plannedArea ? parseFloat(formData.plannedArea) : null,
      expectedYield: formData.expectedYield ? parseFloat(formData.expectedYield) : null,
      expectedPrice: formData.expectedPrice ? parseFloat(formData.expectedPrice) : null,
      
      // Ирригация
      irrigationType: formData.irrigationType,
      waterSource: formData.waterSource,
      irrigationPlan: formData.irrigationPlan,
      droughtMitigationPlan: formData.droughtMitigationPlan,
      
      // Финансовое обоснование
      budget: {
        phosphorusFertilizers: formData.phosphorusFertilizers ? parseFloat(formData.phosphorusFertilizers) : 0,
        nitrogenFertilizers: formData.nitrogenFertilizers ? parseFloat(formData.nitrogenFertilizers) : 0,
        irrigationFunding: formData.irrigationFunding ? parseFloat(formData.irrigationFunding) : 0,
        otherWorkingCapital: formData.otherWorkingCapital ? parseFloat(formData.otherWorkingCapital) : 0
      },
      expectedNetIncome: formData.expectedNetIncome ? parseFloat(formData.expectedNetIncome) : null
    })
  }

  const selectedLand = lands.find(l => l.id === formData.landId)
  const totalBudget = (
    (parseFloat(formData.phosphorusFertilizers) || 0) +
    (parseFloat(formData.nitrogenFertilizers) || 0) +
    (parseFloat(formData.irrigationFunding) || 0) +
    (parseFloat(formData.otherWorkingCapital) || 0)
  )

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content extra-large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Бланк заявки на агрономический кредит</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body application-form">
          {/* Секция 1: Основная информация */}
          <div className="form-section">
            <h3>Секция 1: Основная информация о заявителе и ферме</h3>
            
            <div className="form-row">
              <div className="form-group">
                <label>1.1. Полное наименование заявителя *</label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                  placeholder="Иванов Иван Иванович"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>1.2. Юридический статус *</label>
                <select
                  name="legalStatus"
                  value={formData.legalStatus}
                  onChange={handleChange}
                  required
                >
                  <option value="">Выберите статус</option>
                  {LEGAL_STATUSES.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>1.3. ИНН/ОГРН *</label>
                <input
                  type="text"
                  name="innOgrn"
                  value={formData.innOgrn}
                  onChange={handleChange}
                  required
                  placeholder="12345678901234"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>1.4. Контактный телефон *</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  placeholder="+998901234567"
                />
              </div>

              <div className="form-group">
                <label>1.5. E-mail *</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  disabled
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>1.6. Кадастровый номер участка</label>
                <input
                  type="text"
                  name="cadastralNumber"
                  value={formData.cadastralNumber}
                  onChange={handleChange}
                  placeholder="1234567890"
                />
              </div>

              <div className="form-group">
                <label>1.7. Земельный участок *</label>
                <select
                  name="landId"
                  value={formData.landId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Выберите участок</option>
                  {lands.map(land => (
                    <option key={land.id} value={land.id}>
                      {land.name} ({land.area} га)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedLand && (
              <div className="info-box">
                <strong>Информация об участке:</strong>
                <p>Площадь: {selectedLand.area} га</p>
                <p>Местоположение: {selectedLand.location || 'Не указано'}</p>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label>1.8. Запрашиваемая сумма кредита (сум) *</label>
                <input
                  type="number"
                  name="amount"
                  value={formData.amount}
                  onChange={handleChange}
                  required
                  min="1"
                  placeholder="10000000"
                />
              </div>

              <div className="form-group">
                <label>1.9. Цель кредита *</label>
                <select
                  name="purpose"
                  value={formData.purpose}
                  onChange={handleChange}
                  required
                >
                  <option value="">Выберите цель</option>
                  {CREDIT_PURPOSES.map(purpose => (
                    <option key={purpose} value={purpose}>
                      {purpose}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>1.10. Срок кредита (месяцев) *</label>
                <select
                  name="term"
                  value={formData.term}
                  onChange={handleChange}
                  required
                >
                  <option value="6">6 месяцев</option>
                  <option value="12">12 месяцев</option>
                  <option value="18">18 месяцев</option>
                  <option value="24">24 месяца</option>
                  <option value="36">36 месяцев</option>
                </select>
              </div>

              <div className="form-group">
                <label>1.11. Наличие залога</label>
                <div className="checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      name="hasCollateral"
                      checked={formData.hasCollateral}
                      onChange={handleChange}
                    />
                    <span>Да</span>
                  </label>
                </div>
                {formData.hasCollateral && (
                  <input
                    type="text"
                    name="collateralType"
                    value={formData.collateralType}
                    onChange={handleChange}
                    placeholder="Тип залога (например, техника, недвижимость)"
                    style={{ marginTop: '8px' }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Секция 2.2: План севооборота */}
          <div className="form-section">
            <h3>Секция 2: План севооборота и прогноз урожайности</h3>
            
            <div className="form-row">
              <div className="form-group">
                <label>2.1. Планируемая культура *</label>
                <input
                  type="text"
                  name="plannedCrop"
                  value={formData.plannedCrop}
                  onChange={handleChange}
                  required
                  placeholder="Пшеница"
                />
              </div>

              <div className="form-group">
                <label>2.2. Планируемая площадь под культуру (га)</label>
                <input
                  type="number"
                  name="plannedArea"
                  value={formData.plannedArea}
                  onChange={handleChange}
                  min="0"
                  step="0.1"
                  placeholder={selectedLand?.area || '0'}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>2.3. Прогноз урожайности (т/га)</label>
                <input
                  type="number"
                  name="expectedYield"
                  value={formData.expectedYield}
                  onChange={handleChange}
                  min="0"
                  step="0.1"
                  placeholder="4.1"
                />
              </div>

              <div className="form-group">
                <label>2.4. Прогнозная цена реализации (за тонну, сум)</label>
                <input
                  type="number"
                  name="expectedPrice"
                  value={formData.expectedPrice}
                  onChange={handleChange}
                  min="0"
                  placeholder="5000000"
                />
              </div>
            </div>
          </div>

          {/* Секция 2.3: Ирригация */}
          <div className="form-section">
            <h3>Секция 2.3: Ирригация и управление влагой</h3>
            
            <div className="form-row">
              <div className="form-group">
                <label>Наличие и тип ирригации</label>
                <select
                  name="irrigationType"
                  value={formData.irrigationType}
                  onChange={handleChange}
                >
                  <option value="">Выберите тип</option>
                  {IRRIGATION_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Источники воды</label>
                <select
                  name="waterSource"
                  value={formData.waterSource}
                  onChange={handleChange}
                >
                  <option value="">Выберите источник</option>
                  {WATER_SOURCES.map(source => (
                    <option key={source} value={source}>{source}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>План полива на сезон</label>
              <textarea
                name="irrigationPlan"
                value={formData.irrigationPlan}
                onChange={handleChange}
                rows="3"
                placeholder="Опишите частоту и нормы полива"
              />
            </div>

            <div className="form-group">
              <label>План устранения риска пересушивания</label>
              <textarea
                name="droughtMitigationPlan"
                value={formData.droughtMitigationPlan}
                onChange={handleChange}
                rows="3"
                placeholder="Опишите меры по предотвращению пересушивания почвы"
              />
            </div>
          </div>

          {/* Секция 3: Финансовое обоснование */}
          <div className="form-section">
            <h3>Секция 3: Финансовое обоснование и бюджет</h3>
            
            <div className="budget-table">
              <div className="budget-header">
                <span>Статья расходов</span>
                <span>Необходимая сумма (сум)</span>
              </div>
              
              <div className="budget-row">
                <label>Закупка фосфорных удобрений</label>
                <input
                  type="number"
                  name="phosphorusFertilizers"
                  value={formData.phosphorusFertilizers}
                  onChange={handleChange}
                  min="0"
                  placeholder="0"
                />
              </div>

              <div className="budget-row">
                <label>Закупка азотных удобрений</label>
                <input
                  type="number"
                  name="nitrogenFertilizers"
                  value={formData.nitrogenFertilizers}
                  onChange={handleChange}
                  min="0"
                  placeholder="0"
                />
              </div>

              <div className="budget-row">
                <label>Финансирование ирригации/воды</label>
                <input
                  type="number"
                  name="irrigationFunding"
                  value={formData.irrigationFunding}
                  onChange={handleChange}
                  min="0"
                  placeholder="0"
                />
              </div>

              <div className="budget-row">
                <label>Прочие оборотные средства</label>
                <input
                  type="number"
                  name="otherWorkingCapital"
                  value={formData.otherWorkingCapital}
                  onChange={handleChange}
                  min="0"
                  placeholder="0"
                />
              </div>

              <div className="budget-total">
                <strong>ИТОГО: {totalBudget.toLocaleString('ru-RU')} сум</strong>
              </div>
            </div>

            <div className="form-group">
              <label>Ожидаемый чистый доход от урожая, финансируемого кредитом (сум)</label>
              <input
                type="number"
                name="expectedNetIncome"
                value={formData.expectedNetIncome}
                onChange={handleChange}
                min="0"
                placeholder="0"
              />
            </div>
          </div>

          <div className="form-section">
            <div className="declaration-box">
              <p><strong>Заявление заявителя:</strong></p>
              <p>Я подтверждаю, что предоставленные агрономические и финансовые данные являются точными и полными.</p>
              <p>Дата: {new Date().toLocaleDateString('ru-RU')}</p>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="secondary-button" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="primary-button">
              Подать заявку
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ApplicationModal
