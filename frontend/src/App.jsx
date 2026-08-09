import { useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function MapController({ route }) {
  const map = useMap()

  if (route.length > 1) {
    map.fitBounds(route, {
      padding: [35, 35],
    })
  }

  return null
}

function getWeatherLabel(code) {
  if (code === 0) return 'Clear'
  if ([1, 2, 3].includes(code)) return 'Cloudy'
  if ([45, 48].includes(code)) return 'Fog'
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow'
  if ([95, 96, 99].includes(code)) return 'Thunderstorm'
  return 'Unknown'
}

function getRisk(weather) {
  if (!weather) {
    return {
      level: 'Unknown',
      text: 'Weather unavailable',
    }
  }

  const temp = weather.temperature
  const precipitation = weather.precipitation
  const snow = weather.snowfall
  const code = weather.weatherCode
  const wind = weather.windSpeed

  if (snow > 0) {
    return {
      level: 'High',
      text: 'Snow / slippery road risk',
    }
  }

  if (temp <= 1 && precipitation > 0) {
    return {
      level: 'High',
      text: 'Freezing / icy road risk',
    }
  }

  if ([45, 48].includes(code)) {
    return {
      level: 'Caution',
      text: 'Fog / low visibility',
    }
  }

  if (wind >= 50) {
    return {
      level: 'Caution',
      text: 'Strong wind conditions',
    }
  }

  if (precipitation >= 2) {
    return {
      level: 'Caution',
      text: 'Heavy rain / wet roads',
    }
  }

  if (precipitation > 0) {
    return {
      level: 'Caution',
      text: 'Wet road conditions',
    }
  }

  return {
    level: 'Low',
    text: 'Low weather risk',
  }
}

function getRiskStyle(level) {
  if (level === 'High') {
    return {
      background: '#7f1d1d',
      border: '1px solid #ef4444',
    }
  }

  if (level === 'Caution') {
    return {
      background: '#713f12',
      border: '1px solid #f59e0b',
    }
  }

  return {
    background: '#14532d',
    border: '1px solid #22c55e',
  }
}

function App() {
  const [start, setStart] = useState('')
  const [destination, setDestination] = useState('')
  const [startLocation, setStartLocation] = useState(null)
  const [destinationLocation, setDestinationLocation] = useState(null)
  const [route, setRoute] = useState([])
  const [routeWeather, setRouteWeather] = useState([])
  const [message, setMessage] = useState(
    'Enter a starting point and destination.'
  )
  const [distance, setDistance] = useState(null)
  const [duration, setDuration] = useState(null)

  async function findLocation(place) {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        place
      )}`
    )

    const data = await response.json()

    if (!data.length) {
      throw new Error(`Could not find ${place}`)
    }

    return {
      lat: Number(data[0].lat),
      lon: Number(data[0].lon),
      name: data[0].display_name,
    }
  }

  async function getRoute(startPoint, endPoint) {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${startPoint.lon},${startPoint.lat};` +
      `${endPoint.lon},${endPoint.lat}` +
      `?overview=full&geometries=geojson`

    const response = await fetch(url)
    const data = await response.json()

    if (!data.routes || !data.routes.length) {
      throw new Error('Driving route could not be calculated.')
    }

    const selectedRoute = data.routes[0]

    return {
      coordinates: selectedRoute.geometry.coordinates.map((point) => [
        point[1],
        point[0],
      ]),
      distanceKm: selectedRoute.distance / 1000,
      durationMinutes: selectedRoute.duration / 60,
    }
  }

  function chooseWeatherPoints(routeCoordinates) {
    if (routeCoordinates.length < 5) return routeCoordinates

    const indexes = [
      0,
      Math.floor(routeCoordinates.length * 0.25),
      Math.floor(routeCoordinates.length * 0.5),
      Math.floor(routeCoordinates.length * 0.75),
      routeCoordinates.length - 1,
    ]

    return indexes.map((index) => routeCoordinates[index])
  }

  async function getWeather(lat, lon) {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat}` +
      `&longitude=${lon}` +
      `&current=temperature_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m` +
      `&timezone=auto`

    const response = await fetch(url)
    const data = await response.json()

    if (!data.current) {
      throw new Error('Weather data could not be loaded.')
    }

    return {
      temperature: data.current.temperature_2m,
      precipitation: data.current.precipitation,
      rain: data.current.rain,
      snowfall: data.current.snowfall,
      weatherCode: data.current.weather_code,
      windSpeed: data.current.wind_speed_10m,
    }
  }

  async function getAreaName(lat, lon) {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`
      )

      const data = await response.json()
      const address = data.address || {}

      return (
        address.city ||
        address.town ||
        address.village ||
        address.municipality ||
        address.county ||
        'Route area'
      )
    } catch {
      return 'Route area'
    }
  }

  async function getRouteWeather(routeCoordinates) {
    const points = chooseWeatherPoints(routeCoordinates)

    return Promise.all(
      points.map(async (point, index) => {
        const [weather, areaName] = await Promise.all([
          getWeather(point[0], point[1]),
          getAreaName(point[0], point[1]),
        ])

        return {
          id: index,
          lat: point[0],
          lon: point[1],
          weather,
          areaName,
        }
      })
    )
  }

  async function checkRoute() {
    if (!start.trim() || !destination.trim()) {
      setMessage('Please enter both a starting point and destination.')
      return
    }

    setMessage('Finding route and checking weather...')
    setRouteWeather([])

    try {
      const startResult = await findLocation(start)
      const destinationResult = await findLocation(destination)

      setStartLocation(startResult)
      setDestinationLocation(destinationResult)

      const routeResult = await getRoute(
        startResult,
        destinationResult
      )

      setRoute(routeResult.coordinates)
      setDistance(routeResult.distanceKm)
      setDuration(routeResult.durationMinutes)

      const weatherResults = await getRouteWeather(
        routeResult.coordinates
      )

      setRouteWeather(weatherResults)

      setMessage(`Route ready: ${start} → ${destination}`)
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0f172a',
        color: 'white',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header
        style={{
          padding: '16px',
          background: '#111827',
          borderBottom: '1px solid #334155',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: '24px',
          }}
        >
          🚗 Road Weather Drive
        </h1>

        <p
          style={{
            margin: '5px 0 0',
            color: '#cbd5e1',
            fontSize: '14px',
          }}
        >
          Navigation + live road weather awareness
        </p>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          minHeight: 'calc(100vh - 80px)',
        }}
      >
        <aside
          style={{
            flex: '1 1 330px',
            maxWidth: '430px',
            minWidth: '280px',
            padding: '16px',
            background: '#1e293b',
            boxSizing: 'border-box',
          }}
        >
          <h2 style={{ marginTop: 0 }}>Plan your drive</h2>

          <label>Starting point</label>

          <input
            value={start}
            onChange={(event) => setStart(event.target.value)}
            placeholder="Brantford, Ontario"
            style={{
              boxSizing: 'border-box',
              width: '100%',
              padding: '14px',
              marginTop: '6px',
              marginBottom: '14px',
              borderRadius: '10px',
              border: 'none',
              fontSize: '16px',
            }}
          />

          <label>Destination</label>

          <input
            value={destination}
            onChange={(event) =>
              setDestination(event.target.value)
            }
            placeholder="Belleville, Ontario"
            style={{
              boxSizing: 'border-box',
              width: '100%',
              padding: '14px',
              marginTop: '6px',
              marginBottom: '14px',
              borderRadius: '10px',
              border: 'none',
              fontSize: '16px',
            }}
          />

          <button
            onClick={checkRoute}
            style={{
              width: '100%',
              padding: '15px',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            Check Route Weather
          </button>

          <div
            style={{
              marginTop: '18px',
              padding: '14px',
              borderRadius: '12px',
              background: '#334155',
            }}
          >
            <strong>Route status</strong>

            <p style={{ color: '#cbd5e1' }}>
              {message}
            </p>

            {distance && (
              <>
                <p>
                  🛣️ <strong>{distance.toFixed(1)} km</strong>
                </p>

                <p>
                  ⏱️{' '}
                  <strong>
                    {Math.round(duration)} minutes
                  </strong>
                </p>
              </>
            )}
          </div>

          <div
            style={{
              marginTop: '14px',
            }}
          >
            <h3>🌨️ Weather along route</h3>

            {routeWeather.length === 0 && (
              <p style={{ color: '#cbd5e1' }}>
                Weather conditions will appear here.
              </p>
            )}

            {routeWeather.map((item) => {
              const risk = getRisk(item.weather)
              const riskStyle = getRiskStyle(risk.level)

              return (
                <div
                  key={item.id}
                  style={{
                    marginBottom: '12px',
                    padding: '14px',
                    borderRadius: '12px',
                    background: '#334155',
                  }}
                >
                  <strong
                    style={{
                      fontSize: '17px',
                    }}
                  >
                    📍 {item.areaName} area
                  </strong>

                  <p style={{ margin: '8px 0 4px' }}>
                    🌡️ {item.weather.temperature}°C
                  </p>

                  <p style={{ margin: '4px 0' }}>
                    ☁️{' '}
                    {getWeatherLabel(
                      item.weather.weatherCode
                    )}
                  </p>

                  <p style={{ margin: '4px 0' }}>
                    🌧️ {item.weather.precipitation} mm
                  </p>

                  <p style={{ margin: '4px 0' }}>
                    ❄️ {item.weather.snowfall} cm
                  </p>

                  <p style={{ margin: '4px 0' }}>
                    💨 {item.weather.windSpeed} km/h
                  </p>

                  <div
                    style={{
                      marginTop: '10px',
                      padding: '10px',
                      borderRadius: '9px',
                      fontWeight: 'bold',
                      ...riskStyle,
                    }}
                  >
                    ⚠️ {risk.level}: {risk.text}
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        <main
          style={{
            flex: '2 1 500px',
            minWidth: '300px',
            height: '70vh',
            minHeight: '500px',
          }}
        >
          <MapContainer
            center={[43.2557, -79.8711]}
            zoom={8}
            style={{
              height: '100%',
              width: '100%',
            }}
          >
            <MapController route={route} />

            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {startLocation && (
              <Marker
                position={[
                  startLocation.lat,
                  startLocation.lon,
                ]}
              >
                <Popup>
                  <strong>Starting point</strong>
                  <br />
                  {startLocation.name}
                </Popup>
              </Marker>
            )}

            {destinationLocation && (
              <Marker
                position={[
                  destinationLocation.lat,
                  destinationLocation.lon,
                ]}
              >
                <Popup>
                  <strong>Destination</strong>
                  <br />
                  {destinationLocation.name}
                </Popup>
              </Marker>
            )}

            {route.length > 0 && (
              <Polyline positions={route} weight={6} />
            )}

            {routeWeather.map((item) => {
              const risk = getRisk(item.weather)

              return (
                <Marker
                  key={`weather-${item.id}`}
                  position={[item.lat, item.lon]}
                >
                  <Popup>
                    <strong>
                      📍 {item.areaName} area
                    </strong>
                    <br />
                    {getWeatherLabel(
                      item.weather.weatherCode
                    )}
                    <br />
                    Temperature: {item.weather.temperature}°C
                    <br />
                    Wind: {item.weather.windSpeed} km/h
                    <br />
                    Risk: {risk.text}
                  </Popup>
                </Marker>
              )
            })}
          </MapContainer>
        </main>
      </div>
    </div>
  )
}

export default App