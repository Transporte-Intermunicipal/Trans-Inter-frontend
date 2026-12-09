import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  initiatePayment,
  listPurchasePayments,
  verifyPaymentStatus,
} from '../../api/pagos';
import {
  getActiveReserva,
  getMyPurchaseDetail,
  getReservaDetail,
  releaseReserva,
} from '../../api/reservas';
import { CopyButton } from '../../components/common/CopyButton';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { formatDateTimeBogota } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

function formatCountdown(totalSec) {
  const safe = Math.max(0, Number(totalSec) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function resolvePaymentActionTarget(urlPago, referencia) {
  if (urlPago) {
    if (urlPago.startsWith('/')) {
      return { internalPath: urlPago, externalHref: null };
    }
    try {
      const parsed = new URL(urlPago, window.location.origin);
      if (parsed.pathname.startsWith('/simulador-pago/')) {
        return {
          internalPath: `${parsed.pathname}${parsed.search}`,
          externalHref: null,
        };
      }
      return { internalPath: null, externalHref: urlPago };
    } catch {
      // Fallback al simulador interno si la URL no es parseable
    }
  }
  return referencia
    ? { internalPath: `/simulador-pago/${encodeURIComponent(referencia)}`, externalHref: null }
    : { internalPath: null, externalHref: null };
}

export function ActiveReservaCheckoutPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const mpReturnHandledRef = useRef(false);
  const [reserva, setReserva] = useState(null);
  const [compra, setCompra] = useState(null);
  const [paySummary, setPaySummary] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [metodo, setMetodo] = useState('tarjeta');

  const [loading, setLoading] = useState(true);
  const [busyPay, setBusyPay] = useState(false);
  const [verifyingPay, setVerifyingPay] = useState(false);
  const [busyRelease, setBusyRelease] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const loadState = useCallback(
    async (signal) => {
      try {
        const resData = id
          ? await getReservaDetail(id, signal)
          : await getActiveReserva(signal);
        if (signal?.aborted) return;
        setReserva(resData);
        setSecondsLeft(Math.max(0, Number(resData.segundos_restantes) || 0));

        const [compraRes, payRes] = await Promise.all([
          getMyPurchaseDetail(resData.compra_id, signal).catch(() => null),
          listPurchasePayments(resData.compra_id, signal).catch(() => null),
        ]);
        if (signal?.aborted) return;
        setCompra(compraRes);
        setPaySummary(payRes);
        setErrorMsg('');
      } catch (err) {
        if (signal?.aborted || err?.name === 'AbortError') return;
        if (err?.status === 404) {
          setReserva(null);
          setErrorMsg('');
        } else {
          setErrorMsg(err?.detail || 'No pudimos cargar la información de tu reserva.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        loadState(controller.signal);
      }
    });
    return () => controller.abort();
  }, [loadState]);

  useEffect(() => {
    if (!reserva || reserva.estado !== 'activa' || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [reserva, secondsLeft]);

  // Refresco automatico cada 5s cuando existe un pago pendiente/en verificacion
  useEffect(() => {
    if (!reserva || reserva.estado !== 'activa' || !paySummary?.pago_en_verificacion) {
      return undefined;
    }
    const controller = new AbortController();
    const interval = setInterval(() => {
      loadState(controller.signal);
    }, 5000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [reserva, paySummary?.pago_en_verificacion, loadState]);

  const handleVerifyPayment = useCallback(
    async (pagoId, { silent = false } = {}) => {
      if (!pagoId) return;
      if (!silent) {
        setErrorMsg('');
        setInfoMsg('');
      }
      setVerifyingPay(true);
      try {
        const res = await verifyPaymentStatus(pagoId);
        if (res.pago_estado === 'aprobado') {
          setInfoMsg(
            res.tiquetes_emitidos > 0
              ? `¡Pago confirmado! Se emitieron ${res.tiquetes_emitidos} tiquete(s).`
              : 'Pago confirmado correctamente en pasarela.'
          );
        } else if (res.pago_estado === 'rechazado') {
          setErrorMsg(
            'El pago fue rechazado por la pasarela. Puedes intentar de nuevo si quedan intentos.'
          );
        } else if (!silent) {
          setInfoMsg('El pago sigue pendiente de confirmación en la pasarela.');
        }
        await loadState();
      } catch (err) {
        if (!silent) {
          setErrorMsg(err?.detail || 'No fue posible consultar el estado del pago en la pasarela.');
        }
      } finally {
        setVerifyingPay(false);
      }
    },
    [loadState]
  );

  // Verificacion automatica al volver de Checkout Pro (?mp_status=...&ref=...)
  useEffect(() => {
    const mpStatus = searchParams.get('mp_status');
    const mpRef = searchParams.get('ref');
    if (!mpStatus || mpReturnHandledRef.current || !paySummary?.pagos?.length) {
      return undefined;
    }
    const matchingPago = mpRef
      ? paySummary.pagos.find((p) => p.referencia_externa === mpRef)
      : paySummary.pagos[paySummary.pagos.length - 1];

    mpReturnHandledRef.current = true;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      setSearchParams({}, { replace: true });
      if (matchingPago && matchingPago.estado === 'pendiente') {
        handleVerifyPayment(matchingPago.id, { silent: mpStatus === 'pending' });
      } else if (mpStatus === 'failure') {
        setErrorMsg('El pago en Mercado Pago no se completó. Puedes intentar nuevamente.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, paySummary, handleVerifyPayment]);

  async function handleInitiatePayment() {
    if (!reserva) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusyPay(true);
    try {
      const pago = await initiatePayment(reserva.compra_id, { metodo });
      setInfoMsg(
        `Intento #${pago.numero_intento} iniciado (${pago.referencia_externa}). Estado actual: ${pago.estado}.`
      );
      await loadState();
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible iniciar el pago.');
    } finally {
      setBusyPay(false);
    }
  }

  async function handleRelease() {
    if (!reserva) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusyRelease(true);
    try {
      const released = await releaseReserva(reserva.id);
      setReserva(released);
      setSecondsLeft(0);
      setInfoMsg('Reserva liberada correctamente. Las sillas quedaron disponibles nuevamente.');
    } catch (err) {
      setErrorMsg(err?.detail || 'No fue posible liberar la reserva.');
    } finally {
      setBusyRelease(false);
    }
  }

  const pagosList = paySummary?.pagos || [];
  const latestPago = pagosList.length > 0 ? pagosList[pagosList.length - 1] : null;

  return (
    <AppShell sectionTitle="Reserva y pago">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
              Checkout de pasajero
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#172e2a]">
              {reserva ? `Reserva #${reserva.id}` : 'Reserva activa y pago'}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/mis-compras"
              className="rounded-xl border border-[#dce3d9] bg-white px-3.5 py-2 text-xs font-bold text-[#172e2a] hover:bg-[#edf2e7]"
            >
              Mis compras
            </Link>
            <Link
              to="/viajes"
              className="rounded-xl bg-[#143c35] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#245d4f]"
            >
              Explorar viajes
            </Link>
          </div>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}
        {infoMsg ? <FormAlert variant="info">{infoMsg}</FormAlert> : null}

        {loading ? (
          <div className="rounded-2xl border border-[#e3e7df] bg-white p-8 text-sm text-[#72817a]">
            Consultando estado de tu reserva y pagos…
          </div>
        ) : !reserva ? (
          <div className="rounded-2xl border border-dashed border-[#cfd8cc] bg-white p-8 text-center">
            <p className="font-serif text-xl font-semibold text-[#172e2a]">
              No tienes una reserva activa en este momento
            </p>
            <p className="mt-2 text-sm text-[#72817a]">
              Selecciona un viaje y aparta tus sillas para iniciar el checkout.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/viajes"
                className="rounded-xl bg-[#143c35] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#245d4f]"
              >
                Buscar salidas disponibles
              </Link>
              <Link
                to="/mis-tiquetes"
                className="rounded-xl border border-[#dce3d9] bg-white px-5 py-2.5 text-xs font-bold text-[#172e2a] hover:bg-[#edf2e7]"
              >
                Ver mis tiquetes
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* DETALLE DE RESERVA Y PASAJEROS */}
            <section className="space-y-5 rounded-2xl border border-[#e3e7df] bg-white p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0e9] pb-4">
                <div>
                  <span className="inline-flex rounded-full bg-[#e4f0d8] px-3 py-1 text-xs font-bold uppercase text-[#143c35]">
                    Estado: {reserva.estado}
                  </span>
                  {compra?.viaje ? (
                    <h2 className="mt-2 font-serif text-2xl font-semibold text-[#172e2a]">
                      {compra.viaje.origen_ciudad} → {compra.viaje.destino_ciudad}
                    </h2>
                  ) : null}
                  {compra?.viaje ? (
                    <p className="mt-0.5 text-xs text-[#72817a]">
                      Salida: {formatDateTimeBogota(compra.viaje.salida_programada)}
                    </p>
                  ) : null}
                </div>

                {reserva.estado === 'activa' ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-right">
                    <p className="text-[11px] font-bold uppercase text-amber-800">
                      Tiempo restante
                    </p>
                    <p className="font-mono text-2xl font-bold text-amber-950">
                      {formatCountdown(secondsLeft)}
                    </p>
                  </div>
                ) : null}
              </div>

              {reserva.estado === 'confirmada' ? (
                <FormAlert variant="success" title="¡Pago confirmado y tiquetes emitidos!">
                  Tu compra #{reserva.compra_id} fue aprobada. Puedes descargar o presentar el código
                  QR desde{' '}
                  <Link to="/mis-tiquetes" className="font-bold underline">
                    Mis tiquetes
                  </Link>
                  .
                </FormAlert>
              ) : null}

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#72817a]">
                  Pasajeros y sillas ({reserva.detalles?.length || 0})
                </h3>
                <ul className="mt-3 divide-y divide-[#edf0e9]">
                  {(reserva.detalles || []).map((det) => (
                    <li
                      key={det.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div>
                        <span className="mr-2 rounded-md bg-[#143c35] px-2 py-0.5 font-mono text-xs font-bold text-white">
                          Silla #{det.silla_numero}
                        </span>
                        <strong className="text-[#172e2a]">{det.pasajero_nombre}</strong>
                        <p className="mt-0.5 text-xs text-[#72817a]">
                          {det.pasajero_tipo_documento} {det.pasajero_numero_documento}
                        </p>
                      </div>
                      <span className="font-bold text-[#143c35]">{formatCop(det.precio)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0e9] pt-4">
                <div>
                  <span className="text-xs text-[#72817a]">Total compra #{reserva.compra_id}</span>
                  <p className="font-serif text-2xl font-semibold text-[#172e2a]">
                    {formatCop(reserva.total)}
                  </p>
                </div>

                {reserva.estado === 'activa' ? (
                  <button
                    type="button"
                    disabled={busyRelease}
                    onClick={handleRelease}
                    className="rounded-xl border border-[#f2c8c5] bg-[#fff5f5] px-4 py-2 text-xs font-bold text-[#a64740] transition hover:bg-[#fce7e6] disabled:opacity-50"
                  >
                    {busyRelease ? 'Liberando…' : 'Liberar reserva'}
                  </button>
                ) : null}
              </div>
            </section>

            {/* PANEL DE PAGO Y PASARELA */}
            <section className="space-y-4 rounded-2xl border border-[#e3e7df] bg-white p-6 lg:col-span-5">
              <h2 className="font-serif text-xl font-semibold text-[#172e2a]">
                Pago en línea
              </h2>

              {reserva.estado === 'confirmada' ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#53675d]">
                    El pago fue acreditado correctamente. Tus pasabordos ya están emitidos.
                  </p>
                  <Link
                    to={`/mis-tiquetes?viaje_id=${reserva.viaje_id}`}
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#143c35] px-4 py-3 text-xs font-bold text-white hover:bg-[#245d4f]"
                  >
                    Ver mis tiquetes del viaje →
                  </Link>
                </div>
              ) : reserva.estado !== 'activa' || secondsLeft === 0 ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#72817a]">
                    Esta reserva ya no está activa (estado: <strong>{reserva.estado}</strong>).
                  </p>
                  <Link
                    to={`/viajes/${reserva.viaje_id}`}
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#143c35] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#245d4f]"
                  >
                    Volver al viaje y elegir sillas
                  </Link>
                </div>
              ) : (
                <>
                  <div className="rounded-xl bg-[#fafbf8] p-3 text-xs text-[#53675d]">
                    Intentos usados: <strong>{paySummary?.intentos_usados ?? 0}</strong> ·
                    Restantes: <strong>{paySummary?.intentos_restantes ?? 3}</strong>
                  </div>

                  {!paySummary?.pago_en_verificacion && (paySummary?.puede_reintentar ?? true) ? (
                    <div className="space-y-3">
                      <fieldset className="grid grid-cols-2 gap-2">
                        <legend className="mb-1.5 text-xs font-bold text-[#53675d]">
                          Método de pago
                        </legend>
                        {[
                          { id: 'tarjeta', label: 'Tarjeta débito/crédito' },
                          { id: 'pse', label: 'Transferencia PSE' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMetodo(m.id)}
                            aria-pressed={metodo === m.id}
                            className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                              metodo === m.id
                                ? 'border-[#143c35] bg-[#d6edbb] text-[#143c35]'
                                : 'border-[#dce3d9] bg-white text-[#53675d] hover:bg-[#f4f5f0]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </fieldset>

                      <button
                        type="button"
                        disabled={busyPay}
                        onClick={handleInitiatePayment}
                        className="w-full rounded-xl bg-[#143c35] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:opacity-60"
                      >
                        {busyPay
                          ? 'Conectando pasarela…'
                          : `Iniciar pago de ${formatCop(reserva.total)}`}
                      </button>
                    </div>
                  ) : null}

                  {latestPago ? (
                    <div className="space-y-2 rounded-xl border border-[#dce3d9] bg-[#fafbf8] p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#172e2a]">
                          Intento #{latestPago.numero_intento} · {latestPago.metodo.toUpperCase()}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                          {latestPago.estado}
                        </span>
                      </div>
                      <p className="flex flex-wrap items-center gap-1.5 text-[#53675d]">
                        <span>Referencia:</span>
                        <strong className="font-mono">{latestPago.referencia_externa}</strong>
                        <CopyButton
                          value={latestPago.referencia_externa}
                          label={`Copiar referencia ${latestPago.referencia_externa}`}
                        />
                      </p>
                      <p className="text-[#53675d]">
                        Valor: <strong>{formatCop(latestPago.valor)}</strong> · Expira:{' '}
                        {formatDateTimeBogota(latestPago.fecha_expiracion)}
                      </p>
                      {latestPago.estado === 'pendiente' || latestPago.estado === 'en_revision' ? (
                        <p className="text-[11px] text-[#72817a]">
                          Solicitud de pago iniciada. Esperando confirmación de la entidad bancaria.
                        </p>
                      ) : null}
                      {latestPago.estado === 'pendiente'
                        ? (() => {
                            const target = resolvePaymentActionTarget(
                              latestPago.url_pago,
                              latestPago.referencia_externa
                            );
                            if (target.internalPath) {
                              return (
                                <Link
                                  to={target.internalPath}
                                  className="mt-2 flex w-full items-center justify-center rounded-lg bg-[#143c35] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#245d4f]"
                                >
                                  Ir a pagar en pasarela →
                                </Link>
                              );
                            }
                            if (target.externalHref) {
                              return (
                                <a
                                  href={target.externalHref}
                                  className="mt-2 flex w-full items-center justify-center rounded-lg bg-[#143c35] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#245d4f]"
                                >
                                  Continuar pago en pasarela →
                                </a>
                              );
                            }
                            return null;
                          })()
                        : null}
                      <button
                        type="button"
                        disabled={verifyingPay}
                        onClick={() =>
                          latestPago.estado === 'pendiente'
                            ? handleVerifyPayment(latestPago.id)
                            : loadState()
                        }
                        className="mt-2 w-full rounded-lg border border-[#dce3d9] bg-white px-3 py-2 text-xs font-bold text-[#172e2a] hover:bg-[#edf2e7] disabled:opacity-60"
                      >
                        {verifyingPay
                          ? 'Verificando en pasarela…'
                          : latestPago.estado === 'pendiente'
                            ? 'Verificar pago en pasarela'
                            : 'Actualizar estado del pago'}
                      </button>
                    </div>
                  ) : null}
                </>
              )}

              {pagosList.length > 0 ? (
                <div className="border-t border-[#edf0e9] pt-3">
                  <p className="text-[11px] font-bold uppercase text-[#72817a]">
                    Historial de intentos ({pagosList.length})
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#53675d]">
                    {pagosList.map((p) => (
                      <li key={p.id} className="flex justify-between">
                        <span className="font-mono">{p.referencia_externa}</span>
                        <span className="font-semibold">
                          {p.metodo.toUpperCase()} · {p.estado}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
