import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function App() {
  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: 'white' }}>
      <header
        style={{
          padding: '18px 22px',
          background: '#111827',
          borderBottom: '1px solid #334155',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '26px' }}>Road Weather Drive</h1>
        <p style={{ margin: '6px 0 0', color: '#cbd5e1' }}>
          Navigation + live road weather awareness
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '320px 1fr',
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
            placeholder="Example: Brantford"
            style={{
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
            placeholder="Example: Belleville"
            style={{
              width: '100%',
              padding: '12px',
              marginTop: '6px',
              marginBottom: '16px',
              borderRadius: '8px',
              border: 'none',
            }}
          />

          <button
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
            <strong>Weather alerts</strong>
            <p style={{ color: '#cbd5e1', marginBottom: 0 }}>
              Snow, freezing rain, fog and road-risk alerts will appear here.
            </p>
          </div>
        </aside>

        <main>
          <MapContainer
            center={[43.2557, -79.8711]}
            zoom={8}
            style={{ height: '100%', minHeight: '650px', width: '100%' }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <Marker position={[43.2557, -79.8711]}>
              <Popup>
                Road Weather Drive <br />
                Hamilton area
              </Popup>
            </Marker>
          </MapContainer>
        </main>
      </div>
    </div>
  )
}

export default App