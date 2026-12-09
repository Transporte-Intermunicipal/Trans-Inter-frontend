const BOGOTA_TZ = 'America/Bogota';

export function parseUtcDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const raw = String(value).trim();
  if (!raw) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const date = new Date(hasZone ? raw : `${raw}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTimeBogota(value) {
  const date = parseUtcDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: BOGOTA_TZ,
  }).format(date);
}

export function formatTimeBogota(value) {
  const date = parseUtcDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: BOGOTA_TZ,
  }).format(date);
}

export function formatDateFullBogota(date = new Date()) {
  const parsed = parseUtcDate(date) || new Date();
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'full',
    timeZone: BOGOTA_TZ,
  }).format(parsed);
}

export function toBogotaDayISO(value = new Date()) {
  const date = parseUtcDate(value) || new Date();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BOGOTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDaysBogotaISO(baseOrDays = 0, maybeDays) {
  let baseDate = new Date();
  let delta = 0;
  if (typeof maybeDays === 'number') {
    baseDate = parseUtcDate(`${String(baseOrDays).slice(0, 10)}T12:00:00Z`) || new Date();
    delta = maybeDays;
  } else if (typeof baseOrDays === 'number') {
    delta = baseOrDays;
  }
  baseDate.setUTCDate(baseDate.getUTCDate() + delta);
  return toBogotaDayISO(baseDate);
}

export function toBogotaLocalInput(value) {
  const date = parseUtcDate(value);
  if (!date) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOGOTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .formatToParts(date)
    .reduce((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  const hh = parts.hour === '24' ? '00' : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day}T${hh}:${parts.minute}`;
}

export function bogotaLocalInputToIso(localValue) {
  const clean = String(localValue ?? '').trim();
  if (!clean) return '';
  return clean.length === 16 ? `${clean}:00-05:00` : `${clean}-05:00`;
}

export function formatDurationMinutes(minutes) {
  const total = Number(minutes);
  if (!Number.isFinite(total) || total <= 0) return '—';
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}
