import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyPurchaseDetail, listMyPurchases } from '../../api/reservas';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { formatDateTimeBogota } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

const ESTADOS_COMPRA = [
  { value: '', label: 'Todas' },
  { value: 'pagada', label: 'Pagada' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'parcialmente_cancelada', label: 'Parcialmente cancelada' },
  { value: 'cancelada', label: 'Cancelada' },
  { value: 'expirada', label: 'Expirada' },
  { value: 'abandonada', label: 'Abandonada' },
];

export function MyPurchasesPage() {
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [compras, setCompras] = useState([]);
  const [total, setTotal] = useState(0);
  const [selectedDetalle, setSelectedDetalle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    listMyPurchases({ pagina: 1, tamano: 30, estado: estadoFiltro || undefined }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setCompras(res?.items || []);
        setTotal(res?.total || 0);
        setErrorMsg('');
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.detail || 'No pudimos cargar tus compras.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [estadoFiltro]);

  async function openDetail(compraId) {
    setLoadingDetalle(true);
    try {
      const det = await getMyPurchaseDetail(compraId);
      setSelectedDetalle(det);
    } catch (err) {
      setErrorMsg(err?.detail || 'No pudimos consultar el detalle de la compra.');
    } finally {
      setLoadingDetalle(false);
    }
  }

  return (
    <AppShell sectionTitle="Mis compras">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
              Historial de pasajero
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#172e2a]">
              Mis compras ({total})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="compra-estado-filter" className="text-xs font-bold text-[#53675d]">
              Filtrar estado:
            </label>
            <select
              id="compra-estado-filter"
              value={estadoFiltro}
              onChange={(e) => {
                setLoading(true);
                setEstadoFiltro(e.target.value);
              }}
              className="rounded-xl border border-[#dce3d9] bg-white px-3 py-2 text-xs font-semibold text-[#172e2a]"
            >
              {ESTADOS_COMPRA.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-3 lg:col-span-7">
            {loading ? (
              <div className="rounded-2xl border border-[#e3e7df] bg-white p-6 text-sm text-[#72817a]">
                Cargando compras…
              </div>
            ) : compras.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#cfd8cc] bg-white p-8 text-center text-sm text-[#72817a]">
                No tienes compras registradas con este filtro.{' '}
                <Link to="/viajes" className="font-bold text-[#143c35] underline">
                  Explorar viajes disponibles
                </Link>
              </div>
            ) : (
              compras.map((c) => {
                const isSelected = selectedDetalle?.id === c.id;
                return (
                  <article
                    key={c.id}
                    className={`rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-[#143c35] bg-[#f6fbf2] ring-2 ring-[#143c35]/15'
                        : 'border-[#e3e7df] bg-white hover:border-[#8cae73]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#72817a]">
                          Compra #{c.id} · Viaje #{c.viaje_id}
                        </p>
                        <p className="mt-0.5 font-serif text-xl font-semibold text-[#172e2a]">
                          {formatCop(c.total)}
                        </p>
                        <p className="mt-0.5 text-xs text-[#72817a]">
                          Creada: {formatDateTimeBogota(c.creado_en)}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <span className="rounded-full bg-[#edf2e7] px-3 py-1 text-[11px] font-bold uppercase text-[#143c35]">
                          {c.estado}
                        </span>
                        <div className="flex gap-2">
                          {c.estado === 'pendiente' ? (
                            <Link
                              to="/reservas/activa"
                              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                            >
                              Completar pago
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openDetail(c.id)}
                            className="rounded-lg border border-[#dce3d9] bg-white px-3 py-1.5 text-xs font-bold text-[#172e2a] hover:bg-[#edf2e7]"
                          >
                            Ver detalle
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <aside className="rounded-2xl border border-[#e3e7df] bg-white p-6 lg:col-span-5">
            <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
              Detalle de compra
            </h2>
            {loadingDetalle ? (
              <p className="mt-3 text-sm text-[#72817a]">Cargando detalle…</p>
            ) : !selectedDetalle ? (
              <p className="mt-3 text-xs text-[#72817a]">
                Selecciona una compra de la lista para ver el trayecto, los pasajeros y los enlaces a
                tus tiquetes.
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                <div className="rounded-xl bg-[#fafbf8] p-3.5">
                  <p className="font-bold text-[#143c35]">
                    {selectedDetalle.viaje.origen_ciudad} → {selectedDetalle.viaje.destino_ciudad}
                  </p>
                  <p className="mt-1 text-[#53675d]">
                    Salida: {formatDateTimeBogota(selectedDetalle.viaje.salida_programada)}
                  </p>
                  <p className="text-[#53675d]">
                    Estado viaje: <strong>{selectedDetalle.viaje.estado}</strong>
                  </p>
                </div>

                <div>
                  <p className="font-bold uppercase tracking-wider text-[#72817a]">
                    Pasajeros ({selectedDetalle.detalles?.length || 0})
                  </p>
                  <ul className="mt-2 divide-y divide-[#edf0e9]">
                    {(selectedDetalle.detalles || []).map((d) => (
                      <li key={d.id} className="flex justify-between py-2">
                        <span>
                          <strong>#{d.silla_numero}</strong> · {d.pasajero_nombre} (
                          {d.pasajero_tipo_documento} {d.pasajero_numero_documento})
                        </span>
                        <span className="font-semibold text-[#143c35]">
                          {formatCop(d.precio)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[#edf0e9] pt-3">
                  <Link
                    to={`/mis-tiquetes?viaje_id=${selectedDetalle.viaje_id}`}
                    className="rounded-xl bg-[#143c35] px-4 py-2 font-bold text-white hover:bg-[#245d4f]"
                  >
                    Ver tiquetes de este viaje
                  </Link>
                  {selectedDetalle.reserva ? (
                    <Link
                      to={`/reservas/${selectedDetalle.reserva.id}`}
                      className="rounded-xl border border-[#dce3d9] bg-white px-4 py-2 font-bold text-[#172e2a] hover:bg-[#edf2e7]"
                    >
                      Reserva #{selectedDetalle.reserva.id}
                    </Link>
                  ) : null}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
