import { describe, expect, it } from 'vitest';
import type { CitaApi } from '@/api/citas';
import { notasReprogramacion } from './reprogramacion';

const cita = (id: string, inicio: string, estado: CitaApi['estado'], citaOrigenId?: string) =>
  ({ id, inicio, fin: inicio, estado, citaOrigenId }) as CitaApi;

describe('notasReprogramacion', () => {
  it('une la cadena original → reprogramada → movida por propuesta', () => {
    const notas = notasReprogramacion([
      cita('a', '2026-12-03T08:30:00-05:00', 'REPROGRAMADA'),
      cita('b', '2026-12-04T15:00:00-05:00', 'REPROGRAMADA', 'a'),
      cita('c', '2026-12-04T09:00:00-05:00', 'CONFIRMADA', 'b'),
    ]);
    expect(notas.get('a')).toBe('Se movió al Vie 4 dic, 15:00');
    expect(notas.get('b')).toBe('Se movió al Vie 4 dic, 09:00');
    expect(notas.get('c')).toBe('Reprogramada desde el Vie 4 dic, 15:00');
  });

  it('sin reprogramación no hay nota', () => {
    expect(notasReprogramacion([cita('a', '2026-12-03T08:30:00-05:00', 'CONFIRMADA')]).size).toBe(0);
  });
});
