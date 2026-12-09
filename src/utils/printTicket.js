import logoImg from '../assets/img/logo.jpg';
import { formatDateTimeBogota } from './fechasBogota';
import { formatCop } from './formatoCop';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function resolveQrDataUrl(qrUrl) {
  if (!qrUrl) return '';
  if (qrUrl.startsWith('data:')) return qrUrl;
  try {
    const res = await fetch(qrUrl);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export function buildPrintableTicketHtml(ticket, qrDataUrl = '', logoDataUrl = '') {
  const paradasHtml = ticket.paradas?.length
    ? `
      <div class="section">
        <p class="label">Paradas de la ruta</p>
        <ul class="stops">
          ${ticket.paradas
            .map(
              (p) =>
                `<li>${escapeHtml(p.orden)}. ${escapeHtml(p.nombre)} (${escapeHtml(p.tipo)} · +${escapeHtml(p.minutos_desde_origen)} min)</li>`
            )
            .join('')}
        </ul>
      </div>
    `
    : '';

  const qrHtml = qrDataUrl
    ? `
      <div class="qr-box">
        <img src="${escapeHtml(qrDataUrl)}" alt="Código QR del tiquete ${escapeHtml(ticket.codigo)}" />
        <p class="qr-caption">Presenta este código al abordar</p>
      </div>
    `
    : '';

  const docText = [ticket.pasajero_tipo_documento, ticket.pasajero_numero_documento]
    .filter(Boolean)
    .join(' ');

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Pasabordo ${escapeHtml(ticket.codigo)} · VÍA</title>
    <style>
      @page { margin: 12mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 24px 16px;
        background: #f4f5f0;
        color: #172e2a;
        font-family: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .pass {
        max-width: 440px;
        margin: 0 auto;
        background: #ffffff;
        border: 1px solid #dce3d9;
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 10px 30px rgba(17, 46, 41, 0.08);
      }
      .pass-header {
        background: #143c35;
        color: #ffffff;
        padding: 18px 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
      .pass-brand-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .pass-logo {
        width: 38px;
        height: 38px;
        border-radius: 9px;
        object-fit: cover;
        flex-shrink: 0;
      }
      .brand {
        font-size: 11px;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #b8df79;
        font-weight: 700;
        margin: 0 0 4px;
      }
      .code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 16px;
        font-weight: 800;
        margin: 0;
      }
      .badge {
        background: #d5edb7;
        color: #143c35;
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 11px;
        font-weight: 800;
        text-transform: uppercase;
      }
      .pass-body { padding: 20px; }
      .route {
        margin: 0 0 14px;
        font-size: 20px;
        line-height: 1.25;
        font-weight: 700;
        color: #172e2a;
      }
      .qr-box {
        border: 1px dashed #cfd8cc;
        border-radius: 14px;
        background: #fafbf8;
        padding: 16px;
        text-align: center;
        margin-bottom: 16px;
      }
      .qr-box img {
        width: 190px;
        height: 190px;
        display: block;
        margin: 0 auto;
        background: #ffffff;
        padding: 6px;
        border-radius: 10px;
      }
      .qr-caption {
        margin: 8px 0 0;
        font-size: 11px;
        color: #53675d;
        font-weight: 600;
      }
      .grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 14px;
        margin: 0;
        padding: 12px 0;
        border-top: 1px solid #edf0e9;
        border-bottom: 1px solid #edf0e9;
        font-size: 12px;
      }
      .grid dt {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #72817a;
        font-weight: 700;
      }
      .grid dd {
        margin: 2px 0 0;
        font-weight: 600;
        color: #172e2a;
      }
      .section { margin-top: 14px; font-size: 12px; }
      .label {
        margin: 0 0 6px;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #72817a;
        font-weight: 700;
      }
      .stops { margin: 0; padding-left: 16px; color: #53675d; line-height: 1.5; }
      .actions {
        max-width: 440px;
        margin: 14px auto 0;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .btn {
        border: 1px solid #dce3d9;
        background: #ffffff;
        color: #172e2a;
        border-radius: 10px;
        padding: 9px 14px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .btn-primary {
        border-color: #143c35;
        background: #143c35;
        color: #ffffff;
      }
      @media print {
        body { background: #ffffff; padding: 0; }
        .pass { box-shadow: none; }
        .no-print { display: none !important; }
      }
    </style>
  </head>
  <body>
    <article class="pass">
      <header class="pass-header">
        <div class="pass-brand-wrap">
          ${logoDataUrl ? `<img class="pass-logo" src="${escapeHtml(logoDataUrl)}" alt="" />` : ''}
          <div>
            <p class="brand">VÍA · Trans-Inter</p>
            <p class="code">${escapeHtml(ticket.codigo)}</p>
          </div>
        </div>
        <span class="badge">${escapeHtml(ticket.estado)}</span>
      </header>
      <div class="pass-body">
        <h1 class="route">${escapeHtml(ticket.ruta_nombre || `${ticket.origen_ciudad || ''} → ${ticket.destino_ciudad || ''}`)}</h1>
        ${qrHtml}
        <dl class="grid">
          <div>
            <dt>Pasajero</dt>
            <dd>${escapeHtml(ticket.pasajero_nombre)}</dd>
          </div>
          <div>
            <dt>Silla</dt>
            <dd>#${escapeHtml(ticket.silla_numero)}</dd>
          </div>
          ${
            docText
              ? `<div><dt>Documento</dt><dd>${escapeHtml(docText)}</dd></div>`
              : ''
          }
          <div>
            <dt>Valor pagado</dt>
            <dd>${escapeHtml(formatCop(ticket.precio))}</dd>
          </div>
          <div>
            <dt>Salida</dt>
            <dd>${escapeHtml(formatDateTimeBogota(ticket.salida_programada))}</dd>
          </div>
          <div>
            <dt>Llegada estimada</dt>
            <dd>${escapeHtml(formatDateTimeBogota(ticket.llegada_estimada))}</dd>
          </div>
        </dl>
        ${paradasHtml}
      </div>
    </article>
    <div class="actions no-print">
      <button type="button" class="btn" onclick="window.close()">Cerrar</button>
      <button type="button" class="btn btn-primary" onclick="window.print()">Imprimir o guardar PDF</button>
    </div>
  </body>
</html>`;
}

export async function printTicketPass(ticket, qrUrl) {
  if (!ticket || typeof window === 'undefined') return { opened: false, qrDataUrl: '' };

  // Debe ejecutarse de forma síncrona dentro del clic para que el navegador no bloquee la ventana.
  const popup = window.open('', '_blank', 'width=560,height=800');
  const [qrDataUrl, logoDataUrl] = await Promise.all([
    resolveQrDataUrl(qrUrl),
    resolveQrDataUrl(logoImg),
  ]);
  const html = buildPrintableTicketHtml(ticket, qrDataUrl, logoDataUrl);

  if (popup && !popup.closed) {
    popup.opener = null;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus?.();
    return { opened: true, qrDataUrl };
  }

  return { opened: false, qrDataUrl };
}
