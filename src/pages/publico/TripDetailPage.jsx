import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicSeatMap, getPublicTripDetail } from '../../api/viajes';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { BusStudio3D } from '../../components/viajes/BusStudio3D';
import { formatDateTimeBogota, formatDurationMinutes } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function TripDetailPage() {
  const { id } = useParams();
  const [trip, setTrip] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getPublicTripDetail(id, controller.signal),
      getPublicSeatMap(id, controller.signal),
    ])
      .then(([tripData, seatsData]) => {
        if (controller.signal.aborted) return;
        setTrip(tripData);
        setSeatMap(seatsData);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.message || 'No pudimos cargar el detalle de este viaje.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id]);

  function toggleSeat(seat) {
    if (!seat || seat.estado !== 'disponible') return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(seat.id)) next.delete(seat.id);
      else next.add(seat.id);
      return next;
    });
  }

  const seats = useMemo(() => seatMap?.sillas || [], [seatMap]);
  const selectedList = useMemo(
    () => seats.filter((s) => selectedIds.has(s.id)),
    [seats, selectedIds]
  );

  const busStudioTrip = useMemo(() => {
    if (!trip) return null;
    return {
      id: trip.id,
      origen: trip.origen?.ciudad || 'Origen',
      destino: trip.destino?.ciudad || 'Destino',
      modelo: trip.bus_modelo,
      capacidad: trip.capacidad,
      libres: trip.sillas_libres,
      duracion: formatDurationMinutes(trip.duracion_estimada_min),
    };
  }, [trip]);

  return (
    <div className="min-h-screen bg-sand-50 text-slate-900">
      <PublicNavbar currentPath="/viajes" dark={false} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link to="/viajes" className="text-sm font-semibold text-emerald-800 hover:text-emerald-900">
            ← Volver a viajes
          </Link>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-sand-200 bg-white p-8 text-sm text-slate-500">
            Cargando ficha del viaje y mapa de sillas...
          </div>
        ) : errorMsg || !trip ? (
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-sm text-rose-800">
            {errorMsg || 'Viaje no encontrado.'}
          </div>
        ) : (
          <>
            <section className="rounded-3xl border border-sand-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                    Viaje #{trip.id} · {trip.bus_modelo}
                  </p>
                  <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
                    {trip.origen.ciudad} → {trip.destino.ciudad}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {trip.origen.nombre} → {trip.destino.nombre}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-slate-500">Tarifa por silla</p>
                  <p className="font-serif text-3xl font-semibold text-emerald-900">
                    {formatCop(trip.precio)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {trip.sillas_libres} de {trip.capacidad} sillas disponibles
                  </p>
                </div>
              </div>

              <dl className="mt-5 grid gap-4 border-t border-sand-100 pt-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-slate-500">Salida programada</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatDateTimeBogota(trip.salida_programada)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Llegada estimada</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatDateTimeBogota(trip.llegada_estimada)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Duración estimada</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatDurationMinutes(trip.duracion_estimada_min)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Estado de venta</dt>
                  <dd className="font-semibold text-emerald-800">
                    {trip.venta_abierta ? 'Venta abierta' : 'Venta cerrada'}
                  </dd>
                </div>
              </dl>
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <section className="rounded-3xl border border-sand-200 bg-white p-5 shadow-xs">
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Mapa de sillas en cabina
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Selecciona tus sillas en la cuadrícula o directamente haciendo clic sobre la
                    cabina 3D.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded border border-emerald-700 bg-white" /> Libre
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-emerald-700" /> Seleccionada
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-amber-300" /> Reservada
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-slate-300" /> Ocupada
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-4 gap-2">
                    {seats.map((s) => {
                      const isSelected = selectedIds.has(s.id);
                      const isAvailable = s.estado === 'disponible';
                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => toggleSeat(s)}
                          className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                            isSelected
                              ? 'border-emerald-800 bg-emerald-800 text-white'
                              : isAvailable
                                ? 'border-emerald-700/40 bg-white text-slate-800 hover:border-emerald-700 hover:bg-emerald-50'
                                : s.estado === 'reservada'
                                  ? 'cursor-not-allowed border-amber-300 bg-amber-100 text-amber-900'
                                  : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                          }`}
                        >
                          <div>#{s.numero}</div>
                          <div className="text-[10px] font-normal opacity-80">{s.tipo}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 rounded-2xl bg-sand-50 p-4 text-xs text-slate-700">
                    <div className="flex items-center justify-between font-semibold">
                      <span>Sillas preseleccionadas ({selectedList.length})</span>
                      <span>{formatCop(selectedList.length * trip.precio)}</span>
                    </div>
                    {selectedList.length > 0 && (
                      <p className="mt-1 text-slate-600">
                        Números: {selectedList.map((s) => `#${s.numero}`).join(', ')}
                      </p>
                    )}
                    <p className="mt-2 text-slate-500">
                      El módulo de creación de reservas y pago en línea se habilitará en el
                      siguiente sprint de tiquetes.
                    </p>
                  </div>
                </section>
              </div>

              <div className="space-y-6 lg:col-span-7">
                <BusStudio3D
                  trip={busStudioTrip}
                  seats={seats}
                  selectedIds={selectedIds}
                  onSelectSeat={toggleSeat}
                  compact
                />
                <AtlasNetworkCard
                  origen={trip.origen.ciudad}
                  destino={trip.destino.ciudad}
                  duracionMin={trip.duracion_estimada_min}
                  trip={busStudioTrip}
                  paradas={trip.paradas || []}
                />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
