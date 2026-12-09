import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAdminOccupancy,
  getAdminSalesByRoute,
  getAdminSummary,
  listDocumentAlerts,
  listTripsAtRisk,
} from '../../api/admin';
import {
  finishOperationTrip,
  listAdminTrips,
  listOperationTrips,
  listTripBoardingManifest,
  startOperationTrip,
} from '../../api/viajes';
import { FormAlert } from '../../components/common/FormAlert';
import { TripManagementPanel } from '../../components/gestion/TripManagementPanel';
import { AppShell } from '../../components/layout/AppShell';
import { useAuthStore } from '../../store/authStore';
import {
  addDaysBogotaISO,
  formatDateTimeBogota,
  toBogotaDayISO,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function PanelDashboardPage({ adminOnly = false }) {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.rol === 'administrador' || adminOnly;

  const [todayIso] = useState(() => toBogotaDayISO(new Date()));
  const [defaultFromIso] = useState(() => addDaysBogotaISO(todayIso, -30));

  const [fechaDesde, setFechaDesde] = useState(defaultFromIso);
  const [fechaHasta, setFechaHasta] = useState(todayIso);
  const [appliedRange, setAppliedRange] = useState({ desde: defaultFromIso, hasta: todayIso });

  const [summary, setSummary] = useState(null);
  const [occupancy, setOccupancy] = useState(null);
  const [salesByRoute, setSalesByRoute] = useState(null);
  const [trips, setTrips] = useState([]);
  const [tripsTotal, setTripsTotal] = useState(0);
  const [tripPage, setTripPage] = useState(1);
  const [tripEstado, setTripEstado] = useState('');
  const [tripFilterRange, setTripFilterRange] = useState(false);
  const [docAlerts, setDocAlerts] = useState([]);
  const [riskTrips, setRiskTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyTripId, setBusyTripId] = useState(null);
  const [showCreateTrip, setShowCreateTrip] = useState(false);
  const [managedTrip, setManagedTrip] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [manifestState, setManifestState] = useState({
    syncKey: null,
    items: [],
    total: 0,
    error: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const TRIP_PAGE_SIZE = 15;

  const reloadPanelData = useCallback(
    async (signal) => {
      if (isAdmin) {
        try {
          const [sumRes, occRes, salesRes, tripsRes, docsRes, riskRes] = await Promise.all([
            getAdminSummary(
              { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta },
              signal
            ),
            getAdminOccupancy(
              { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta, tamano: 20 },
              signal
            ),
            getAdminSalesByRoute(
              { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta, tamano: 20 },
              signal
            ),
            listAdminTrips(
              {
                pagina: tripPage,
                tamano: TRIP_PAGE_SIZE,
                estado: tripEstado || undefined,
                fecha_desde: tripFilterRange ? appliedRange.desde : undefined,
                fecha_hasta: tripFilterRange ? appliedRange.hasta : undefined,
              },
              signal
            ),
            listDocumentAlerts({ tamano: 10 }, signal),
            listTripsAtRisk(signal),
          ]);
          if (signal?.aborted) return;
          setSummary(sumRes);
          setOccupancy(occRes);
          setSalesByRoute(salesRes);
          setTrips(tripsRes?.items || []);
          setTripsTotal(tripsRes?.total ?? (tripsRes?.items?.length || 0));
          setDocAlerts(docsRes?.items || []);
          setRiskTrips(Array.isArray(riskRes) ? riskRes : riskRes?.items || []);
          setErrorMsg('');
        } catch (err) {
          if (!signal?.aborted && err?.name !== 'AbortError') {
            setErrorMsg(err?.message || 'No pudimos cargar las métricas administrativas.');
          }
        } finally {
          if (!signal?.aborted) setLoading(false);
        }
      } else {
        try {
          const res = await listOperationTrips(
            { pagina: tripPage, tamano: TRIP_PAGE_SIZE, estado: tripEstado || undefined },
            signal
          );
          if (signal?.aborted) return;
          setTrips(res?.items || []);
          setTripsTotal(res?.total ?? (res?.items?.length || 0));
          setErrorMsg('');
        } catch (err) {
          if (!signal?.aborted && err?.name !== 'AbortError') {
            setErrorMsg(err?.message || 'No pudimos cargar los viajes operativos.');
          }
        } finally {
          if (!signal?.aborted) setLoading(false);
        }
      }
    },
    [isAdmin, appliedRange, tripPage, tripEstado, tripFilterRange]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) reloadPanelData(controller.signal);
    });
    return () => controller.abort();
  }, [reloadPanelData]);

  async function handleQuickTripAction(viaje, type) {
    setBusyTripId(viaje.id);
    setErrorMsg('');
    setActionSuccess('');
    try {
      if (type === 'iniciar') {
        await startOperationTrip(viaje.id);
        setActionSuccess(`Viaje #${viaje.id} iniciado (en curso).`);
      } else {
        await finishOperationTrip(viaje.id);
        setActionSuccess(`Viaje #${viaje.id} finalizado correctamente.`);
      }
      await reloadPanelData();
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible actualizar el estado del viaje.');
    } finally {
      setBusyTripId(null);
    }
  }

  function handleRangeSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setAppliedRange({ desde: fechaDesde, hasta: fechaHasta });
  }

  const kpis = summary?.kpis;
  const alertas = summary?.alertas_pendientes;
  const enCursoCount = trips.filter((t) => t.estado === 'en_curso').length;
  const programadoCount = trips.filter((t) => t.estado === 'programado').length;

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || null,
    [trips, selectedTripId]
  );
  const selectedTripSyncKey = selectedTrip
    ? `${selectedTrip.id}:${selectedTrip.estado}:${selectedTrip.sillas_libres}`
    : null;
  const hasSidePanel = isAdmin || Boolean(selectedTrip);

  useEffect(() => {
    if (!selectedTripSyncKey || !selectedTrip?.id) return undefined;

    const controller = new AbortController();
    listTripBoardingManifest(selectedTrip.id, { tamano: 100 }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setManifestState({
          syncKey: selectedTripSyncKey,
          items: res?.items || [],
          total: res?.total ?? (res?.items?.length || 0),
          error: '',
        });
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setManifestState({
            syncKey: selectedTripSyncKey,
            items: [],
            total: 0,
            error: err?.detail || 'No pudimos consultar el manifiesto del viaje.',
          });
        }
      });

    return () => controller.abort();
  }, [selectedTripSyncKey, selectedTrip?.id]);

  const loadingManifest = Boolean(
    selectedTripSyncKey && manifestState.syncKey !== selectedTripSyncKey
  );
  const manifestItems = useMemo(
    () => (manifestState.syncKey === selectedTripSyncKey ? manifestState.items : []),
    [manifestState, selectedTripSyncKey]
  );
  const manifestTotal = manifestState.syncKey === selectedTripSyncKey ? manifestState.total : 0;
  const manifestError = manifestState.syncKey === selectedTripSyncKey ? manifestState.error : '';

  function toggleSelectTrip(viajeId) {
    setSelectedTripId((prev) => (prev === viajeId ? null : viajeId));
  }

  const boardedCount = useMemo(
    () => manifestItems.filter((item) => item.estado === 'abordado').length,
    [manifestItems]
  );
  const pendingBoardCount = useMemo(
    () => manifestItems.filter((item) => item.estado === 'emitido').length,
    [manifestItems]
  );

  return (
    <AppShell
      title={isAdmin ? 'Centro de operaciones y métricas' : 'Panel operativo'}
      subtitle="Monitoreo en tiempo real conectado a los reportes y viajes de Trans-Inter-backend."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/panel/abordaje"
              className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900"
            >
              Abordaje y despacho
            </Link>
            <Link
              to="/panel/radar"
              className="rounded-xl border border-sand-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-sand-50"
            >
              Radar de flota
            </Link>
            {isAdmin && (
              <>
                <Link
                  to="/panel/flota"
                  className="rounded-xl border border-sand-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-sand-50"
                >
                  Catálogo flota y rutas
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setManagedTrip(null);
                    setShowCreateTrip((prev) => !prev);
                  }}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  + Programar viaje
                </button>
              </>
            )}
          </div>

          {isAdmin && (
            <form onSubmit={handleRangeSubmit} className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="pnl-desde" className="block text-[11px] font-semibold text-slate-500">
                  Desde
                </label>
                <input
                  id="pnl-desde"
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className="mt-1 rounded-lg border border-sand-300 px-2.5 py-1.5 text-xs text-slate-800"
                />
              </div>
              <div>
                <label htmlFor="pnl-hasta" className="block text-[11px] font-semibold text-slate-500">
                  Hasta
                </label>
                <input
                  id="pnl-hasta"
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className="mt-1 rounded-lg border border-sand-300 px-2.5 py-1.5 text-xs text-slate-800"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Actualizar rango
              </button>
            </form>
          )}
        </div>

        {actionSuccess ? <FormAlert variant="success">{actionSuccess}</FormAlert> : null}
        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}

        {isAdmin ? (
          <TripManagementPanel
            key={managedTrip ? `trip-${managedTrip.id}` : showCreateTrip ? 'create' : 'idle'}
            showCreate={showCreateTrip}
            onCloseCreate={() => setShowCreateTrip(false)}
            selectedTrip={managedTrip}
            onCloseSelected={() => setManagedTrip(null)}
            onSuccess={(msg) => {
              setActionSuccess(msg);
              reloadPanelData();
            }}
          />
        ) : null}

        {/* TARJETAS KPI REALES */}
        {isAdmin ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ingresos netos
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-emerald-900">
                {loading ? '—' : formatCop(kpis?.ingresos_netos ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis?.tiquetes_emitidos ?? 0} tiquetes emitidos
              </p>
            </article>

            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ocupación promedio
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-slate-900">
                {loading ? '—' : `${(kpis?.ocupacion_promedio_pct ?? 0).toFixed(1)}%`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {occupancy?.resumen?.ocupadas_total ?? 0} / {occupancy?.resumen?.capacidad_total ?? 0}{' '}
                sillas
              </p>
            </article>

            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Viajes del rango
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-slate-900">
                {loading ? '—' : trips.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis?.viajes_finalizados ?? 0} finalizados · {kpis?.viajes_cancelados ?? 0}{' '}
                cancelados
              </p>
            </article>

            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Alertas pendientes
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-amber-800">
                {loading
                  ? '—'
                  : (alertas?.documentos_por_vencer ?? 0) +
                    (alertas?.viajes_en_riesgo ?? 0) +
                    (alertas?.pagos_en_revision ?? 0) +
                    (alertas?.reembolsos_en_revision ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {alertas?.documentos_por_vencer ?? 0} docs · {alertas?.viajes_en_riesgo ?? 0} en
                riesgo
              </p>
            </article>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Viajes operativos
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-slate-900">
                {loading ? '—' : trips.length}
              </p>
            </article>
            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                En curso
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-emerald-900">
                {loading ? '—' : enCursoCount}
              </p>
            </article>
            <article className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Programados
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-slate-900">
                {loading ? '—' : programadoCount}
              </p>
            </article>
          </div>
        )}

        {/* TABLA DE VIAJES + DETALLE / ALERTAS */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section
            className={`rounded-2xl border border-sand-200 bg-white p-5 shadow-xs ${
              hasSidePanel ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="viajes-registrados-heading"
                  className="font-serif text-xl font-semibold text-slate-900"
                >
                  Viajes registrados ({tripsTotal})
                </h2>
                {!hasSidePanel ? (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Haz clic en un viaje para consultar conductor, bus, placa y total de pasajeros en esta misma vista.
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Filtrar viajes por estado"
                  value={tripEstado}
                  onChange={(e) => {
                    setTripEstado(e.target.value);
                    setTripPage(1);
                  }}
                  className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700"
                >
                  <option value="">Todos los estados</option>
                  <option value="programado">programado</option>
                  <option value="en_curso">en_curso</option>
                  {isAdmin ? (
                    <>
                      <option value="finalizado">finalizado</option>
                      <option value="cancelado">cancelado</option>
                    </>
                  ) : null}
                </select>
                {isAdmin ? (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sand-200 px-2.5 py-1.5 text-slate-600">
                    <input
                      type="checkbox"
                      checked={tripFilterRange}
                      onChange={(e) => {
                        setTripFilterRange(e.target.checked);
                        setTripPage(1);
                      }}
                      className="accent-emerald-800"
                    />
                    <span>En rango</span>
                  </label>
                ) : null}
                <Link to="/panel/radar" className="font-semibold text-emerald-800">
                  Ver en mapa →
                </Link>
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Cargando viajes...</p>
            ) : trips.length === 0 ? (
              <div className="rounded-xl border border-dashed border-sand-300 bg-sand-50/70 p-6 text-sm text-slate-600">
                No hay viajes registrados en la base de datos todavía.
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="viajes-registrados-heading"
                className="via-table-scroll"
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Corredor</th>
                      <th className="pb-2 pr-3 font-semibold">Salida</th>
                      <th className="pb-2 pr-3 font-semibold">Bus</th>
                      {!hasSidePanel ? (
                        <th className="pb-2 pr-3 font-semibold">Conductor</th>
                      ) : null}
                      <th className="pb-2 pr-3 font-semibold">
                        {hasSidePanel ? 'Cupo' : 'Pasajeros / Cupo'}
                      </th>
                      <th className="pb-2 pr-3 font-semibold">Estado</th>
                      <th className="pb-2 font-semibold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {trips.map((v) => {
                      const isSelected = selectedTrip?.id === v.id;
                      const ocupados = Math.max(0, Number(v.capacidad ?? 0) - Number(v.sillas_libres ?? 0));
                      return (
                        <tr
                          key={v.id}
                          className={isSelected ? 'bg-emerald-50/70' : 'hover:bg-sand-50/70'}
                        >
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => toggleSelectTrip(v.id)}
                              className="text-left font-semibold text-slate-900 underline-offset-4 hover:text-emerald-900 hover:underline"
                            >
                              {v.ruta?.origen?.ciudad} → {v.ruta?.destino?.ciudad}
                            </button>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {formatDateTimeBogota(v.salida_programada)}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-700">{v.bus?.placa}</td>
                          {!hasSidePanel ? (
                            <td className="py-2.5 pr-3 text-slate-700">
                              {v.conductor?.nombre || '—'}
                            </td>
                          ) : null}
                          <td className="py-2.5 pr-3 text-slate-600">
                            {hasSidePanel
                              ? `${v.sillas_libres}/${v.capacidad}`
                              : `${ocupados} ocup. · ${v.sillas_libres}/${v.capacidad} libres`}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="rounded-full bg-sand-100 px-2.5 py-0.5 font-semibold text-slate-700">
                              {v.estado}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => toggleSelectTrip(v.id)}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                  isSelected
                                    ? 'border-emerald-800 bg-emerald-800 text-white'
                                    : 'border-sand-300 bg-white text-slate-700 hover:bg-sand-50'
                                }`}
                              >
                                {isSelected ? 'Ocultar' : 'Detalle'}
                              </button>
                              {v.estado === 'programado' ? (
                                <button
                                  type="button"
                                  disabled={busyTripId === v.id}
                                  onClick={() => handleQuickTripAction(v, 'iniciar')}
                                  className="rounded-lg bg-emerald-800 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                                >
                                  Iniciar
                                </button>
                              ) : null}
                              {v.estado === 'en_curso' ? (
                                <button
                                  type="button"
                                  disabled={busyTripId === v.id}
                                  onClick={() => handleQuickTripAction(v, 'finalizar')}
                                  className="rounded-lg bg-amber-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                                >
                                  Finalizar
                                </button>
                              ) : null}
                              {isAdmin && v.estado === 'programado' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowCreateTrip(false);
                                    setManagedTrip(v);
                                  }}
                                  className="rounded-lg border border-sand-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-sand-50"
                                >
                                  Gestionar
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {tripsTotal > TRIP_PAGE_SIZE ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sand-100 pt-3 text-xs text-slate-600">
                <span>
                  Página {tripPage} de {Math.max(1, Math.ceil(tripsTotal / TRIP_PAGE_SIZE))} ·{' '}
                  {tripsTotal} viajes
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={tripPage <= 1}
                    onClick={() => setTripPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-sand-300 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-sand-50 disabled:opacity-40"
                  >
                    ← Anterior
                  </button>
                  <button
                    type="button"
                    disabled={tripPage >= Math.ceil(tripsTotal / TRIP_PAGE_SIZE)}
                    onClick={() => setTripPage((p) => p + 1)}
                    className="rounded-lg border border-sand-300 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-sand-50 disabled:opacity-40"
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {hasSidePanel && (
            <div className="space-y-6 lg:col-span-5">
              {selectedTrip ? (
                <section
                  aria-label={`Ficha operativa del viaje ${selectedTrip.id}`}
                  className="rounded-2xl border border-emerald-800/20 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-sand-100 pb-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Viaje #{selectedTrip.id} · {selectedTrip.estado}
                      </p>
                      <h2 className="mt-0.5 font-serif text-xl font-semibold text-slate-900">
                        {selectedTrip.ruta?.origen?.ciudad} → {selectedTrip.ruta?.destino?.ciudad}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {selectedTrip.ruta?.origen?.nombre} → {selectedTrip.ruta?.destino?.nombre}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTripId(null)}
                      aria-label="Cerrar ficha del viaje"
                      className="rounded-lg border border-sand-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-sand-50"
                    >
                      Cerrar
                    </button>
                  </div>

                  {(() => {
                    const capacidad = Number(selectedTrip.capacidad ?? selectedTrip.bus?.capacidad ?? 0);
                    const libres = Number(selectedTrip.sillas_libres ?? 0);
                    const totalPasajeros = Math.max(0, capacidad - libres);
                    const ocupacionPct = capacidad > 0 ? Math.round((totalPasajeros / capacidad) * 100) : 0;

                    return (
                      <div className="mt-4 space-y-4 text-xs">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Bus y placa
                            </p>
                            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
                              {selectedTrip.bus?.placa || 'Sin placa'}
                            </p>
                            <p className="mt-0.5 text-slate-600">
                              {selectedTrip.bus?.modelo || 'Estándar'} · {capacidad} sillas
                            </p>
                          </div>

                          <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Conductor asignado
                            </p>
                            <p className="mt-1 text-sm font-bold text-slate-900">
                              {selectedTrip.conductor?.nombre || 'Sin asignar'}
                            </p>
                            <p className="mt-0.5 text-slate-600">
                              Licencia: {selectedTrip.conductor?.categoria_licencia || '—'}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-emerald-900/15 bg-emerald-50/50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                              Total pasajeros y ocupación
                            </p>
                            <span className="font-bold text-emerald-900">
                              {totalPasajeros} / {capacidad} ({ocupacionPct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-950/10">
                            <div
                              className="h-full rounded-full bg-emerald-800 transition-all"
                              style={{ width: `${Math.min(100, ocupacionPct)}%` }}
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-slate-600">
                            <span>Sillas libres: {libres}</span>
                            <span>
                              Salida: {formatDateTimeBogota(selectedTrip.salida_programada)}
                            </span>
                          </div>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                              Pasajeros en manifiesto ({manifestTotal})
                            </p>
                            {!loadingManifest && manifestItems.length > 0 ? (
                              <span className="text-[11px] text-slate-600">
                                <strong className="text-emerald-900">{boardedCount}</strong> abordados ·{' '}
                                <strong>{pendingBoardCount}</strong> por abordar
                              </span>
                            ) : null}
                          </div>

                          {loadingManifest ? (
                            <p className="mt-2 text-slate-500">Consultando pasajeros del viaje…</p>
                          ) : manifestError ? (
                            <p className="mt-2 text-rose-700">{manifestError}</p>
                          ) : manifestItems.length === 0 ? (
                            <p className="mt-2 rounded-xl border border-dashed border-sand-300 bg-sand-50/60 p-3 text-slate-500">
                              Aún no hay pasajeros con tiquete registrado en este viaje.
                            </p>
                          ) : (
                            <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                              {manifestItems.map((pax) => (
                                <div
                                  key={pax.id}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-sand-200 bg-white px-2.5 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-slate-900">
                                      #{pax.silla_numero} · {pax.pasajero_nombre}
                                    </p>
                                    <p className="font-mono text-[10px] text-slate-500">
                                      {pax.pasajero_tipo_documento} {pax.pasajero_numero_documento} ·{' '}
                                      {pax.codigo}
                                    </p>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      pax.estado === 'abordado'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-sand-100 text-slate-700'
                                    }`}
                                  >
                                    {pax.estado}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sand-100 pt-3">
                          <div className="flex flex-wrap gap-2">
                            {selectedTrip.estado === 'programado' ? (
                              <button
                                type="button"
                                disabled={busyTripId === selectedTrip.id}
                                onClick={() => handleQuickTripAction(selectedTrip, 'iniciar')}
                                className="rounded-lg bg-emerald-800 px-3 py-1.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                              >
                                Iniciar viaje
                              </button>
                            ) : null}
                            {selectedTrip.estado === 'en_curso' ? (
                              <button
                                type="button"
                                disabled={busyTripId === selectedTrip.id}
                                onClick={() => handleQuickTripAction(selectedTrip, 'finalizar')}
                                className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                              >
                                Finalizar viaje
                              </button>
                            ) : null}
                          </div>
                          <Link
                            to="/panel/abordaje"
                            className="font-semibold text-emerald-800 hover:underline"
                          >
                            Validar abordajes →
                          </Link>
                        </div>
                      </div>
                    );
                  })()}
                </section>
              ) : null}

              {isAdmin ? (
                <>
                  <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Ventas por ruta ({salesByRoute?.items?.length ?? 0})
                    </h2>
                    {!salesByRoute?.items?.length ? (
                      <p className="mt-3 text-xs text-slate-500">
                        Sin ventas emitidas en el rango seleccionado ({formatCop(0)}).
                      </p>
                    ) : (
                      <ul className="mt-3 divide-y divide-sand-100 text-xs">
                        {salesByRoute.items.map((item, idx) => (
                          <li key={`${item.ruta_id}-${item.fecha}-${idx}`} className="flex justify-between py-2">
                            <span className="font-medium text-slate-800">{item.ruta_nombre}</span>
                            <span className="font-semibold text-emerald-900">
                              {formatCop(item.valor_bruto)} ({item.tiquetes_emitidos})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Alertas documentales y de riesgo
                    </h2>
                    <div className="mt-3 space-y-2 text-xs">
                      {docAlerts.length === 0 && riskTrips.length === 0 ? (
                        <p className="text-slate-500">
                          0 alertas activas en documentos o viajes en riesgo.
                        </p>
                      ) : (
                        <>
                          {docAlerts.map((d, i) => (
                            <div
                              key={`${d.origen}-${d.entidad_id}-${i}`}
                              className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-amber-900"
                            >
                              <strong>{d.referencia}</strong> · {d.documento} vence en{' '}
                              {d.dias_restantes} días
                            </div>
                          ))}
                          {riskTrips.map((r) => (
                            <div
                              key={r.viaje_id}
                              className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-rose-900"
                            >
                              <strong>{r.ruta_nombre}</strong> · Retraso {r.retraso_min} min (
                              {r.conflictos?.length ?? 0} conflictos)
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </section>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
