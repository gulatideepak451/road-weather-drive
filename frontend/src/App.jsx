import { useEffect, useState } from 'react'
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

  useEffect(() => {
    if (route.length > 1) {
      map.fitBounds(route, {
        padding: [40, 40],
      })
    }
  }, [route, map])

  return null
}

function weatherLabel(code) {
  if (code === 0) return 'Clear'
  if ([1, 2, 3].includes(code)) return 'Cloudy'
  if ([45, 48].includes(code)) return 'Fog'
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow'
  if ([95, 96, 99].includes(code)) return 'Thunderstorm'

  return 'Unknown'
}

function weatherRisk(weather) {
  if (weather.snowfall > 0) {
    return {
      level: 'HIGH',
      text: 'Snow / slippery road risk',
      background: '#7f1d1d',
      border: '#ef4444',
    }
  }

  if (weather.temperature <= 1 && weather.precipitation > 0) {
    return {
      level: 'HIGH',
      text: 'Freezing / icy road risk',
      background: '#7f1d1d',
      border: '#ef4444',
    }
  }

  if ([45, 48].includes(weather.weatherCode)) {
    return {
      level: 'CAUTION',
      text: 'Fog / reduced visibility',
      background: '#78350f',
      border: '#f59e0b',
    }
  }

  if (weather.precipitation >= 2) {
    return {
      level: 'CAUTION',
      text: 'Heavy rain / wet roads',
      background: '#78350f',
      border: '#f59e0b',
    }
  }

  return {
    level: 'LOW',
    text: 'Low weather risk',
    background: '#14532d',
    border: '#4ade80',
  }
}

function formatPhotonAddress(feature) {
  const p = feature.properties || {}

  const line1 = [
    p.housenumber,
    p.street || p.name,
  ]
    .filter(Boolean)
    .join(' ')

  const line2 = [
    p.city || p.town || p.village || p.county,
    p.state,
  ]
    .filter(Boolean)
    .join(', ')

  return {
    title: line1 || p.name || 'Location',
    subtitle: line2,
  }
}

function AddressInput({
  label,
  value,
  setValue,
  selectedLocation,
  setSelectedLocation,
}) {
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (selectedLocation && value === selectedLocation.label) {
      setSuggestions([])
      return
    }

    if (value.trim().length < 3) {
      setSuggestions([])
      return
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true)

        const query = `${value}, Ontario, Canada`

        const response = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(
            query
          )}&limit=6&lang=en`
        )

        const data = await response.json()

        setSuggestions(data.features || [])
      } catch (error) {
        console.error('Address autocomplete error:', error)
        setSuggestions([])
      } finally {
        setLoading(false)
      }
    }, 450)

    return () => clearTimeout(timer)
  }, [value, selectedLocation])

  function selectSuggestion(feature) {
    const coordinates = feature.geometry.coordinates
    const formatted = formatPhotonAddress(feature)

    const label = [formatted.title, formatted.subtitle]
      .filter(Boolean)
      .join(', ')

    setValue(label)

    setSelectedLocation({
      lat: coordinates[1],
      lon: coordinates[0],
      label,
    })

    setSuggestions([])
  }

  return (
    <div
      style={{
        position: 'relative',
        marginBottom: '18px',
      }}
    >
      <label
        style={{
          display: 'block',
          marginBottom: '7px',
          fontSize: '17px',
        }}
      >
        {label}
      </label>

      <input
        value={value}
        autoComplete="off"
        onChange={(event) => {
          setValue(event.target.value)
          setSelectedLocation(null)
        }}
        placeholder={
          label === 'Starting point'
            ? 'Start typing an address...'
            : 'Where are you going?'
        }
        style={{
          boxSizing: 'border-box',
          width: '100%',
          padding: '13px',
          borderRadius: '9px',
          border: '1px solid #64748b',
          fontSize: '16px',
          background: 'white',
          color: '#111827',
        }}
      />

      {(suggestions.length > 0 || loading) && (
        <div
          style={{
            position: 'absolute',
            zIndex: 5000,
            left: 0,
            right: 0,
            top: '100%',
            background: 'white',
            color: '#111827',
            borderRadius: '0 0 10px 10px',
            overflow: 'hidden',
            border: '1px solid #cbd5e1',
            boxShadow: '0 8px 20px rgba(0,0,0,.25)',
          }}
        >
          {loading && suggestions.length === 0 && (
            <div
              style={{
                padding: '13px',
                color: '#64748b',
              }}
            >
              Searching addresses...
            </div>
          )}

          {suggestions.map((feature, index) => {
            const address = formatPhotonAddress(feature)

            return (
              <button
                type="button"
                key={`${feature.properties?.osm_id || index}-${index}`}
                onClick={() => selectSuggestion(feature)}
                style={{
                  display: 'flex',
                  width: '100%',
                  gap: '11px',
                  textAlign: 'left',
                  background: 'white',
                  border: 'none',
                  borderBottom: '1px solid #e2e8f0',
                  padding: '12px',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    fontSize: '21px',
                  }}
                >
                  📍
                </div>

                <div>
                  <div
                    style={{
                      fontSize: '16px',
                      color: '#111827',
                    }}
                  >
                    {address.title}
                  </div>

                  <div
                    style={{
                      marginTop: '3px',
                      color: '#64748b',
                      fontSize: '14px',
                    }}
                  >
                    {address.subtitle}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function App() {
  const [start, setStart] = useState('')
  const [destination, setDestination] = useState('')

  const [selectedStart, setSelectedStart] = useState(null)
  const [selectedDestination, setSelectedDestination] = useState(null)

  const [route, setRoute] = useState([])
  const [routeWeather, setRouteWeather] = useState([])

  const [distance, setDistance] = useState(null)
  const [duration, setDuration] = useState(null)

  const [message, setMessage] = useState(
    'Enter a starting point and destination.'
  )

  async function findLocation(place) {
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(
        `${place}, Ontario, Canada`
      )}&limit=1&lang=en`
    )

    const data = await response.json()

    if (!data.features?.length) {
      throw new Error(`Could not find ${place}`)
    }

    const feature = data.features[0]
    const [lon, lat] = feature.geometry.coordinates

    return {
      lat,
      lon,
      label: place,
    }
  }

  async function getRoute(startPoint, endPoint) {
    const response = await fetch(
      `https://router.project-osrm.org/route/v1/driving/` +
        `${startPoint.lon},${startPoint.lat};` +
        `${endPoint.lon},${endPoint.lat}` +
        `?overview=full&geometries=geojson`
    )

    const data = await response.json()

    if (!data.routes?.length) {
      throw new Error('Driving route could not be calculated.')
    }

    const selectedRoute = data.routes[0]

    return {
      coordinates: selectedRoute.geometry.coordinates.map(
        ([lon, lat]) => [lat, lon]
      ),
      distanceKm: selectedRoute.distance / 1000,
      durationMinutes: selectedRoute.duration / 60,
    }
  }

  function chooseWeatherPoints(routeCoordinates) {
    if (routeCoordinates.length <= 5) {
      return routeCoordinates
    }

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
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast` +
        `?latitude=${lat}` +
        `&longitude=${lon}` +
        `&current=temperature_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m` +
        `&timezone=auto`
    )

    const data = await response.json()

    if (!data.current) {
      throw new Error('Weather information could not be loaded.')
    }

    return {
      temperature: data.current.temperature_2m,
      precipitation: data.current.precipitation,
      rainfall: data.current.rain,
      snowfall: data.current.snowfall,
      weatherCode: data.current.weather_code,
      windSpeed: data.current.wind_speed_10m,
    }
  }

  async function getAreaName(lat, lon) {
    try {
      const response = await fetch(
        `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&limit=1&lang=en`
      )

      const data = await response.json()

      const p = data.features?.[0]?.properties

      return (
        p?.city ||
        p?.town ||
        p?.village ||
        p?.district ||
        p?.county ||
        p?.name ||
        'Route area'
      )
    } catch {
      return 'Route area'
    }
  }

  async function loadRouteWeather(routeCoordinates) {
    const points = chooseWeatherPoints(routeCoordinates)

    const results = []

    for (let index = 0; index < points.length; index++) {
      const [lat, lon] = points[index]

      const [weather, areaName] = await Promise.all([
        getWeather(lat, lon),
        getAreaName(lat, lon),
      ])

      results.push({
        id: index,
        lat,
        lon,
        areaName,
        weather,
      })
    }

    return results
  }

  async function checkRoute() {
    if (!start.trim() || !destination.trim()) {
      setMessage(
        'Please enter both a starting point and destination.'
      )
      return
    }

    setMessage('Finding route and checking weather...')
    setRouteWeather([])

    try {
      const startPoint =
        selectedStart || (await findLocation(start))

      const endPoint =
        selectedDestination ||
        (await findLocation(destination))

      const routeResult = await getRoute(
        startPoint,
        endPoint
      )

      setRoute(routeResult.coordinates)
      setDistance(routeResult.distanceKm)
      setDuration(routeResult.durationMinutes)

      const weatherResults = await loadRouteWeather(
        routeResult.coordinates
      )

      setRouteWeather(weatherResults)

      setMessage(
        `Route ready: ${start} → ${destination}`
      )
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
      }}
    >
      <header
        style={{
          padding: '17px',
          textAlign: 'center',
          background: '#111827',
          borderBottom: '1px solid #334155',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: '25px',
          }}
        >
          🚗 Road Weather Drive
        </h1>

        <p
          style={{
            margin: '5px 0 0',
            color: '#cbd5e1',
          }}
        >
          Navigation + live road weather awareness
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'minmax(300px, 350px) minmax(0, 1fr)',
          minHeight: 'calc(100vh - 84px)',
        }}
        className="road-layout"
      >
        <aside
          style={{
            padding: '20px',
            background: '#1e293b',
          }}
        >
          <h2
            style={{
              textAlign: 'center',
              marginTop: 0,
            }}
          >
            Plan your drive
          </h2>

          <AddressInput
            label="Starting point"
            value={start}
            setValue={setStart}
            selectedLocation={selectedStart}
            setSelectedLocation={setSelectedStart}
          />

          <AddressInput
            label="Destination"
            value={destination}
            setValue={setDestination}
            selectedLocation={selectedDestination}
            setSelectedLocation={setSelectedDestination}
          />

          <button
            type="button"
            onClick={checkRoute}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: '9px',
              border: 'none',
              fontWeight: 'bold',
              fontSize: '16px',
              cursor: 'pointer',
            }}
          >
            Check Route Weather
          </button>

          <div
            style={{
              marginTop: '18px',
              padding: '15px',
              borderRadius: '12px',
              background: '#334155',
              textAlign: 'center',
            }}
          >
            <strong>Route status</strong>

            <p
              style={{
                color: '#e2e8f0',
              }}
            >
              {message}
            </p>

            {distance !== null && (
              <>
                <div>
                  🛣️ Distance:{' '}
                  <strong>
                    {distance.toFixed(1)} km
                  </strong>
                </div>

                <div
                  style={{
                    marginTop: '6px',
                  }}
                >
                  ⏱️ Estimated drive:{' '}
                  <strong>
                    {Math.round(duration)} minutes
                  </strong>
                </div>
              </>
            )}
          </div>

          <h2
            style={{
              textAlign: 'center',
              marginTop: '22px',
            }}
          >
            🌨️ Weather along route
          </h2>

          {routeWeather.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                color: '#cbd5e1',
              }}
            >
              Weather conditions will appear here.
            </p>
          )}

          {routeWeather.map((item) => {
            const risk = weatherRisk(item.weather)

            return (
              <div
                key={item.id}
                style={{
                  padding: '16px',
                  marginBottom: '14px',
                  borderRadius: '12px',
                  background: '#334155',
                  borderLeft: `5px solid ${risk.border}`,
                }}
              >
                <h3
                  style={{
                    marginTop: 0,
                    textAlign: 'center',
                  }}
                >
                  📍 {item.areaName} area
                </h3>

                <p>🌡️ {item.weather.temperature}°C</p>

                <p>
                  ☁️{' '}
                  {weatherLabel(
                    item.weather.weatherCode
                  )}
                </p>

                <p>
                  🌧️ Precipitation:{' '}
                  {item.weather.precipitation} mm
                </p>

                <p>
                  ❄️ Snow: {item.weather.snowfall} cm
                </p>

                <p>
                  💨 Wind: {item.weather.windSpeed} km/h
                </p>

                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px',
                    textAlign: 'center',
                    borderRadius: '8px',
                    background: risk.background,
                    border: `2px solid ${risk.border}`,
                    fontWeight: 'bold',
                  }}
                >
                  ⚠️ {risk.level}: {risk.text}
                </div>
              </div>
            )
          })}
        </aside>

        <main>
          <MapContainer
            center={[43.2557, -79.8711]}
            zoom={8}
            style={{
              height: '100%',
              minHeight: '700px',
              width: '100%',
            }}
          >
            <MapController route={route} />

            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {route.length > 0 && (
              <Polyline
                positions={route}
                weight={6}
              />
            )}

            {routeWeather.map((item) => (
              <Marker
                key={`marker-${item.id}`}
                position={[item.lat, item.lon]}
              >
                <Popup>
                  <strong>
                    {item.areaName} area
                  </strong>

                  <br />

                  {item.weather.temperature}°C

                  <br />

                  {weatherLabel(
                    item.weather.weatherCode
                  )}

                  <br />

                  {weatherRisk(item.weather).text}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </main>
      </div>

      <style>{`
        @media (max-width: 700px) {
          .road-layout {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  )
}

export default App