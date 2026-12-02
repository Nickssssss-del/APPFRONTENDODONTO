import { describe, expect, it } from 'vitest';
import { debePedirPermiso } from './push';

describe('permiso de notificaciones', () => {
  it('pide el permiso la primera vez', () => {
    expect(debePedirPermiso('prompt')).toBe(true);
  });

  it('lo vuelve a pedir si la persona cerró o rechazó la ventana una vez (Android 13+)', () => {
    expect(debePedirPermiso('prompt-with-rationale')).toBe(true);
  });

  it('no lo pide si ya está concedido o bloqueado en Ajustes', () => {
    expect(debePedirPermiso('granted')).toBe(false);
    expect(debePedirPermiso('denied')).toBe(false);
  });
});
