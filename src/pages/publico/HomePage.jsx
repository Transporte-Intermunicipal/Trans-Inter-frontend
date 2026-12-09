import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  listPublicDestinations,
  listPublicOrigins,
  listPublicRoutes,
  listPublicTerminals,
  searchPublicTrips,
  searchPublicTripsAllDates,
} from '../../api/viajes';
import { HeroRoadSvg } from '../../components/common/HeroRoadSvg';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { BusStudio3D } from '../../components/viajes/BusStudio3D';
import {
  formatDateTimeBogota,
  formatDurationMinutes,
  toBogotaDayISO,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [todayIso] = useState(() => toBogotaDayISO(new Date()));

  const [origins, setOrigins] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const [trips, setTrips] = useState([]);

  const [origenId, setOrigenId] = useState('');
  const [destinoId, setDestinoId] = useState('');
  const [fecha, setFecha] = useState(todayIso);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [searchingTrips, setSearchingTrips] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchMode, setSearchMode] = useState('date');
  const [errorMsg, setErrorMsg] = useState('');
  const tripAbortRef = useRef(null);

  useEffect(() => {
    return () => tripAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listPublicOrigins(controller.signal).catch(() => []),
      listPublicRoutes({ tamano: 50 }, controller.signal).catch(() => ({ items: [] })),
      listPublicTerminals({ tamano: 50 }, controller.signal).catch(() => ({ items: [] })),
    ])
      .then(([originsRes, routesRes, terminalsRes]) => {
        if (controller.signal.aborted) return;
        const originList = Array.isArray(originsRes) ? originsRes : originsRes?.items || [];
        const routeList = routesRes?.items || [];
        const terminalList = terminalsRes?.items || [];
        setOrigins(originList);
        setRoutes(routeList);
        setTerminals(terminalList);
        if (routeList.length > 0) {
          setSelectedRouteId(routeList[0].id);
          setOrigenId(String(routeList[0].origen.id));
          setDestinoId(String(routeList[0].destino.id));
        } else if (originList.length > 0) {
          setOrigenId(String(originList[0].id));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCatalog(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.replace(/^#/, '');
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  useEffect(() => {
    if (!origenId) {
      return undefined;
    }
    const controller = new AbortController();
    listPublicDestinations(origenId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const destList = Array.isArray(res) ? res : res?.items || [];
        setDestinations(destList);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDestinations([]);
      });
    return () => controller.abort();
  }, [origenId]);

  const activeRoute = useMemo(() => {
    if (selectedRouteId) {
      const found = routes.find((r) => r.id === selectedRouteId);
      if (found) return found;
    }
    return routes[0] || null;
  }, [routes, selectedRouteId]);

  const activeTripPreview = useMemo(() => {
    if (trips.length > 0) {
      const t = trips[0];
      return {
        id: t.id,
        origen: t.origen?.ciudad || t.origen?.nombre || 'Origen',
        destino: t.destino?.ciudad || t.destino?.nombre || 'Destino',
        modelo: t.bus_modelo || 'VÍA Coach',
        capacidad: t.capacidad || 40,
        libres: t.sillas_libres,
        duracion: formatDurationMinutes(t.duracion_estimada_min),
        distancia: activeRoute ? `${activeRoute.distancia_km} km` : '',
      };
    }
    if (activeRoute) {
      return {
        id: activeRoute.id,
        origen: activeRoute.origen?.ciudad || activeRoute.origen?.nombre,
        destino: activeRoute.destino?.ciudad || activeRoute.destino?.nombre,
        modelo: 'Flota Intermunicipal VÍA',
        capacidad: 40,
        duracion: formatDurationMinutes(activeRoute.duracion_estimada_min),
        distancia: `${activeRoute.distancia_km} km`,
      };
    }
    return {
      id: 1,
      origen: terminals[0]?.ciudad || 'Bogotá',
      destino: terminals[1]?.ciudad || 'Medellín',
      modelo: 'Cabina panorámica VÍA',
      capacidad: 40,
    };
  }, [trips, activeRoute, terminals]);

  async function handleSearchSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!origenId || !destinoId || !fecha) {
      setErrorMsg('Selecciona origen, destino y fecha para consultar salidas.');
      return;
    }
    tripAbortRef.current?.abort();
    const controller = new AbortController();
    tripAbortRef.current = controller;

    setSearchMode('date');
    setSearchingTrips(true);
    setHasSearched(true);
    try {
      const res = await searchPublicTrips(
        {
          origen_id: Number(origenId),
          destino_id: Number(destinoId),
          fecha,
          tamano: 20,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      setTrips(res?.items || []);
    } catch (err) {
      if (!controller.signal.aborted && err?.name !== 'AbortError') {
        setTrips([]);
        setErrorMsg(err?.message || 'No pudimos consultar las salidas para esa fecha.');
      }
    } finally {
      if (!controller.signal.aborted) setSearchingTrips(false);
    }
  }

  async function selectRouteForSearch(ruta) {
    setSelectedRouteId(ruta.id);
    setOrigenId(String(ruta.origen.id));
    setDestinoId(String(ruta.destino.id));
    setErrorMsg('');

    tripAbortRef.current?.abort();
    const controller = new AbortController();
    tripAbortRef.current = controller;

    setSearchMode('route');
    setSearchingTrips(true);
    setHasSearched(true);
    try {
      const res = await searchPublicTripsAllDates(
        {
          origen_id: Number(ruta.origen.id),
          destino_id: Number(ruta.destino.id),
          startDate: todayIso,
          days: 15,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      setTrips(res?.items || []);
    } catch (err) {
      if (!controller.signal.aborted && err?.name !== 'AbortError') {
        setTrips([]);
        setErrorMsg(err?.message || 'No pudimos consultar las salidas de esta ruta.');
      }
    } finally {
      if (!controller.signal.aborted) setSearchingTrips(false);
    }
  }

  const atlasOrigin =
    activeTripPreview.origen || activeRoute?.origen?.ciudad || terminals[0]?.ciudad || '';
  const atlasDestination =
    activeTripPreview.destino || activeRoute?.destino?.ciudad || terminals[1]?.ciudad || '';

  return (
    <div className="min-h-screen bg-sand-50 text-slate-900">
      <a href="#main-content" className="visually-hidden">
        Saltar al contenido principal
      </a>
      <PublicNavbar currentPath="/" dark />
      <main id="main-content" tabIndex={-1}>

        {/* HERO OSCURO ESMERALDA CON STUDIO 3D */}
        <section className="relative overflow-hidden bg-gradient-to-b from-emerald-950 via-emerald-900 to-emerald-950 px-4 pb-16 pt-12 text-white sm:px-6 lg:px-8">
          <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-teal-400/10 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-emerald-200">
                Red nacional Colombia
              </span>
              <h1 className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
                Hay caminos que te cambian.
              </h1>
              <p className="max-w-lg text-base leading-relaxed text-emerald-100/85">
                Consulta salidas reales entre terminales, recorre el relieve andino en 3D y
                explora la cabina del coach antes de elegir tu silla.
              </p>

              <div className="flex flex-wrap gap-3">
                <a
                  href="#via-routes"
                  className="rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-300"
                >
                  Buscar salidas reales
                </a>
                <Link
                  viewTransition
                  to="/viajes"
                  className="rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Explorar catálogo
                </Link>
              </div>

              <dl className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
                <div>
                  <dt className="text-xs text-emerald-200/75">Terminales</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-white">
                    {terminals.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-emerald-200/75">Rutas activas</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-white">
                    {routes.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-emerald-200/75">Cabina 3D</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-white">GLB + PBR</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7">
              <BusStudio3D trip={activeTripPreview} hideSideCopy={false} />
            </div>
          </div>
        </section>

        {/* BUSCADOR DE RUTAS Y VIAJES REALES */}
        <section
          id="via-routes"
          className="via-deferred-section mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          <div className="rounded-3xl border border-sand-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                  Consulta en tiempo real
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900 sm:text-3xl">
                  Encuentra tu próximo viaje
                </h2>
              </div>
              <Link
                to={`/viajes${origenId && destinoId ? `?origen_id=${origenId}&destino_id=${destinoId}&fecha=${fecha}` : ''}`}
                className="text-sm font-semibold text-emerald-800 hover:text-emerald-900"
              >
                Ver vista completa de viajes →
              </Link>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="grid gap-4 rounded-2xl border border-sand-200 bg-sand-50/70 p-4 md:grid-cols-4"
            >
              <div>
                <label htmlFor="home-origen" className="block text-xs font-semibold text-slate-700">
                  Terminal origen
                </label>
                <select
                  id="home-origen"
                  value={origenId}
                  onChange={(e) => {
                    setOrigenId(e.target.value);
                    setDestinoId('');
                  }}
                  disabled={loadingCatalog || origins.length === 0}
                  className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none disabled:bg-sand-100"
                >
                  {origins.length === 0 ? (
                    <option value="">Sin orígenes publicados aún</option>
                  ) : (
                    origins.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.ciudad} — {t.nombre}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="home-destino" className="block text-xs font-semibold text-slate-700">
                  Terminal destino
                </label>
                <select
                  id="home-destino"
                  value={destinoId}
                  onChange={(e) => setDestinoId(e.target.value)}
                  disabled={!origenId || destinations.length === 0}
                  className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none disabled:bg-sand-100"
                >
                  {destinations.length === 0 ? (
                    <option value="">Selecciona origen primero</option>
                  ) : (
                    destinations.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.ciudad} — {t.nombre}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="home-fecha" className="block text-xs font-semibold text-slate-700">
                  Fecha de viaje
                </label>
                <input
                  id="home-fecha"
                  type="date"
                  value={fecha}
                  min={todayIso}
                  onChange={(e) => setFecha(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={searchingTrips || !origenId || !destinoId}
                  className="w-full rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50"
                >
                  {searchingTrips ? 'Consultando...' : 'Consultar salidas'}
                </button>
                {origenId && destinoId && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/viajes?origen_id=${origenId}&destino_id=${destinoId}${
                          searchMode === 'route' ? '&todos=1' : `&fecha=${fecha}`
                        }`
                      )
                    }
                    className="shrink-0 rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-sand-100"
                  >
                    Abrir
                  </button>
                )}
              </div>
            </form>

            {errorMsg && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {errorMsg}
              </p>
            )}

            {/* RESULTADOS REALES DE VIAJES */}
            <div className="mt-6" aria-live="polite">
              {searchingTrips && (
                <div className="rounded-2xl border border-sand-200 bg-sand-50/60 p-6 text-center text-sm text-slate-600">
                  Consultando salidas disponibles…
                </div>
              )}

              {hasSearched && !searchingTrips && trips.length === 0 && !errorMsg && (
                <div className="rounded-2xl border border-dashed border-sand-300 bg-sand-50/60 p-6 text-center text-sm text-slate-600">
                  {searchMode === 'route'
                    ? 'No hay salidas disponibles en los próximos días para la ruta seleccionada.'
                    : 'No hay salidas publicadas para la combinación y fecha consultadas en este momento.'}
                </div>
              )}

              {!searchingTrips && trips.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                      {searchMode === 'route'
                        ? `Mostrando todas las salidas disponibles de esta ruta (${trips.length}) sin restricción de fecha`
                        : `Salidas encontradas para ${fecha} (${trips.length})`}
                    </span>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {trips.map((viaje) => (
                      <article
                        key={viaje.id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-sand-200 bg-white p-5 shadow-xs transition hover:border-emerald-600"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                              {viaje.bus_modelo} · {viaje.capacidad} sillas
                            </p>
                            <h3 className="mt-1 font-serif text-xl font-semibold text-slate-900">
                              {viaje.origen.ciudad} → {viaje.destino.ciudad}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {viaje.origen.nombre} hasta {viaje.destino.nombre}
                            </p>
                          </div>
                          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-900">
                            {formatCop(viaje.precio)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-100 pt-3 text-xs text-slate-600">
                          <span>
                            Salida:{' '}
                            <strong className="text-slate-900">
                              {formatDateTimeBogota(viaje.salida_programada)}
                            </strong>{' '}
                            · Llegada:{' '}
                            <strong className="text-slate-900">
                              {formatDateTimeBogota(viaje.llegada_estimada)}
                            </strong>
                          </span>
                          <div className="flex items-center gap-3">
                            <span
                              className={
                                viaje.agotado
                                  ? 'font-semibold text-rose-700'
                                  : 'font-semibold text-emerald-800'
                              }
                            >
                              {viaje.agotado ? 'Agotado' : `${viaje.sillas_libres} libres`}
                            </span>
                            <Link
                              to={`/viajes/${viaje.id}`}
                              className="rounded-lg bg-emerald-800 px-3 py-1.5 font-semibold text-white hover:bg-emerald-900"
                            >
                              Ver sillas
                            </Link>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RUTAS ACTIVAS DESDE BD REAL */}
            <div className="mt-8 border-t border-sand-200 pt-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
                  Corredores registrados en base de datos ({routes.length})
                </h3>
                <span className="text-xs text-slate-500">
                  Haz clic en una ruta para previsualizarla en 3D y Atlas
                </span>
              </div>

              {loadingCatalog ? (
                <p className="text-sm text-slate-500">Cargando rutas y terminales reales...</p>
              ) : routes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sand-300 bg-sand-50/70 p-6 text-sm text-slate-600">
                  La base de datos tiene <strong>{terminals.length}</strong> terminales creadas y{' '}
                  <strong>0 rutas activas</strong> todavía. Cuando cargues los datos semilla, los
                  corredores y salidas aparecerán aquí automáticamente.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {routes.map((r) => {
                    const selected = activeRoute?.id === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => selectRouteForSearch(r)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50/60 ring-2 ring-emerald-700/15'
                            : 'border-sand-200 bg-white hover:border-emerald-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {r.origen.ciudad} → {r.destino.ciudad}
                          </span>
                          <span className="text-xs font-bold text-emerald-800">
                            {formatCop(r.precio)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {r.distancia_km} km · {formatDurationMinutes(r.duracion_estimada_min)} ·{' '}
                          {r.total_paradas} paradas
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ATLAS TERRITORIAL 3D + MAPLIBRE / OPENFREEMAP / OSRM */}
        <section
          id="via-atlas"
          className="via-deferred-section mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
        >
          <AtlasNetworkCard
            origen={atlasOrigin}
            destino={atlasDestination}
            distanciaKm={activeRoute?.distancia_km || 0}
            duracionMin={activeRoute?.duracion_estimada_min || 0}
            trip={activeTripPreview}
          />
        </section>

        {/* SECCIÓN HISTORIA / CARRETERA ANIMADA EN CURVA */}
        <section
          id="via-story"
          className="via-deferred-section relative overflow-hidden bg-emerald-950 px-4 py-16 text-white sm:px-6 lg:px-8"
        >
          <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                Tu destino empieza aquí
              </p>
              <h2 className="font-serif text-3xl font-semibold leading-tight sm:text-4xl">
                El camino también es parte de tu viaje
              </h2>
              <p className="text-sm leading-relaxed text-emerald-100/80">
                Desde la cordillera hasta la costa, seguimos cada tramo programado con trazado vial
                OSRM, relieve andino en tiempo real y control de cupos por terminal.
              </p>
              <div className="pt-2">
                <Link
                  to="/viajes"
                  className="inline-flex items-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-sand-100"
                >
                  Explorar salidas disponibles
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-emerald-800/70 bg-emerald-900/40 p-4 shadow-2xl">
                <HeroRoadSvg className="h-auto w-full" />
              </div>
            </div>
          </div>
        </section>

        {/* CÓMO FUNCIONA */}
        <section id="via-how" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
              Cómo funciona VÍA
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
              Tres pasos claros del origen a tu silla
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Consulta terminales y salidas reales',
                desc: 'Selecciona origen, destino y fecha para verificar horarios, precio oficial COP y sillas disponibles directamente desde la operación.',
              },
              {
                step: '02',
                title: 'Inspecciona el coach 3D y las paradas',
                desc: 'Revisa el mapa de sillas en 2D y 3D, consulta el itinerario de paradas y sigue el trazado sobre mapa territorial OpenFreeMap + OSRM.',
              },
              {
                step: '03',
                title: 'Gestiona tu cuenta o la operación',
                desc: 'Inicia sesión como pasajero para gestionar tu perfil y próximas reservas, o accede al centro de operaciones según tu rol.',
              },
            ].map((item) => (
              <article
                key={item.step}
                className="rounded-3xl border border-sand-200 bg-white p-6 shadow-xs"
              >
                <span className="font-mono text-xs font-bold text-emerald-800">{item.step}</span>
                <h3 className="mt-2 font-serif text-xl font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </article>
            ))}
          </div>
        </section>

      </main>

      <footer className="border-t border-sand-200 bg-white px-4 py-8 text-xs text-slate-500 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <p>VÍA — Sistema de Transporte Intermunicipal · Terminales activas: {terminals.length}</p>
          <div className="flex items-center gap-4">
            <Link to="/viajes" className="hover:text-emerald-800">
              Viajes
            </Link>
            <Link to="/login" className="hover:text-emerald-800">
              Acceso
            </Link>
            <Link to="/registro" className="hover:text-emerald-800">
              Registro
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
