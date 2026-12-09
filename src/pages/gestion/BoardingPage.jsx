import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  finishOperationTrip,
  listOperationTrips,
  listTripBoardingManifest,
  startOperationTrip,
  validateBoardingCode,
} from '../../api/viajes';
import { CopyButton } from '../../components/common/CopyButton';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { formatDateTimeBogota, formatTimeBogota } from '../../utils/fechasBogota';

const ESTADOS_MANIFIESTO = [
  { value: '', label: 'Todos los estados' },
  { value: 'emitido', label: 'Emitido (por abordar)' },
  { value: 'abordado', label: 'Abordado' },
  { value: 'no_presentado', label: 'No presentado' },
  { value: 'cancelado', label: 'Cancelado' },
];

export function BoardingPage() {
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [manifest, setManifest] = useState([]);
  const [manifestTotal, setManifestTotal] = useState(0);
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [searchQ, setSearchQ] = useState('');

  const [codigoInput, setCodigoInput] = useState('');
  const [lastBoarded, setLastBoarded] = useState(null);

  const [loadingTrips, setLoadingTrips] = useState(true);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadTrips = useCallback(async (signal) => {
    try {
      const res = await listOperationTrips({ tamano: 50 }, signal);
      if (signal?.aborted) return;
      const items = res?.items || [];
      setTrips(items);
      setSelectedTripId((prev) => {
        if (prev && items.some((t) => t.id === prev)) return prev;
        return items[0]?.id ?? null;
      });
    } catch (err) {
      if (!signal?.aborted && err?.name !== 'AbortError') {
        setErrorMsg(err?.detail || 'No pudimos cargar los viajes operativos.');
      }
    } finally {
      if (!signal?.aborted) setLoadingTrips(false);
    }
  }, []);

  const loadManifest = useCallback(
    async (tripId, signal) => {
      if (!tripId) {
        setManifest([]);
        setManifestTotal(0);
        return;
      }
      try {
        const res = await listTripBoardingManifest(
          tripId,
          {
            tamano: 100,
            estado: estadoFiltro || undefined,
            q: searchQ.trim() || undefined,
          },
          signal
        );
        if (signal?.aborted) return;
        setManifest(res?.items || []);
        setManifestTotal(res?.total || 0);
      } catch (err) {
        if (!signal?.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.detail || 'No pudimos cargar el manifiesto de pasajeros.');
        }
      } finally {
        if (!signal?.aborted) setLoadingManifest(false);
      }
    },
    [estadoFiltro, searchQ]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) loadTrips(controller.signal);
    });
    return () => controller.abort();
  }, [loadTrips]);

  useEffect(() => {
    if (!selectedTripId) return undefined;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setLoadingManifest(true);
        loadManifest(selectedTripId, controller.signal);
      }
    });
    return () => controller.abort();
  }, [selectedTripId, loadManifest]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || null,
    [trips, selectedTripId]
  );

  async function handleValidateCode(rawCode) {
    const code = String(rawCode ?? '').trim();
    if (!code) {
      setErrorMsg('Ingresa o escanea el código del tiquete para validar el abordaje.');
      return;
    }
    setBusyAction(true);
    setErrorMsg('');
    setSuccessMsg('');
    setLastBoarded(null);
    try {
      const res = await validateBoardingCode(code);
      setLastBoarded(res);
      setSuccessMsg(
        `Abordaje registrado: ${res.pasajero_nombre} · Silla #${res.silla_numero} (Viaje #${res.viaje_id}).`
      );
      setCodigoInput('');
      if (selectedTripId) {
        await Promise.all([loadManifest(selectedTripId), loadTrips()]);
      }
    } catch (err) {
      setErrorMsg(err?.detail || 'No se pudo validar el abordaje de ese tiquete.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleTripStateAction(actionType) {
    if (!selectedTrip) return;
    setBusyAction(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const updated =
        actionType === 'iniciar'
          ? await startOperationTrip(selectedTrip.id)
          : await finishOperationTrip(selectedTrip.id);
      setSuccessMsg(
        actionType === 'iniciar'
          ? `Viaje #${updated.id} iniciado correctamente (en curso).`
          : `Viaje #${updated.id} finalizado correctamente.`
      );
      await loadTrips();
      if (actionType === 'iniciar') {
        await loadManifest(updated.id);
      }
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible actualizar el estado del viaje.');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <AppShell sectionTitle="Abordaje y despacho">
      <div className="space-y-6">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
            Operación en terminal
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#172e2a]">
            Control de abordaje y despacho
          </h1>
          <p className="mt-1 text-sm text-[#72817a]">
            Valida tiquetes por código/QR, gestiona el manifiesto de pasajeros e inicia o finaliza
            salidas en curso.
          </p>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}
        {successMsg ? <FormAlert variant="success">{successMsg}</FormAlert> : null}

        {/* VALIDACION POR CODIGO / QR */}
        <section className="rounded-2xl border border-[#e3e7df] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
            Validación rápida por código / QR
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleValidateCode(codigoInput);
            }}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[260px] flex-1">
              <label htmlFor="abordaje-codigo" className="block text-xs font-bold text-[#53675d]">
                Código de tiquete
              </label>
              <input
                id="abordaje-codigo"
                type="text"
                value={codigoInput}
                onChange={(e) => setCodigoInput(e.target.value)}
                placeholder="Ej. VIA-2026-001001"
                className="mt-1 w-full rounded-xl border border-[#dce3d9] bg-white px-3.5 py-2.5 font-mono text-sm text-[#172e2a]"
              />
            </div>
            <button
              type="submit"
              disabled={busyAction || !codigoInput.trim()}
              className="rounded-xl bg-[#143c35] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:opacity-50"
            >
              {busyAction ? 'Validando…' : 'Validar abordaje'}
            </button>
          </form>

          {lastBoarded ? (
            <div className="mt-4 grid gap-3 rounded-xl border border-[#cbe2bc] bg-[#f4faef] p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="text-[#72817a]">Pasajero</span>
                <p className="font-bold text-[#172e2a]">{lastBoarded.pasajero_nombre}</p>
              </div>
              <div>
                <span className="text-[#72817a]">Documento</span>
                <p className="font-semibold text-[#172e2a]">
                  {lastBoarded.pasajero_tipo_documento} {lastBoarded.pasajero_numero_documento}
                </p>
              </div>
              <div>
                <span className="text-[#72817a]">Silla asignada</span>
                <p className="font-bold text-[#143c35]">#{lastBoarded.silla_numero}</p>
              </div>
              <div>
                <span className="text-[#72817a]">Hora de abordaje</span>
                <p className="font-semibold text-[#172e2a]">
                  {formatDateTimeBogota(lastBoarded.abordado_en)}
                </p>
              </div>
            </div>
          ) : null}
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* SELECTOR DE VIAJES OPERATIVOS */}
          <section className="space-y-3 rounded-2xl border border-[#e3e7df] bg-white p-5 lg:col-span-5">
            <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
              Viajes en operación ({trips.length})
            </h2>
            {loadingTrips ? (
              <p className="text-sm text-[#72817a]">Cargando viajes programados y en curso…</p>
            ) : trips.length === 0 ? (
              <p className="text-sm text-[#72817a]">No hay viajes programados ni en curso.</p>
            ) : (
              <div className="max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
                {trips.map((t) => {
                  const active = t.id === selectedTripId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTripId(t.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#143c35] bg-[#f4faef] ring-2 ring-[#143c35]/15'
                          : 'border-[#e3e7df] bg-white hover:border-[#8cae73]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#143c35]">
                          #{t.id} · {t.bus?.placa}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            t.estado === 'en_curso'
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-sand-100 text-slate-700'
                          }`}
                        >
                          {t.estado}
                        </span>
                      </div>
                      <p className="mt-1 font-serif text-base font-semibold text-[#172e2a]">
                        {t.ruta?.origen?.ciudad} → {t.ruta?.destino?.ciudad}
                      </p>
                      <p className="mt-0.5 text-xs text-[#72817a]">
                        Salida {formatDateTimeBogota(t.salida_programada)} · {t.sillas_libres}/
                        {t.capacidad} libres
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* MANIFIESTO Y ACCIONES DEL VIAJE SELECCIONADO */}
          <section className="space-y-4 rounded-2xl border border-[#e3e7df] bg-white p-5 lg:col-span-7">
            {selectedTrip ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0e9] pb-4">
                  <div>
                    <p className="text-xs font-bold text-[#143c35]">
                      Viaje #{selectedTrip.id} · {selectedTrip.bus?.placa} ({selectedTrip.conductor?.nombre})
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
                      {selectedTrip.ruta?.origen?.ciudad} → {selectedTrip.ruta?.destino?.ciudad}
                    </h2>
                    <p className="text-xs text-[#72817a]">
                      Salida: {formatTimeBogota(selectedTrip.salida_programada)} · Estado:{' '}
                      <strong>{selectedTrip.estado}</strong>
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {selectedTrip.estado === 'programado' ? (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleTripStateAction('iniciar')}
                        className="rounded-xl bg-[#143c35] px-4 py-2 text-xs font-bold text-white hover:bg-[#245d4f] disabled:opacity-50"
                      >
                        Iniciar viaje
                      </button>
                    ) : null}
                    {selectedTrip.estado === 'en_curso' ? (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleTripStateAction('finalizar')}
                        className="rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
                      >
                        Finalizar viaje
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Buscar código, pasajero o documento…"
                    className="min-w-[200px] flex-1 rounded-xl border border-[#dce3d9] px-3 py-2 text-xs text-[#172e2a]"
                  />
                  <select
                    value={estadoFiltro}
                    onChange={(e) => setEstadoFiltro(e.target.value)}
                    className="rounded-xl border border-[#dce3d9] bg-white px-3 py-2 text-xs font-semibold text-[#172e2a]"
                  >
                    {ESTADOS_MANIFIESTO.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-xs font-bold text-[#72817a]">
                  Tiquetes en manifiesto: {manifestTotal}
                </p>

                {loadingManifest ? (
                  <p className="text-sm text-[#72817a]">Cargando pasajeros…</p>
                ) : manifest.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#dce3d9] p-4 text-xs text-[#72817a]">
                    No hay tiquetes coincidentes en este viaje.
                  </p>
                ) : (
                  <div className="via-table-scroll">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#edf0e9] text-[#72817a]">
                          <th className="pb-2 pr-2 font-semibold">Silla</th>
                          <th className="pb-2 pr-2 font-semibold">Código</th>
                          <th className="pb-2 pr-2 font-semibold">Pasajero</th>
                          <th className="pb-2 pr-2 font-semibold">Estado</th>
                          <th className="pb-2 font-semibold">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edf0e9]">
                        {manifest.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 pr-2 font-bold text-[#143c35]">
                              #{item.silla_numero}
                            </td>
                            <td className="py-2 pr-2 font-mono">
                              <span className="inline-flex items-center gap-1">
                                <span>{item.codigo}</span>
                                <CopyButton value={item.codigo} label={`Copiar ${item.codigo}`} />
                              </span>
                            </td>
                            <td className="py-2 pr-2">
                              <div className="font-semibold text-[#172e2a]">
                                {item.pasajero_nombre}
                              </div>
                              <div className="text-[11px] text-[#72817a]">
                                {item.pasajero_tipo_documento} {item.pasajero_numero_documento}
                              </div>
                            </td>
                            <td className="py-2 pr-2">
                              <span className="rounded-full bg-[#edf2e7] px-2 py-0.5 font-semibold text-[#143c35]">
                                {item.estado}
                              </span>
                            </td>
                            <td className="py-2">
                              {item.estado === 'emitido' && selectedTrip.estado === 'programado' ? (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleValidateCode(item.codigo)}
                                  className="rounded-lg bg-[#143c35] px-2.5 py-1 font-bold text-white hover:bg-[#245d4f] disabled:opacity-50"
                                >
                                  Abordar
                                </button>
                              ) : item.abordado_en ? (
                                <span className="text-[11px] text-[#72817a]">
                                  {formatTimeBogota(item.abordado_en)}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-[#72817a]">
                Selecciona un viaje operativo de la izquierda para ver su manifiesto.
              </p>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
