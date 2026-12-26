import { CheckCircle, XCircle } from 'lucide-react'
import './Bank.css'

function ApplicationDetails({ application, fpzpData, onApprove, onReject, onCalculateFPZP }) {
  const land = application.land
  const analytics = land?.analytics

  return (
    <div className="application-details">
      {/* Секция 1: Основная информация о заявителе */}
      <div className="details-section">
        <h4>Секция 1: Основная информация о заявителе и ферме</h4>
        <div className="details-grid">
          <div className="detail-item">
            <span className="label">1.1. Полное наименование заявителя:</span>
            <span className="value">{application.fullName || application.farmer?.fullName || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.2. Юридический статус:</span>
            <span className="value">{application.legalStatus || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.3. ИНН/ОГРН:</span>
            <span className="value">{application.innOgrn || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.4. Контактный телефон:</span>
            <span className="value">{application.phone || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.5. E-mail:</span>
            <span className="value">{application.email || application.farmer?.email || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.6. Кадастровый номер участка:</span>
            <span className="value">{application.cadastralNumber || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.7. Общая площадь земли:</span>
            <span className="value">{land?.area || application.landArea || 'Не указано'} га</span>
          </div>
          <div className="detail-item">
            <span className="label">1.8. Запрашиваемая сумма кредита:</span>
            <span className="value">{application.amount?.toLocaleString('ru-RU') || 'Не указано'} сум</span>
          </div>
          <div className="detail-item">
            <span className="label">1.9. Цель кредита:</span>
            <span className="value">{application.purpose || 'Не указана'}</span>
          </div>
          <div className="detail-item">
            <span className="label">1.10. Срок кредита:</span>
            <span className="value">{application.term || 'Не указан'} месяцев</span>
          </div>
          <div className="detail-item">
            <span className="label">1.11. Наличие залога:</span>
            <span className="value">{application.hasCollateral ? `Да (${application.collateralType || 'Тип не указан'})` : 'Нет'}</span>
          </div>
        </div>
      </div>

      {/* Секция 2.1: Агрономический анализ земли */}
      <div className="details-section">
        <h4>Секция 2.1: Анализ земли (на основе предоставленных данных)</h4>
        {land && analytics ? (
          <div className="agronomy-table">
            <div className="agronomy-header">
              <span>Показатель</span>
              <span>Значение</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">Тип почвы</span>
              <span className="agronomy-value">{analytics.soil?.type || 'Не определен'}</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">pH почвы</span>
              <span className="agronomy-value">{analytics.soil?.pH || 'Н/Д'} ({analytics.soil?.pHStatus || 'Н/Д'})</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">Уровень Фосфора (P)</span>
              <span className="agronomy-value">{analytics.soil?.phosphorus || 'Н/Д'}</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">Уровень Азота (N)</span>
              <span className="agronomy-value">{analytics.soil?.nitrogen || 'Н/Д'}</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">Риск засоления</span>
              <span className="agronomy-value">{analytics.soil?.salinizationRisk || 'Н/Д'}</span>
            </div>
            <div className="agronomy-row">
              <span className="agronomy-label">Индекс Влаги (NDWI)</span>
              <span className="agronomy-value">
                {analytics.indices?.NDWI?.value?.toFixed(2) || 'Н/Д'} ({analytics.moisture?.ndwiStatus || 'Н/Д'})
              </span>
            </div>
            {analytics.problems && analytics.problems.length > 0 && (
              <div className="agronomy-row">
                <span className="agronomy-label">Выявленные проблемы</span>
                <span className="agronomy-value">{analytics.problems.join('; ')}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="no-data">Данные о земле не найдены</p>
        )}
      </div>

      {/* Секция 2.2: План севооборота */}
      <div className="details-section">
        <h4>Секция 2.2: План севооборота и прогноз урожайности</h4>
        <div className="details-grid">
          <div className="detail-item">
            <span className="label">Планируемая культура:</span>
            <span className="value">{application.plannedCrop || 'Не указана'}</span>
          </div>
          <div className="detail-item">
            <span className="label">Планируемая площадь под культуру:</span>
            <span className="value">{application.plannedArea ? `${application.plannedArea} га` : 'Не указана'}</span>
          </div>
          <div className="detail-item">
            <span className="label">Прогноз урожайности:</span>
            <span className="value">{application.expectedYield ? `${application.expectedYield} т/га` : 'Не указан'}</span>
          </div>
          <div className="detail-item">
            <span className="label">Прогнозная цена реализации:</span>
            <span className="value">
              {application.expectedPrice ? `${application.expectedPrice.toLocaleString('ru-RU')} сум/т` : 'Не указана'}
            </span>
          </div>
          {analytics?.yield && (
            <div className="detail-item">
              <span className="label">Потенциал земли (ML-прогноз):</span>
              <span className="value">{analytics.yield.potential}/100</span>
            </div>
          )}
        </div>
      </div>

      {/* Секция 2.3: Ирригация */}
      <div className="details-section">
        <h4>Секция 2.3: Ирригация и управление влагой</h4>
        <div className="details-grid">
          <div className="detail-item">
            <span className="label">Наличие и тип ирригации:</span>
            <span className="value">{application.irrigationType || 'Не указано'}</span>
          </div>
          <div className="detail-item">
            <span className="label">Источники воды:</span>
            <span className="value">{application.waterSource || 'Не указано'}</span>
          </div>
          {application.irrigationPlan && (
            <div className="detail-item full-width">
              <span className="label">План полива на сезон:</span>
              <span className="value">{application.irrigationPlan}</span>
            </div>
          )}
          {application.droughtMitigationPlan && (
            <div className="detail-item full-width">
              <span className="label">План устранения риска пересушивания:</span>
              <span className="value">{application.droughtMitigationPlan}</span>
            </div>
          )}
        </div>
      </div>

      {/* Секция 3: Финансовое обоснование */}
      {application.budget && (
        <div className="details-section">
          <h4>Секция 3: Финансовое обоснование и бюджет</h4>
          <div className="budget-table-view">
            <div className="budget-header-view">
              <span>Статья расходов</span>
              <span>Необходимая сумма (сум)</span>
            </div>
            <div className="budget-row-view">
              <span>Закупка фосфорных удобрений</span>
              <span>{application.budget.phosphorusFertilizers?.toLocaleString('ru-RU') || '0'} сум</span>
            </div>
            <div className="budget-row-view">
              <span>Закупка азотных удобрений</span>
              <span>{application.budget.nitrogenFertilizers?.toLocaleString('ru-RU') || '0'} сум</span>
            </div>
            <div className="budget-row-view">
              <span>Финансирование ирригации/воды</span>
              <span>{application.budget.irrigationFunding?.toLocaleString('ru-RU') || '0'} сум</span>
            </div>
            <div className="budget-row-view">
              <span>Прочие оборотные средства</span>
              <span>{application.budget.otherWorkingCapital?.toLocaleString('ru-RU') || '0'} сум</span>
            </div>
            <div className="budget-total-view">
              <strong>ИТОГО:</strong>
              <strong>
                {(
                  (application.budget.phosphorusFertilizers || 0) +
                  (application.budget.nitrogenFertilizers || 0) +
                  (application.budget.irrigationFunding || 0) +
                  (application.budget.otherWorkingCapital || 0)
                ).toLocaleString('ru-RU')} сум
              </strong>
            </div>
          </div>
          {application.expectedNetIncome && (
            <div className="detail-item" style={{ marginTop: '16px' }}>
              <span className="label">Ожидаемый чистый доход от урожая:</span>
              <span className="value">{application.expectedNetIncome.toLocaleString('ru-RU')} сум</span>
            </div>
          )}
        </div>
      )}

      {/* Расчет ФПЗП */}
      <div className="details-section">
        <h4>Расчет ФПЗП</h4>
        {fpzpData ? (
          <div className="fpzp-calculation">
            <div className="fpzp-result">
              <div className="fpzp-main">
                <span className="fpzp-label">ФПЗП:</span>
                <span className={`fpzp-value-large ${fpzpData.color}`}>
                  {fpzpData.FPZP}
                </span>
              </div>
              <div className="fpzp-recommendation">
                <span className="recommendation-label">Рекомендация:</span>
                <span className={`recommendation-value ${fpzpData.color}`}>
                  {fpzpData.recommendation}
                </span>
              </div>
            </div>
            <div className="fpzp-breakdown">
              <div className="breakdown-item">
                <span className="breakdown-label">ИПЗ (Индекс Пригодности Земли):</span>
                <span className="breakdown-value">{fpzpData.IPZ}</span>
              </div>
              <div className="breakdown-item">
                <span className="breakdown-label">ИПК (Индекс Пригодности Культуры):</span>
                <span className="breakdown-value">{fpzpData.IPK}</span>
              </div>
              <div className="breakdown-item">
                <span className="breakdown-label">ИПФ (Индекс Пригодности Фермера):</span>
                <span className="breakdown-value">{fpzpData.IPF}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="fpzp-placeholder">
            <p>ФПЗП не рассчитан</p>
            <button className="calculate-button" onClick={onCalculateFPZP}>
              Рассчитать ФПЗП
            </button>
          </div>
        )}
      </div>

      {/* Действия */}
      {application.status === 'pending' && (
        <div className="details-actions">
          <button className="approve-button" onClick={onApprove}>
            <CheckCircle size={18} />
            Одобрить кредит
          </button>
          <button className="reject-button" onClick={onReject}>
            <XCircle size={18} />
            Отказать
          </button>
        </div>
      )}
    </div>
  )
}

export default ApplicationDetails
