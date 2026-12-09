import { useEffect, useState } from 'react';
import {
  listAdminBuses,
  listAdminConductors,
  listAdminRoutes,
  listAdminTerminals,
} from '../../api/admin';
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
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listAdminTerminals({ tamano: 50 }, controller.signal),
      listAdminRoutes({ tamano: 50 }, controller.signal),
      listAdminBuses({ tamano: 50 }, controller.signal),
      listAdminConductors({ tamano: 50 }, controller.signal),
    ])
      .then(([termRes, routeRes, busRes, condRes]) => {
        if (controller.signal.aborted) return;
        setTerminales(termRes?.items || []);
        setRutas(routeRes?.items || []);
        setBuses(busRes?.items || []);
        setConductores(condRes?.items || []);
        setErrorMsg('');
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.message || 'Error al consultar catálogo de flota y rutas.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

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
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(TABS[(currentIndex - 1 + TABS.length) % TABS.length].id);
    }
  }

  return (
    <AppShell
      title="Flota, conductores, terminales y rutas"
      subtitle="Inventario oficial sincronizado con los endpoints administrativos de Trans-Inter-backend."
    >
      <div className="space-y-6">
        {errorMsg && (
          <div role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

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
                onClick={() => setActiveTab(tab.id)}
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

        <section
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="rounded-2xl border border-sand-200 bg-white p-6 shadow-xs"
        >
          {loading ? (
            <p className="text-sm text-slate-500">Cargando catálogo desde el servidor...</p>
          ) : activeTab === 'terminales' ? (
            terminales.length === 0 ? (
              <p className="text-sm text-slate-500">No hay terminales registradas.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {terminales.map((t) => (
                  <article
                    key={t.id}
                    className="rounded-2xl border border-sand-200 bg-sand-50/40 p-4"
                  >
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
                  </article>
                ))}
              </div>
            )
          ) : activeTab === 'rutas' ? (
            rutas.length === 0 ? (
              <p className="text-sm text-slate-500">No hay rutas registradas todavía.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand-200 text-slate-500">
                      <th className="pb-2 pr-3 font-semibold">Corredor</th>
                      <th className="pb-2 pr-3 font-semibold">Distancia</th>
                      <th className="pb-2 pr-3 font-semibold">Duración</th>
                      <th className="pb-2 pr-3 font-semibold">Paradas</th>
                      <th className="pb-2 pr-3 font-semibold">Precio</th>
                      <th className="pb-2 font-semibold">Estado</th>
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
                        <td className="py-2.5">{r.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'buses' ? (
            buses.length === 0 ? (
              <p className="text-sm text-slate-500">No hay buses registrados todavía.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {buses.map((b) => (
                  <article key={b.id} className="rounded-2xl border border-sand-200 p-4">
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
                      Capacidad: {b.capacidad} sillas · Terminal actual:{' '}
                      {b.terminal_actual?.ciudad}
                    </p>
                  </article>
                ))}
              </div>
            )
          ) : conductores.length === 0 ? (
            <p className="text-sm text-slate-500">No hay conductores registrados todavía.</p>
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
                      <td className="py-2.5">{c.estado}</td>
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
