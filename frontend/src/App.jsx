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
      padding: [40, 40],
    })
  }

  return null
}

function App() {
  const [start, setStart] = useState('')
  const [destination, setDestination] = useState('')

  const [startLocation, setStartLocation] = useState(null)
  const [destinationLocation, setDestinationLocation] = useState(null)

  const [route, setRoute] = useState([])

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

    const coordinates =
      selectedRoute.geometry.coordinates.map((point) => [
        point[1],
        point[0],
      ])

    return {
      coordinates,
      distanceKm: selectedRoute.distance / 1000,
      durationMinutes: selectedRoute.duration / 60,
    }
  }

  async function checkRoute() {
    if (!start.trim() || !destination.trim()) {
      setMessage('Please enter both a starting point and destination.')
      return
    }

    setMessage('Finding your driving route...')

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
          padding: '18px 22px',
          background: '#111827',
          borderBottom: '1px solid #334155',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: '26px',
          }}
        >
          🚗 Road Weather Drive
        </h1>

        <p
          style={{
            margin: '6px 0 0',
            color: '#cbd5e1',
          }}
        >
          Navigation + live road weather awareness
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '330px 1fr',
          minHeight: 'calc(100vh - 88px)',
        }}
      >
        <aside
          style={{
            padding: '20px',
            background: '#1e293b',
          }}
        >
          <h2>Plan your drive</h2>

          <label>Starting point</label>

          <input
            value={start}
            onChange={(event) =>
              setStart(event.target.value)
            }
            placeholder="Example: Brantford, Ontario"
            style={{
              boxSizing: 'border-box',
              width: '100%',
              padding: '12px',
              marginTop: '6px',
              marginBottom: '16px',
              borderRadius: '8px',
              border: 'none',
            }}
          />

          <label>Destination</label>

          <input
            value={destination}
            onChange={(event) =>
              setDestination(event.target.value)
            }
            placeholder="Example: Belleville, Ontario"
            style={{
              boxSizing: 'border-box',
              width: '100%',
              padding: '12px',
              marginTop: '6px',
              marginBottom: '16px',
              borderRadius: '8px',
              border: 'none',
            }}
          />

          <button
            onClick={checkRoute}
            style={{
              width: '100%',
              padding: '13px',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            Check Route Weather
          </button>

          <div
            style={{
              marginTop: '22px',
              padding: '14px',
              borderRadius: '10px',
              background: '#334155',
            }}
          >
            <strong>Route status</strong>

            <p
              style={{
                color: '#cbd5e1',
                marginBottom: 0,
              }}
            >
              {message}
            </p>

            {distance && (
              <div
                style={{
                  marginTop: '15px',
                }}
              >
                <p>
                  🛣️ Distance:{' '}
                  <strong>
                    {distance.toFixed(1)} km
                  </strong>
                </p>

                <p>
                  ⏱️ Estimated drive:{' '}
                  <strong>
                    {Math.round(duration)} minutes
                  </strong>
                </p>
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '14px',
              borderRadius: '10px',
              background: '#334155',
            }}
          >
            <strong>🌨️ Weather alerts</strong>

            <p
              style={{
                color: '#cbd5e1',
                marginBottom: 0,
              }}
            >
              Snow, freezing rain, fog and road-risk
              alerts will appear here next.
            </p>
          </div>
        </aside>

        <main>
          <MapContainer
            center={[43.2557, -79.8711]}
            zoom={8}
            style={{
              height: '100%',
              minHeight: '650px',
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
              <Polyline
                positions={route}
                weight={6}
              />
            )}
          </MapContainer>
        </main>
      </div>
    </div>
  )
}

export default App