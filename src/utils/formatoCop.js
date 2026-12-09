const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatCop(value) {
  const numeric = Number(value);
  return copFormatter.format(Number.isFinite(numeric) ? numeric : 0);
}
