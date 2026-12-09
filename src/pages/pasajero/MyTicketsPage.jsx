import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPublicRefundPolicy } from '../../api/reservas';
import {
  cancelMyTicket,
  fetchTicketQrBlobUrl,
  getTicketDetail,
  listMyTickets,
  previewTicketCancellation,
} from '../../api/tiquetes';
import logoImg from '../../assets/img/logo.jpg';
import { CopyButton } from '../../components/common/CopyButton';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { attachDialogBackdropDismiss, closeTopLayerDialog } from '../../utils/dialogTopLayer';
import {
  formatDateTimeBogota,
  formatDurationMinutes,
  parseUtcDate,
} from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';
import { printTicketPass } from '../../utils/printTicket';

const ESTADOS_TIQUETE = [
  { value: '', label: 'Todos' },
  { value: 'emitido', label: 'Emitido' },
  { value: 'abordado', label: 'Abordado' },
  { value: 'no_presentado', label: 'No presentado' },
  { value: 'cancelado', label: 'Cancelado' },
  { value: 'cancelado_por_empresa', label: 'Cancelado por empresa' },
];

function formatElapsedSincePurchase(createdAt) {
  const purchasedDate = parseUtcDate(createdAt);
  if (!purchasedDate) return 'No disponible';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - purchasedDate.getTime()) / 60000));
  if (diffMinutes < 1) return 'Menos de 1 minuto';
  if (diffMinutes >= 1440) {
    const days = Math.floor(diffMinutes / 1440);
    const remMinutes = diffMinutes % 1440;
    const remText = remMinutes >= 60 ? ` y ${formatDurationMinutes(remMinutes)}` : '';
    return `${days} ${days === 1 ? 'día' : 'días'}${remText}`;
  }
  return formatDurationMinutes(diffMinutes);
}

function formatRefundTierLabel(rango, nextMin) {
  const minHours = Math.round((Number(rango.minutos_minimos) || 0) / 60);
  if (minHours <= 0) {
    const upperHours = nextMin ? Math.round(nextMin / 60) : 2;
    return `Menos de ${upperHours} horas antes de la salida`;
  }
  if (nextMin && nextMin > rango.minutos_minimos) {
    const maxHours = Math.round(nextMin / 60);
    return `Entre ${minHours} y ${maxHours} horas antes de la salida`;
  }
  return `${minHours} horas o más antes de la salida`;
}

export function MyTicketsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const viajeIdFilter = searchParams.get('viaje_id') || '';

  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [tiquetes, setTiquetes] = useState([]);
  const [total, setTotal] = useState(0);
  const [politica, setPolitica] = useState(null);

  const [detailTicket, setDetailTicket] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [cancelPreview, setCancelPreview] = useState(null);
  const [cancelTargetTicket, setCancelTargetTicket] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busyModal, setBusyModal] = useState(false);
  const [busyCancel, setBusyCancel] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const cancelDialogRef = useRef(null);
  const printDialogRef = useRef(null);
  const cancelTitleId = useId();
  const printTitleId = useId();

  const loadTickets = useCallback(
    async (signal) => {
      try {
        const res = await listMyTickets(
          {
            pagina: 1,
            tamano: 30,
            estado: estadoFiltro || undefined,
            viaje_id: viajeIdFilter || undefined,
          },
          signal
        );
        if (signal?.aborted) return;
        setTiquetes(res?.items || []);
        setTotal(res?.total || 0);
        setErrorMsg('');
      } catch (err) {
        if (!signal?.aborted && err?.name !== 'AbortError') {
          setErrorMsg(err?.detail || 'No pudimos cargar tus tiquetes.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [estadoFiltro, viajeIdFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        loadTickets(controller.signal);
      }
    });
    return () => controller.abort();
  }, [loadTickets]);

  useEffect(() => {
    const controller = new AbortController();
    getPublicRefundPolicy(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setPolitica(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (qrUrl) URL.revokeObjectURL(qrUrl);
    };
  }, [qrUrl]);

  useEffect(() => {
    const dialog = cancelDialogRef.current;
    if (!dialog) return;
    if (cancelPreview) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open) {
      closeTopLayerDialog(dialog);
    }
  }, [cancelPreview]);

  useEffect(() => {
    const dialog = cancelDialogRef.current;
    if (!dialog) return undefined;
    return attachDialogBackdropDismiss(dialog, () => {
      setCancelPreview(null);
      setCancelTargetTicket(null);
    });
  }, []);

  useEffect(() => {
    const dialog = printDialogRef.current;
    if (!dialog) return;
    if (printModalOpen && detailTicket) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open) {
      closeTopLayerDialog(dialog);
    }
  }, [printModalOpen, detailTicket]);

  useEffect(() => {
    const dialog = printDialogRef.current;
    if (!dialog) return undefined;
    return attachDialogBackdropDismiss(dialog, () => setPrintModalOpen(false));
  }, []);

  async function handlePrintTicket() {
    if (!detailTicket) return;
    const { opened } = await printTicketPass(detailTicket, qrUrl);
    if (!opened) {
      setPrintModalOpen(true);
    }
  }

  async function closeCancelModal() {
    await closeTopLayerDialog(cancelDialogRef.current);
    setCancelPreview(null);
    setCancelTargetTicket(null);
  }

  function clearSelectedTicket() {
    if (qrUrl) {
      URL.revokeObjectURL(qrUrl);
      setQrUrl('');
    }
    setDetailTicket(null);
  }

  async function handleInspectTicket(tiqueteId) {
    setBusyModal(true);
    setErrorMsg('');
    if (qrUrl) {
      URL.revokeObjectURL(qrUrl);
      setQrUrl('');
    }
    try {
      const [det, blobUrl] = await Promise.all([
        getTicketDetail(tiqueteId),
        fetchTicketQrBlobUrl(tiqueteId).catch(() => ''),
      ]);
      setDetailTicket(det);
      setQrUrl(blobUrl);
    } catch (err) {
      setErrorMsg(err?.detail || 'No pudimos abrir el pasabordo del tiquete.');
    } finally {
      setBusyModal(false);
    }
  }

  async function handleStartCancel(ticket) {
    setBusyModal(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const preview = await previewTicketCancellation(ticket.id);
      setCancelTargetTicket(ticket);
      setCancelPreview(preview);
    } catch (err) {
      setErrorMsg(err?.detail || 'No es posible cancelar este tiquete.');
    } finally {
      setBusyModal(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTargetTicket) return;
    const cancelledId = cancelTargetTicket.id;
    setBusyCancel(true);
    setErrorMsg('');
    try {
      const result = await cancelMyTicket(cancelledId);
      setSuccessMsg(
        `Tiquete cancelado correctamente (${result.porcentaje_reembolso}% · devolución de ${formatCop(result.valor_reembolso)}).`
      );
      if (detailTicket?.id === cancelledId) {
        clearSelectedTicket();
      }
      closeCancelModal();
      await loadTickets();
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible cancelar el tiquete.');
      closeCancelModal();
    } finally {
      setBusyCancel(false);
    }
  }

  const orderedPolicyRanges = (politica?.rangos || []).toSorted(
    (a, b) => Number(b.minutos_minimos) - Number(a.minutos_minimos)
  );

  return (
    <AppShell sectionTitle="Mis tiquetes">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
              Pasabordos y cancelaciones
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#172e2a]">
              Mis tiquetes ({total})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viajeIdFilter ? (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setSearchParams({}, { replace: true });
                }}
                className="rounded-xl border border-[#dce3d9] bg-white px-3 py-2 text-xs font-bold text-[#143c35] hover:bg-[#edf2e7]"
              >
                Quitar filtro viaje #{viajeIdFilter} ✕
              </button>
            ) : null}
            <label htmlFor="tiq-estado-filter" className="text-xs font-bold text-[#53675d]">
              Estado:
            </label>
            <select
              id="tiq-estado-filter"
              value={estadoFiltro}
              onChange={(e) => {
                setLoading(true);
                setEstadoFiltro(e.target.value);
              }}
              className="rounded-xl border border-[#dce3d9] bg-white px-3 py-2 text-xs font-semibold text-[#172e2a]"
            >
              {ESTADOS_TIQUETE.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}
        {successMsg ? <FormAlert variant="success">{successMsg}</FormAlert> : null}

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section className="space-y-3 lg:col-span-7">
            {loading ? (
              <div className="rounded-2xl border border-[#e3e7df] bg-white p-6 text-sm text-[#72817a]">
                Cargando tiquetes…
              </div>
            ) : tiquetes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#cfd8cc] bg-white p-8 text-center text-sm text-[#72817a]">
                No tienes tiquetes para mostrar con los filtros actuales.{' '}
                <Link to="/viajes" className="font-bold text-[#143c35] underline">
                  Buscar viajes
                </Link>
              </div>
            ) : (
              tiquetes.map((t, idx) => {
                const isSelected = detailTicket?.id === t.id;
                return (
                  <article
                    key={t.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                      idx >= 4 ? 'via-deferred-card ' : ''
                    }${
                      isSelected
                        ? 'border-[#143c35] ring-2 ring-[#d6edbb]'
                        : 'border-[#e3e7df]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono text-xs font-bold text-[#143c35]">{t.codigo}</p>
                          <CopyButton value={t.codigo} label={`Copiar código ${t.codigo}`} />
                        </div>
                        <h2 className="mt-0.5 font-serif text-lg font-semibold text-[#172e2a]">
                          {t.origen_ciudad} → {t.destino_ciudad}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#53675d]">
                          Pasajero: <strong>{t.pasajero_nombre}</strong> ({t.pasajero_tipo_documento}{' '}
                          {t.pasajero_numero_documento}) · Silla #{t.silla_numero}
                        </p>
                        <p className="mt-0.5 text-xs text-[#72817a]">
                          Salida: {formatDateTimeBogota(t.salida_programada)}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="inline-flex rounded-full bg-[#edf2e7] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#143c35]">
                          {t.estado}
                        </span>
                        <p className="mt-1 font-bold text-[#172e2a]">{formatCop(t.precio)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[#edf0e9] pt-3">
                      <button
                        type="button"
                        disabled={busyModal}
                        onClick={() => handleInspectTicket(t.id)}
                        className="rounded-lg bg-[#143c35] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#245d4f]"
                      >
                        Ver pasabordo / QR
                      </button>
                      {t.estado === 'emitido' ? (
                        <button
                          type="button"
                          disabled={busyModal}
                          onClick={() => handleStartCancel(t)}
                          className="rounded-lg border border-[#f2c8c5] bg-[#fff5f5] px-3 py-1.5 text-xs font-bold text-[#a64740] hover:bg-[#fce7e6]"
                        >
                          Cancelar tiquete
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <aside className="rounded-2xl border border-[#e3e7df] bg-white p-6 lg:sticky lg:top-6 lg:col-span-5">
            {detailTicket ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-mono font-bold text-[#143c35]">{detailTicket.codigo}</p>
                      <CopyButton
                        value={detailTicket.codigo}
                        label={`Copiar código ${detailTicket.codigo}`}
                      />
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
                      {detailTicket.ruta_nombre}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrintTicket}
                      className="rounded-lg border border-[#dce3d9] bg-white px-3 py-1.5 font-bold text-[#172e2a] hover:bg-[#edf2e7]"
                    >
                      Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={clearSelectedTicket}
                      className="rounded-lg border border-[#dce3d9] bg-[#fafbf8] px-3 py-1.5 font-bold text-[#53675d] hover:bg-[#edf2e7]"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>

                {qrUrl ? (
                  <div className="grid place-items-center rounded-2xl border border-[#edf0e9] bg-[#fafbf8] p-4">
                    <img
                      src={qrUrl}
                      alt={`Código QR del tiquete ${detailTicket.codigo}`}
                      className="h-44 w-44 rounded-lg bg-white p-2 shadow-xs"
                    />
                  </div>
                ) : null}

                <div className="space-y-1 text-[#53675d]">
                  <p>
                    Pasajero: <strong>{detailTicket.pasajero_nombre}</strong>
                  </p>
                  <p>
                    Silla: <strong>#{detailTicket.silla_numero}</strong> · Estado:{' '}
                    <strong>{detailTicket.estado}</strong>
                  </p>
                  <p>Salida: {formatDateTimeBogota(detailTicket.salida_programada)}</p>
                  <p>Llegada estimada: {formatDateTimeBogota(detailTicket.llegada_estimada)}</p>
                </div>

                {detailTicket.paradas?.length ? (
                  <div className="border-t border-[#edf0e9] pt-3">
                    <p className="font-bold uppercase text-[#72817a]">Paradas de la ruta</p>
                    <ul className="mt-1.5 space-y-1 text-[#53675d]">
                      {detailTicket.paradas.map((p) => (
                        <li key={p.orden}>
                          {p.orden}. {p.nombre} ({p.tipo} · +{p.minutos_desde_origen} min)
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-5 text-xs">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
                    Pasabordo digital
                  </h2>
                  <p className="mt-2 text-[#72817a]">
                    Haz clic en <strong>“Ver pasabordo / QR”</strong> en cualquier tiquete para
                    mostrar su código QR de abordaje o en <strong>“Cancelar tiquete”</strong> para
                    revisar el tiempo transcurrido y el reembolso antes de confirmar.
                  </p>
                </div>

                {orderedPolicyRanges.length > 0 ? (
                  <div
                    aria-label="Política de reembolso vigente"
                    className="space-y-3 rounded-xl border border-[#dce3d9] bg-[#fafbf8] p-4"
                  >
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[1.6px] text-[#426b3a]">
                        Condiciones de devolución
                      </p>
                      <h3 className="mt-1 font-serif text-lg font-semibold text-[#172e2a]">
                        Política completa de reembolso
                      </h3>
                      <p className="mt-1 text-[#72817a]">
                        El porcentaje a devolver depende de la antelación con la que solicites la
                        cancelación respecto a la hora programada de salida:
                      </p>
                    </div>

                    <ul className="space-y-2">
                      {orderedPolicyRanges.map((r, idx) => {
                        const prev = idx > 0 ? orderedPolicyRanges[idx - 1] : null;
                        return (
                          <li
                            key={`${r.minutos_minimos}-${r.porcentaje}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#e3e7df] bg-white px-3.5 py-2.5"
                          >
                            <span className="font-medium text-[#172e2a]">
                              {formatRefundTierLabel(r, prev?.minutos_minimos)}
                            </span>
                            <span className="shrink-0 rounded-full bg-[#e4f0d8] px-2.5 py-0.5 font-bold text-[#143c35]">
                              {r.porcentaje}% devolución
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    <p className="text-[11px] leading-relaxed text-[#72817a]">
                      La devolución se calcula sobre el valor pagado por el tiquete y pasa a gestión
                      de reembolso por el mismo medio de pago.
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </aside>
        </div>
      </div>

      <dialog
        ref={cancelDialogRef}
        closedby="any"
        aria-labelledby={cancelTitleId}
        onClose={() => {
          const dialog = cancelDialogRef.current;
          if (dialog) dialog.returnValue = '';
          setCancelPreview(null);
          setCancelTargetTicket(null);
        }}
        className="m-auto w-[min(92vw,480px)] rounded-2xl border border-[#dce3d9] bg-white p-0 text-[#172e2a] shadow-2xl"
      >
        {cancelPreview ? (
          <div className="space-y-4 p-6 text-xs">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[1.8px] text-[#a64740]">
                Confirmar cancelación
              </p>
              <h1
                id={cancelTitleId}
                className="mt-1 font-serif text-2xl font-semibold text-[#172e2a]"
              >
                ¿Deseas cancelar este tiquete?
              </h1>
              {cancelTargetTicket ? (
                <p className="mt-1 text-[#53675d]">
                  <strong className="font-mono text-[#143c35]">{cancelTargetTicket.codigo}</strong> ·{' '}
                  {cancelTargetTicket.origen_ciudad} → {cancelTargetTicket.destino_ciudad} (Silla #
                  {cancelTargetTicket.silla_numero})
                </p>
              ) : null}
            </div>

            <dl className="space-y-2 rounded-xl border border-[#e3e7df] bg-[#fafbf8] p-4 text-[#53675d]">
              <div className="flex items-center justify-between gap-3">
                <dt>Tiempo transcurrido desde la compra</dt>
                <dd className="font-bold text-[#172e2a]">
                  {formatElapsedSincePurchase(cancelTargetTicket?.creado_en)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Antelación antes de la salida</dt>
                <dd className="font-bold text-[#172e2a]">
                  {cancelPreview.minutos_antelacion > 0
                    ? formatDurationMinutes(cancelPreview.minutos_antelacion)
                    : 'Salida ya iniciada'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Valor pagado del tiquete</dt>
                <dd className="font-bold text-[#172e2a]">
                  {formatCop(cancelPreview.precio_pagado)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Porcentaje de devolución aplicado</dt>
                <dd className="rounded-full bg-[#e4f0d8] px-2.5 py-0.5 font-bold text-[#143c35]">
                  {cancelPreview.porcentaje_reembolso}%
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#e3e7df] pt-2.5 text-sm">
                <dt className="font-bold text-[#172e2a]">Suma total a devolver</dt>
                <dd className="font-extrabold text-[#143c35]">
                  {formatCop(cancelPreview.valor_reembolso)}
                </dd>
              </div>
            </dl>

            {cancelPreview.advertencia_sin_reembolso ? (
              <FormAlert variant="warning">
                Este tiquete está fuera de la ventana con devolución (0% de reembolso). Si confirmas,
                el cupo se liberará sin devolución de dinero.
              </FormAlert>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                autoFocus
                disabled={busyCancel}
                onClick={closeCancelModal}
                className="min-h-[42px] rounded-xl border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7] disabled:opacity-60"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={busyCancel}
                onClick={handleConfirmCancel}
                className="min-h-[42px] rounded-xl bg-[#a64740] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#8d3832] disabled:opacity-60"
              >
                {busyCancel ? 'Cancelando…' : 'Cancelar tiquete'}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>

      <dialog
        id="via-print-pass"
        ref={printDialogRef}
        closedby="any"
        aria-labelledby={printTitleId}
        onClose={() => {
          const dialog = printDialogRef.current;
          if (dialog) dialog.returnValue = '';
          setPrintModalOpen(false);
        }}
        className="m-auto w-[min(92vw,460px)] overflow-hidden rounded-2xl border border-[#dce3d9] bg-white p-0 text-[#172e2a] shadow-2xl"
      >
        {detailTicket ? (
          <div>
            <header className="flex items-center justify-between gap-3 bg-[#143c35] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoImg}
                  alt=""
                  width="36"
                  height="36"
                  aria-hidden="true"
                  className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/20"
                />
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-[#b8df79] uppercase">
                    VÍA · Trans-Inter
                  </p>
                  <p id={printTitleId} className="font-mono text-base font-extrabold">
                    {detailTicket.codigo}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#d5edb7] px-2.5 py-1 text-[11px] font-extrabold text-[#143c35] uppercase">
                {detailTicket.estado}
              </span>
            </header>
            <div className="space-y-4 p-5 text-xs">
              <h1 className="font-serif text-xl font-bold text-[#172e2a]">
                {detailTicket.ruta_nombre}
              </h1>
              {qrUrl ? (
                <div className="grid place-items-center rounded-xl border border-dashed border-[#cfd8cc] bg-[#fafbf8] p-4 text-center">
                  <img
                    src={qrUrl}
                    alt={`Código QR para imprimir ${detailTicket.codigo}`}
                    className="h-44 w-44 rounded-lg bg-white p-1.5"
                  />
                  <p className="mt-2 text-[11px] font-semibold text-[#53675d]">
                    Presenta este código al abordar
                  </p>
                </div>
              ) : null}
              <dl className="grid grid-cols-2 gap-3 border-y border-[#edf0e9] py-3 text-[#53675d]">
                <div>
                  <dt className="text-[10px] font-bold uppercase text-[#72817a]">Pasajero</dt>
                  <dd className="mt-0.5 font-semibold text-[#172e2a]">{detailTicket.pasajero_nombre}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-[#72817a]">Silla</dt>
                  <dd className="mt-0.5 font-semibold text-[#172e2a]">#{detailTicket.silla_numero}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-[#72817a]">Salida</dt>
                  <dd className="mt-0.5 font-semibold text-[#172e2a]">
                    {formatDateTimeBogota(detailTicket.salida_programada)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-[#72817a]">Llegada estimada</dt>
                  <dd className="mt-0.5 font-semibold text-[#172e2a]">
                    {formatDateTimeBogota(detailTicket.llegada_estimada)}
                  </dd>
                </div>
              </dl>
              <div className="no-print flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={() => closeTopLayerDialog(printDialogRef.current).then(() => setPrintModalOpen(false))}
                  className="rounded-xl border border-[#dce3d9] bg-white px-4 py-2 font-bold text-[#172e2a] hover:bg-[#edf2e7]"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl bg-[#143c35] px-4 py-2 font-bold text-white hover:bg-[#245d4f]"
                >
                  Imprimir o guardar PDF
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </AppShell>
  );
}
