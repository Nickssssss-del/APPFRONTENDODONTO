import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Treatment } from '../../types';

const descargarConstancia = vi.fn();
const guardarArchivo = vi.fn();
vi.mock('../../api/panel', () => ({
  descargarConstancia: (id: string) => descargarConstancia(id),
  guardarArchivo: (blob: Blob, nombre: string) => guardarArchivo(blob, nombre),
}));

import { SuccessModal } from './SuccessModal';

const tratamiento = { id: 't1', name: 'Consulta odontológica general', price: 75 } as unknown as Treatment;

const abrir = (citaId?: string | null) =>
  render(
    <SuccessModal
      open
      treatment={tratamiento}
      selectedDay="Mar 1 dic"
      selectedTime="15:30"
      guarantee={15}
      balance={60}
      dentistName="Ana Espinoza Castillo"
      citaId={citaId}
      onClose={() => {}}
    />,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SuccessModal · botón Comprobante', () => {
  it('descarga la constancia de la cita recién pagada (la misma de Perfil → Comprobantes)', async () => {
    const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
    descargarConstancia.mockResolvedValue(pdf);
    guardarArchivo.mockResolvedValue(undefined);
    const alerta = vi.spyOn(window, 'alert').mockImplementation(() => {});

    abrir('8f3c2a10-aaaa-bbbb-cccc-1234567890ab');
    fireEvent.click(screen.getByRole('button', { name: /comprobante/i }));

    await waitFor(() => expect(guardarArchivo).toHaveBeenCalledWith(pdf, 'constancia-8f3c2a10.pdf'));
    expect(descargarConstancia).toHaveBeenCalledWith('8f3c2a10-aaaa-bbbb-cccc-1234567890ab');
    expect(alerta).not.toHaveBeenCalled();
  });

  it('muestra el motivo si la descarga falla', async () => {
    descargarConstancia.mockRejectedValue(new Error('sin espacio'));

    abrir('8f3c2a10-aaaa-bbbb-cccc-1234567890ab');
    fireEvent.click(screen.getByRole('button', { name: /comprobante/i }));

    expect((await screen.findByRole('alert')).textContent).toBe('No se pudo descargar la constancia (sin espacio).');
  });

  it('sin cita el botón queda desactivado en vez de mostrar un aviso', () => {
    abrir(null);
    expect((screen.getByRole('button', { name: /comprobante/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
