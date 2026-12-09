import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAdminOccupancy,
  getAdminSalesByRoute,
  getAdminSummary,
  listDocumentAlerts,
  listTripsAtRisk,
} from '../../api/admin';
import { listAdminTrips, listOperationTrips } from '../../api/viajes';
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
  const [docAlerts, setDocAlerts] = useState([]);
  const [riskTrips, setRiskTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (isAdmin) {
      Promise.all([
        getAdminSummary(
          { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta },
          controller.signal
        ),
        getAdminOccupancy(
          { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta, tamano: 20 },
          controller.signal
        ),
        getAdminSalesByRoute(
          { fecha_desde: appliedRange.desde, fecha_hasta: appliedRange.hasta, tamano: 20 },
          controller.signal
        ),
        listAdminTrips({ tamano: 20 }, controller.signal),
        listDocumentAlerts({ tamano: 10 }, controller.signal),
        listTripsAtRisk(controller.signal),
      ])
        .then(([sumRes, occRes, salesRes, tripsRes, docsRes, riskRes]) => {
          if (controller.signal.aborted) return;
          setSummary(sumRes);
          setOccupancy(occRes);
          setSalesByRoute(salesRes);
          setTrips(tripsRes?.items || []);
          setDocAlerts(docsRes?.items || []);
          setRiskTrips(Array.isArray(riskRes) ? riskRes : riskRes?.items || []);
          setErrorMsg('');
        })
        .catch((err) => {
          if (!controller.signal.aborted && err?.name !== 'AbortError') {
            setErrorMsg(err?.message || 'No pudimos cargar las métricas administrativas.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else {
      listOperationTrips({ tamano: 30 }, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setTrips(res?.items || []);
          setErrorMsg('');
        })
        .catch((err) => {
          if (!controller.signal.aborted && err?.name !== 'AbortError') {
            setErrorMsg(err?.message || 'No pudimos cargar los viajes operativos.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }

    return () => controller.abort();
  }, [isAdmin, appliedRange]);

  function handleRangeSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setAppliedRange({ desde: fechaDesde, hasta: fechaHasta });
  }

  const kpis = summary?.kpis;
  const alertas = summary?.alertas_pendientes;
  const enCursoCount = trips.filter((t) => t.estado === 'en_curso').length;
  const programadoCount = trips.filter((t) => t.estado === 'programado').length;

  return (
    <AppShell
      title={isAdmin ? 'Centro de operaciones y métricas' : 'Panel operativo'}
      subtitle="Monitoreo en tiempo real conectado a los reportes y viajes de Trans-Inter-backend."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sand-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/panel/radar"
              className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900"
            >
              Abrir radar de flota →
            </Link>
            {isAdmin && (
              <Link
                to="/panel/flota"
                className="rounded-xl border border-sand-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-sand-50"
              >
                Catálogo flota y rutas
              </Link>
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

        {errorMsg && (
          <div role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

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

        {/* TABLA DE VIAJES + ALERTAS */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Viajes registrados ({trips.length})
              </h2>
              <Link to="/panel/radar" className="text-xs font-semibold text-emerald-800">
                Ver en mapa →
              </Link>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Cargando viajes...</p>
            ) : trips.length === 0 ? (
              <div className="rounded-xl border border-dashed border-sand-300 bg-sand-50/70 p-6 text-sm text-slate-600">
                No hay viajes registrados en la base de datos todavía.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Corredor</th>
                      <th className="pb-2 pr-3 font-semibold">Salida</th>
                      <th className="pb-2 pr-3 font-semibold">Bus</th>
                      <th className="pb-2 pr-3 font-semibold">Cupo</th>
                      <th className="pb-2 font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {trips.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {v.ruta?.origen?.ciudad} → {v.ruta?.destino?.ciudad}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {formatDateTimeBogota(v.salida_programada)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{v.bus?.placa}</td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {v.sillas_libres}/{v.capacidad}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-sand-100 px-2.5 py-0.5 font-semibold text-slate-700">
                            {v.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {isAdmin && (
            <div className="space-y-6 lg:col-span-5">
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
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
