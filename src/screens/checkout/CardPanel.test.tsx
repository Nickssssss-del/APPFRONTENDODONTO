import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CardPanel } from './CardPanel';
import { validateExpiry } from './cardUtils';

afterEach(cleanup);

const escribir = (etiqueta: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

describe('vencimiento MM/AA', () => {
  const hoy = new Date(2026, 11, 3); // 3 de diciembre de 2026

  it('12/12 es diciembre de 2012: vencida', () => {
    expect(validateExpiry('12/12', hoy)).toBe('Tarjeta vencida');
  });
  it('el mes actual todavía vale y uno futuro también', () => {
    expect(validateExpiry('12/26', hoy)).toBeUndefined();
    expect(validateExpiry('08/30', hoy)).toBeUndefined();
  });
  it('mes fuera de rango, formato incompleto y años imposibles', () => {
    expect(validateExpiry('13/28', hoy)).toBe('El mes va de 01 a 12');
    expect(validateExpiry('1/28', hoy)).toBe('Escribe mes y año: MM/AA');
    expect(validateExpiry('01/99', hoy)).toBe('Año inválido');
  });
});

describe('CardPanel', () => {
  it('solo avisa «válida» cuando los 4 datos están bien, y deja de estarlo si uno se rompe', () => {
    const onValidityChange = vi.fn();
    render(<CardPanel modo="simulado" onValidityChange={onValidityChange} />);

    escribir('Número de tarjeta', '4111111111111111');
    escribir('Nombre en la tarjeta', 'Nadia Chavez');
    escribir('CVV', '123');
    escribir('Vencimiento', '1212');
    expect(onValidityChange).toHaveBeenLastCalledWith(false);

    escribir('Vencimiento', '0830');
    expect(onValidityChange).toHaveBeenLastCalledWith(true);

    escribir('CVV', '1');
    expect(onValidityChange).toHaveBeenLastCalledWith(false);
  });

  it('el error del vencimiento sale al completar MM/AA y se va apenas se corrige', () => {
    render(<CardPanel modo="simulado" />);

    escribir('Vencimiento', '1212');
    expect(screen.getByRole('alert').textContent).toBe('Tarjeta vencida');

    escribir('Vencimiento', '0830');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Mes y año, ej.: 08/30')).toBeTruthy();
  });
});
