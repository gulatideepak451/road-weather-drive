import { useEffect, useRef, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMap,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
const carIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      font-size: 30px;
      transform: translate(-50%, -50%);
      filter: drop-shadow(0 2px 3px rgba(0,0,0,0.5));
    ">
      🚗
    </div>
  `,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})
function MapController({ route, drivingMode, currentPosition }) {
  const map = useMap()

  useEffect(() => {
    if (drivingMode && currentPosition) {
      map.setView(currentPosition, 18)
    } else if (route.length > 1) {
      map.fitBounds(route, { padding: [40, 40] })
    }
  }, [map, route, drivingMode, currentPosition])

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
  if (!weather) return { level: 'UNKNOWN', text: 'Weather unavailable' }

  if (weather.snowfall > 0) {
    return { level: 'HIGH', text: 'Snow risk' }
  }

  if (weather.temperature <= 1 && weather.precipitation > 0) {
    return { level: 'HIGH', text: 'Freezing / icy road risk' }
  }

  if ([45, 48].includes(weather.weatherCode)) {
    return { level: 'CAUTION', text: 'Fog / low visibility' }
  }

  if (weather.precipitation >= 2) {
    return { level: 'CAUTION', text: 'Heavy rain risk' }
  }

  if (weather.precipitation > 0) {
    return { level: 'CAUTION', text: 'Wet road conditions' }
  }

  return { level: 'LOW', text: 'Low weather risk' }
}function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const toRad = (value) => (value * Math.PI) / 180

  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}
function findWeatherAlertAhead(routeWeather) {
  if (!routeWeather || routeWeather.length === 0) {
    return null
  }

  const dangerousWeather = routeWeather.find((item) => {
    const risk = getRisk(item.weather)

    return risk.level === 'HIGH' || risk.level === 'CAUTION'
  })

  if (!dangerousWeather) {
    return null
  }

  return {
    locationName: dangerousWeather.locationName,
lat: dangerousWeather.lat,
lon: dangerousWeather.lon,
    risk: getRisk(dangerousWeather.weather),
    weather: dangerousWeather.weather
  }
}

function App() {
  const gpsWatchRef = useRef(null)
const mapRef = useRef(null) 
  const [currentLocation, setCurrentLocation] = useState(null)
  const [isNavigating, setIsNavigating] = useState(false)
const [weatherAlertAhead, setWeatherAlertAhead] = useState(null)
  const startLiveGPS = () => {
  if (!navigator.geolocation) {
    alert("GPS is not supported on this device.")
    return
  }

  setIsNavigating(true)

  gpsWatchRef.current = navigator.geolocation.watchPosition(
    (position) => {
      setCurrentLocation({
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        heading: position.coords.heading,
        speed: position.coords.speed,
      })
    },
    (error) => {
      console.error("GPS error:", error)
      alert("Unable to get your location. Please allow location access.")
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 10000,
    }
  )
}
const [start, setStart] = useState('')
  const [destination, setDestination] = useState('')

  const [startSuggestions, setStartSuggestions] = useState([])
  const [destinationSuggestions, setDestinationSuggestions] = useState([])

  const [selectedStart, setSelectedStart] = useState(null)
  const [selectedDestination, setSelectedDestination] = useState(null)

  const [startLocation, setStartLocation] = useState(null)
  const [destinationLocation, setDestinationLocation] = useState(null)

  const [route, setRoute] = useState([])
  const [routeWeather, setRouteWeather] = useState([])

  const [distance, setDistance] = useState(null)
  const [duration, setDuration] = useState(null)

  const [message, setMessage] = useState(
    'Enter a starting point and destination.'
  )

  const [drivingMode, setDrivingMode] = useState(false)

  async function searchAddresses(text) {
  const cleanText = text.trim()

  if (cleanText.length < 3) return []

  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY

  if (!apiKey) {
    console.error('Geoapify API key is missing')
    return []
  }

  try {
    console.log('Searching Geoapify for:', cleanText)
    const response = await fetch(
      `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
        cleanText
      )}&filter=countrycode:ca,us&limit=6&format=json&apiKey=${apiKey}`
    )

    if (!response.ok) {
      console.error('Geoapify search failed:', response.status)
      return []
    }

    const data = await response.json()
console.log('Geoapify results =', data.results)
    return (data.results || []).map((item) => ({
      name: item.formatted,
      lat: Number(item.lat),
      lon: Number(item.lon),
    }))
  } catch (error) {
    console.error('Address search error:', error)
    return []
  }
}  
async function reverseGeocode(lat, lon) {
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY

  if (!apiKey) {
    console.error('Geoapify API key is missing')
    return `${lat}, ${lon}`
  }

  try {
    const response = await fetch(
      `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&format=json&apiKey=${apiKey}`
    )

    if (!response.ok) {
      console.error('Reverse geocoding failed:', response.status)
      return `${lat}, ${lon}`
    }

    const data = await response.json()
    const result = data.results?.[0]

    return result?.formatted || `${lat}, ${lon}`
  } catch (error) {
    console.error('Reverse geocoding error:', error)
    return `${lat}, ${lon}`
  }
}
  useEffect(() => {
    if (selectedStart || start.trim().length < 3) {
      if (start.trim().length < 3) setStartSuggestions([])
      return
    }

    const timer = setTimeout(async () => {
      const results = await searchAddresses(start)
      setStartSuggestions(results)
    }, 500)

    return () => clearTimeout(timer)
  }, [start, selectedStart])

  useEffect(() => {
    if (selectedDestination || destination.trim().length < 3) {
      if (destination.trim().length < 3) {
        setDestinationSuggestions([])
      }
      return
    }

    const timer = setTimeout(async () => {
      const results = await searchAddresses(destination)
      setDestinationSuggestions(results)
    }, 500)

    return () => clearTimeout(timer)
  }, [destination, selectedDestination])

  

  async function getRoute(startPoint, endPoint) {
    const response = await fetch(
      `https://router.project-osrm.org/route/v1/driving/` +
        `${startPoint.lon},${startPoint.lat};` +
        `${endPoint.lon},${endPoint.lat}` +
        `?overview=full&geometries=geojson&steps=true`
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
  steps: selectedRoute.legs?.flatMap((leg) => leg.steps || []) || [],
}
  }

  function chooseWeatherPoints(coordinates) {
    if (coordinates.length <= 5) return coordinates

    const indexes = [
      0,
      Math.floor(coordinates.length * 0.25),
      Math.floor(coordinates.length * 0.5),
      Math.floor(coordinates.length * 0.75),
      coordinates.length - 1,
    ]

    return indexes.map((index) => coordinates[index])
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

  async function getRouteWeather(coordinates) {
    const points = chooseWeatherPoints(coordinates)

    return Promise.all(
      points.map(async ([lat, lon], index) => {
        const weather = await getWeather(lat, lon)
        const locationName = await reverseGeocode(lat, lon)

        return {
          id: index,
          lat,
          lon,
          locationName,
          weather,
        }
      })
    )
  }

  async function checkRoute() {
    if (!selectedStart) {
      setMessage('Please select your starting point from the suggestions.')
      return
    }
  
    if (!selectedDestination) {
      setMessage('Please select your destination from the suggestions.')
      return
    }

    setMessage('Finding route and checking weather...')
    setRouteWeather([])

    try {
      console.log('selectedStart =', selectedStart)
console.log('selectedDestination =', selectedDestination)
     const startPoint = Array.isArray(selectedStart)
  ? { lat: Number(selectedStart[0]), lon: Number(selectedStart[1]) }
  : { lat: Number(selectedStart.lat), lon: Number(selectedStart.lon) }

const endPoint = Array.isArray(selectedDestination)
  ? { lat: Number(selectedDestination[0]), lon: Number(selectedDestination[1]) }
  : {
      lat: Number(selectedDestination.lat),
      lon: Number(selectedDestination.lon),
    }

setStartLocation(startPoint)
setDestinationLocation(endPoint)

const routeResult = await getRoute(
  startPoint,
  endPoint
)

      setRoute(routeResult.coordinates)
      setDistance(routeResult.distanceKm)
      setDuration(routeResult.durationMinutes)

      const weatherResults = await getRouteWeather(
        routeResult.coordinates
      )

      setRouteWeather(weatherResults)
const alertAhead = findWeatherAlertAhead(weatherResults)
setWeatherAlertAhead(alertAhead)

      setMessage(`Route ready: ${start} → ${destination}`)
    } catch (error) {
      setMessage(error.message)
    }
  }const currentPosition = route.length ? route[0] : null

 

  const firstWeatherAlert = weatherAlertAhead
const weatherAlertDistanceKm =
  firstWeatherAlert && currentLocation
    ? calculateDistanceKm(
        currentLocation.lat,
        currentLocation.lon,
        firstWeatherAlert.lat,
        firstWeatherAlert.lon
      )
    : null

  if (drivingMode && currentPosition) {
    return (
      <div
        style={{
          position: 'relative',
          height: '100vh',
          width: '100%',
          background: '#111827',
        }}
      >
        <MapContainer
ref={mapRef}
          center={
  currentLocation
    ? [currentLocation.lat, currentLocation.lon]
    : currentPosition
}
          zoom={16}
          style={{ height: '100%', width: '100%' }}
        >
          <MapController
            route={route}
            drivingMode={true}
            currentPosition={
  currentLocation
    ? [currentLocation.lat, currentLocation.lon]
    : currentPosition
}
          />

          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />

          <Polyline positions={route} weight={8} />
<Marker
  position={
    currentLocation
      ? [currentLocation.lat, currentLocation.lon]
      : currentPosition
  }
  icon={carIcon}
>
  <Popup>Your current position</Popup>
</Marker>

          {routeWeather.map((item) => (
            <Marker
              key={`drive-weather-${item.id}`}
              position={[item.lat, item.lon]}
            >
              <Popup>
                <strong>{item.locationName}</strong>
                <br />
                {item.weather.temperature}°C
                <br />
                {getWeatherLabel(item.weather.weatherCode)}<br />
{getRisk(item.weather).text}
                <br />
<strong>
  {getRisk(item.weather).level === 'HIGH'
    ? '🚨 HIGH RISK'
    : getRisk(item.weather).level === 'CAUTION'
    ? '⚠️ CAUTION'
    : '✅ LOW RISK'}
</strong>
                
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <div
          style={{
            position: 'absolute',
            top: 15,
            left: 15,
            right: 15,
            zIndex: 1000,
            padding: 16,
            borderRadius: 14,
            background: 'rgba(15,23,42,0.94)',
            color: 'white',
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 'bold' }}>
            ↑ Continue on route
          </div>

          <div style={{ marginTop: 5, color: '#cbd5e1' }}>
            Follow the highlighted road
          </div>
        </div>

        {firstWeatherAlert && (
          <div
            style={{
              position: 'absolute',
              top: 110,
              left: 15,
              right: 15,
              zIndex: 1000,
              padding: 13,
              borderRadius: 12,
              background: 'rgba(127,29,29,0.94)',
              color: 'white',
            }}
          >
            ⚠️ Weather ahead near{' '}
            <strong>{firstWeatherAlert.locationName}</strong>
            {' — '}
            {firstWeatherAlert.risk.text}
{weatherAlertDistanceKm !== null && (
  <>
    {' — '}
    {Math.round(weatherAlertDistanceKm)} km away
  </>
)}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            bottom: 15,
            left: 15,
            right: 15,
            zIndex: 1000,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: 8,
            padding: 14,
            borderRadius: 16,
            background: 'rgba(15,23,42,0.95)',
            color: 'white',
            textAlign: 'center',
          }}
        >
          <div>
            <strong>{Math.round(duration)} min</strong>
            <div>Remaining</div>
          </div>

          <div>
            <strong>{distance?.toFixed(0)} km</strong>
            <div>Distance</div>
          </div>
<button
  onClick={() => {
    if (mapRef.current) {
      const location = currentLocation
        ? [currentLocation.lat, currentLocation.lon]
        : currentPosition

      if (location) {
        mapRef.current.setView(location, 18)
      }
    }
  }}
>
  📍 RE-CENTER
</button>
          <button onClick={() => setDrivingMode(false)}>
            EXIT
          </button>
        </div>
      </div>
    )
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
          padding: 20,
          background: '#111827',
        }}
      >
        <h1>🚗 Road Weather Drive</h1>

        <p>Navigation + live road weather awareness</p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: window.innerWidth <= 768 ? '1fr' : 'minmax(340px,390px) 1fr',
        }}
      >
        <aside
          style={{
            padding: 20,
            background: '#1e293b',
          }}
        >
          <h2>Plan your drive</h2>

          <label>Starting point</label>
<button
  type="button"
  onClick={() => {
    if (!navigator.geolocation) {
      alert("Current location is not supported on this device.")
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
  const lat = position.coords.latitude
  const lon = position.coords.longitude

  const address = await reverseGeocode(lat, lon)

  setStart(address)
  setSelectedStart([lat, lon])
  setStartSuggestions([])
},
      () => {
        alert("Unable to get your current location. Please allow location access.")
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    )
  }}
  style={{
    width: '100%',
    marginTop: 8,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    cursor: 'pointer',
    fontWeight: 'bold',
  }}
>
  📍 USE MY CURRENT LOCATION
</button>
<div
  style={{
    textAlign: 'center',
    margin: '4px 0 8px',
    fontWeight: 'bold',
    opacity: 0.8,
  }}
>
  OR
</div>

<div
  style={{
    marginBottom: 6,
    fontWeight: 'bold',
  }}
>
  🔎 CHOOSE ANOTHER STARTING LOCATION
</div>
          <div style={{ position: 'relative' }}>
            <input
              value={start}
              onChange={(e) => {
                setStart(e.target.value)
                setSelectedStart(null)
              }}
              placeholder="Start typing: Brantford, ON"
              style={{
                boxSizing: 'border-box',
                width: '100%',
                padding: 12,
                marginTop: 6,
                borderRadius: 8,
              }}
            />

            {startSuggestions.length > 0 && (
              <div
                style={{
                  background: 'white',
                  color: '#111827',
                  borderRadius: 8,
                  overflow: 'hidden',
                }}
              >
                {startSuggestions.map((item, index) => (
                  <div
                    key={index}
                    onClick={() => {
                      setStart(item.name)
                      setSelectedStart(item)
                      setStartSuggestions([])
                      setMessage('Starting point selected.')
                    }}
                    style={{
                      padding: 12,
                      borderBottom: '1px solid #ddd',
                      cursor: 'pointer',
                    }}
                  >
                    📍 {item.name}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop: 18 }}>
            <label>Destination</label>

            <input
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value)
                setSelectedDestination(null)
              }}
              placeholder="Start typing: Belleville, ON"
              style={{
                boxSizing: 'border-box',
                width: '100%',
                padding: 12,
                marginTop: 6,
                borderRadius: 8,
              }}
            />

            {destinationSuggestions.length > 0 && (
              <div
                style={{
                  background: 'white',
                  color: '#111827',
                  borderRadius: 8,
                  overflow: 'hidden',
                }}
              >
                {destinationSuggestions.map((item, index) => (
                  <div
                    key={index}
                    onClick={() => {
                      setDestination(item.name)
                      setSelectedDestination(item)
                      setDestinationSuggestions([])
                      setMessage('Destination selected.')
                    }}
                    style={{
                      padding: 12,
                      borderBottom: '1px solid #ddd',
                      cursor: 'pointer',
                    }}
                  >
                    📍 {item.name}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={checkRoute}
            style={{
              width: '100%',
              marginTop: 20,
              padding: 14,
              fontWeight: 'bold',
            }}
          >
            Check Route Weather
          </button>

          {route.length > 0 && (
            <button
              onClick={() => {
  setDrivingMode(true)
  startLiveGPS()
}}
              style={{
                width: '100%',
                marginTop: 10,
                padding: 15,
                fontWeight: 'bold',
                fontSize: 18,
              }}
            >
              ▶ START DRIVE
            </button>
          )}

          <div
            style={{
              marginTop: 20,
              padding: 14,
              background: '#334155',
              borderRadius: 10,
            }}
          >
            <strong>Route status</strong>

            <p>{message}</p>

            {distance && (
              <>
                <p>🛣️ {distance.toFixed(1)} km</p>
                <p>⏱️ {Math.round(duration)} minutes</p>
              </>
            )}
          </div>

          <div
            style={{
              marginTop: 15,
              padding: 14,
              background: '#334155',
              borderRadius: 10,
            }}
          >
            <strong>🌨️ Weather along route</strong>

            {routeWeather.map((item) => {
              const risk = getRisk(item.weather)

              return (
                <div
                  key={item.id}
                  style={{
                    borderTop: '1px solid #64748b',
                    paddingTop: 12,
                    marginTop: 12,
                  }}
                >
                  <strong>📍 {item.locationName}</strong>

                  <p>🌡️ {item.weather.temperature}°C</p>
                  <p>☁️ {getWeatherLabel(item.weather.weatherCode)}</p>
                  <p>🌧️ {item.weather.precipitation} mm</p>
                  <p>❄️ {item.weather.snowfall} cm</p>
                  <p>💨 {item.weather.windSpeed} km/h</p>

                  <strong>
                    ⚠️ {risk.level} — {risk.text}
                  </strong>
                </div>
              )
            })}
          </div>
        </aside>

        <main>
          <MapContainer
            center={[43.2557, -79.8711]}
            zoom={8}
            style={{
              minHeight: 750,
              height: '100%',
              width: '100%',
            }}
          >
            <MapController
              route={route}
              drivingMode={false}
            />

            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {route.length > 0 && (
              <Polyline positions={route} weight={7} />
            )}

            {startLocation && (
              <Marker
                position={[
                  startLocation.lat,
                  startLocation.lon,
                ]}
              >
                <Popup>Starting point</Popup>
              </Marker>
            )}

            {destinationLocation && (
              <Marker
                position={[
                  destinationLocation.lat,
                  destinationLocation.lon,
                ]}
              >
                <Popup>Destination</Popup>
              </Marker>
            )}

            {routeWeather.map((item) => (
              <Marker
                key={`weather-${item.id}`}
                position={[item.lat, item.lon]}
              >
                <Popup>
                  <strong>{item.locationName}</strong>
                  <br />
                  {item.weather.temperature}°C
                  <br />
                  {getRisk(item.weather).text}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </main>
      </div>
    </div>
  )
}

export default App