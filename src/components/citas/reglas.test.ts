import { describe, expect, it } from 'vitest';
import type { CitaApi } from '@/api/citas';
import { puedeReprogramar, reprogramacionesUsadas } from './reglas';

const DIA = 24 * 3_600_000;
const cita = (id: string, extra: Partial<CitaApi> = {}) =>
  ({ id, estado: 'CONFIRMADA', inicio: new Date(Date.now() + 3 * DIA).toISOString(), ...extra }) as CitaApi;

describe('reprogramar', () => {
  it('una cita sin cambios se puede reprogramar', () => {
    expect(puedeReprogramar(cita('a'))).toBe(true);
  });

  it('si el paciente ya la reprogramó, no', () => {
    const original = cita('a', { estado: 'REPROGRAMADA' });
    const nueva = cita('b', { citaOrigenId: 'a' });
    expect(puedeReprogramar(nueva, [original, nueva])).toBe(false);
  });

  it('si el cambio lo propuso el odontólogo y se aceptó, todavía le queda su reprogramación', () => {
    const original = cita('a', { estado: 'REPROGRAMADA' });
    const nueva = cita('b', { citaOrigenId: 'a', cambioPorPropuesta: true });
    expect(reprogramacionesUsadas(nueva, [original, nueva])).toBe(0);
    expect(puedeReprogramar(nueva, [original, nueva])).toBe(true);
  });

  it('el paciente reprogramó y luego aceptó una propuesta: ya usó la suya', () => {
    const a = cita('a', { estado: 'REPROGRAMADA' });
    const b = cita('b', { estado: 'REPROGRAMADA', citaOrigenId: 'a' });
    const c = cita('c', { citaOrigenId: 'b', cambioPorPropuesta: true });
    expect(reprogramacionesUsadas(c, [a, b, c])).toBe(1);
    expect(puedeReprogramar(c, [a, b, c])).toBe(false);
  });

  it('sin la lista completa se cuenta el cambio desconocido (no muestra un botón que el backend rechazaría)', () => {
    expect(puedeReprogramar(cita('b', { citaOrigenId: 'a' }))).toBe(false);
  });

  it('menos de 24 h antes, no', () => {
    expect(puedeReprogramar(cita('a', { inicio: new Date(Date.now() + DIA / 2).toISOString() }))).toBe(false);
  });
});
