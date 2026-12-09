import { parseUtcDate } from './fechasBogota';

export const COLOMBIA_CITY_COORDS = {
  bogota: { label: 'Bogotá', coords: [-74.0721, 4.711] },
  medellin: { label: 'Medellín', coords: [-75.5812, 6.2442] },
  cali: { label: 'Cali', coords: [-76.532, 3.4516] },
  cucuta: { label: 'Cúcuta', coords: [-72.5078, 7.8891] },
  barranquilla: { label: 'Barranquilla', coords: [-74.7813, 10.9639] },
  bucaramanga: { label: 'Bucaramanga', coords: [-73.1198, 7.1254] },
  cartagena: { label: 'Cartagena', coords: [-75.5144, 10.391] },
  'santa marta': { label: 'Santa Marta', coords: [-74.199, 11.2408] },
  pereira: { label: 'Pereira', coords: [-75.6961, 4.8133] },
  manizales: { label: 'Manizales', coords: [-75.5174, 5.0689] },
  armenia: { label: 'Armenia', coords: [-75.6811, 4.5339] },
  pamplona: { label: 'Pamplona', coords: [-72.648, 7.3756] },
  ibague: { label: 'Ibagué', coords: [-75.2322, 4.4389] },
  tunja: { label: 'Tunja', coords: [-73.3678, 5.5353] },
  villavicencio: { label: 'Villavicencio', coords: [-73.6266, 4.142] },
  neiva: { label: 'Neiva', coords: [-75.2819, 2.9273] },
  pasto: { label: 'Pasto', coords: [-77.2811, 1.2136] },
  popayan: { label: 'Popayán', coords: [-76.6147, 2.4448] },
  monteria: { label: 'Montería', coords: [-75.8814, 8.7479] },
  valledupar: { label: 'Valledupar', coords: [-73.2506, 10.4631] },
};

export const ATLAS_PRIMARY_CITIES = [
  ['Bogotá', [-74.0721, 4.711]],
  ['Medellín', [-75.5812, 6.2442]],
  ['Cali', [-76.532, 3.4516]],
  ['Cúcuta', [-72.5078, 7.8891]],
  ['Barranquilla', [-74.7813, 10.9639]],
  ['Bucaramanga', [-73.1198, 7.1254]],
];

export function normalizeCityKey(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function resolveCityCoords(cityName) {
  const key = normalizeCityKey(cityName);
  if (!key) return null;
  if (COLOMBIA_CITY_COORDS[key]) {
    return COLOMBIA_CITY_COORDS[key].coords;
  }
  const match = Object.entries(COLOMBIA_CITY_COORDS).find(
    ([entryKey]) => key.includes(entryKey) || entryKey.includes(key)
  );
  return match ? match[1].coords : null;
}

export function buildRoutePoints(originCity, destCity) {
  const a = resolveCityCoords(originCity);
  const b = resolveCityCoords(destCity);
  if (!a || !b) return null;
  return [a, b];
}

export function interpolateGeoPoints(points, fraction) {
  if (!Array.isArray(points) || points.length === 0) return null;
  if (points.length === 1) return points[0];
  const f = Math.max(0, Math.min(1, Number(fraction) || 0));
  const lengths = points
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const total = lengths.reduce((acc, v) => acc + v, 0);
  if (!total) return points[0];

  let d = f * total;
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      const q = lengths[i] ? Math.max(0, Math.min(1, d / lengths[i])) : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * q,
        points[i][1] + (points[i + 1][1] - points[i][1]) * q,
      ];
    }
    d -= lengths[i];
  }
  return points[0];
}

export function projectColombiaSvg([lon, lat]) {
  return [(lon + 80) * 47 + 25, (13 - lat) * 34 + 18];
}

export function buildSvgPath(points) {
  return points
    .map((p, idx) => {
      const [x, y] = projectColombiaSvg(p);
      return `${idx ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

export function computeTripProgress(trip) {
  if (!trip) return 0;
  const estado = String(trip.estado || '').toLowerCase();
  if (estado === 'finalizado') return 1;
  if (estado !== 'en_curso') return 0;

  const start = parseUtcDate(trip.salida_real || trip.salida_programada)?.getTime();
  const end = parseUtcDate(trip.llegada_estimada)?.getTime();
  if (!start || !end) return 0;
  const span = Math.max(60_000, end - start);
  return Math.max(0, Math.min(0.99, (Date.now() - start) / span));
}

const osrmCache = new Map();

export async function fetchOsrmDrivingRoute(originCity, destCity, signal) {
  const coords = buildRoutePoints(originCity, destCity);
  if (!coords) {
    throw new Error('No hay coordenadas registradas para esta ruta.');
  }
  const key = `${normalizeCityKey(originCity)}|${normalizeCityKey(destCity)}`;
  if (osrmCache.has(key)) {
    return osrmCache.get(key);
  }

  const url = `https://router.project-osrm.org/route/v1/driving/${coords
    .map((pair) => pair.join(','))
    .join(';')}?overview=full&geometries=geojson`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`OSRM respondió ${res.status}`);
  }
  const data = await res.json();
  const route = data?.routes?.[0];
  if (!route || !Array.isArray(route.geometry?.coordinates) || route.geometry.coordinates.length < 2) {
    throw new Error('Sin geometría de carretera disponible.');
  }
  osrmCache.set(key, route);
  return route;
}

let cachedGeoPromise = null;

export function loadColombiaGeoJson() {
  if (!cachedGeoPromise) {
    cachedGeoPromise = fetch('/geo.json')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }
  return cachedGeoPromise;
}
