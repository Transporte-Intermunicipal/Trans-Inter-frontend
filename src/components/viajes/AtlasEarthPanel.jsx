import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import {
  ATLAS_PRIMARY_CITIES,
  buildRoutePoints,
  fetchOsrmDrivingRoute,
  interpolateGeoPoints,
  loadColombiaGeoJson,
} from '../../utils/colombiaGeo';

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const AWS_TERRARIUM_TILES = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgNode(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function createCoachMarkerElement() {
  const el = document.createElement('div');
  el.className = 'g30-bus-marker';
  el.setAttribute('aria-label', 'Autobús simulado');

  const svg = svgNode('svg', {
    viewBox: '0 0 64 46',
    width: '38',
    height: '28',
    'aria-hidden': 'true',
  });

  // Carrocería principal esmeralda
  svg.append(
    svgNode('path', {
      d: 'M4 22 C4 14 7 11 16 9 L36 6 C46 5 52 7 55 13 L58 26 C58 31 55 34 49 35 L35 37 L6 31 C4 30 4 27 4 22 Z',
      fill: '#10443b',
      stroke: '#061b18',
      'stroke-width': '1.6',
    }),
    // Ventanas laterales oscuras
    svgNode('path', {
      d: 'M6 17 L32 11 L35 20 L6 23 Z',
      fill: '#1b353c',
    }),
    // Parabrisas panorámico con brillo
    svgNode('path', {
      d: 'M38 9 L51 10 C53 12 55 18 55 24 L39 25 Z',
      fill: '#89b7bf',
    }),
    svgNode('path', {
      d: 'M46 10 L51 10 L54 22 L50 22 Z',
      fill: '#d9eff2',
      opacity: '0.65',
    }),
    // Franja dorada/ámbar lateral y arco frontal
    svgNode('path', {
      d: 'M8 24 C18 20 27 16 32 12 L37 23 L38 11 C40 12 41 18 41 26 L56 26 L55 29 L38 28 L29 22 C22 22 14 23 8 24 Z',
      fill: '#f7b928',
    }),
    svgNode('path', {
      d: 'M10 27 L25 32 L30 33 L16 27 Z',
      fill: '#f2991d',
    }),
    // Espejos ámbar
    svgNode('path', {
      d: 'M36 13 C39 12 42 13 42 18 L40 19 C39 16 38 15 36 15 Z',
      fill: '#f7b928',
    }),
    svgNode('path', {
      d: 'M53 13 C57 12 59 14 59 19 L57 19 C57 16 56 15 53 15 Z',
      fill: '#f7b928',
    }),
    // Faros LED ámbar/blanco
    svgNode('path', { d: 'M40 28 L46 30 L45 32 L39 30 Z', fill: '#ffe57f' }),
    svgNode('path', { d: 'M52 29 L56 27 L56 30 L52 31 Z', fill: '#ffe57f' }),
    // Ruedas trasera y delantera
    svgNode('ellipse', { cx: '14', cy: '32', rx: '4.2', ry: '5.2', fill: '#0c1619', stroke: '#193531', 'stroke-width': '1' }),
    svgNode('ellipse', { cx: '14', cy: '32', rx: '1.9', ry: '2.6', fill: '#6c8489' }),
    svgNode('ellipse', { cx: '31', cy: '35', rx: '4.8', ry: '5.8', fill: '#0c1619', stroke: '#193531', 'stroke-width': '1.1' }),
    svgNode('ellipse', { cx: '31', cy: '35', rx: '2.2', ry: '2.9', fill: '#7f989d' })
  );

  el.appendChild(svg);
  return el;
}

export function AtlasEarthPanel({
  origen,
  destino,
  externalPoints = null,
  externalFraction = 0,
  onRoadLoaded = null,
}) {
  const containerRef = useRef(null);
  const ctlRef = useRef(null);

  const [follow, setFollow] = useState(false);
  const [terrain, setTerrain] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [localFrac, setLocalFrac] = useState(0);
  const [localModeActive, setLocalModeActive] = useState(false);
  const [status, setStatus] = useState('Cargando mapa vial OpenFreeMap…');
  const [busyRoads, setBusyRoads] = useState(false);

  const onRoadLoadedRef = useRef(onRoadLoaded);
  useEffect(() => {
    onRoadLoadedRef.current = onRoadLoaded;
  }, [onRoadLoaded]);

  const pointsRef = useRef([]);
  const fractionRef = useRef(externalFraction || 0);

  useEffect(() => {
    const resolved =
      externalPoints?.length > 1
        ? externalPoints
        : buildRoutePoints(origen, destino) || [];
    pointsRef.current = resolved;
    ctlRef.current?.syncRoute(resolved);
  }, [origen, destino, externalPoints]);

  useEffect(() => {
    if (!localModeActive && Number.isFinite(externalFraction)) {
      fractionRef.current = clamp(externalFraction, 0, 1);
      ctlRef.current?.syncBusOnly(fractionRef.current);
    }
  }, [externalFraction, localModeActive]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return undefined;

    let disposed = false;
    let map = null;
    let marker = null;
    let ro = null;
    let frame = 0;
    let last = 0;
    let loadTimer = 0;
    let loaded = false;
    let usingLocal = false;
    let isFollow = false;
    let isTerrain = false;
    let isPlay = false;
    let baseErrors = 0;
    let reported = false;
    let roadAbort = null;
    let currentGeoJson = null;

    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    async function boot() {
      const [maplibreMod, workerMod, geoJson] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
        loadColombiaGeoJson(),
      ]);
      const maplibregl = maplibreMod?.Map ? maplibreMod : maplibreMod?.default;
      if (!maplibregl?.Map) {
        if (!disposed) setStatus('Motor MapLibre no disponible en este navegador.');
        return;
      }
      if (typeof maplibregl.setWorkerUrl === 'function' && workerMod?.default) {
        maplibregl.setWorkerUrl(workerMod.default);
      }

      if (disposed || !host.isConnected) return;
      currentGeoJson = geoJson;

      const localStyle = {
        version: 8,
        sources: {
          'via-boundaries': {
            type: 'geojson',
            data: currentGeoJson || { type: 'FeatureCollection', features: [] },
            attribution: 'Natural Earth · límites simplificados',
          },
          'via-cities': {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: ATLAS_PRIMARY_CITIES.map(([name, coordinates]) => ({
                type: 'Feature',
                properties: { name },
                geometry: { type: 'Point', coordinates },
              })),
            },
          },
        },
        layers: [
          { id: 'via-water', type: 'background', paint: { 'background-color': '#b6d1d7' } },
          { id: 'via-land', type: 'fill', source: 'via-boundaries', paint: { 'fill-color': '#d9e7ca' } },
          { id: 'via-border', type: 'line', source: 'via-boundaries', paint: { 'line-color': '#749283', 'line-width': 1 } },
          {
            id: 'via-city',
            type: 'circle',
            source: 'via-cities',
            paint: {
              'circle-color': '#28604d',
              'circle-radius': 4,
              'circle-stroke-color': '#fff',
              'circle-stroke-width': 1.5,
            },
          },
        ],
      };

      map = new maplibregl.Map({
        container: host,
        style: OPENFREEMAP_STYLE,
        center: [-74.7, 5.6],
        zoom: 5.6,
        pitch: 0,
        bearing: 0,
        maxPitch: 75,
        attributionControl: true,
      });

      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

      const fitRoute = () => {
        const pts = pointsRef.current;
        if (!pts.length || !loaded) return;
        const bounds = new maplibregl.LngLatBounds();
        pts.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, {
          padding: 68,
          pitch: isTerrain ? 45 : 0,
          bearing: isTerrain ? -14 : 0,
          maxZoom: 12,
          duration: reduced() ? 0 : 900,
        });
      };

      const renderLine = () => {
        if (!loaded) return;
        const pts = pointsRef.current;
        const geo = {
          type: 'FeatureCollection',
          features:
            pts.length > 1
              ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } }]
              : [],
        };
        map.getSource('route30')?.setData(geo);
      };

      const renderBus = () => {
        if (!loaded) return;
        const pts = pointsRef.current;
        const q = pts.length > 1 ? interpolateGeoPoints(pts, fractionRef.current) : null;
        if (q) {
          if (!marker) {
            const el = createCoachMarkerElement();
            marker = new maplibregl.Marker({ element: el }).setLngLat(q).addTo(map);
          } else {
            marker.setLngLat(q);
          }
          if (isFollow && !map.isMoving()) {
            map.easeTo({ center: q, duration: reduced() ? 0 : 450 });
          }
        } else {
          marker?.remove();
          marker = null;
        }
      };

      const activateLocalFallback = () => {
        if (disposed || usingLocal) return;
        usingLocal = true;
        loaded = false;
        clearTimeout(loadTimer);
        setStatus('Cartografía externa no disponible · usando mapa local de respaldo');
        map.setStyle(localStyle, { diff: false });
      };

      loadTimer = setTimeout(() => {
        if (!loaded) activateLocalFallback();
      }, 12000);

      map.on('style.load', () => {
        if (disposed) return;
        clearTimeout(loadTimer);
        loaded = true;
        reported = false;

        if (!usingLocal) {
          if (!map.getSource('via-dem')) {
            map.addSource('via-dem', {
              type: 'raster-dem',
              tiles: AWS_TERRARIUM_TILES,
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 14,
              attribution: 'AWS Terrain Tiles / elevation data',
            });
          }
          if (isTerrain) {
            map.setTerrain({ source: 'via-dem', exaggeration: 1.15 });
          }
        }

        map.addSource('route30', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route30',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#103e39', 'line-width': 10, 'line-opacity': 0.68, 'line-blur': 2 },
        });
        map.addLayer({
          id: 'route-core',
          type: 'line',
          source: 'route30',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#f0b86c', 'line-width': 4 },
        });

        setStatus(
          usingLocal
            ? 'Mapa local Natural Earth · límites simplificados · no GPS'
            : 'OpenFreeMap · ruta por carretera · simulación orientativa (no GPS)'
        );
        renderLine();
        renderBus();
        fitRoute();

        if (pointsRef.current.length <= 2 && origen && destino) {
          ctlRef.current?.fetchRoads?.();
        }
      });

      map.on('error', (e) => {
        if (disposed) return;
        const source = e.sourceId || e.source?.id || '';
        const msg = String(e.error?.message || '');
        if (source === 'via-dem' || msg.includes('elevation-tiles-prod')) {
          if (isTerrain && loaded) {
            isTerrain = false;
            setTerrain(false);
            map.setTerrain(null);
            setStatus('Elevación DEM no disponible · mapa plano conservado');
          }
          return;
        }
        if (source === 'via-boundaries' || source === 'via-cities') return;
        if (!usingLocal && (!loaded || ++baseErrors >= 3)) {
          activateLocalFallback();
          return;
        }
        if (!reported) {
          reported = true;
          setStatus('Algunos recursos de cartografía fallaron · usa Mapa local');
        }
      });

      const tick = (now) => {
        if (disposed || !isPlay) return;
        if (last) {
          fractionRef.current = clamp(fractionRef.current + Math.min(now - last, 100) / 25000, 0, 1);
          setLocalFrac(Math.round(fractionRef.current * 100));
          renderBus();
        }
        last = now;
        if (fractionRef.current >= 1) {
          isPlay = false;
          setPlaying(false);
          return;
        }
        frame = requestAnimationFrame(tick);
      };

      ro = new ResizeObserver(() => map?.resize());
      ro.observe(host);

      ctlRef.current = {
        syncRoute(pts) {
          pointsRef.current = pts;
          renderLine();
          renderBus();
          fitRoute();
        },
        syncData(pts, frac) {
          pointsRef.current = pts;
          fractionRef.current = frac;
          setLocalFrac(Math.round(frac * 100));
          isPlay = false;
          cancelAnimationFrame(frame);
          renderLine();
          renderBus();
          fitRoute();
        },
        syncBusOnly(frac) {
          fractionRef.current = frac;
          renderBus();
        },
        flyAndes() {
          map?.flyTo({
            center: [-75.55, 6.2],
            zoom: 8,
            pitch: 72,
            bearing: 38,
            duration: reduced() ? 0 : 2200,
          });
        },
        fitRoute,
        toggleFollow() {
          isFollow = !isFollow;
          setFollow(isFollow);
          renderBus();
        },
        toggleTerrain() {
          if (usingLocal) return;
          isTerrain = !isTerrain;
          setTerrain(isTerrain);
          map?.setTerrain(isTerrain ? { source: 'via-dem', exaggeration: 1.15 } : null);
        },
        async fetchRoads() {
          if (!origen || !destino) return;
          roadAbort?.abort();
          const controller = new AbortController();
          roadAbort = controller;
          setBusyRoads(true);
          setStatus('Consultando carretera OSRM (OpenStreetMap)…');
          try {
            const route = await fetchOsrmDrivingRoute(origen, destino, controller.signal);
            if (disposed || controller.signal.aborted) return;
            const coords = route.geometry.coordinates;
            pointsRef.current = coords;
            renderLine();
            renderBus();
            fitRoute();
            setStatus(
              `Carretera calculada por OSRM · ${Math.round(route.distance / 1000)} km · © OpenStreetMap`
            );
            onRoadLoadedRef.current?.(coords, route);
          } catch (err) {
            if (!controller.signal.aborted && !disposed) {
              setStatus(err?.message || 'Carretera OSRM no disponible · se conserva línea directa');
            }
          } finally {
            if (!disposed) setBusyRoads(false);
          }
        },
        togglePlay() {
          if (pointsRef.current.length < 2) return;
          setLocalModeActive(true);
          isPlay = !isPlay;
          if (fractionRef.current >= 1) {
            fractionRef.current = 0;
            setLocalFrac(0);
          }
          setPlaying(isPlay);
          cancelAnimationFrame(frame);
          last = 0;
          if (isPlay) {
            if (reduced()) {
              fractionRef.current = 1;
              setLocalFrac(100);
              renderBus();
              isPlay = false;
              setPlaying(false);
            } else {
              frame = requestAnimationFrame(tick);
            }
          }
        },
        seekTo(pct) {
          setLocalModeActive(true);
          fractionRef.current = clamp(pct / 100, 0, 1);
          setLocalFrac(Math.round(fractionRef.current * 100));
          renderBus();
        },
        activateLocal: activateLocalFallback,
      };
    }

    boot().catch((err) => {
      if (!disposed) {
        setStatus(`Mapa territorial no disponible: ${err?.message || 'error'}`);
      }
    });

    return () => {
      disposed = true;
      ctlRef.current = null;
      clearTimeout(loadTimer);
      cancelAnimationFrame(frame);
      roadAbort?.abort();
      ro?.disconnect();
      marker?.remove();
      map?.remove();
    };
  }, [origen, destino]);

  const btnCls = (pressed) =>
    `rounded-[9px] border px-2.5 py-1.5 text-[11px] font-semibold transition ${
      pressed
        ? 'border-[#cfebc6] bg-[#cfebc6] text-[#1b3226]'
        : 'border-[#45635f] bg-[#223c3c] text-[#e2f4ed] hover:border-[#83b7a7] hover:bg-[#315854]'
    }`;

  return (
    <div className="mt-3 grid gap-2.5">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btnCls(false)} onClick={() => ctlRef.current?.flyAndes()}>
          Vista Andes
        </button>
        <button type="button" className={btnCls(false)} onClick={() => ctlRef.current?.fitRoute()}>
          Encuadrar ruta
        </button>
        <button
          type="button"
          className={btnCls(follow)}
          aria-pressed={follow}
          onClick={() => ctlRef.current?.toggleFollow()}
        >
          Seguir bus
        </button>
        <button
          type="button"
          className={btnCls(terrain)}
          aria-pressed={terrain}
          onClick={() => ctlRef.current?.toggleTerrain()}
        >
          Relieve 3D
        </button>
        <button
          type="button"
          className={btnCls(false)}
          disabled={busyRoads || !origen || !destino}
          onClick={() => ctlRef.current?.fetchRoads()}
        >
          {busyRoads ? 'Consultando OSRM…' : 'Ruta por carretera'}
        </button>
        <button
          type="button"
          className={btnCls(playing)}
          aria-pressed={playing}
          onClick={() => ctlRef.current?.togglePlay()}
        >
          Simular
        </button>
        <button
          type="button"
          className={btnCls(false)}
          onClick={() => ctlRef.current?.activateLocal()}
        >
          Mapa de respaldo
        </button>
      </div>

      <div
        ref={containerRef}
        className="relative h-[clamp(300px,44vw,520px)] w-full overflow-hidden rounded-xl border border-[#42605a] bg-[#203839]"
      />

      <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold text-[#b8d9cc]">
        <span role="status">{status}</span>
        <span>{localFrac}% · simulación</span>
      </div>

      <label className="flex items-center gap-3 text-xs text-[#b8d9cc]">
        <span>Avance local</span>
        <input
          type="range"
          min={0}
          max={100}
          value={localFrac}
          onChange={(e) => ctlRef.current?.seekTo(Number(e.target.value))}
          className="flex-1 accent-[#cfebc6]"
        />
      </label>

      <p className="text-[11px] leading-relaxed text-[#afc9c3]">
        Posición simulada, no GPS. Elevaciones AWS Terrain Tiles; cartografía OpenFreeMap, © OpenStreetMap contributors; rutas OSRM. El respaldo usa límites Natural Earth.
      </p>
    </div>
  );
}
