import { Code, Database, Globe, Zap, Cpu, Layers, MapPin, Calculator, TrendingUp, Shield, FileText } from 'lucide-react'
import './Documentation.css'

function Documentation() {
  return (
    <div className="documentation-page">
      <div className="docs-container">
        <header className="docs-header">
          <div className="docs-header-content">
            <div className="docs-logo">
              <MapPin size={32} />
              <h1>LinkAgro</h1>
            </div>
            <h2>Техническая документация</h2>
            <p className="docs-subtitle">Полное руководство по системе агрономического кредитования</p>
          </div>
        </header>

        <div className="docs-content">
          {/* 1. Структура проекта */}
          <section className="docs-section">
            <div className="section-header">
              <Layers size={24} />
              <h3>Структура проекта</h3>
            </div>
            <div className="code-block">
              <pre><code>{`link_agro/
├── src/
│   ├── components/
│   │   ├── Auth/          # Компоненты авторизации
│   │   ├── Bank/          # Компоненты банковской панели
│   │   ├── Farmer/        # Компоненты панели фермера
│   │   └── MapComponent.jsx
│   ├── pages/
│   │   ├── FarmerDashboard.jsx
│   │   ├── BankDashboard.jsx
│   │   ├── LandDetails.jsx
│   │   └── Documentation.jsx
│   ├── services/
│   │   ├── agromonitoringApi.js
│   │   ├── nasaSoilApi.js
│   │   ├── sentinelHubApi.js
│   │   ├── authService.js
│   │   ├── landService.js
│   │   ├── applicationService.js
│   │   └── creditCalculation.js
│   └── App.jsx
├── public/
└── package.json`}</code></pre>
            </div>
          </section>

          {/* 2. Технологии */}
          <section className="docs-section">
            <div className="section-header">
              <Zap size={24} />
              <h3>Технологии</h3>
            </div>
            <div className="tech-grid">
              <div className="tech-card">
                <Code size={20} />
                <div>
                  <h4>Frontend</h4>
                  <p>React 18, Vite, React Router DOM</p>
                </div>
              </div>
              <div className="tech-card">
                <Globe size={20} />
                <div>
                  <h4>Карты</h4>
                  <p>Leaflet, React-Leaflet, Leaflet-Draw</p>
                </div>
              </div>
              <div className="tech-card">
                <Database size={20} />
                <div>
                  <h4>Хранение данных</h4>
                  <p>LocalStorage (симуляция БД)</p>
                </div>
              </div>
              <div className="tech-card">
                <Cpu size={20} />
                <div>
                  <h4>API интеграции</h4>
                  <p>AgroMonitoring, Open-Meteo, Sentinel Hub</p>
                </div>
              </div>
              <div className="tech-card">
                <Calculator size={20} />
                <div>
                  <h4>Расчёты</h4>
                  <p>FPZP, IPZ, IPK, IPF индексы</p>
                </div>
              </div>
              <div className="tech-card">
                <Shield size={20} />
                <div>
                  <h4>Безопасность</h4>
                  <p>JWT токены, защищённые маршруты</p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Модели данных */}
          <section className="docs-section">
            <div className="section-header">
              <Database size={24} />
              <h3>Модели данных</h3>
            </div>
            
            <div className="model-card">
              <h4>User (Пользователь)</h4>
              <div className="code-block">
                <pre><code>{`{
  id: string,
  fullName: string,
  email: string,
  password: string (hashed),
  role: 'farmer' | 'bank' | 'admin',
  createdAt: timestamp
}`}</code></pre>
              </div>
            </div>

            <div className="model-card">
              <h4>Land (Земельный участок)</h4>
              <div className="code-block">
                <pre><code>{`{
  id: string,
  userId: string,
  name: string,
  area: number (га),
  location: string,
  latlngs: [[lat, lng], ...],
  cadastralNumber?: string,
  analytics?: {
    indices: {
      NDVI: { value: number, interpretation: string, status: string },
      EVI: { value: number, interpretation: string, status: string },
      SAVI: { value: number, interpretation: string, status: string },
      NDWI: { value: number, interpretation: string, status: string },
      NDMI: { value: number, interpretation: string, status: string }
    },
    soil: {
      type: string,
      pH: number,
      pHStatus: string,
      nitrogen: string,
      potassium: string,
      phosphorus: string,
      salinizationRisk: string,
      structure: string
    },
    moisture: {
      surface: number (%),
      deep: number (%),
      temperature: number (°C),
      ndwiStatus: string
    },
    problems: string[],
    yield: {
      potential: number (0-100),
      recommendedCrops: string[],
      forecasts: { [crop: string]: number (т/га) }
    }
  },
  createdAt: timestamp
}`}</code></pre>
              </div>
            </div>

            <div className="model-card">
              <h4>CreditApplication (Заявка на кредит)</h4>
              <div className="code-block">
                <pre><code>{`{
  id: string,
  userId: string,
  landId: string,
  fullName: string,
  legalStatus: string,
  tinOgrn: string,
  contactPhone: string,
  contactEmail: string,
  cadastralNumber: string,
  totalArea: number,
  requestedAmount: number,
  purpose: string,
  term: number (месяцев),
  hasCollateral: boolean,
  collateralType?: string,
  plannedCropCurrentSeason: string,
  plannedAreaCurrentSeason: number,
  yieldForecastCurrentSeason: number,
  forecastSellingPriceCurrentSeason: number,
  plannedCropNextSeason: string,
  plannedAreaNextSeason: number,
  yieldForecastNextSeason: number,
  forecastSellingPriceNextSeason: number,
  irrigationType: string,
  waterSources: string,
  irrigationPlan: string,
  desiccationRiskPlan: string,
  phosphorusFertilizerAmount: number,
  nitrogenFertilizerAmount: number,
  irrigationFinancingAmount: number,
  otherWorkingCapitalAmount: number,
  expectedNetIncome: number,
  soilAnalysisReport: boolean,
  landOwnershipDocs: boolean,
  businessPlan: boolean,
  collateralDocs: boolean,
  declarationAccepted: boolean,
  FPZP?: number,
  IPZ?: number,
  IPK?: number,
  IPF?: number,
  status: 'pending' | 'approved' | 'rejected',
  createdAt: timestamp
}`}</code></pre>
              </div>
            </div>
          </section>

          {/* 4. API эндпоинты */}
          <section className="docs-section">
            <div className="section-header">
              <Globe size={24} />
              <h3>API эндпоинты</h3>
            </div>
            
            <div className="api-table">
              <div className="api-row header">
                <span>Метод</span>
                <span>Путь</span>
                <span>Описание</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/auth/register</span>
                <span>Регистрация нового пользователя</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/auth/login</span>
                <span>Вход в систему</span>
              </div>
              
              <div className="api-row">
                <span className="method get">GET</span>
                <span>/api/lands</span>
                <span>Получить список земель пользователя</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/lands</span>
                <span>Добавить новый земельный участок</span>
              </div>
              
              <div className="api-row">
                <span className="method get">GET</span>
                <span>/api/lands/:id</span>
                <span>Получить детали участка</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/applications</span>
                <span>Подать заявку на кредит</span>
              </div>
              
              <div className="api-row">
                <span className="method get">GET</span>
                <span>/api/applications</span>
                <span>Получить список заявок</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/applications/:id/approve</span>
                <span>Одобрить заявку</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/applications/:id/reject</span>
                <span>Отклонить заявку</span>
              </div>
              
              <div className="api-row">
                <span className="method post">POST</span>
                <span>/api/applications/:id/calculate-fpzp</span>
                <span>Рассчитать ФПЗП для заявки</span>
              </div>
            </div>
          </section>

          {/* 5. Расчёт ФПЗП */}
          <section className="docs-section">
            <div className="section-header">
              <Calculator size={24} />
              <h3>Расчёт ФПЗП (Финальный Показатель Пригодности для Кредитования)</h3>
            </div>
            
            <div className="formula-card">
              <h4>Формула расчёта:</h4>
              <div className="formula">
                <strong>ФПЗП = 0.4 × ИПЗ + 0.4 × ИПК + 0.2 × ИПФ</strong>
              </div>
              
              <div className="formula-breakdown">
                <div className="formula-item">
                  <span className="formula-label">ИПЗ (Индекс Пригодности Земли):</span>
                  <span className="formula-value">0.5 × Качество Почвы + 0.5 × Водный Риск</span>
                </div>
                <div className="formula-item">
                  <span className="formula-label">ИПК (Индекс Пригодности Культуры):</span>
                  <span className="formula-value">0.6 × Рентабельность + 0.4 × Инвестиции</span>
                </div>
                <div className="formula-item">
                  <span className="formula-label">ИПФ (Индекс Пригодности Фермера):</span>
                  <span className="formula-value">Опыт + Кредитная история + Финансовое состояние</span>
                </div>
              </div>
            </div>

            <div className="example-card">
              <h4>Пример расчёта:</h4>
              <div className="code-block">
                <pre><code>{`// Входные данные
const ipz = 55;  // Индекс Пригодности Земли
const ipk = 71;  // Индекс Пригодности Культуры
const ipf = 70;  // Индекс Пригодности Фермера

// Расчёт ФПЗП
const fpzp = 0.4 * ipz + 0.4 * ipk + 0.2 * ipf;
// Результат: 64.4

// Интерпретация:
// 0-50: Отказ
// 50-70: Условное одобрение
// 70-100: Полное одобрение`}</code></pre>
              </div>
            </div>
          </section>

          {/* 6. Интеграции с API */}
          <section className="docs-section">
            <div className="section-header">
              <Cpu size={24} />
              <h3>Интеграции с внешними API</h3>
            </div>
            
            <div className="integration-card">
              <h4>AgroMonitoring API</h4>
              <p>Получение агрономических индексов (NDVI, EVI, NDWI) и исторических спутниковых снимков</p>
              <div className="code-block">
                <pre><code>{`// Создание полигона
POST https://api.agromonitoring.com/agro/1.0/polygons
{
  "name": "Field",
  "geo_json": {
    "type": "Feature",
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[lat, lng], ...]]
    }
  }
}

// Получение индексов
GET https://api.agromonitoring.com/agro/1.0/ndvi/history
?polyid={polygon_id}&start={start_date}&end={end_date}`}</code></pre>
              </div>
            </div>

            <div className="integration-card">
              <h4>Open-Meteo API</h4>
              <p>Получение данных о влажности почвы и температуре</p>
              <div className="code-block">
                <pre><code>{`GET https://api.open-meteo.com/v1/forecast
?latitude={lat}&longitude={lng}
&hourly=soil_temperature_0cm,soil_moisture_0_1cm`}</code></pre>
              </div>
            </div>

            <div className="integration-card">
              <h4>Sentinel Hub API</h4>
              <p>Обработка спутниковых снимков и расчёт индексов в реальном времени</p>
              <div className="code-block">
                <pre><code>{`POST https://services.sentinel-hub.com/api/v1/process
{
  "input": {
    "bounds": { "bbox": [lng1, lat1, lng2, lat2] },
    "data": [{ "type": "sentinel-2-l2a" }]
  },
  "output": { "width": 512, "height": 512 },
  "evalscript": "// NDVI calculation script"
}`}</code></pre>
              </div>
            </div>
          </section>

          {/* 7. Примеры использования */}
          <section className="docs-section">
            <div className="section-header">
              <FileText size={24} />
              <h3>Примеры использования</h3>
            </div>
            
            <div className="example-card">
              <h4>Добавление земельного участка</h4>
              <div className="code-block">
                <pre><code>{`// Frontend: src/services/landService.js
import { addLand } from './landService';

const landData = {
  name: "Поле №1",
  area: 5.5,
  location: "Ташкентская область",
  latlngs: [
    [41.2995, 69.2401],
    [41.3005, 69.2411],
    [41.3015, 69.2401],
    [41.2995, 69.2401]
  ]
};

const newLand = addLand(userId, landData);
console.log('Участок добавлен:', newLand.id);`}</code></pre>
              </div>
            </div>

            <div className="example-card">
              <h4>Подача заявки на кредит</h4>
              <div className="code-block">
                <pre><code>{`// Frontend: src/services/applicationService.js
import { createApplication } from './applicationService';

const applicationData = {
  userId: "user123",
  landId: "land456",
  fullName: "Иванов Иван Иванович",
  legalStatus: "ИП",
  requestedAmount: 10000000,
  purpose: "Покупка семян",
  term: 12,
  // ... остальные поля
};

const application = createApplication(applicationData);
console.log('Заявка создана:', application.id);`}</code></pre>
              </div>
            </div>

            <div className="example-card">
              <h4>Расчёт ФПЗП</h4>
              <div className="code-block">
                <pre><code>{`// Frontend: src/services/creditCalculation.js
import { calculateFPZP } from './creditCalculation';

const fpzpData = calculateFPZP({
  land: landData,
  application: applicationData,
  farmer: farmerData
});

console.log('ФПЗП:', fpzpData.FPZP);
console.log('Рекомендация:', fpzpData.recommendation);
// Результат: { FPZP: 64.4, recommendation: "Условное одобрение", ... }`}</code></pre>
              </div>
            </div>
          </section>

          {/* 8. Безопасность */}
          <section className="docs-section">
            <div className="section-header">
              <Shield size={24} />
              <h3>Безопасность</h3>
            </div>
            
            <div className="security-list">
              <div className="security-item">
                <Shield size={18} />
                <div>
                  <h4>Аутентификация</h4>
                  <p>Использование JWT токенов для защиты API эндпоинтов</p>
                </div>
              </div>
              <div className="security-item">
                <Shield size={18} />
                <div>
                  <h4>Защищённые маршруты</h4>
                  <p>Роль-ориентированный доступ к панелям фермера и банка</p>
                </div>
              </div>
              <div className="security-item">
                <Shield size={18} />
                <div>
                  <h4>Валидация данных</h4>
                  <p>Проверка всех входящих данных на клиенте и сервере</p>
                </div>
              </div>
              <div className="security-item">
                <Shield size={18} />
                <div>
                  <h4>Хеширование паролей</h4>
                  <p>Пароли хранятся в захешированном виде (bcrypt)</p>
                </div>
              </div>
            </div>
          </section>

          {/* 9. Развёртывание */}
          <section className="docs-section">
            <div className="section-header">
              <Zap size={24} />
              <h3>Развёртывание</h3>
            </div>
            
            <div className="deploy-card">
              <h4>Локальная разработка</h4>
              <div className="code-block">
                <pre><code>{`# Установка зависимостей
npm install

# Запуск dev сервера
npm run dev

# Приложение доступно на http://localhost:5174`}</code></pre>
              </div>
            </div>

            <div className="deploy-card">
              <h4>Сборка для production</h4>
              <div className="code-block">
                <pre><code>{`# Сборка проекта
npm run build

# Результат в папке dist/
# Можно развернуть на Vercel, Netlify или другом хостинге`}</code></pre>
              </div>
            </div>
          </section>
        </div>

        <footer className="docs-footer">
          <p>© 2024 LinkAgro. Техническая документация версии 1.0</p>
        </footer>
      </div>
    </div>
  )
}

export default Documentation



