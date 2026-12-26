const num = (v, d = 1) => v.toLocaleString('ru-RU', { maximumFractionDigits: d })

/** Короткий вывод о поле одной фразой. */
export function verdict(ndviStats, soilTemp) {
  const v = ndviStats.mean
  if (v < 0.2) return soilTemp != null && soilTemp < 8 ? 'Поле отдыхает: зелени почти нет' : 'Поле открыто: всходов почти не видно'
  if (v < 0.4) return 'Зелень слабая или редкая'
  if (v < 0.6) return 'Растения развиты средне'
  return 'Густая, активная зелень'
}

/**
 * Подсказки по правилам. Каждая опирается на измеренное число,
 * чтобы фермер видел, откуда она взялась.
 */
export function advise({ stats, weather, soil }) {
  const list = []
  const add = (level, title, text) => list.push({ level, title, text })
  const n = stats?.ndvi
  const green = n && n.mean >= 0.3

  if (weather) {
    const { minTemp, rain, et0, soilTemp } = weather
    if (green && minTemp < 0) {
      add('warn', 'Возможен заморозок', `В ближайшие 7 дней до ${num(minTemp, 0)} °C, а на поле есть зелень.`)
    }
    if (green && soilTemp >= 8 && et0 - rain > 25) {
      add('warn', 'Проверьте, нужен ли полив', `За 7 дней испарится около ${num(et0, 0)} мм, а дождя ждут ${num(rain, 0)} мм.`)
    }
    if (rain >= 20) add('info', 'Ждут заметный дождь', `Около ${num(rain, 0)} мм за 7 дней. Учтите это при поливе и внесении удобрений.`)
    if (soilTemp != null && soilTemp < 8) {
      add('info', 'Почва холодная', `${num(soilTemp)} °C на глубине 6 см. Для теплолюбивых культур, например хлопка, рано.`)
    }
  }
  if (n && n.mean >= 0.4 && stats.ndmi && stats.ndmi.mean < 0) {
    add('warn', 'Растениям может не хватать воды', `Индекс влаги NDMI ${num(stats.ndmi.mean, 2)} при заметной зелени.`)
  }
  if (green && n.p90 - n.p10 > 0.25) {
    add('warn', 'Поле неоднородное', `NDVI от ${num(n.p10, 2)} до ${num(n.p90, 2)}. Осмотрите коричневые и жёлтые места на карте.`)
  }
  if (soil) {
    if (soil.ph >= 8.2) add('info', 'Почва щелочная', `pH около ${num(soil.ph)}. Фосфор и железо усваиваются хуже.`)
    if (soil.ph < 5.5) add('info', 'Почва кислая', `pH около ${num(soil.ph)}. Обсудите известкование после анализа в лаборатории.`)
    if (soil.humus != null && soil.humus < 1.5) add('info', 'Мало гумуса', `Около ${num(soil.humus)} %. Помогают органика и сидераты.`)
  }
  if (!list.length && (weather || soil || n)) add('ok', 'Явных проблем не видно', 'По доступным данным срочных действий не требуется.')
  return list.sort((a, b) => (b.level === 'warn') - (a.level === 'warn'))
}
