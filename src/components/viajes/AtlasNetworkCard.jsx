import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ATLAS_PRIMARY_CITIES,
  buildRoutePoints,
  buildSvgPath,
  computeTripProgress,
  fetchOsrmDrivingRoute,
  interpolateGeoPoints,
  loadColombiaGeoJson,
  normalizeCityKey,
  projectColombiaSvg,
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
  fleet = [],
  paradas = [],
  paradasError = false,
}) {
  const routeKey = `${origen || ''}|${destino || ''}|${trip?.id || ''}`;
  const [geoData, setGeoData] = useState(null);
  const [roadState, setRoadState] = useState({
    key: '',
    coords: null,
    sourceText: 'Mapa geográfico · línea directa orientativa',
  });
  const [roadsLoading, setRoadsLoading] = useState(false);

  const [fractionState, setFractionState] = useState(() => ({
    key: routeKey,
    value: computeTripProgress(trip),
  }));
  const [playingRouteKey, setPlayingRouteKey] = useState('');
  const [speed, setSpeed] = useState(1);
  const [follow, setFollow] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [earthOpen, setEarthOpen] = useState(false);

  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const abortRef = useRef(null);

  const playing = playingRouteKey === routeKey;
  const roadCoords = roadState.key === routeKey ? roadState.coords : null;
  const roadSourceText =
    roadState.key === routeKey
      ? roadState.sourceText
      : 'Mapa geográfico · línea directa orientativa';
  const fraction =
    fractionState.key === routeKey ? fractionState.value : computeTripProgress(trip);

  useEffect(() => {
    loadColombiaGeoJson().then((g) => {
      if (g) setGeoData(g);
    });
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cancelAnimationFrame(rafRef.current);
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
        sourceText: `Carretera calculada por OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap contributors`,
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

  const busCoord = routePoints ? interpolateGeoPoints(routePoints, fraction) : null;
  const busSvgXY = busCoord ? projectColombiaSvg(busCoord) : null;
  const busAngle = useMemo(() => {
    if (!routePoints || !busCoord) return 0;
    const [nx, ny] = projectColombiaSvg(
      interpolateGeoPoints(routePoints, Math.min(1, fraction + 0.003))
    );
    const [px, py] = projectColombiaSvg(
      interpolateGeoPoints(routePoints, Math.max(0, fraction - 0.003))
    );
    return (Math.atan2(ny - py, nx - px) * 180) / Math.PI + 90;
  }, [routePoints, busCoord, fraction]);

  const sceneTransform = useMemo(() => {
    if (follow && busSvgXY) {
      const z = Math.max(zoom, 1.7);
      return `translate(${260 - busSvgXY[0] * z} ${235 - busSvgXY[1] * z}) scale(${z})`;
    }
    if (zoom !== 1) {
      const [cx, cy] = routePoints
        ? projectColombiaSvg(interpolateGeoPoints(routePoints, 0.5))
        : [260, 235];
      return `translate(${cx * (1 - zoom)} ${cy * (1 - zoom)}) scale(${zoom})`;
    }
    return undefined;
  }, [follow, busSvgXY, zoom, routePoints]);

  const remainingMin = Math.max(0, Math.round((Number(duracionMin) || 0) * (1 - fraction)));
  const remainingKm = Math.round((Number(distanciaKm) || 0) * (1 - fraction));
  const phaseText =
    fraction >= 1
      ? 'SIMULACIÓN / DESTINO'
      : playing
        ? 'SIMULACIÓN / EN MOVIMIENTO'
        : 'SIMULACIÓN / EN PAUSA';

  const originKey = normalizeCityKey(origen);
  const destKey = normalizeCityKey(destino);

  return (
    <section
      className={`rounded-[18px] border border-[#e3e7df] bg-white p-5 ${
        playing ? 'via-atlas-playing' : ''
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
            VÍA Atlas / Mapa de red
          </p>
          <h3 className="mt-1 text-2xl font-bold tracking-[-0.6px] text-[#172e2a]">
            {origen || 'Colombia'} <span className="text-[#79946a]">→</span> {destino || 'Red intermunicipial'}
          </h3>
          <p className="mt-0.5 text-xs text-[#72817a]">{roadSourceText}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={roadsLoading || !routePoints}
            onClick={handleConsultRoads}
            className="min-h-[40px] rounded-[10px] border border-[#dce3d9] bg-white px-3.5 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7] disabled:opacity-50"
          >
            {roadsLoading ? 'Consultando OSRM…' : 'Consultar carretera'}
          </button>
          <button
            type="button"
            disabled={!routePoints}
            onClick={handleTogglePlay}
            className="min-h-[40px] rounded-[10px] border border-[#dce3d9] bg-white px-3.5 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7] disabled:opacity-50"
          >
            {playing ? 'Pausar simulación' : fraction >= 1 ? 'Repetir simulación' : 'Simular trayecto'}
          </button>
        </div>
      </div>

      {/* Relieve 3D local */}
      <Terrain3DCard
        origen={origen}
        destino={destino}
        routePoints={routePoints}
        fraction={fraction}
        showPlay={false}
      />

      {/* Panel expandible Atlas Earth (MapLibre + OpenFreeMap + AWS DEM + OSRM) */}
      <div className="mt-3 rounded-2xl border border-[#365250] bg-[#101e20] p-4 text-[#e8f4ee]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <small className="text-[10px] font-bold tracking-[0.18em] text-[#91c8b6] uppercase">
              VÍA / GRAPHICS EDITION
            </small>
            <h4 className="mt-1 text-lg font-bold text-[#f1fbf7]">Atlas Earth</h4>
            <p className="text-xs text-[#afc9c3]">
              OpenFreeMap vectorial · relieve DEM AWS Terrain · carreteras OSRM
            </p>
          </div>
          <button
            type="button"
            aria-expanded={earthOpen}
            onClick={() => setEarthOpen((prev) => !prev)}
            className="rounded-[9px] border border-[#cfebc6] bg-[#cfebc6] px-3.5 py-2 text-xs font-bold text-[#1b3226] transition hover:bg-[#e4f5dc]"
          >
            {earthOpen ? 'Cerrar Atlas Earth' : 'Activar Atlas Earth ↗'}
          </button>
        </div>

        {earthOpen ? (
          <Suspense
            fallback={
              <p className="mt-3 text-xs text-[#b8d9cc]">Cargando cartografía OpenFreeMap…</p>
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
                  sourceText: `Carretera calculada por OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap contributors`,
                });
              }}
            />
          </Suspense>
        ) : null}
      </div>

      {/* Mapa 2D SVG Natural Earth */}
      <details className="mt-3 rounded-xl border border-[#e3e7df] bg-[#fafbf8] px-4 py-2">
        <summary className="cursor-pointer py-2 text-xs font-bold text-[#172e2a]">
          Mapa 2D Natural Earth y controles de zoom
        </summary>

        <div className="relative mt-2 grid h-[330px] place-items-center overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_40%_22%,#315d59,#122c32_78%)] shadow-inner">
          <svg
            viewBox="0 0 520 470"
            role="img"
            aria-label="Mapa 2D de Colombia con ruta"
            className="h-full max-w-full bg-[linear-gradient(#9bc8aa08_1px,transparent_1px),linear-gradient(90deg,#9bc8aa08_1px,transparent_1px)] [background-size:26px_26px]"
          >
            <defs>
              <linearGradient id="atlas-land27" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#376558" />
                <stop offset="1" stopColor="#173d37" />
              </linearGradient>
            </defs>

            <g transform={sceneTransform}>
              <g>
                {(geoData?.features || []).map((f, idx) => {
                  const polys =
                    f.geometry.type === 'MultiPolygon'
                      ? f.geometry.coordinates
                      : [f.geometry.coordinates];
                  const d = polys
                    .map((poly) => poly.map((ring) => `${buildSvgPath(ring)}Z`).join(' '))
                    .join(' ');
                  return (
                    <path
                      key={f.id || idx}
                      d={d}
                      fill={f.properties?.name === 'Colombia' ? 'url(#atlas-land27)' : '#1c3633'}
                      stroke="#487065"
                      strokeWidth="1"
                    />
                  );
                })}
              </g>

              {routePoints ? (
                <>
                  <path d={buildSvgPath(routePoints)} stroke="#c7ed95" strokeWidth="13" opacity="0.1" fill="none" />
                  <path
                    d={buildSvgPath(routePoints)}
                    stroke="#7ca78c"
                    strokeWidth="2.4"
                    strokeDasharray={routePoints.length === 2 ? '5 6' : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d={buildSvgPath(routePoints)}
                    pathLength={100}
                    stroke="#d9f7a8"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${fraction * 100} 100`}
                  />
                </>
              ) : null}

              {ATLAS_PRIMARY_CITIES.map(([name, coords]) => {
                const [cx, cy] = projectColombiaSvg(coords);
                const key = normalizeCityKey(name);
                const active = key === originKey || key === destKey;
                return (
                  <g key={name}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 5 : 2.6}
                      fill={active ? '#d9f7a8' : '#72978b'}
                      stroke="#173a32"
                    />
                    <text
                      x={cx + 8}
                      y={cy - 7}
                      fill={active ? '#f0f7e7' : '#93b6a8'}
                      fontSize={active ? 13 : 10}
                      fontWeight={active ? 700 : 400}
                    >
                      {name}
                    </text>
                  </g>
                );
              })}

              {fleet
                .filter((v) => v.id !== trip?.id && String(v.estado).toLowerCase() === 'en_curso')
                .map((v) => {
                  const pts = buildRoutePoints(v.ruta?.origen?.ciudad, v.ruta?.destino?.ciudad);
                  if (!pts) return null;
                  const [fx, fy] = projectColombiaSvg(interpolateGeoPoints(pts, computeTripProgress(v)));
                  return (
                    <g key={v.id} transform={`translate(${fx} ${fy})`}>
                      <circle r="5" fill="#94c4c2" stroke="#142c29" />
                      <title>{v.bus?.placa || 'Bus'} · posición estimada</title>
                    </g>
                  );
                })}

              {busSvgXY ? (
                <g transform={`translate(${busSvgXY[0]} ${busSvgXY[1]}) rotate(${busAngle})`}>
                  <circle className="via-atlas-pulse" r="15" fill="none" stroke="#d9f7a8" strokeWidth="1.8" />
                  <circle r="10" fill="#d9f7a8" stroke="#102d29" strokeWidth="2" />
                  <path
                    d="M-4 -5h8v10h-8zM-2 5v2m4-2v2M-4 -1h8M-4 3h8"
                    fill="none"
                    stroke="#173b32"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                </g>
              ) : null}
            </g>
          </svg>

          <div className="absolute top-3 right-3 grid gap-1.5">
            <button
              type="button"
              aria-label="Acercar"
              onClick={() => {
                setFollow(false);
                setZoom((z) => Math.min(2.5, z + 0.25));
              }}
              className="h-8 w-8 rounded-lg border border-[#668f7b] bg-[#183a34] text-lg text-[#e7f4da]"
            >
              +
            </button>
            <button
              type="button"
              aria-label="Alejar"
              onClick={() => {
                setFollow(false);
                setZoom((z) => Math.max(1, z - 0.25));
              }}
              className="h-8 w-8 rounded-lg border border-[#668f7b] bg-[#183a34] text-lg text-[#e7f4da]"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Restablecer mapa"
              onClick={() => {
                setFollow(false);
                setZoom(1);
              }}
              className="h-8 w-8 rounded-lg border border-[#668f7b] bg-[#183a34] text-sm text-[#e7f4da]"
            >
              ⟲
            </button>
          </div>

          <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-md border border-[#638c75]/30 bg-[#152e2b]/80 px-2.5 py-1.5 text-[9px] font-bold tracking-[0.8px] text-[#d5e9d4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c9f49d]" />
            <span>{phaseText}</span>
          </div>

          <div className="absolute bottom-2.5 left-3 text-[9px] text-[#b9d0c0]">
            Natural Earth · límites generalizados
          </div>

          <div className="pointer-events-none absolute right-3 bottom-4 grid gap-0.5 rounded-lg border border-[#a1bcb4]/25 bg-[#142e32]/90 px-3 py-2 text-[#edf5e9] shadow">
            <span className="text-[9px] tracking-[0.07em] text-[#b8d5c9]">
              TIEMPO RESTANTE ESTIMADO
            </span>
            <strong className="text-base tabular-nums">
              {duracionMin > 0 ? formatDurationMinutes(remainingMin) : '—'}
            </strong>
            <small className="text-[9px] text-[#a8c2bb]">Según duración registrada · no GPS</small>
          </div>
        </div>
      </details>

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
          <small className="text-[10px] text-[#72817a]">Distancia registrada</small>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          aria-pressed={follow}
          onClick={() => setFollow((f) => !f)}
          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
            follow
              ? 'border-[#16372d] bg-[#d6edbb] text-[#16372d]'
              : 'border-[#e3e7df] bg-white text-[#172e2a]'
          }`}
        >
          Seguir autobús
        </button>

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
