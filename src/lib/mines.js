/** Группы сырья: цвет на карте и цель поиска для нового участка. */
export const ORES = {
  gold: { title: 'Золото', color: '#e0a800', target: 'au' },
  silver: { title: 'Серебро', color: '#8d9aa3', target: 'au' },
  copper: { title: 'Медь', color: '#c4511d', target: 'cu' },
  pbzn: { title: 'Свинец и цинк', color: '#4a6fa5', target: 'pb' },
  iron: { title: 'Железо', color: '#8c1d18', target: 'fe' },
  uranium: { title: 'Уран', color: '#4c9a2a', target: 'any' },
  rare: { title: 'Редкие и цветные металлы', color: '#8440a8', target: 'any' },
  coal: { title: 'Уголь', color: '#1a252c', target: 'any' },
  fuel: { title: 'Нефть и газ', color: '#0f8b8d', target: 'any' },
  stone: { title: 'Камень, песок, глина', color: '#b59b78', target: 'clay' },
  salts: { title: 'Соль, фосфориты, флюорит', color: '#d77fa1', target: 'any' },
  other: { title: 'Сырьё не указано', color: '#c9d2d7', target: 'any' },
}
export const TYPES = { mine: 'Рудник', shaft: 'Шахтный ствол', adit: 'Штольня', quarry: 'Карьер', deposit: 'Месторождение', field: 'Промысел' }
export const COUNTRIES = { UZ: 'Узбекистан', KZ: 'Казахстан', KG: 'Кыргызстан', TJ: 'Таджикистан', TM: 'Туркменистан' }
/** Сырьё по-русски: английские теги карты заменяем названием группы. */
export const oreText = (m) => m.ores.filter((o) => /[а-яё]/i.test(o)).join(', ') || ORES[m.group].title
export const mineName = (m) => m.name || `${TYPES[m.type]} без названия`
