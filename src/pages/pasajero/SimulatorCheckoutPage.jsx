import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPaymentByReference, simulateGatewayPayment } from '../../api/pagos';
import { CopyButton } from '../../components/common/CopyButton';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { formatDateTimeBogota } from '../../utils/fechasBogota';
import { formatCop } from '../../utils/formatoCop';

export function SimulatorCheckoutPage() {
  const { referencia = '' } = useParams();
  const [pago, setPago] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadPayment = useCallback(
    async (signal) => {
      if (!referencia.trim()) {
        setLoading(false);
        setErrorMsg('No se indicó una referencia de pago válida.');
        return;
      }
      try {
        const res = await getPaymentByReference(referencia, signal);
        if (signal?.aborted) return;
        setPago(res);
        setErrorMsg('');
      } catch (err) {
        if (!signal?.aborted && err?.name !== 'AbortError') {
          setPago(null);
          setErrorMsg(err?.detail || 'No encontramos este intento de pago en tu cuenta.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [referencia]
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) loadPayment(controller.signal);
    });
    return () => controller.abort();
  }, [loadPayment]);

  async function handleSimulate(accion) {
    if (!pago) return;
    setBusyAction(accion);
    setErrorMsg('');
    try {
      const res = await simulateGatewayPayment(pago.referencia_externa, { accion });
      setResultado(res);
      await loadPayment();
    } catch (err) {
      setErrorMsg(err?.detail || 'No pudimos procesar la respuesta simulada de la pasarela.');
    } finally {
      setBusyAction('');
    }
  }

  return (
    <AppShell sectionTitle="Pasarela simulada">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#72817a]">
              Sandbox · Webhook HMAC-SHA256
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#172e2a]">
              Checkout de pasarela simulada
            </h1>
          </div>
          <Link
            to="/reservas/activa"
            className="rounded-xl border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] hover:bg-[#edf2e7]"
          >
            ← Volver a reserva activa
          </Link>
        </div>

        {errorMsg ? <FormAlert variant="error">{errorMsg}</FormAlert> : null}

        {loading ? (
          <div className="rounded-2xl border border-[#e3e7df] bg-white p-8 text-sm text-[#72817a]">
            Cargando información del intento de pago…
          </div>
        ) : !pago ? (
          <div className="rounded-2xl border border-dashed border-[#dce3d9] bg-white p-8 text-center text-sm text-[#72817a]">
            Verifica la referencia de pago e inténtalo desde tu reserva activa.
          </div>
        ) : (
          <section className="space-y-5 rounded-2xl border border-[#e3e7df] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf0e9] pb-4">
              <div>
                <p className="text-xs font-bold text-[#143c35]">
                  Compra #{pago.compra_id} · Intento #{pago.numero_intento} ({pago.metodo.toUpperCase()})
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold text-[#172e2a]">
                    {pago.referencia_externa}
                  </span>
                  <CopyButton
                    value={pago.referencia_externa}
                    label={`Copiar ${pago.referencia_externa}`}
                  />
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  pago.estado === 'aprobado'
                    ? 'bg-emerald-100 text-emerald-900'
                    : pago.estado === 'rechazado' || pago.estado === 'expirado'
                      ? 'bg-rose-100 text-rose-900'
                      : 'bg-amber-100 text-amber-900'
                }`}
              >
                {pago.estado}
              </span>
            </div>

            <div className="grid gap-3 rounded-xl bg-[#fafbf8] p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="text-[#72817a]">Valor a pagar</span>
                <p className="mt-0.5 text-lg font-bold text-[#143c35]">{formatCop(pago.valor)}</p>
              </div>
              <div>
                <span className="text-[#72817a]">Método elegido</span>
                <p className="mt-0.5 font-semibold text-[#172e2a]">
                  {pago.metodo === 'pse' ? 'Transferencia PSE (Simulada)' : 'Tarjeta (Simulada)'}
                </p>
              </div>
              <div>
                <span className="text-[#72817a]">Vence</span>
                <p className="mt-0.5 font-semibold text-[#172e2a]">
                  {formatDateTimeBogota(pago.fecha_expiracion)}
                </p>
              </div>
            </div>

            {resultado ? (
              <div className="space-y-3 rounded-xl border border-[#cbe2bc] bg-[#f4faef] p-4 text-xs text-[#172e2a]">
                <p className="font-bold text-[#143c35]">
                  Respuesta procesada ({resultado.accion}) · Estado: {resultado.pago_estado}
                </p>
                {resultado.tiquetes_emitidos > 0 ? (
                  <p>
                    Se emitieron <strong>{resultado.tiquetes_emitidos}</strong> tiquete(s) y se
                    encoló el correo de confirmación.
                  </p>
                ) : null}
                {resultado.reembolso_id ? (
                  <p>
                    Se registró reembolso automático #{resultado.reembolso_id} por pago tardío o
                    duplicado.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  {pago.estado === 'aprobado' ? (
                    <>
                      <Link
                        to="/mis-tiquetes"
                        className="rounded-xl bg-[#143c35] px-4 py-2 font-bold text-white hover:bg-[#245d4f]"
                      >
                        Ver mis tiquetes →
                      </Link>
                      <Link
                        to="/mis-compras"
                        className="rounded-xl border border-[#dce3d9] bg-white px-4 py-2 font-bold text-[#172e2a] hover:bg-[#edf2e7]"
                      >
                        Ver mis compras
                      </Link>
                    </>
                  ) : (
                    <Link
                      to="/reservas/activa"
                      className="rounded-xl bg-[#143c35] px-4 py-2 font-bold text-white hover:bg-[#245d4f]"
                    >
                      Volver a mi reserva →
                    </Link>
                  )}
                </div>
              </div>
            ) : null}

            {pago.estado === 'pendiente' ? (
              <div className="space-y-3">
                <p className="text-xs text-[#53675d]">
                  Selecciona el desenlace que quieres simular. El backend firmará y validará el
                  webhook oficial del flujo de pagos:
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSimulate('aprobar')}
                    className="rounded-xl bg-[#143c35] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#245d4f] disabled:opacity-50"
                  >
                    {busyAction === 'aprobar'
                      ? 'Procesando aprobación…'
                      : `Aprobar ${pago.metodo === 'pse' ? 'PSE' : 'tarjeta'} (${formatCop(pago.valor)})`}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSimulate('rechazar')}
                    className="rounded-xl border border-[#e7c4be] bg-[#fdf5f3] px-4 py-3 text-xs font-bold text-[#a64740] transition hover:bg-[#f8e6e2] disabled:opacity-50"
                  >
                    {busyAction === 'rechazar' ? 'Procesando rechazo…' : 'Rechazar pago'}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSimulate('monto_inconsistente')}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                  >
                    {busyAction === 'monto_inconsistente'
                      ? 'Simulando discrepancia…'
                      : 'Simular monto inconsistente (en revisión)'}
                  </button>

                  <Link
                    to="/reservas/activa"
                    className="flex items-center justify-center rounded-xl border border-[#dce3d9] bg-white px-4 py-3 text-xs font-bold text-[#53675d] transition hover:bg-[#f4f5f0]"
                  >
                    Dejar pendiente (vencer)
                  </Link>
                </div>
              </div>
            ) : !resultado ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce3d9] bg-[#fafbf8] p-4 text-xs text-[#53675d]">
                <span>
                  Este pago ya se encuentra en estado <strong>{pago.estado}</strong>.
                </span>
                <Link
                  to={pago.estado === 'aprobado' ? '/mis-tiquetes' : '/reservas/activa'}
                  className="font-bold text-[#143c35] underline"
                >
                  {pago.estado === 'aprobado' ? 'Ir a mis tiquetes →' : 'Volver a mi reserva →'}
                </Link>
              </div>
            ) : null}
          </section>
        )}
      </div>
    </AppShell>
  );
}
