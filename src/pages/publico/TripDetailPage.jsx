import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { createReserva, getActiveReserva } from '../../api/reservas';
import { getPublicSeatMap, getPublicTripDetail } from '../../api/viajes';
import { FormAlert } from '../../components/common/FormAlert';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { AtlasNetworkCard } from '../../components/viajes/AtlasNetworkCard';
import { BusStudio3D } from '../../components/viajes/BusStudio3D';
import { useAuth } from '../../hooks/useAuth';
import { formatDateTimeBogota, formatDurationMinutes } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

const MAX_PASAJEROS_COMPRA = 5;
const TIPOS_DOC_PASAJERO = [
  { value: 'CC', label: 'CC — Cédula' },
  { value: 'TI', label: 'TI — Tarjeta de Identidad' },
  { value: 'CE', label: 'CE — Extranjería' },
  { value: 'PAS', label: 'PAS — Pasaporte' },
  { value: 'RC', label: 'RC — Registro Civil' },
];

export function TripDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [trip, setTrip] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [passengerForms, setPassengerForms] = useState({});
  const [activeReserva, setActiveReserva] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reserveError, setReserveError] = useState('');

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

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const controller = new AbortController();
    getActiveReserva(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setActiveReserva(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setActiveReserva(null);
      });
    return () => controller.abort();
  }, [isAuthenticated]);

  const seats = useMemo(() => seatMap?.sillas || [], [seatMap]);
  const selectedList = useMemo(
    () => seats.filter((s) => selectedIds.has(s.id)),
    [seats, selectedIds]
  );

  function toggleSeat(seat) {
    if (!seat || seat.estado !== 'disponible') return;
    setReserveError('');
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(seat.id)) {
        next.delete(seat.id);
      } else {
        if (next.size >= MAX_PASAJEROS_COMPRA) {
          setReserveError(
            `Solo puedes seleccionar hasta ${MAX_PASAJEROS_COMPRA} sillas por compra.`
          );
          return prev;
        }
        next.add(seat.id);
      }
      return next;
    });
  }

  function updatePassenger(seatId, field, value) {
    setReserveError('');
    setPassengerForms((prev) => ({
      ...prev,
      [seatId]: {
        pasajero_nombre: prev[seatId]?.pasajero_nombre ?? '',
        pasajero_tipo_documento: prev[seatId]?.pasajero_tipo_documento ?? 'CC',
        pasajero_numero_documento: prev[seatId]?.pasajero_numero_documento ?? '',
        [field]: value,
      },
    }));
  }

  function fillWithMyData(seatId) {
    if (!user) return;
    setReserveError('');
    setPassengerForms((prev) => ({
      ...prev,
      [seatId]: {
        pasajero_nombre: user.nombre || '',
        pasajero_tipo_documento: user.tipo_documento || 'CC',
        pasajero_numero_documento: user.numero_documento || '',
      },
    }));
  }

  async function handleCreateReserva(e) {
    e.preventDefault();
    setReserveError('');
    if (!trip || selectedList.length === 0) return;

    const pasajeros = [];
    const seenDocs = new Set();

    for (const s of selectedList) {
      const data = passengerForms[s.id] || {};
      const nombre = String(data.pasajero_nombre || '').trim();
      const tipo = String(data.pasajero_tipo_documento || 'CC').trim().toUpperCase();
      const doc = String(data.pasajero_numero_documento || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '');

      if (nombre.length < 2) {
        setReserveError(`Ingresa el nombre completo del pasajero para la silla #${s.numero}.`);
        return;
      }
      if (doc.length < 3 || doc.length > 20) {
        setReserveError(
          `El documento de la silla #${s.numero} debe tener entre 3 y 20 caracteres.`
        );
        return;
      }
      const docKey = `${tipo}:${doc}`;
      if (seenDocs.has(docKey)) {
        setReserveError(
          `No puedes repetir el documento ${tipo} ${doc} en dos sillas del mismo viaje.`
        );
        return;
      }
      seenDocs.add(docKey);
      pasajeros.push({
        silla_viaje_id: s.id,
        pasajero_nombre: nombre,
        pasajero_tipo_documento: tipo,
        pasajero_numero_documento: doc,
      });
    }

    setSubmitting(true);
    try {
      const reserva = await createReserva({ viaje_id: trip.id, pasajeros });
      navigate(`/reservas/${reserva.id}`, { replace: false });
    } catch (err) {
      setReserveError(err?.detail || 'No pudimos completar la reserva en este momento.');
    } finally {
      setSubmitting(false);
    }
  }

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
      <PublicNavbar currentPath="/viajes" dark />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/viajes" className="text-sm font-semibold text-emerald-800 hover:text-emerald-900">
            ← Volver a viajes
          </Link>
          {activeReserva ? (
            <Link
              to="/reservas/activa"
              className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Tienes una reserva activa (#{activeReserva.id}) · Ir a pagar →
            </Link>
          ) : null}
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
                  <dd
                    className={`font-semibold ${
                      trip.venta_abierta ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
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
                    Selecciona hasta {MAX_PASAJEROS_COMPRA} sillas en la cuadrícula o haciendo clic
                    sobre la cabina 3D.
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
                          disabled={!isAvailable || !trip.venta_abierta}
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
                    {selectedList.length > 0 ? (
                      <p className="mt-1 text-slate-600">
                        Números: {selectedList.map((s) => `#${s.numero}`).join(', ')}
                      </p>
                    ) : (
                      <p className="mt-1 text-slate-500">
                        Elige al menos una silla disponible para registrar los datos del pasajero.
                      </p>
                    )}
                  </div>

                  {reserveError ? (
                    <div className="mt-4">
                      <FormAlert variant="error">{reserveError}</FormAlert>
                    </div>
                  ) : null}

                  {selectedList.length > 0 && trip.venta_abierta ? (
                    !isAuthenticated ? (
                      <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
                        <p className="font-semibold">Inicia sesión para apartar tus sillas</p>
                        <p className="mt-1 text-emerald-800">
                          Las sillas se reservan temporalmente por 10 minutos mientras completas el pago.
                        </p>
                        <div className="mt-3 flex gap-2">
                          <Link
                            to="/login"
                            state={{ from: location }}
                            className="inline-flex items-center rounded-xl bg-emerald-800 px-4 py-2 font-semibold text-white hover:bg-emerald-900"
                          >
                            Iniciar sesión y reservar
                          </Link>
                          <Link
                            to="/registro"
                            className="inline-flex items-center rounded-xl border border-emerald-700/30 bg-white px-3 py-2 font-semibold text-emerald-900 hover:bg-emerald-100"
                          >
                            Crear cuenta
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleCreateReserva} className="mt-5 space-y-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          Datos de los pasajeros
                        </h3>
                        {selectedList.map((s, idx) => {
                          const p = passengerForms[s.id] || {};
                          return (
                            <fieldset
                              key={s.id}
                              className="space-y-2.5 rounded-2xl border border-sand-200 bg-sand-50/50 p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <legend className="text-xs font-bold text-emerald-900">
                                  Silla #{s.numero} · Pasajero {idx + 1}
                                </legend>
                                {idx === 0 && user ? (
                                  <button
                                    type="button"
                                    onClick={() => fillWithMyData(s.id)}
                                    className="text-[11px] font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-900"
                                  >
                                    Usar mis datos
                                  </button>
                                ) : null}
                              </div>

                              <div>
                                <label
                                  htmlFor={`pax-nombre-${s.id}`}
                                  className="block text-[11px] font-semibold text-slate-600"
                                >
                                  Nombre completo
                                </label>
                                <input
                                  id={`pax-nombre-${s.id}`}
                                  type="text"
                                  required
                                  minLength={2}
                                  maxLength={150}
                                  autoComplete={idx === 0 ? 'name' : 'off'}
                                  value={p.pasajero_nombre || ''}
                                  onChange={(e) =>
                                    updatePassenger(s.id, 'pasajero_nombre', e.target.value)
                                  }
                                  placeholder="Ej. Laura Camila Gómez"
                                  className="via-input-compact mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs text-slate-900"
                                />
                              </div>

                              <div className="grid grid-cols-5 gap-2">
                                <div className="col-span-2">
                                  <label
                                    htmlFor={`pax-tipo-${s.id}`}
                                    className="block text-[11px] font-semibold text-slate-600"
                                  >
                                    Tipo doc.
                                  </label>
                                  <select
                                    id={`pax-tipo-${s.id}`}
                                    value={p.pasajero_tipo_documento || 'CC'}
                                    onChange={(e) =>
                                      updatePassenger(
                                        s.id,
                                        'pasajero_tipo_documento',
                                        e.target.value
                                      )
                                    }
                                    className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-2 py-2 text-xs text-slate-900"
                                  >
                                    {TIPOS_DOC_PASAJERO.map((td) => (
                                      <option key={td.value} value={td.value}>
                                        {td.value}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="col-span-3">
                                  <label
                                    htmlFor={`pax-doc-${s.id}`}
                                    className="block text-[11px] font-semibold text-slate-600"
                                  >
                                    Número de documento
                                  </label>
                                  <input
                                    id={`pax-doc-${s.id}`}
                                    type="text"
                                    required
                                    minLength={3}
                                    maxLength={20}
                                    autoComplete="off"
                                    value={p.pasajero_numero_documento || ''}
                                    onChange={(e) =>
                                      updatePassenger(
                                        s.id,
                                        'pasajero_numero_documento',
                                        e.target.value
                                      )
                                    }
                                    placeholder="Ej. 1020780101"
                                    className="via-input-compact mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs text-slate-900"
                                  />
                                </div>
                              </div>
                            </fieldset>
                          );
                        })}

                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:opacity-60"
                        >
                          {submitting
                            ? 'Creando reserva temporal…'
                            : `Reservar (${formatCop(selectedList.length * trip.precio)}) y continuar al pago`}
                        </button>
                      </form>
                    )
                  ) : null}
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
