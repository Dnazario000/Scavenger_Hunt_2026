import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useEffect } from 'react';
import 'leaflet/dist/leaflet.css';

// Fix marker icons (required for Vite/React)
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// TYPES
type PrizeLocation = {
  lat: number;
  lng: number;
  label?: string;
};

type Progress = {
  radius?: number;
  prizeRevealed?: boolean;
  prizeLocation?: PrizeLocation | null;
};

type FakeMapProps = {
  progress: Progress | null;
};

// CONSTANTS
const CAMPUS_CENTER: [number, number] = [28.1508, -81.8477];

const FALLBACK_PRIZE: PrizeLocation = {
  lat: 28.1516,
  lng: -81.8469,
  label: 'Prize Location',
};

// Convert % → meters
function radiusPercentToMeters(radiusPercent: number) {
  const maxMeters = 900;
  const minMeters = 60;
  const clamped = Math.max(0, Math.min(100, radiusPercent));
  const ratio = clamped / 100;
  return minMeters + ratio * (maxMeters - minMeters);
}

// Custom Leaflet circle (avoids TS errors)
function SearchCircle({ radius }: { radius: number }) {
  const map = useMap();

  useEffect(() => {
    const circle = L.circle(CAMPUS_CENTER, {
      radius,
      color: '#2563eb',
      fillColor: '#60a5fa',
      fillOpacity: 0.2,
    }).addTo(map);

    return () => {
      map.removeLayer(circle);
    };
  }, [map, radius]);

  return null;
}

export default function FakeMap({ progress }: FakeMapProps) {
  const prize = progress?.prizeLocation ?? FALLBACK_PRIZE;
  const radiusMeters = radiusPercentToMeters(progress?.radius ?? 100);
  const prizePosition: [number, number] = [prize.lat, prize.lng];

  return (
    <div className="map-shell">
      <MapContainer
        center={CAMPUS_CENTER}
        zoom={16}
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {progress?.prizeRevealed ? (
          <Marker position={prizePosition}>
            <Popup>{prize.label ?? 'Prize Location'}</Popup>
          </Marker>
        ) : (
          <SearchCircle radius={radiusMeters} />
        )}
      </MapContainer>

      <div className="map-caption">
        {progress?.prizeRevealed
          ? `Exact prize location revealed: ${prize.label ?? 'Prize Location'}`
          : `Search radius: ${Math.round(radiusMeters)} meters`}
      </div>
    </div>
  );
}