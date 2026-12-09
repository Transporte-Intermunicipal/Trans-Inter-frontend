import { describe, expect, it } from 'vitest';
import {
  extractResetTokenFromHash,
  getHomePathForRole,
  isValidEmail,
  normalizeDocument,
  normalizeEmail,
  validatePasswordStrength,
} from '../utils/authValidation';
import {
  addDaysBogotaISO,
  bogotaLocalInputToIso,
  parseUtcDate,
  toBogotaDayISO,
  toBogotaLocalInput,
} from '../utils/fechasBogota';
import { formatCop } from '../utils/formatoCop';

describe('authValidation', () => {
  it('normaliza correo y documento correctamente', () => {
    expect(normalizeEmail('  Usuario@Demo.COM  ')).toBe('usuario@demo.com');
    expect(normalizeDocument('  ab1234  ')).toBe('AB1234');
    expect(isValidEmail('carlos.mendez@demo.transinter.com')).toBe(true);
    expect(isValidEmail('correo-invalido')).toBe(false);
  });

  it('valida requisitos mínimos de contraseña', () => {
    expect(validatePasswordStrength('')).toContain('Ingresa una contraseña');
    expect(validatePasswordStrength('Abc1')).toContain('al menos 8 caracteres');
    expect(validatePasswordStrength('abcdefgh1')).toContain('mayúscula');
    expect(validatePasswordStrength('ABCDEFGH1')).toContain('minúscula');
    expect(validatePasswordStrength('Abcdefgh')).toContain('número');
    expect(validatePasswordStrength('ViaDemo2026!')).toBe('');
  });

  it('extrae token desde hash URL y resuelve ruta por rol', () => {
    expect(extractResetTokenFromHash('#token=tok_123&extra=1')).toBe('tok_123');
    expect(extractResetTokenFromHash('')).toBe('');
    expect(getHomePathForRole('administrador')).toBe('/panel');
    expect(getHomePathForRole('operador')).toBe('/panel');
    expect(getHomePathForRole('pasajero')).toBe('/cuenta');
  });
});

describe('fechasBogota y formatoCop', () => {
  it('convierte fechas UTC a día e input local de Bogotá (-05:00)', () => {
    const parsed = parseUtcDate('2026-12-07T03:30:00');
    expect(parsed).toBeInstanceOf(Date);
    expect(toBogotaDayISO('2026-12-07T03:30:00Z')).toBe('2026-12-06');
    expect(addDaysBogotaISO('2026-12-06', 2)).toBe('2026-12-08');
    expect(toBogotaLocalInput('2026-12-07T15:45:00Z')).toBe('2026-12-07T10:45');
    expect(bogotaLocalInputToIso('2026-12-07T10:45')).toBe('2026-12-07T10:45:00-05:00');
  });

  it('formatea valores COP sin decimales', () => {
    const formatted = formatCop(95000);
    expect(formatted).toContain('95.000');
    expect(formatCop('no-es-numero')).toContain('0');
  });
});
