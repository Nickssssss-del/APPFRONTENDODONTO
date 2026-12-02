import { describe, expect, it } from 'vitest';
import { dispositivo, mensajeDeError, tocaInformar, VERSION_APP } from './telemetria';

function almacen() {
  const datos = new Map<string, string>();
  return { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
}

describe('telemetría de la app', () => {
  it('crea el id anónimo una sola vez y lo reutiliza', () => {
    const a = almacen();
    const primero = dispositivo(a);
    expect(primero).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(dispositivo(a)).toBe(primero);
  });

  it('informa la versión una vez al día, o de nuevo si se actualizó la app', () => {
    expect(tocaInformar(null, '1.6', '2026-12-02')).toBe(true);
    expect(tocaInformar('2026-12-02|1.6', '1.6', '2026-12-02')).toBe(false);
    expect(tocaInformar('2026-12-02|1.5', '1.6', '2026-12-02')).toBe(true);
    expect(tocaInformar('2026-12-01|1.6', '1.6', '2026-12-02')).toBe(true);
  });

  it('el mensaje de error va en una línea y sin el stack', () => {
    expect(mensajeDeError(new TypeError('x is undefined'))).toBe('TypeError: x is undefined');
    expect(mensajeDeError(undefined)).toBe('');
  });

  it('la versión sale de build.gradle al compilar', () => {
    expect(VERSION_APP).toMatch(/^\d+\.\d+(\.\d+)?$/);
  });
});
