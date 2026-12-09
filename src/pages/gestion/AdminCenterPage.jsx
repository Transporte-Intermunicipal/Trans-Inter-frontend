import { useCallback, useEffect, useState } from 'react';
import {
  changeAdminUserState,
  createAdminUser,
  discardPaymentRevision,
  getAdminCancellationsReport,
  getAdminPunctualityReport,
  getAdminReconciliation,
  getAdminRefundPolicy,
  getAdminRevenueReport,
  listAdminAudit,
  listAdminParams,
  listAdminPaymentsInRevision,
  listAdminPurchases,
  listAdminRefunds,
  listAdminUsers,
  resolveAdminRefund,
  updateAdminParam,
  validatePaymentRevision,
} from '../../api/admin';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import {
  addDaysBogotaISO,
  formatDateTimeBogota,
  toBogotaDayISO,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

const ADMIN_TABS = [
  { id: 'reportes', label: 'Reportes avanzados' },
  { id: 'finanzas', label: 'Pagos y reembolsos' },
  { id: 'usuarios', label: 'Usuarios' },
  { id: 'parametros', label: 'Parámetros y política' },
  { id: 'auditoria', label: 'Auditoría y conciliación' },
];

export function AdminCenterPage() {
  const [activeTab, setActiveTab] = useState('reportes');
  const [todayIso] = useState(() => toBogotaDayISO(new Date()));
  const [defaultFromIso] = useState(() => addDaysBogotaISO(todayIso, -30));

  const [fechaDesde, setFechaDesde] = useState(defaultFromIso);
  const [fechaHasta, setFechaHasta] = useState(todayIso);
  const [range, setRange] = useState({ desde: defaultFromIso, hasta: todayIso });

  const [revReport, setRevReport] = useState(null);
  const [cancReport, setCancReport] = useState(null);
  const [punctReport, setPunctReport] = useState(null);

  const [pagosRevision, setPagosRevision] = useState([]);
  const [reembolsos, setReembolsos] = useState([]);
  const [comprasAdmin, setComprasAdmin] = useState([]);
  const [obsByKey, setObsByKey] = useState({});

  const [usuarios, setUsuarios] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [newUser, setNewUser] = useState({
    tipo_documento: 'CC',
    numero_documento: '',
    nombre: '',
    correo: '',
    telefono: '',
    password: '',
    rol: 'operador',
  });

  const [parametros, setParametros] = useState([]);
  const [paramEdits, setParamEdits] = useState({});
  const [politica, setPolitica] = useState(null);

  const [conciliacion, setConciliacion] = useState(null);
  const [auditoria, setAuditoria] = useState([]);
  const [auditEntidad, setAuditEntidad] = useState('');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadTabData = useCallback(
    async (signal) => {
      try {
        if (activeTab === 'reportes') {
          const [rev, canc, punct] = await Promise.all([
            getAdminRevenueReport({ fecha_desde: range.desde, fecha_hasta: range.hasta }, signal),
            getAdminCancellationsReport(
              { fecha_desde: range.desde, fecha_hasta: range.hasta },
              signal
            ),
            getAdminPunctualityReport(
              { fecha_desde: range.desde, fecha_hasta: range.hasta },
              signal
            ),
          ]);
          if (signal?.aborted) return;
          setRevReport(rev);
          setCancReport(canc);
          setPunctReport(punct);
        } else if (activeTab === 'finanzas') {
          const [pRev, reem, comp, rev] = await Promise.all([
            listAdminPaymentsInRevision({ tamano: 30 }, signal),
            listAdminRefunds({ tamano: 30 }, signal),
            listAdminPurchases({ tamano: 20 }, signal),
            getAdminRevenueReport({ fecha_desde: range.desde, fecha_hasta: range.hasta }, signal),
          ]);
          if (signal?.aborted) return;
          setPagosRevision(pRev?.items || []);
          setReembolsos(reem?.items || []);
          setComprasAdmin(comp?.items || []);
          setRevReport(rev);
        } else if (activeTab === 'usuarios') {
          const res = await listAdminUsers(
            { tamano: 50, q: userSearch.trim() || undefined },
            signal
          );
          if (signal?.aborted) return;
          setUsuarios(res?.items || []);
        } else if (activeTab === 'parametros') {
          const [paramsRes, polRes] = await Promise.all([
            listAdminParams(signal),
            getAdminRefundPolicy(signal),
          ]);
          if (signal?.aborted) return;
          setParametros(Array.isArray(paramsRes) ? paramsRes : []);
          setPolitica(polRes);
        } else if (activeTab === 'auditoria') {
          const [conc, aud] = await Promise.all([
            getAdminReconciliation(signal),
            listAdminAudit({ tamano: 30, entidad: auditEntidad.trim() || undefined }, signal),
          ]);
          if (signal?.aborted) return;
          setConciliacion(conc);
          setAuditoria(aud?.items || []);
        }
        setErrorMsg('');
      } catch (err) {
        if (!signal?.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.detail || err?.message || 'Error al cargar módulo administrativo.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeTab, range, userSearch, auditEntidad]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        loadTabData(controller.signal);
      }
    });
    return () => controller.abort();
  }, [loadTabData]);

  async function runAdminAction(fn, okMsg) {
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await fn();
      setSuccessMsg(okMsg);
      await loadTabData();
    } catch (err) {
      setErrorMsg(err?.detail || err?.message || 'No se pudo completar la acción administrativa.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell sectionTitle="Finanzas y administración">
      <div className="space-y-6">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
            Gobierno y auditoría
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
            Administración financiera y parámetros
          </h1>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}
        {successMsg ? <FormAlert variant="success">{successMsg}</FormAlert> : null}

        <div
          role="tablist"
          aria-label="Módulos administrativos"
          className="flex flex-wrap gap-2 rounded-2xl border border-sand-200 bg-white p-2 shadow-xs"
        >
          {ADMIN_TABS.map((t) => {
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(t.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  selected
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-sand-100 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* 1. REPORTES AVANZADOS */}
        {activeTab === 'reportes' ? (
          <section className="space-y-6 rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setRange({ desde: fechaDesde, hasta: fechaHasta });
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div>
                <label htmlFor="adm-desde" className="block text-xs font-semibold text-slate-600">
                  Desde
                </label>
                <input
                  id="adm-desde"
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className="mt-1 rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="adm-hasta" className="block text-xs font-semibold text-slate-600">
                  Hasta
                </label>
                <input
                  id="adm-hasta"
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className="mt-1 rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Consultar reportes
              </button>
            </form>

            {loading ? (
              <p className="text-sm text-slate-500">Cargando reportes…</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <article className="rounded-2xl border border-sand-200 bg-sand-50/50 p-4">
                    <p className="text-xs font-semibold text-slate-500">Ingresos brutos</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                      {formatCop(revReport?.ingresos_brutos ?? 0)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {revReport?.cantidad_pagos_aprobados ?? 0} pagos aprobados
                    </p>
                  </article>
                  <article className="rounded-2xl border border-sand-200 bg-sand-50/50 p-4">
                    <p className="text-xs font-semibold text-slate-500">Reembolsos aprobados</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-rose-800">
                      {formatCop(revReport?.reembolsos_aprobados ?? 0)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {cancReport?.total_cancelaciones ?? 0} cancelaciones
                    </p>
                  </article>
                  <article className="rounded-2xl border border-sand-200 bg-sand-50/50 p-4">
                    <p className="text-xs font-semibold text-slate-500">Ingresos netos</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-emerald-900">
                      {formatCop(revReport?.ingresos_netos ?? 0)}
                    </p>
                  </article>
                  <article className="rounded-2xl border border-sand-200 bg-sand-50/50 p-4">
                    <p className="text-xs font-semibold text-slate-500">Puntualidad</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                      {(punctReport?.porcentaje_a_tiempo ?? 0).toFixed(1)}%
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Retraso prom: {(punctReport?.retraso_promedio_min ?? 0).toFixed(1)} min
                    </p>
                  </article>
                </div>

                {revReport?.desglose_diario?.length ? (
                  <div>
                    <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Desglose diario de ingresos
                    </h2>
                    <div className="via-table-scroll">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-sand-200 text-slate-500">
                            <th className="pb-2 pr-3 font-semibold">Fecha</th>
                            <th className="pb-2 pr-3 font-semibold">Bruto</th>
                            <th className="pb-2 pr-3 font-semibold">Reembolsos</th>
                            <th className="pb-2 font-semibold">Neto</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand-100">
                          {revReport.desglose_diario.map((d) => (
                            <tr key={d.fecha}>
                              <td className="py-2 pr-3 font-medium text-slate-900">{d.fecha}</td>
                              <td className="py-2 pr-3 text-slate-600">
                                {formatCop(d.ingresos_brutos)}
                              </td>
                              <td className="py-2 pr-3 text-rose-700">
                                {formatCop(d.reembolsos_aprobados)}
                              </td>
                              <td className="py-2 font-semibold text-emerald-900">
                                {formatCop(d.ingresos_netos)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>
        ) : activeTab === 'finanzas' ? (
          <div className="space-y-6">
            {/* SALDO EN CUENTA RECAUDADORA (vw_ingresos_pago) */}
            <section className="rounded-2xl border border-emerald-900/15 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-emerald-800">
                    Cuenta recaudadora · últimos 30 días ({range.desde} a {range.hasta})
                  </p>
                  <h2 className="mt-0.5 font-serif text-xl font-semibold text-slate-900">
                    Saldo neto de pasarela
                  </h2>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
                  {revReport?.cantidad_pagos_aprobados ?? 0} pagos aprobados
                </span>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <article className="rounded-xl border border-sand-200 bg-sand-50/60 p-4">
                  <p className="text-xs font-semibold text-slate-500">Cobrado bruto</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                    {formatCop(revReport?.ingresos_brutos ?? 0)}
                  </p>
                </article>
                <article className="rounded-xl border border-sand-200 bg-sand-50/60 p-4">
                  <p className="text-xs font-semibold text-slate-500">Reembolsado aprobado</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-rose-800">
                    − {formatCop(revReport?.reembolsos_aprobados ?? 0)}
                  </p>
                </article>
                <article className="rounded-xl border border-emerald-800/20 bg-emerald-50/60 p-4">
                  <p className="text-xs font-semibold text-emerald-900">Saldo neto disponible</p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-emerald-900">
                    {formatCop(revReport?.ingresos_netos ?? 0)}
                  </p>
                </article>
              </div>
            </section>

            {/* PAGOS EN REVISION */}
            <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Pagos en revisión ({pagosRevision.length})
              </h2>
              {pagosRevision.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No hay pagos pendientes de validación manual.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {pagosRevision.map((p) => {
                    const obsKey = `pago-${p.id}`;
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs"
                      >
                        <div>
                          <p className="font-mono font-bold text-slate-900">
                            {p.referencia_externa} · Compra #{p.compra_id}
                          </p>
                          <p className="text-slate-600">
                            Valor compra: {formatCop(p.valor)} · Pasarela:{' '}
                            {formatCop(p.monto_pasarela || 0)} · Motivo: {p.motivo_revision}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Observación (mín. 5 chars)"
                            value={obsByKey[obsKey] || ''}
                            onChange={(e) =>
                              setObsByKey((prev) => ({ ...prev, [obsKey]: e.target.value }))
                            }
                            className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAdminAction(
                                () =>
                                  validatePaymentRevision(
                                    p.id,
                                    obsByKey[obsKey] || 'Validado manualmente en admin'
                                  ),
                                `Pago #${p.id} validado.`
                              )
                            }
                            className="rounded-lg bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                          >
                            Validar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAdminAction(
                                () =>
                                  discardPaymentRevision(
                                    p.id,
                                    obsByKey[obsKey] || 'Descartado por revisión manual'
                                  ),
                                `Pago #${p.id} descartado.`
                              )
                            }
                            className="rounded-lg bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                          >
                            Descartar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* REEMBOLSOS */}
            <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Reembolsos ({reembolsos.length})
              </h2>
              <div className="via-table-scroll mt-3">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">ID</th>
                      <th className="pb-2 pr-3 font-semibold">Motivo</th>
                      <th className="pb-2 pr-3 font-semibold">Valor</th>
                      <th className="pb-2 pr-3 font-semibold">Estado</th>
                      <th className="pb-2 font-semibold">Resolución</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {reembolsos.map((r) => {
                      const obsKey = `reem-${r.id}`;
                      const resueltoManual = r.estado === 'en_revision' || r.estado === 'fallido';
                      return (
                        <tr key={r.id}>
                          <td className="py-2 pr-3 font-mono font-bold">#{r.id}</td>
                          <td className="py-2 pr-3 text-slate-600">{r.motivo}</td>
                          <td className="py-2 pr-3 font-semibold text-slate-900">
                            {formatCop(r.valor)}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="rounded-full bg-sand-100 px-2.5 py-0.5 font-semibold">
                              {r.estado}
                            </span>
                          </td>
                          <td className="py-2">
                            {resueltoManual ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Observación"
                                  value={obsByKey[obsKey] || ''}
                                  onChange={(e) =>
                                    setObsByKey((prev) => ({ ...prev, [obsKey]: e.target.value }))
                                  }
                                  className="rounded-lg border border-sand-300 px-2 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    runAdminAction(
                                      () =>
                                        resolveAdminRefund(r.id, {
                                          accion: 'aprobar',
                                          observacion:
                                            obsByKey[obsKey] || 'Aprobado manualmente en panel',
                                        }),
                                      `Reembolso #${r.id} aprobado.`
                                    )
                                  }
                                  className="rounded-lg bg-emerald-800 px-2.5 py-1 font-bold text-white"
                                >
                                  Aprobar
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    runAdminAction(
                                      () =>
                                        resolveAdminRefund(r.id, {
                                          accion: 'anular',
                                          observacion:
                                            obsByKey[obsKey] || 'Anulado manualmente en panel',
                                        }),
                                      `Reembolso #${r.id} anulado.`
                                    )
                                  }
                                  className="rounded-lg bg-rose-700 px-2.5 py-1 font-bold text-white"
                                >
                                  Anular
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">
                                {r.referencia_externa || 'Completado'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* COMPRAS ADMIN */}
            <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Compras recientes ({comprasAdmin.length})
              </h2>
              <div className="via-table-scroll mt-3">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Compra</th>
                      <th className="pb-2 pr-3 font-semibold">Usuario / Viaje</th>
                      <th className="pb-2 pr-3 font-semibold">Total</th>
                      <th className="pb-2 font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {comprasAdmin.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 pr-3 font-mono font-bold">#{c.id}</td>
                        <td className="py-2 pr-3 text-slate-600">
                          Usr #{c.usuario_id} · Viaje #{c.viaje_id}
                        </td>
                        <td className="py-2 pr-3 font-semibold text-emerald-900">
                          {formatCop(c.total)}
                        </td>
                        <td className="py-2">{c.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : activeTab === 'usuarios' ? (
          <div className="space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAdminAction(async () => {
                  await createAdminUser({
                    ...newUser,
                    telefono: newUser.telefono.trim() || undefined,
                  });
                  setNewUser({
                    tipo_documento: 'CC',
                    numero_documento: '',
                    nombre: '',
                    correo: '',
                    telefono: '',
                    password: '',
                    rol: 'operador',
                  });
                }, 'Usuario operativo/administrativo creado.');
              }}
              className="space-y-3 rounded-2xl border border-sand-200 bg-white p-5 shadow-xs"
            >
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                Crear usuario operador / administrador
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <select
                  value={newUser.tipo_documento}
                  onChange={(e) => setNewUser((p) => ({ ...p, tipo_documento: e.target.value }))}
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="CC">CC</option>
                  <option value="CE">CE</option>
                  <option value="PAS">PAS</option>
                </select>
                <input
                  required
                  placeholder="Documento"
                  value={newUser.numero_documento}
                  onChange={(e) => setNewUser((p) => ({ ...p, numero_documento: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Nombre completo"
                  value={newUser.nombre}
                  onChange={(e) => setNewUser((p) => ({ ...p, nombre: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Correo"
                  value={newUser.correo}
                  onChange={(e) => setNewUser((p) => ({ ...p, correo: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Contraseña (mín. 8)"
                  value={newUser.password}
                  onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <select
                  value={newUser.rol}
                  onChange={(e) => setNewUser((p) => ({ ...p, rol: e.target.value }))}
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="operador">operador</option>
                  <option value="administrador">administrador</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                Crear usuario
              </button>
            </form>

            <section className="space-y-3 rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-slate-900">
                  Usuarios del sistema ({usuarios.length})
                </h2>
                <input
                  type="search"
                  placeholder="Buscar por nombre o correo…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="rounded-xl border border-sand-300 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="via-table-scroll">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Nombre</th>
                      <th className="pb-2 pr-3 font-semibold">Correo</th>
                      <th className="pb-2 pr-3 font-semibold">Rol</th>
                      <th className="pb-2 pr-3 font-semibold">Estado</th>
                      <th className="pb-2 font-semibold">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {usuarios.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 pr-3 font-semibold text-slate-900">{u.nombre}</td>
                        <td className="py-2 pr-3 text-slate-600">{u.correo}</td>
                        <td className="py-2 pr-3 font-semibold">{u.rol}</td>
                        <td className="py-2 pr-3">{u.estado}</td>
                        <td className="py-2">
                          {u.estado === 'activo' || u.estado === 'inactivo' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAdminAction(
                                  () =>
                                    changeAdminUserState(
                                      u.id,
                                      u.estado === 'activo' ? 'inactivo' : 'activo'
                                    ),
                                  `Estado de ${u.correo} actualizado.`
                                )
                              }
                              className="rounded-lg border border-sand-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-sand-50"
                            >
                              {u.estado === 'activo' ? 'Inactivar' : 'Activar'}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : activeTab === 'parametros' ? (
          <div className="space-y-6">
            {politica ? (
              <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs">
                <h2 className="font-serif text-lg font-semibold text-slate-900">
                  Política de reembolso vigente
                </h2>
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {(politica.rangos || []).map((r) => (
                    <span
                      key={r.id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-900"
                    >
                      ≥ {r.minutos_minimos} min ({Math.round(r.minutos_minimos / 60)} h):{' '}
                      {r.porcentaje}%
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Parámetros del sistema ({parametros.length})
              </h2>
              <div className="via-table-scroll mt-3">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Clave</th>
                      <th className="pb-2 pr-3 font-semibold">Descripción</th>
                      <th className="pb-2 pr-3 font-semibold">Valor</th>
                      <th className="pb-2 font-semibold">Guardar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {parametros.map((p) => {
                      const val =
                        paramEdits[p.clave] !== undefined ? paramEdits[p.clave] : p.valor ?? '';
                      return (
                        <tr key={p.clave}>
                          <td className="py-2 pr-3 font-mono font-bold text-emerald-900">
                            {p.clave}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">{p.descripcion}</td>
                          <td className="py-2 pr-3">
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                setParamEdits((prev) => ({ ...prev, [p.clave]: e.target.value }))
                              }
                              className="w-28 rounded-lg border border-sand-300 px-2 py-1 text-xs"
                            />
                          </td>
                          <td className="py-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAdminAction(
                                  () => updateAdminParam(p.clave, val),
                                  `Parámetro ${p.clave} actualizado.`
                                )
                              }
                              className="rounded-lg bg-emerald-800 px-2.5 py-1 font-bold text-white hover:bg-emerald-900"
                            >
                              Guardar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-6">
            {conciliacion ? (
              <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Conciliación financiera e integridad
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ejecutada: {formatDateTimeBogota(conciliacion.ejecutada_en)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                      conciliacion.estado_general === 'ok'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {conciliacion.estado_general}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(conciliacion.consultas || []).map((c) => (
                    <div key={c.codigo} className="rounded-xl border border-sand-200 bg-sand-50 p-3 text-xs">
                      <p className="font-mono font-bold text-slate-800">{c.codigo}</p>
                      <p className="mt-0.5 text-slate-600">{c.descripcion}</p>
                      <p className="mt-1 font-bold text-emerald-900">Hallazgos: {c.cantidad}</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="space-y-3 rounded-2xl border border-sand-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-slate-900">
                  Bitácora de auditoría ({auditoria.length})
                </h2>
                <input
                  type="search"
                  placeholder="Filtrar por entidad (ej. compra, viaje)…"
                  value={auditEntidad}
                  onChange={(e) => setAuditEntidad(e.target.value)}
                  className="rounded-xl border border-sand-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="via-table-scroll">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Fecha</th>
                      <th className="pb-2 pr-3 font-semibold">Actor</th>
                      <th className="pb-2 pr-3 font-semibold">Entidad</th>
                      <th className="pb-2 font-semibold">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {auditoria.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 pr-3 text-slate-500">
                          {formatDateTimeBogota(a.creado_en)}
                        </td>
                        <td className="py-2 pr-3 text-slate-700">
                          {a.actor_tipo} {a.usuario_id ? `#${a.usuario_id}` : ''}
                        </td>
                        <td className="py-2 pr-3 font-mono">
                          {a.entidad} #{a.entidad_id}
                        </td>
                        <td className="py-2 font-semibold text-emerald-900">{a.accion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
