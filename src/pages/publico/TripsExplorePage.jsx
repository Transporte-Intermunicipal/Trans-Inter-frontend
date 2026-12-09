import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  listPublicDestinations,
  listPublicOrigins,
  listPublicRoutes,
  searchPublicTrips,
  searchPublicTripsAllDates,
} from '../../api/viajes';
import { AppShell } from '../../components/layout/AppShell';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { BusStudio3D } from '../../components/viajes/BusStudio3D';
import { useAuth } from '../../hooks/useAuth';
import {
  formatDateTimeBogota,
  formatDurationMinutes,
  toBogotaDayISO,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function TripsExplorePage() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const useSidebarShell = Boolean(isAuthenticated && location.state?.fromSidebar);
  const [searchParams, setSearchParams] = useSearchParams();
  const [todayIso] = useState(() => toBogotaDayISO(new Date()));

  const [origenId, setOrigenId] = useState(() => searchParams.get('origen_id') || '');
  const [destinoId, setDestinoId] = useState(() => searchParams.get('destino_id') || '');
  const [fecha, setFecha] = useState(() => searchParams.get('fecha') || todayIso);
  const [allDates, setAllDates] = useState(() => searchParams.get('todos') === '1');

  const [origins, setOrigins] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listPublicOrigins(controller.signal).catch(() => []),
      listPublicRoutes({ tamano: 50 }, controller.signal).catch(() => ({ items: [] })),
    ])
      .then(([origRes, routesRes]) => {
        if (controller.signal.aborted) return;
        const origList = Array.isArray(origRes) ? origRes : origRes?.items || [];
        const routeList = routesRes?.items || [];
        setOrigins(origList);
        setRoutes(routeList);
        if (!origenId && routeList.length > 0) {
          setOrigenId(String(routeList[0].origen.id));
          setDestinoId(String(routeList[0].destino.id));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [origenId]);

  useEffect(() => {
    if (!origenId) return undefined;
    const controller = new AbortController();
    listPublicDestinations(origenId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setDestinations(Array.isArray(res) ? res : res?.items || []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setDestinations([]);
      });
    return () => controller.abort();
  }, [origenId]);

  useEffect(() => {
    if (!origenId || !destinoId || (!allDates && !fecha)) return undefined;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setSearching(true);
      setErrorMsg('');
    });
    const req = allDates
      ? searchPublicTripsAllDates(
          { origen_id: Number(origenId), destino_id: Number(destinoId), startDate: todayIso, days: 15 },
          controller.signal
        )
      : searchPublicTrips(
          { origen_id: Number(origenId), destino_id: Number(destinoId), fecha, tamano: 30 },
          controller.signal
        );
    req
      .then((res) => {
        if (controller.signal.aborted) return;
        const list = res?.items || [];
        setTrips(list);
        if (list.length > 0) setSelectedTripId(list[0].id);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setTrips([]);
          setErrorMsg(err?.message || 'Error al consultar viajes.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });
    return () => controller.abort();
  }, [origenId, destinoId, fecha, allDates, todayIso]);

  function applyFilters(e) {
    e.preventDefault();
    const next = {};
    if (origenId) next.origen_id = origenId;
    if (destinoId) next.destino_id = destinoId;
    if (allDates) next.todos = '1';
    else if (fecha) next.fecha = fecha;
    setSearchParams(next, { replace: true, state: location.state });
  }

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || trips[0] || null,
    [trips, selectedTripId]
  );

  const matchingRoute = useMemo(
    () =>
      routes.find(
        (r) => String(r.origen?.id) === String(origenId) && String(r.destino?.id) === String(destinoId)
      ) ||
      routes[0] ||
      null,
    [routes, origenId, destinoId]
  );

  const previewTripObj = selectedTrip
    ? {
        id: selectedTrip.id,
        origen: selectedTrip.origen?.ciudad || 'Origen',
        destino: selectedTrip.destino?.ciudad || 'Destino',
        modelo: selectedTrip.bus_modelo,
        capacidad: selectedTrip.capacidad,
        libres: selectedTrip.sillas_libres,
        duracion: formatDurationMinutes(selectedTrip.duracion_estimada_min),
        distancia: matchingRoute ? `${matchingRoute.distancia_km} km` : '',
      }
    : matchingRoute
      ? {
          id: matchingRoute.id,
          origen: matchingRoute.origen.ciudad,
          destino: matchingRoute.destino.ciudad,
          modelo: 'Coach VÍA Intermunicipal',
          capacidad: 40,
          duracion: formatDurationMinutes(matchingRoute.duracion_estimada_min),
          distancia: `${matchingRoute.distancia_km} km`,
        }
      : null;

  const exploreContent = (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
            Horarios y disponibilidad
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
            Explorar viajes disponibles
          </h1>
        </div>
        {!useSidebarShell ? (
          <Link to="/" className="text-sm font-semibold text-emerald-800 hover:text-emerald-900">
            ← Volver al inicio
          </Link>
        ) : null}
      </div>

        {/* BARRA DE FILTROS */}
        <form
          onSubmit={applyFilters}
          className="grid gap-4 rounded-2xl border border-sand-200 bg-white p-4 shadow-xs md:grid-cols-4"
        >
          <div>
            <label htmlFor="exp-origen" className="block text-xs font-semibold text-slate-700">
              Origen
            </label>
            <select
              id="exp-origen"
              value={origenId}
              onChange={(e) => {
                setOrigenId(e.target.value);
                setDestinoId('');
              }}
              disabled={loading || origins.length === 0}
              className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {origins.length === 0 ? (
                <option value="">Sin orígenes disponibles</option>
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
            <label htmlFor="exp-destino" className="block text-xs font-semibold text-slate-700">
              Destino
            </label>
            <select
              id="exp-destino"
              value={destinoId}
              onChange={(e) => setDestinoId(e.target.value)}
              disabled={!origenId || destinations.length === 0}
              className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {destinations.length === 0 ? (
                <option value="">Selecciona un origen</option>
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
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="exp-fecha" className="block text-xs font-semibold text-slate-700">
                Fecha
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-800">
                <input
                  type="checkbox"
                  checked={allDates}
                  onChange={(e) => setAllDates(e.target.checked)}
                />
                <span>Todas las fechas</span>
              </label>
            </div>
            <input
              id="exp-fecha"
              type="date"
              value={fecha}
              min={todayIso}
              disabled={allDates}
              onChange={(e) => setFecha(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-sand-100 disabled:text-slate-400"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={searching || !origenId || !destinoId}
              className="w-full rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {searching ? 'Actualizando...' : 'Actualizar búsqueda'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <section className="flex flex-1 flex-col rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
                  Salidas encontradas ({trips.length})
                </h2>
              </div>

              {searching ? (
                <div className="flex flex-1 items-center rounded-xl border border-sand-200 bg-sand-50/60 p-5 text-sm text-slate-500">
                  Consultando viajes programados...
                </div>
              ) : trips.length === 0 ? (
                <div className="flex flex-1 items-center rounded-xl border border-dashed border-sand-300 bg-sand-50/40 p-5 text-sm text-slate-600">
                  {routes.length === 0
                    ? 'Todavía no hay rutas ni salidas programadas en la base de datos.'
                    : 'No hay viajes programados para este origen, destino y fecha.'}
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Lista de salidas encontradas"
                  className="max-h-[360px] flex-1 space-y-3 overflow-y-auto pr-1.5 [overscroll-behavior:contain] [scrollbar-gutter:stable] lg:h-0 lg:max-h-none lg:min-h-[220px]"
                >
                  {trips.map((v, idx) => {
                    const active = selectedTrip?.id === v.id;
                    return (
                      <article
                        key={v.id}
                        className={`rounded-2xl border p-4 transition ${
                          idx >= 4 ? 'via-deferred-card ' : ''
                        }${
                          active
                            ? 'border-emerald-700 bg-emerald-50/40 ring-2 ring-emerald-700/15'
                            : 'border-sand-200 bg-white hover:border-emerald-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedTripId(v.id)}
                            className="text-left"
                          >
                            <p className="text-xs font-semibold text-emerald-800">
                              {v.bus_modelo} · {v.capacidad} sillas
                            </p>
                            <h3 className="mt-0.5 font-serif text-lg font-semibold text-slate-900">
                              {v.origen.ciudad} → {v.destino.ciudad}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              Salida: {formatDateTimeBogota(v.salida_programada)}
                            </p>
                          </button>
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-900">{formatCop(v.precio)}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {v.agotado ? 'Agotado' : `${v.sillas_libres} libres`}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-sand-100 pt-3">
                          <span className="text-xs text-slate-500">
                            Duración estimada: {formatDurationMinutes(v.duracion_estimada_min)}
                          </span>
                          <Link
                            viewTransition
                            to={`/viajes/${v.id}`}
                            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                          >
                            Ver mapa de sillas →
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="shrink-0">
              <BusStudio3D trip={previewTripObj} compact hideSideCopy />
            </div>
          </div>

          <div className="lg:col-span-7">
            <AtlasNetworkCard
              origen={previewTripObj?.origen || ''}
              destino={previewTripObj?.destino || ''}
              distanciaKm={matchingRoute?.distancia_km || 0}
              duracionMin={
                selectedTrip?.duracion_estimada_min || matchingRoute?.duracion_estimada_min || 0
              }
              trip={previewTripObj}
              className="h-full"
            />
          </div>
        </div>
    </div>
  );

  if (useSidebarShell) {
    return <AppShell sectionTitle="Explorar viajes">{exploreContent}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-sand-50 text-slate-900">
      <PublicNavbar currentPath="/viajes" dark />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{exploreContent}</main>
    </div>
  );
}
