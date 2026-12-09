import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  listPublicDestinations,
  listPublicOrigins,
  listPublicRoutes,
  searchPublicTrips,
} from '../../api/viajes';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { BusStudio3D } from '../../components/viajes/BusStudio3D';
import {
  formatDateTimeBogota,
  formatDurationMinutes,
  toBogotaDayISO,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function TripsExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [todayIso] = useState(() => toBogotaDayISO(new Date()));

  const [origenId, setOrigenId] = useState(() => searchParams.get('origen_id') || '');
  const [destinoId, setDestinoId] = useState(() => searchParams.get('destino_id') || '');
  const [fecha, setFecha] = useState(() => searchParams.get('fecha') || todayIso);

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
    if (!origenId || !destinoId || !fecha) return undefined;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setSearching(true);
      setErrorMsg('');
    });
    searchPublicTrips(
      { origen_id: Number(origenId), destino_id: Number(destinoId), fecha, tamano: 30 },
      controller.signal
    )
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
  }, [origenId, destinoId, fecha]);

  function applyFilters(e) {
    e.preventDefault();
    const next = {};
    if (origenId) next.origen_id = origenId;
    if (destinoId) next.destino_id = destinoId;
    if (fecha) next.fecha = fecha;
    setSearchParams(next, { replace: true });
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

  return (
    <div className="min-h-screen bg-sand-50 text-slate-900">
      <PublicNavbar currentPath="/viajes" dark={false} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
              Horarios y disponibilidad
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
              Explorar viajes disponibles
            </h1>
          </div>
          <Link to="/" className="text-sm font-semibold text-emerald-800 hover:text-emerald-900">
            ← Volver al inicio
          </Link>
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
            <label htmlFor="exp-fecha" className="block text-xs font-semibold text-slate-700">
              Fecha
            </label>
            <input
              id="exp-fecha"
              type="date"
              value={fecha}
              min={todayIso}
              onChange={(e) => setFecha(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-slate-900"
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

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
              Salidas encontradas ({trips.length})
            </h2>

            {searching ? (
              <div className="rounded-2xl border border-sand-200 bg-white p-6 text-sm text-slate-500">
                Consultando viajes programados...
              </div>
            ) : trips.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-sand-300 bg-white p-6 text-sm text-slate-600">
                {routes.length === 0
                  ? 'Todavía no hay rutas ni salidas programadas en la base de datos.'
                  : 'No hay viajes programados para este origen, destino y fecha.'}
              </div>
            ) : (
              <div className="space-y-3">
                {trips.map((v) => {
                  const active = selectedTrip?.id === v.id;
                  return (
                    <article
                      key={v.id}
                      className={`rounded-2xl border p-4 transition ${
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
          </div>

          <div className="space-y-6 lg:col-span-7">
            <BusStudio3D trip={previewTripObj} compact />
            <AtlasNetworkCard
              origen={previewTripObj?.origen || ''}
              destino={previewTripObj?.destino || ''}
              distanciaKm={matchingRoute?.distancia_km || 0}
              duracionMin={
                selectedTrip?.duracion_estimada_min || matchingRoute?.duracion_estimada_min || 0
              }
              trip={previewTripObj}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
