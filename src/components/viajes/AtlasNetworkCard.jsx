import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildRoutePoints,
  computeTripProgress,
  fetchOsrmDrivingRoute,
} from '../../utils/colombiaGeo';
import { formatDurationMinutes } from '../../utils/fechasBogota';
import { Terrain3DCard } from './Terrain3DCard';

const LazyAtlasEarth = lazy(() =>
  import('./AtlasEarthPanel').then((mod) => ({ default: mod.AtlasEarthPanel }))
);

export function AtlasNetworkCard({
  origen,
  destino,
  distanciaKm = 0,
  duracionMin = 0,
  trip = null,
  paradas = [],
  paradasError = false,
  className = '',
}) {
  const routeKey = `${origen || ''}|${destino || ''}|${trip?.id || ''}`;
  const [mapView, setMapView] = useState('road');
  const [roadState, setRoadState] = useState({
    key: '',
    coords: null,
    sourceText: 'Calculando ruta real por carretera…',
  });
  const [roadsLoading, setRoadsLoading] = useState(false);

  const [fractionState, setFractionState] = useState(() => ({
    key: routeKey,
    value: computeTripProgress(trip),
  }));
  const [playingRouteKey, setPlayingRouteKey] = useState('');
  const [speed, setSpeed] = useState(1);

  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const abortRef = useRef(null);

  const playing = playingRouteKey === routeKey;
  const roadCoords = roadState.key === routeKey ? roadState.coords : null;
  const roadSourceText =
    roadState.key === routeKey
      ? roadState.sourceText
      : roadsLoading
        ? 'Consultando ruta real por carretera en OpenStreetMap…'
        : 'Ruta por carretera · © OpenStreetMap contributors';
  const fraction =
    fractionState.key === routeKey ? fractionState.value : computeTripProgress(trip);

  const setPlaying = (next) => {
    setPlayingRouteKey(next ? routeKey : '');
  };

  const setFraction = (nextValue) => {
    setFractionState({ key: routeKey, value: nextValue });
  };

  useEffect(() => {
    if (!origen || !destino) return undefined;
    const basePts = buildRoutePoints(origen, destino);
    if (!basePts) return undefined;

    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setRoadsLoading(true);
      }
    });

    fetchOsrmDrivingRoute(origen, destino, controller.signal)
      .then((route) => {
        if (controller.signal.aborted) return;
        setRoadState({
          key: routeKey,
          coords: route.geometry.coordinates,
          sourceText: `Carretera real OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap contributors`,
        });
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setRoadState({
            key: routeKey,
            coords: null,
            sourceText: 'Ruta orientativa · haz clic en "Recalcular carretera" si deseas reintentar',
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRoadsLoading(false);
      });

    return () => controller.abort();
  }, [origen, destino, routeKey]);

  useEffect(() => {
    const abortInstance = abortRef;
    const rafInstance = rafRef;
    return () => {
      abortInstance.current?.abort();
      cancelAnimationFrame(rafInstance.current);
    };
  }, []);

  const routePoints = useMemo(() => {
    if (roadCoords?.length > 1) return roadCoords;
    return buildRoutePoints(origen, destino);
  }, [roadCoords, origen, destino]);

  useEffect(() => {
    if (!playing || !routePoints) return undefined;

    lastRef.current = 0;
    const step = (ts) => {
      if (document.hidden) {
        lastRef.current = ts;
        rafRef.current = requestAnimationFrame(step);
        return;
      }
      let finished = false;
      setFractionState((prev) => {
        const base = prev.key === routeKey ? prev.value : computeTripProgress(trip);
        const dt = lastRef.current ? Math.min(50, ts - lastRef.current) : 0;
        lastRef.current = ts;
        const next = Math.min(1, base + (dt / 18000) * speed);
        if (next >= 1) finished = true;
        return { key: routeKey, value: next };
      });
      if (finished) {
        setPlayingRouteKey('');
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, speed, routePoints, routeKey, trip]);

  const handleTogglePlay = () => {
    if (!routePoints) return;
    if (playing) {
      setPlayingRouteKey('');
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFractionState({ key: routeKey, value: 1 });
      setPlayingRouteKey('');
      return;
    }
    if (fraction >= 1) setFractionState({ key: routeKey, value: 0 });
    setPlayingRouteKey(routeKey);
  };

  const handleConsultRoads = async () => {
    if (!origen || !destino) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRoadsLoading(true);
    setRoadState({
      key: routeKey,
      coords: null,
      sourceText: 'Consultando carretera en OpenStreetMap / OSRM…',
    });
    try {
      const route = await fetchOsrmDrivingRoute(origen, destino, controller.signal);
      setRoadState({
        key: routeKey,
        coords: route.geometry.coordinates,
        sourceText: `Carretera real OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap contributors`,
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        setRoadState({
          key: routeKey,
          coords: null,
          sourceText: err?.message || 'Carretera no disponible · se conserva línea orientativa',
        });
      }
    } finally {
      setRoadsLoading(false);
    }
  };

  const remainingMin = Math.max(0, Math.round((Number(duracionMin) || 0) * (1 - fraction)));
  const remainingKm = Math.round((Number(distanciaKm) || 0) * (1 - fraction));

  return (
    <section
      className={`rounded-[18px] border border-[#e3e7df] bg-white p-5 ${
        playing ? 'via-atlas-playing' : ''
      } ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
            VÍA Atlas / Mapa de ruta
          </p>
          <h3 className="mt-1 text-2xl font-bold tracking-[-0.6px] text-[#172e2a]">
            {origen || 'Colombia'} <span className="text-[#79946a]">→</span> {destino || 'Red intermunicipial'}
          </h3>
          <p className="mt-0.5 text-xs text-[#72817a]">{roadSourceText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Tipo de mapa"
            className="inline-flex rounded-xl border border-[#dce3d9] bg-[#f4f5f0] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mapView === 'road'}
              onClick={() => setMapView('road')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                mapView === 'road'
                  ? 'bg-[#143c35] text-white shadow-xs'
                  : 'text-[#53675d] hover:text-[#172e2a]'
              }`}
            >
              Mapa de ruta
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mapView === 'relief'}
              onClick={() => setMapView('relief')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                mapView === 'relief'
                  ? 'bg-[#143c35] text-white shadow-xs'
                  : 'text-[#53675d] hover:text-[#172e2a]'
              }`}
            >
              Relieve 3D
            </button>
          </div>

          <button
            type="button"
            disabled={roadsLoading || !routePoints}
            onClick={handleConsultRoads}
            className="min-h-[38px] rounded-[10px] border border-[#dce3d9] bg-white px-3 py-1.5 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7] disabled:opacity-50"
          >
            {roadsLoading ? 'Calculando ruta…' : 'Recalcular carretera'}
          </button>

          <button
            type="button"
            disabled={!routePoints}
            onClick={handleTogglePlay}
            className="min-h-[38px] rounded-[10px] bg-[#143c35] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#245d4f] disabled:opacity-50"
          >
            {playing ? 'Pausar simulación' : fraction >= 1 ? 'Repetir simulación' : 'Simular trayecto'}
          </button>
        </div>
      </div>

      {mapView === 'road' ? (
        <div className="rounded-2xl border border-[#365250] bg-[#101e20] p-4 text-[#e8f4ee]">
          <Suspense
            fallback={
              <div className="grid h-[clamp(300px,44vw,520px)] place-items-center text-xs text-[#b8d9cc]">
                Cargando mapa vial OpenFreeMap…
              </div>
            }
          >
            <LazyAtlasEarth
              origen={origen}
              destino={destino}
              externalPoints={routePoints}
              externalFraction={fraction}
              onRoadLoaded={(coords, route) => {
                setRoadState({
                  key: routeKey,
                  coords,
                  sourceText: `Carretera real OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap contributors`,
                });
              }}
            />
          </Suspense>
        </div>
      ) : (
        <Terrain3DCard
          origen={origen}
          destino={destino}
          routePoints={routePoints}
          fraction={fraction}
          showPlay={false}
        />
      )}

      {/* Slider y controles */}
      <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-3.5">
        <div>
          <strong className="block text-sm text-[#172e2a]">{Math.round(fraction * 100)}%</strong>
          <small className="text-[10px] text-[#72817a]">Simulación, no GPS</small>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(fraction * 100)}
          aria-label="Avance simulado"
          onChange={(e) => {
            setPlaying(false);
            setFraction(Number(e.target.value) / 100);
          }}
          className="w-full accent-[#39775e]"
        />
        <div className="text-right">
          <strong className="block text-sm text-[#172e2a]">
            {distanciaKm > 0 ? `${Math.round(Number(distanciaKm))} km` : '—'}
          </strong>
          <small className="text-[10px] text-[#72817a]">
            {duracionMin > 0 ? `Est. ${formatDurationMinutes(remainingMin)}` : 'Distancia registrada'}
          </small>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <label className="text-[11px] text-[#72817a]">
          Velocidad{' '}
          <select
            aria-label="Velocidad de simulación"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) || 1)}
            className="ml-1 rounded-md border border-[#e3e7df] bg-white px-2 py-1 text-[#172e2a]"
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
          </select>
        </label>

        <span className="ml-auto text-[11px] text-[#72817a]">
          {distanciaKm > 0 ? `${remainingKm} km estimados restantes` : ''}
        </span>
      </div>

      <div className="mt-3 border-t border-[#e3e7df] pt-3 text-xs leading-relaxed text-[#72817a]">
        {paradasError ? (
          <span>No se pudieron consultar las paradas intermedias.</span>
        ) : paradas && paradas.length > 0 ? (
          <>
            <strong className="text-[#172e2a]">Itinerario registrado:</strong>{' '}
            {[origen, ...paradas.map((p) => `${p.nombre} (${p.minutos_desde_origen ?? p.minutos} min)`), destino]
              .filter(Boolean)
              .join(' → ')}
          </>
        ) : origen && destino ? (
          <>
            <strong className="text-[#172e2a]">Itinerario registrado:</strong> {origen} → {destino} ·
            sin paradas intermedias registradas
          </>
        ) : (
          <span>Selecciona una ruta o viaje para visualizar el itinerario.</span>
        )}
      </div>
    </section>
  );
}
