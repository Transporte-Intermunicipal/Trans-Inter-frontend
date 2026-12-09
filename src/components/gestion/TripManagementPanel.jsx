import { useEffect, useState } from 'react';
import {
  listAdminBuses,
  listAdminConductors,
  listAdminRoutes,
} from '../../api/admin';
import {
  cancelAdminTrip,
  changeAdminTripConductor,
  createAdminTrip,
  listAdminTripReschedules,
  rescheduleAdminTrip,
} from '../../api/viajes';
import {
  bogotaLocalInputToIso,
  formatDateTimeBogota,
  toBogotaLocalInput,
} from '../../utils/fechasBogota';
import { FormAlert } from '../common/FormAlert';

export function TripManagementPanel({
  showCreate,
  onCloseCreate,
  selectedTrip,
  onCloseSelected,
  onSuccess,
}) {
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState([]);
  const [conductors, setConductors] = useState([]);
  const [reschedules, setReschedules] = useState([]);

  const [rutaId, setRutaId] = useState('');
  const [busId, setBusId] = useState('');
  const [conductorId, setConductorId] = useState('');
  const [salidaLocal, setSalidaLocal] = useState('');

  const [actionMode, setActionMode] = useState('reprogramar');
  const [reprogSalidaLocal, setReprogSalidaLocal] = useState(() =>
    selectedTrip ? toBogotaLocalInput(selectedTrip.salida_programada) : ''
  );
  const [reprogMotivo, setReprogMotivo] = useState('');
  const [nextConductorId, setNextConductorId] = useState(() =>
    selectedTrip?.conductor?.id ? String(selectedTrip.conductor.id) : ''
  );
  const [cancelMotivo, setCancelMotivo] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!showCreate && !selectedTrip) return undefined;
    const controller = new AbortController();
    Promise.all([
      listAdminRoutes({ estado: 'activa', tamano: 50 }, controller.signal),
      listAdminBuses({ estado: 'activo', tamano: 50 }, controller.signal),
      listAdminConductors({ estado: 'activo', tamano: 50 }, controller.signal),
    ])
      .then(([rRes, bRes, cRes]) => {
        if (controller.signal.aborted) return;
        const rItems = rRes?.items || [];
        const bItems = bRes?.items || [];
        const cItems = cRes?.items || [];
        setRoutes(rItems);
        setBuses(bItems);
        setConductors(cItems);
        setRutaId((prev) => prev || (rItems[0]?.id ? String(rItems[0].id) : ''));
        setBusId((prev) => prev || (bItems[0]?.id ? String(bItems[0].id) : ''));
        setConductorId((prev) => prev || (cItems[0]?.id ? String(cItems[0].id) : ''));
      })
      .catch(() => {});

    return () => controller.abort();
  }, [showCreate, selectedTrip]);

  useEffect(() => {
    if (!selectedTrip) return undefined;
    const controller = new AbortController();
    listAdminTripReschedules(selectedTrip.id, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setReschedules(Array.isArray(res) ? res : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setReschedules([]);
      });
    return () => controller.abort();
  }, [selectedTrip]);

  if (!showCreate && !selectedTrip) return null;

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!rutaId || !busId || !conductorId || !salidaLocal) {
      setErrorMsg('Completa ruta, bus, conductor y fecha/hora de salida.');
      return;
    }
    setBusy(true);
    try {
      const created = await createAdminTrip({
        ruta_id: Number(rutaId),
        bus_id: Number(busId),
        conductor_id: Number(conductorId),
        salida_programada: bogotaLocalInputToIso(salidaLocal),
      });
      setSalidaLocal('');
      onSuccess?.(`Viaje #${created.id} programado correctamente.`);
      onCloseCreate?.();
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible programar el viaje.');
    } finally {
      setBusy(false);
    }
  }

  async function handleManageSubmit(e) {
    e.preventDefault();
    if (!selectedTrip) return;
    setErrorMsg('');
    setBusy(true);
    try {
      if (actionMode === 'reprogramar') {
        if (!reprogSalidaLocal || reprogMotivo.trim().length < 5) {
          setErrorMsg('Indica la nueva salida y un motivo (mínimo 5 caracteres).');
          setBusy(false);
          return;
        }
        const res = await rescheduleAdminTrip(selectedTrip.id, {
          salida_nueva: bogotaLocalInputToIso(reprogSalidaLocal),
          motivo: reprogMotivo,
        });
        onSuccess?.(
          `Viaje #${selectedTrip.id} reprogramado (${res.diferencia_min} min de diferencia${res.habilita_reembolso_cien ? ' · habilita reembolso 100%' : ''}).`
        );
      } else if (actionMode === 'conductor') {
        if (!nextConductorId) {
          setErrorMsg('Selecciona el nuevo conductor.');
          setBusy(false);
          return;
        }
        await changeAdminTripConductor(selectedTrip.id, Number(nextConductorId));
        onSuccess?.(`Conductor del viaje #${selectedTrip.id} actualizado correctamente.`);
      } else if (actionMode === 'cancelar') {
        if (cancelMotivo.trim().length < 5) {
          setErrorMsg('Ingresa un motivo de cancelación de al menos 5 caracteres.');
          setBusy(false);
          return;
        }
        const res = await cancelAdminTrip(selectedTrip.id, cancelMotivo);
        onSuccess?.(
          `Viaje #${res.viaje_id} cancelado (${res.reservas_liberadas} reservas liberadas, ${res.tiquetes_cancelados} tiquetes cancelados, ${res.reembolsos_creados} reembolsos creados).`
        );
      }
      onCloseSelected?.();
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible ejecutar la acción sobre el viaje.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#b9cbb8] bg-white p-5 shadow-xs">
      {errorMsg ? (
        <div className="mb-4">
          <FormAlert variant="error">{errorMsg}</FormAlert>
        </div>
      ) : null}

      {showCreate ? (
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-slate-900">
              Programar nuevo viaje
            </h2>
            <button
              type="button"
              onClick={onCloseCreate}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cerrar ✕
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div>
              <label htmlFor="new-viaje-ruta" className="block text-xs font-semibold text-slate-600">
                Ruta activa
              </label>
              <select
                id="new-viaje-ruta"
                value={rutaId}
                onChange={(e) => setRutaId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.origen?.ciudad} → {r.destino?.ciudad} ({r.duracion_estimada_min} min)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-viaje-bus" className="block text-xs font-semibold text-slate-600">
                Bus activo
              </label>
              <select
                id="new-viaje-bus"
                value={busId}
                onChange={(e) => setBusId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              >
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.placa} · {b.modelo} ({b.capacidad} sillas)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-viaje-conductor"
                className="block text-xs font-semibold text-slate-600"
              >
                Conductor activo
              </label>
              <select
                id="new-viaje-conductor"
                value={conductorId}
                onChange={(e) => setConductorId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              >
                {conductors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.categoria_licencia})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-viaje-salida"
                className="block text-xs font-semibold text-slate-600"
              >
                Salida (hora Colombia)
              </label>
              <input
                id="new-viaje-salida"
                type="datetime-local"
                value={salidaLocal}
                onChange={(e) => setSalidaLocal(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-emerald-800 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {busy ? 'Guardando…' : 'Crear viaje'}
            </button>
          </div>
        </form>
      ) : selectedTrip ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-slate-900">
                Gestionar viaje #{selectedTrip.id}: {selectedTrip.ruta?.origen?.ciudad} →{' '}
                {selectedTrip.ruta?.destino?.ciudad}
              </h2>
              <p className="text-xs text-slate-500">
                Salida actual: {formatDateTimeBogota(selectedTrip.salida_programada)} · Bus{' '}
                {selectedTrip.bus?.placa} · Conductor {selectedTrip.conductor?.nombre}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseSelected}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cerrar ✕
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'reprogramar', label: 'Reprogramar horario' },
              { id: 'conductor', label: 'Cambiar conductor' },
              { id: 'cancelar', label: 'Cancelar viaje' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setActionMode(m.id);
                  setErrorMsg('');
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  actionMode === m.id
                    ? 'bg-emerald-800 text-white'
                    : 'border border-sand-300 bg-white text-slate-700 hover:bg-sand-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleManageSubmit} className="grid gap-3 md:grid-cols-3">
            {actionMode === 'reprogramar' ? (
              <>
                <div>
                  <label
                    htmlFor="reprog-salida"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    Nueva salida (hora Colombia)
                  </label>
                  <input
                    id="reprog-salida"
                    type="datetime-local"
                    value={reprogSalidaLocal}
                    onChange={(e) => setReprogSalidaLocal(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="reprog-motivo"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    Motivo de reprogramación
                  </label>
                  <input
                    id="reprog-motivo"
                    type="text"
                    minLength={5}
                    maxLength={300}
                    value={reprogMotivo}
                    onChange={(e) => setReprogMotivo(e.target.value)}
                    placeholder="Ej. Ajuste operativo en terminal de origen"
                    required
                    className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
                  />
                </div>
              </>
            ) : actionMode === 'conductor' ? (
              <div className="md:col-span-2">
                <label htmlFor="chg-cond" className="block text-xs font-semibold text-slate-600">
                  Nuevo conductor
                </label>
                <select
                  id="chg-cond"
                  value={nextConductorId}
                  onChange={(e) => setNextConductorId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs"
                >
                  {conductors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.categoria_licencia})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="md:col-span-2">
                <label
                  htmlFor="cancel-viaje-motivo"
                  className="block text-xs font-semibold text-slate-600"
                >
                  Motivo de cancelación (emite reembolso 100%)
                </label>
                <input
                  id="cancel-viaje-motivo"
                  type="text"
                  minLength={5}
                  maxLength={300}
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                  placeholder="Ej. Novedad mecánica preventiva"
                  required
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="flex items-end md:col-span-3">
              <button
                type="submit"
                disabled={busy}
                className={`rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  actionMode === 'cancelar'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-emerald-800 hover:bg-emerald-900'
                }`}
              >
                {busy ? 'Aplicando…' : 'Confirmar acción'}
              </button>
            </div>
          </form>

          {reschedules.length > 0 ? (
            <div className="border-t border-sand-200 pt-3 text-xs">
              <p className="font-bold text-slate-600">
                Historial de reprogramaciones ({reschedules.length})
              </p>
              <ul className="mt-1.5 space-y-1 text-slate-500">
                {reschedules.map((r) => (
                  <li key={r.id}>
                    {formatDateTimeBogota(r.salida_anterior)} →{' '}
                    {formatDateTimeBogota(r.salida_nueva)} ({r.motivo})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
