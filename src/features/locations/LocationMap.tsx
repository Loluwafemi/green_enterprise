import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { Location } from '@/domain/schemas';

const TILES = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; OpenStreetMap contributors';
const CENTER: [number, number] = [9.082, 8.675]; // assumed default (Nigeria)

export const STATUS_COLOR: Record<Location['status'], string> = {
  claimed: '#005460', unclaimed: '#0d47a1', blocked: '#b26a00', banned: '#ba1a1a', unmarked: '#737785',
};

function Camera({ locations, activeId }: { locations: Location[]; activeId: string | null }) {
  const map = useMap();
  useEffect(() => {
    const a = locations.find((l) => l.compositeId === activeId);
    if (a) map.flyTo([a.lat, a.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
    else if (locations.length) map.flyToBounds(L.latLngBounds(locations.map((l) => [l.lat, l.lng] as [number, number])).pad(0.3), { duration: 0.6 });
  }, [activeId, locations, map]);
  return null;
}

export function LocationMap({ locations, activeId, onSelect }: { locations: Location[]; activeId: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="isolate h-full w-full overflow-hidden rounded-xl" role="region" aria-label="Location map. The directory list has the same information.">
      <MapContainer center={CENTER} zoom={6} className="h-full w-full">
        <TileLayer url={TILES} attribution={ATTRIBUTION} />
        <Camera locations={locations} activeId={activeId} />
        {locations.map((l) => (
          <CircleMarker key={l.compositeId} center={[l.lat, l.lng]} radius={l.compositeId === activeId ? 13 : 8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: STATUS_COLOR[l.status], fillOpacity: 0.95 }}
            eventHandlers={{ click: () => onSelect(l.compositeId) }}>
            <Tooltip>{l.compositeId} ({l.status})</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}

function Clicks({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}
function Recenter({ point }: { point: [number, number] | null }) {
  const map = useMap();
  useEffect(() => { if (point) map.flyTo(point, Math.max(map.getZoom(), 14), { duration: 0.4 }); }, [point?.[0], point?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function PickerMap({ point, onPick }: { point: [number, number] | null; onPick: (lat: number, lng: number) => void }) {
  return (
    <div className="isolate h-72 w-full overflow-hidden rounded-xl" role="region" aria-label="Click the map to set coordinates">
      <MapContainer center={point ?? CENTER} zoom={point ? 14 : 6} className="h-full w-full">
        <TileLayer url={TILES} attribution={ATTRIBUTION} />
        <Clicks onPick={onPick} /><Recenter point={point} />
        {point && <CircleMarker center={point} radius={10} pathOptions={{ color: '#fff', weight: 2, fillColor: '#2b5bb5', fillOpacity: 1 }} />}
      </MapContainer>
    </div>
  );
}
