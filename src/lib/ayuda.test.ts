import { describe, expect, it } from 'vitest';
import { PREGUNTAS_FRECUENTES } from './ayuda';

describe('preguntas frecuentes', () => {
  it('cada pregunta tiene un id único', () => {
    const ids = PREGUNTAS_FRECUENTES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ninguna pregunta ni respuesta está vacía', () => {
    for (const p of PREGUNTAS_FRECUENTES) {
      expect(p.pregunta.trim()).not.toBe('');
      expect(p.respuesta.trim().length).toBeGreaterThan(20);
    }
  });

  it('incluye las que ofrece OdontoBot en el chat', () => {
    const ids = PREGUNTAS_FRECUENTES.map((p) => p.id);
    for (const id of ['reservar', 'deposito', 'cancelar', 'reprogramar', 'strikes', 'constancia']) {
      expect(ids).toContain(id);
    }
  });

  it('usa las reglas del backend: depósito 20 %, reembolso con 12 h, 3 strikes y 30 días', () => {
    const texto = (id: string) => PREGUNTAS_FRECUENTES.find((p) => p.id === id)?.respuesta ?? '';
    expect(texto('deposito')).toContain('20 %');
    expect(texto('cancelar')).toContain('12 horas');
    expect(texto('strikes')).toContain('3 strikes');
    expect(texto('strikes')).toContain('30 días');
  });
});
