import { useEffect, useMemo, useState } from 'react';
import { listAdminBuses, listAdminTerminals } from '../../api/admin';
import { listAdminTrips, listOperationTrips, listPublicTerminals } from '../../api/viajes';
import { AppShell } from '../../components/layout/AppShell';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { useAuthStore } from '../../store/authStore';
import { computeTripProgress } from '../../utils/colombiaGeo';
import { formatTimeBogota } from '../../utils/fechasBogota';

export function FleetRadarPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.rol === 'administrador';

  const [trips, setTrips] = useState([]);
  const [buses, setBuses] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const loaders = isAdmin
      ? [
          listAdminTrips({ tamano: 50 }, controller.signal),
          listAdminBuses({ tamano: 50 }, controller.signal),
          listAdminTerminals({ tamano: 50 }, controller.signal),
        ]
      : [
          listOperationTrips({ tamano: 50 }, controller.signal),
          Promise.resolve({ items: [] }),
          listPublicTerminals({ tamano: 50 }, controller.signal),
        ];

    Promise.all(loaders)
      .then(([tripsRes, busesRes, termRes]) => {
        if (controller.signal.aborted) return;
        const tripList = tripsRes?.items || [];
        setTrips(tripList);
        setBuses(busesRes?.items || []);
        setTerminals(termRes?.items || []);
        if (tripList.length > 0) setSelectedTripId(tripList[0].id);
        setErrorMsg('');
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.message || 'Error al cargar el radar de flota.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isAdmin]);

  const fleetMarkers = useMemo(
    () =>
      trips.map((v) => ({
        id: v.id,
        origen: v.ruta?.origen?.ciudad || 'Bogotá',
        destino: v.ruta?.destino?.ciudad || 'Medellín',
        progreso: computeTripProgress(v.salida_programada, v.llegada_estimada, v.estado),
        estado: v.estado,
        placa: v.bus?.placa || 'SIN-PLACA',
        modelo: v.bus?.modelo || 'Coach',
        etiqueta: `${v.bus?.placa || `Viaje #${v.id}`} (${v.ruta?.origen?.ciudad || ''} → ${v.ruta?.destino?.ciudad || ''})`,
      })),
    [trips]
  );

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || trips[0] || null,
    [trips, selectedTripId]
  );

  const inRouteCount = trips.filter((t) => t.estado === 'en_curso').length;
  const scheduledCount = trips.filter((t) => t.estado === 'programado').length;
  const activeBusCount = buses.filter((b) => b.estado === 'activo').length;
  const operatingBusCount = useMemo(() => {
    const uniqueBuses = new Set();
    for (const trip of trips) {
      if (trip.bus?.id) uniqueBuses.add(trip.bus.id);
      else if (trip.bus?.placa) uniqueBuses.add(trip.bus.placa);
    }
    return uniqueBuses.size;
  }, [trips]);

  const fallbackOrigin = selectedTrip?.ruta?.origen?.ciudad || terminals[0]?.ciudad || 'Bogotá';
  const fallbackDest = selectedTrip?.ruta?.destino?.ciudad || terminals[1]?.ciudad || 'Medellín';

  return (
    <AppShell
      title="Radar de flota"
      subtitle="Seguimiento geográfico de despachos con Terrain 3D, MapLibre/OpenFreeMap y rutas OSRM."
    >
      <div className="space-y-6">
        {errorMsg && (
          <div role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              En carretera
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-emerald-900">
              {loading ? '—' : inRouteCount}
            </p>
          </article>
          <article className="rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Programados
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
              {loading ? '—' : scheduledCount}
            </p>
          </article>
          <article className="rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {isAdmin ? 'Buses activos' : 'Buses en operación'}
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
              {loading ? '—' : isAdmin ? activeBusCount : operatingBusCount}
            </p>
          </article>
          <article className="rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Terminales en red
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
              {loading ? '—' : terminals.length}
            </p>
          </article>
        </div>

        <AtlasNetworkCard
          origen={fallbackOrigin}
          destino={fallbackDest}
          distanciaKm={0}
          duracionMin={selectedTrip?.ruta?.duracion_estimada_min || 0}
          trip={
            selectedTrip
              ? {
                  id: selectedTrip.id,
                  origen: selectedTrip.ruta?.origen?.ciudad,
                  destino: selectedTrip.ruta?.destino?.ciudad,
                  modelo: selectedTrip.bus?.modelo,
                  capacidad: selectedTrip.capacidad,
                }
              : null
          }
          fleet={fleetMarkers}
        />

        <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
          <h2 className="font-serif text-xl font-semibold text-slate-900">
            Despacho en vivo ({trips.length})
          </h2>
          {loading ? (
            <p className="mt-3 text-sm text-slate-500">Consultando vehículos y salidas...</p>
          ) : trips.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No hay vehículos en despacho todavía. El mapa superior refleja las{' '}
              {terminals.length} terminales registradas en base de datos.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {trips.map((v) => {
                const active = selectedTrip?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedTripId(v.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-emerald-700 bg-emerald-50/60 ring-2 ring-emerald-700/15'
                        : 'border-sand-200 bg-white hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-emerald-900">
                        {v.bus?.placa}
                      </span>
                      <span className="rounded-full bg-sand-100 px-2 py-0.5 font-semibold text-slate-700">
                        {v.estado}
                      </span>
                    </div>
                    <p className="mt-1.5 font-serif text-base font-semibold text-slate-900">
                      {v.ruta?.origen?.ciudad} → {v.ruta?.destino?.ciudad}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Salida {formatTimeBogota(v.salida_programada)} · Conductor:{' '}
                      {v.conductor?.nombre}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
