const HOURLY = ['soil_moisture_0_to_1cm', 'soil_moisture_3_to_9cm', 'soil_moisture_9_to_27cm', 'soil_temperature_6cm']
const DAILY = ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'et0_fao_evapotranspiration', 'weather_code']

export function parseWeather(data) {
  const now = data.current.time.slice(0, 13)
  const i = Math.max(0, data.hourly.time.findIndex((t) => t.startsWith(now)))
  const [top, mid, deep, temp] = HOURLY.map((k) => data.hourly[k]?.[i] ?? null)
  const days = data.daily.time.map((date, d) => ({
    date,
    max: data.daily.temperature_2m_max[d],
    min: data.daily.temperature_2m_min[d],
    rain: data.daily.precipitation_sum[d] ?? 0,
    et0: data.daily.et0_fao_evapotranspiration[d] ?? 0,
    code: data.daily.weather_code[d],
  }))
  const sum = (key) => days.reduce((s, d) => s + d[key], 0)
  return {
    air: data.current.temperature_2m,
    wind: data.current.wind_speed_10m,
    soilTemp: temp,
    moisture: { top, mid, deep },
    days,
    rain: sum('rain'),
    et0: sum('et0'),
    minTemp: Math.min(...days.map((d) => d.min)),
  }
}

export async function fetchWeather([lat, lng], signal) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    current: 'temperature_2m,wind_speed_10m',
    hourly: HOURLY.join(','),
    daily: DAILY.join(','),
    forecast_days: '7',
    wind_speed_unit: 'ms',
    timezone: 'auto',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal })
  if (!res.ok) throw new Error(`Open-Meteo: ${res.status}`)
  return parseWeather(await res.json())
}
