import { useCallback, useEffect, useState } from 'react';
import {
  changeAdminBusLocation,
  changeAdminBusState,
  changeAdminConductorState,
  changeAdminRouteState,
  changeAdminTerminalState,
  createAdminBus,
  createAdminConductor,
  createAdminRoute,
  createAdminTerminal,
  getAdminBusDetail,
  getAdminRouteDetail,
  listAdminBuses,
  listAdminConductors,
  listAdminRoutes,
  listAdminTerminals,
  registerBusDocument,
  replaceAdminRouteStops,
} from '../../api/admin';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { formatDurationMinutes } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

const TABS = [
  { id: 'terminales', label: 'Terminales' },
  { id: 'rutas', label: 'Rutas' },
  { id: 'buses', label: 'Buses' },
  { id: 'conductores', label: 'Conductores' },
];

export function FleetCatalogPage() {
  const [activeTab, setActiveTab] = useState('terminales');
  const [terminales, setTerminales] = useState([]);
  const [rutas, setRutas] = useState([]);
  const [buses, setBuses] = useState([]);
  const [conductores, setConductores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Forms de creacion
  const [termForm, setTermForm] = useState({
    nombre: '',
    ciudad: '',
    departamento: '',
    direccion: '',
  });
  const [rutaForm, setRutaForm] = useState({
    terminal_origen_id: '',
    terminal_destino_id: '',
    distancia_km: '',
    duracion_estimada_min: '',
    precio: '',
  });
  const [busForm, setBusForm] = useState({
    placa: '',
    modelo: '',
    terminal_actual_id: '',
    capacidad: '40',
  });
  const [condForm, setCondForm] = useState({
    tipo_documento: 'CC',
    numero_documento: '',
    nombre: '',
    telefono: '',
    numero_licencia: '',
    categoria_licencia: 'C3',
    vencimiento_licencia: '',
  });

  // Panel lateral de documentos de bus o paradas de ruta
  const [busDetail, setBusDetail] = useState(null);
  const [docForm, setDocForm] = useState({ tipo: 'soat', numero: '', fecha_vencimiento: '' });
  const [routeDetail, setRouteDetail] = useState(null);
  const [newStop, setNewStop] = useState({
    tipo: 'descanso',
    nombre: '',
    minutos_desde_origen: '',
  });

  const loadCatalog = useCallback(async (signal) => {
    try {
      const [termRes, routeRes, busRes, condRes] = await Promise.all([
        listAdminTerminals({ tamano: 50 }, signal),
        listAdminRoutes({ tamano: 50 }, signal),
        listAdminBuses({ tamano: 50 }, signal),
        listAdminConductors({ tamano: 50 }, signal),
      ]);
      if (signal?.aborted) return;
      const tItems = termRes?.items || [];
      setTerminales(tItems);
      setRutas(routeRes?.items || []);
      setBuses(busRes?.items || []);
      setConductores(condRes?.items || []);
      setBusForm((prev) => ({
        ...prev,
        terminal_actual_id: prev.terminal_actual_id || (tItems[0]?.id ? String(tItems[0].id) : ''),
      }));
      setRutaForm((prev) => ({
        ...prev,
        terminal_origen_id: prev.terminal_origen_id || (tItems[0]?.id ? String(tItems[0].id) : ''),
        terminal_destino_id: prev.terminal_destino_id || (tItems[1]?.id ? String(tItems[1].id) : ''),
      }));
      setErrorMsg('');
    } catch (err) {
      if (!signal?.aborted && err?.name !== 'AbortError') {
        setErrorMsg(err?.message || 'Error al consultar catálogo de flota y rutas.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) loadCatalog(controller.signal);
    });
    return () => controller.abort();
  }, [loadCatalog]);

  const counts = {
    terminales: terminales.length,
    rutas: rutas.length,
    buses: buses.length,
    conductores: conductores.length,
  };

  function handleTabKeyDown(e, currentIndex) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(TABS[(currentIndex + 1) % TABS.length].id);
      setShowCreate(false);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(TABS[(currentIndex - 1 + TABS.length) % TABS.length].id);
      setShowCreate(false);
    }
  }

  async function runAction(fn, message) {
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await fn();
      setSuccessMsg(message);
      await loadCatalog();
    } catch (err) {
      setErrorMsg(err?.detail || err?.message || 'No se pudo completar la operación.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (activeTab === 'terminales') {
      await runAction(async () => {
        await createAdminTerminal(termForm);
        setTermForm({ nombre: '', ciudad: '', departamento: '', direccion: '' });
        setShowCreate(false);
      }, 'Terminal creada correctamente.');
    } else if (activeTab === 'rutas') {
      await runAction(async () => {
        await createAdminRoute(rutaForm);
        setRutaForm((prev) => ({
          ...prev,
          distancia_km: '',
          duracion_estimada_min: '',
          precio: '',
        }));
        setShowCreate(false);
      }, 'Ruta creada correctamente.');
    } else if (activeTab === 'buses') {
      await runAction(async () => {
        await createAdminBus(busForm);
        setBusForm((prev) => ({ ...prev, placa: '', modelo: '' }));
        setShowCreate(false);
      }, 'Bus registrado con sus sillas.');
    } else if (activeTab === 'conductores') {
      await runAction(async () => {
        await createAdminConductor(condForm);
        setCondForm({
          tipo_documento: 'CC',
          numero_documento: '',
          nombre: '',
          telefono: '',
          numero_licencia: '',
          categoria_licencia: 'C3',
          vencimiento_licencia: '',
        });
        setShowCreate(false);
      }, 'Conductor registrado correctamente.');
    }
  }

  async function openBusDocuments(busId) {
    setErrorMsg('');
    try {
      const detail = await getAdminBusDetail(busId);
      setBusDetail(detail);
      setRouteDetail(null);
    } catch (err) {
      setErrorMsg(err?.detail || 'No pudimos consultar los documentos del bus.');
    }
  }

  async function handleAddBusDoc(e) {
    e.preventDefault();
    if (!busDetail) return;
    await runAction(async () => {
      await registerBusDocument(busDetail.id, docForm);
      const updated = await getAdminBusDetail(busDetail.id);
      setBusDetail(updated);
      setDocForm({ tipo: 'soat', numero: '', fecha_vencimiento: '' });
    }, `Documento registrado para ${busDetail.placa}.`);
  }

  async function openRouteStops(rutaId) {
    setErrorMsg('');
    try {
      const detail = await getAdminRouteDetail(rutaId);
      setRouteDetail(detail);
      setBusDetail(null);
    } catch (err) {
      setErrorMsg(err?.detail || 'No pudimos consultar las paradas de la ruta.');
    }
  }

  async function handleAddStop(e) {
    e.preventDefault();
    if (!routeDetail) return;
    const nextList = [
      ...(routeDetail.paradas || []).map((p) => ({
        tipo: p.tipo,
        nombre: p.nombre,
        terminal_id: p.terminal?.id ?? null,
        minutos_desde_origen: p.minutos_desde_origen,
      })),
      {
        tipo: newStop.tipo,
        nombre: newStop.nombre.trim(),
        terminal_id: null,
        minutos_desde_origen: Number(newStop.minutos_desde_origen),
      },
    ];
    await runAction(async () => {
      const updated = await replaceAdminRouteStops(routeDetail.id, nextList);
      setRouteDetail(updated);
      setNewStop({ tipo: 'descanso', nombre: '', minutos_desde_origen: '' });
    }, 'Parada agregada a la ruta.');
  }

  return (
    <AppShell sectionTitle="Flota y rutas">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
              Catálogo y flota oficial
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
              Flota, conductores, terminales y rutas
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-900"
          >
            {showCreate ? 'Cerrar formulario ✕' : `+ Nuevo (${activeTab})`}
          </button>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}
        {successMsg ? <FormAlert variant="success">{successMsg}</FormAlert> : null}

        <div
          role="tablist"
          aria-label="Secciones del catálogo operativo"
          className="flex flex-wrap gap-2 rounded-2xl border border-sand-200 bg-white p-2 shadow-xs"
        >
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  setShowCreate(false);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  selected
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-sand-100 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    selected ? 'bg-white/20 text-white' : 'bg-sand-100 text-slate-700'
                  }`}
                >
                  {loading ? '—' : counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        {showCreate ? (
          <form
            onSubmit={handleCreateSubmit}
            className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs"
          >
            <h2 className="font-serif text-lg font-semibold text-slate-900">
              Registrar en {activeTab}
            </h2>

            {activeTab === 'terminales' ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  placeholder="Nombre terminal"
                  value={termForm.nombre}
                  onChange={(e) => setTermForm((p) => ({ ...p, nombre: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Ciudad"
                  value={termForm.ciudad}
                  onChange={(e) => setTermForm((p) => ({ ...p, ciudad: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Departamento"
                  value={termForm.departamento}
                  onChange={(e) => setTermForm((p) => ({ ...p, departamento: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Dirección"
                  value={termForm.direccion}
                  onChange={(e) => setTermForm((p) => ({ ...p, direccion: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
            ) : activeTab === 'rutas' ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <select
                  value={rutaForm.terminal_origen_id}
                  onChange={(e) =>
                    setRutaForm((p) => ({ ...p, terminal_origen_id: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  {terminales.map((t) => (
                    <option key={t.id} value={t.id}>
                      Origen: {t.ciudad} - {t.nombre}
                    </option>
                  ))}
                </select>
                <select
                  value={rutaForm.terminal_destino_id}
                  onChange={(e) =>
                    setRutaForm((p) => ({ ...p, terminal_destino_id: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  {terminales.map((t) => (
                    <option key={t.id} value={t.id}>
                      Destino: {t.ciudad} - {t.nombre}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  step="0.1"
                  min="1"
                  placeholder="Distancia (km)"
                  value={rutaForm.distancia_km}
                  onChange={(e) => setRutaForm((p) => ({ ...p, distancia_km: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Duración (min)"
                  value={rutaForm.duracion_estimada_min}
                  onChange={(e) =>
                    setRutaForm((p) => ({ ...p, duracion_estimada_min: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="number"
                  min="1000"
                  placeholder="Precio (COP)"
                  value={rutaForm.precio}
                  onChange={(e) => setRutaForm((p) => ({ ...p, precio: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
            ) : activeTab === 'buses' ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  placeholder="Placa (ej. VLA-205)"
                  value={busForm.placa}
                  onChange={(e) => setBusForm((p) => ({ ...p, placa: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Modelo coach"
                  value={busForm.modelo}
                  onChange={(e) => setBusForm((p) => ({ ...p, modelo: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <select
                  value={busForm.terminal_actual_id}
                  onChange={(e) =>
                    setBusForm((p) => ({ ...p, terminal_actual_id: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  {terminales.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.ciudad} - {t.nombre}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="10"
                  max="60"
                  placeholder="Capacidad sillas"
                  value={busForm.capacidad}
                  onChange={(e) => setBusForm((p) => ({ ...p, capacidad: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <select
                  value={condForm.tipo_documento}
                  onChange={(e) =>
                    setCondForm((p) => ({ ...p, tipo_documento: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="CC">CC</option>
                  <option value="CE">CE</option>
                  <option value="PAS">PAS</option>
                </select>
                <input
                  required
                  placeholder="Número documento"
                  value={condForm.numero_documento}
                  onChange={(e) =>
                    setCondForm((p) => ({ ...p, numero_documento: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Nombre completo"
                  value={condForm.nombre}
                  onChange={(e) => setCondForm((p) => ({ ...p, nombre: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  placeholder="Teléfono"
                  value={condForm.telefono}
                  onChange={(e) => setCondForm((p) => ({ ...p, telefono: e.target.value }))}
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Número licencia"
                  value={condForm.numero_licencia}
                  onChange={(e) =>
                    setCondForm((p) => ({ ...p, numero_licencia: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
                <select
                  value={condForm.categoria_licencia}
                  onChange={(e) =>
                    setCondForm((p) => ({ ...p, categoria_licencia: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="C2">Categoría C2</option>
                  <option value="C3">Categoría C3</option>
                </select>
                <input
                  required
                  type="date"
                  title="Vencimiento licencia"
                  value={condForm.vencimiento_licencia}
                  onChange={(e) =>
                    setCondForm((p) => ({ ...p, vencimiento_licencia: e.target.value }))
                  }
                  className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-emerald-800 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {busy ? 'Guardando…' : 'Guardar registro'}
            </button>
          </form>
        ) : null}

        {busDetail ? (
          <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                Documentos de {busDetail.placa} ({busDetail.modelo})
              </h2>
              <button
                type="button"
                onClick={() => setBusDetail(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cerrar ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {(busDetail.documentos || []).map((d) => (
                <div key={d.tipo} className="rounded-xl border border-sand-200 bg-sand-50 p-3 text-xs">
                  <p className="font-bold uppercase text-emerald-900">{d.tipo}</p>
                  <p className="mt-1 text-slate-700">{d.numero || 'Sin registro'}</p>
                  <p className="text-slate-500">
                    Vence: {d.fecha_vencimiento || '—'} · <strong>{d.estado}</strong>
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddBusDoc} className="grid gap-2 border-t border-sand-100 pt-3 sm:grid-cols-4">
              <select
                value={docForm.tipo}
                onChange={(e) => setDocForm((p) => ({ ...p, tipo: e.target.value }))}
                className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              >
                <option value="soat">SOAT</option>
                <option value="revision_tecnomecanica">Revisión tecnomecánica</option>
                <option value="tarjeta_operacion">Tarjeta de operación</option>
              </select>
              <input
                required
                placeholder="Número documento"
                value={docForm.numero}
                onChange={(e) => setDocForm((p) => ({ ...p, numero: e.target.value }))}
                className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
              />
              <input
                required
                type="date"
                value={docForm.fecha_vencimiento}
                onChange={(e) => setDocForm((p) => ({ ...p, fecha_vencimiento: e.target.value }))}
                className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                Renovar / registrar
              </button>
            </form>
          </section>
        ) : null}

        {routeDetail ? (
          <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                Paradas de ruta #{routeDetail.id}: {routeDetail.origen?.ciudad} →{' '}
                {routeDetail.destino?.ciudad}
              </h2>
              <button
                type="button"
                onClick={() => setRouteDetail(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cerrar ✕
              </button>
            </div>

            <ul className="space-y-1.5 text-xs text-slate-700">
              {(routeDetail.paradas || []).length === 0 ? (
                <li className="text-slate-500">Sin paradas intermedias registradas.</li>
              ) : (
                routeDetail.paradas.map((p) => (
                  <li key={p.orden} className="rounded-lg bg-sand-50 px-3 py-2">
                    <strong>{p.orden}.</strong> {p.nombre} ({p.tipo} · +{p.minutos_desde_origen} min)
                  </li>
                ))
              )}
            </ul>

            <form onSubmit={handleAddStop} className="grid gap-2 border-t border-sand-100 pt-3 sm:grid-cols-4">
              <select
                value={newStop.tipo}
                onChange={(e) => setNewStop((p) => ({ ...p, tipo: e.target.value }))}
                className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              >
                <option value="descanso">descanso</option>
                <option value="planilla">planilla</option>
              </select>
              <input
                required
                placeholder="Nombre parada"
                value={newStop.nombre}
                onChange={(e) => setNewStop((p) => ({ ...p, nombre: e.target.value }))}
                className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Minutos desde origen"
                value={newStop.minutos_desde_origen}
                onChange={(e) =>
                  setNewStop((p) => ({ ...p, minutos_desde_origen: e.target.value }))
                }
                className="rounded-xl border border-sand-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                + Agregar parada
              </button>
            </form>
          </section>
        ) : null}

        <section
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs"
        >
          {loading ? (
            <p className="text-sm text-slate-500">Cargando catálogo desde el servidor...</p>
          ) : activeTab === 'terminales' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {terminales.map((t) => (
                <article
                  key={t.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-sand-200 bg-sand-50/40 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-serif text-lg font-semibold text-slate-900">
                        {t.nombre}
                      </h2>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                        {t.estado}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-emerald-800">
                      {t.ciudad}, {t.departamento}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{t.direccion}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          changeAdminTerminalState(
                            t.id,
                            t.estado === 'activa' ? 'inactiva' : 'activa'
                          ),
                        `Terminal ${t.nombre} actualizada.`
                      )
                    }
                    className="self-start rounded-lg border border-sand-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-sand-100"
                  >
                    {t.estado === 'activa' ? 'Desactivar' : 'Activar'}
                  </button>
                </article>
              ))}
            </div>
          ) : activeTab === 'rutas' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sand-200 text-slate-500">
                    <th className="pb-2 pr-3 font-semibold">Corredor</th>
                    <th className="pb-2 pr-3 font-semibold">Distancia</th>
                    <th className="pb-2 pr-3 font-semibold">Duración</th>
                    <th className="pb-2 pr-3 font-semibold">Paradas</th>
                    <th className="pb-2 pr-3 font-semibold">Precio</th>
                    <th className="pb-2 pr-3 font-semibold">Estado</th>
                    <th className="pb-2 font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {rutas.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {r.origen?.ciudad} → {r.destino?.ciudad}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{r.distancia_km} km</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {formatDurationMinutes(r.duracion_estimada_min)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{r.total_paradas}</td>
                      <td className="py-2.5 pr-3 font-semibold text-emerald-900">
                        {formatCop(r.precio)}
                      </td>
                      <td className="py-2.5 pr-3">{r.estado}</td>
                      <td className="py-2.5">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openRouteStops(r.id)}
                            className="rounded-lg border border-sand-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-sand-50"
                          >
                            Paradas
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () =>
                                  changeAdminRouteState(
                                    r.id,
                                    r.estado === 'activa' ? 'inactiva' : 'activa'
                                  ),
                                `Ruta #${r.id} actualizada.`
                              )
                            }
                            className="rounded-lg border border-sand-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-sand-50"
                          >
                            {r.estado === 'activa' ? 'Inactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'buses' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {buses.map((b) => (
                <article key={b.id} className="space-y-3 rounded-2xl border border-sand-200 p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-emerald-900">{b.placa}</span>
                      <span className="rounded-full bg-sand-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {b.estado}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-serif text-lg font-semibold text-slate-900">
                      {b.modelo}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Capacidad: {b.capacidad} sillas · Terminal: {b.terminal_actual?.ciudad}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => openBusDocuments(b.id)}
                      className="rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900"
                    >
                      Documentos
                    </button>
                    <select
                      aria-label={`Estado de ${b.placa}`}
                      value={b.estado}
                      disabled={busy}
                      onChange={(e) =>
                        runAction(
                          () => changeAdminBusState(b.id, e.target.value),
                          `Estado de ${b.placa} actualizado.`
                        )
                      }
                      className="rounded-lg border border-sand-300 bg-white px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value="activo">activo</option>
                      <option value="mantenimiento">mantenimiento</option>
                      <option value="inactivo">inactivo</option>
                    </select>
                    <select
                      aria-label={`Ubicación de ${b.placa}`}
                      value={b.terminal_actual?.id || ''}
                      disabled={busy}
                      onChange={(e) =>
                        runAction(
                          () => changeAdminBusLocation(b.id, e.target.value),
                          `Ubicación de ${b.placa} actualizada.`
                        )
                      }
                      className="rounded-lg border border-sand-300 bg-white px-2 py-1 text-[11px]"
                    >
                      {terminales.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.ciudad} - {t.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sand-200 text-slate-500">
                    <th className="pb-2 pr-3 font-semibold">Nombre</th>
                    <th className="pb-2 pr-3 font-semibold">Documento</th>
                    <th className="pb-2 pr-3 font-semibold">Licencia</th>
                    <th className="pb-2 pr-3 font-semibold">Vencimiento</th>
                    <th className="pb-2 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {conductores.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.nombre}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {c.tipo_documento} {c.numero_documento}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {c.numero_licencia} ({c.categoria_licencia})
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.vencimiento_licencia}</td>
                      <td className="py-2.5">
                        <select
                          aria-label={`Estado conductor ${c.nombre}`}
                          value={c.estado}
                          disabled={busy}
                          onChange={(e) =>
                            runAction(
                              () => changeAdminConductorState(c.id, e.target.value),
                              `Estado de ${c.nombre} actualizado.`
                            )
                          }
                          className="rounded-lg border border-sand-300 bg-white px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="activo">activo</option>
                          <option value="inactivo">inactivo</option>
                          <option value="suspendido">suspendido</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
