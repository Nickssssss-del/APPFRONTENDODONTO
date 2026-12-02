import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CitaApi, PropuestaCambio } from '@/api/citas';
import { turnosParaPropuesta, propuestaAbierta } from '@/components/citas/reglas';

// Opción C: el odontólogo propone 1-3 horarios y el paciente decide desde «Mis citas».

const red = vi.hoisted(() => ({
  citas: [] as unknown[],
  propuestas: [] as unknown[],
  aceptar: vi.fn(),
  rechazar: vi.fn(),
  disponibilidad: vi.fn(),
}));

vi.mock('@/storeHooks', () => ({
  useApp: () => ({
    user: { fullName: 'Paciente Prueba' },
    setSelectedDentistId: () => {}, setSelectedDentistName: () => {}, setScreen: () => {}, setActiveCita: () => {},
    setSelectedTreatment: () => {}, setSelectedDay: () => {}, setSelectedTime: () => {},
  }),
}));
vi.mock('@/api/citas', async (original) => ({
  ...(await original<typeof import('@/api/citas')>()),
  misCitas: () => Promise.resolve(red.citas),
  misPropuestas: () => Promise.resolve(red.propuestas),
  aceptarPropuesta: (...a: unknown[]) => red.aceptar(...a),
  rechazarPropuesta: (...a: unknown[]) => red.rechazar(...a),
}));
vi.mock('@/api/catalog', async (original) => ({
  ...(await original<typeof import('@/api/catalog')>()),
  obtenerDisponibilidad: (...a: unknown[]) => red.disponibilidad(...a),
}));

import PatientAppointments from './PatientAppointments';

const H = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const inicio = Date.now() + 26 * H;
const cita: CitaApi = {
  id: 'c1', estado: 'CONFIRMADA', inicio: iso(inicio), fin: iso(inicio + 0.75 * H), zonaHoraria: 'America/Lima',
  precio: 80, depositoRequerido: 16, odontologo: { id: 'o1', nombre: 'Manuel Salazar Torres' },
  servicio: { id: 's1', titulo: 'Evaluación periodontal' }, creadoEn: iso(Date.now()),
};
const propuesta: PropuestaCambio = {
  id: 'p1', citaId: 'c1', estado: 'PENDIENTE', horarios: [iso(inicio + 24 * H), iso(inicio + 48 * H)],
  mensaje: 'Tuve una emergencia, disculpa.', venceEn: iso(inicio - 2 * H), creadoEn: iso(Date.now()),
  inicioActual: iso(inicio), odontologoId: 'o1', odontologo: 'Manuel Salazar Torres', servicioId: 's1',
  servicio: 'Evaluación periodontal', paciente: 'Paciente Prueba',
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  red.citas = []; red.propuestas = [];
  red.aceptar.mockReset(); red.rechazar.mockReset(); red.disponibilidad.mockReset();
});

describe('reglas de la propuesta', () => {
  it('quita turnos pasados y el mismo horario actual', () => {
    const ahora = Date.now();
    const turnos = [{ inicio: iso(ahora - H) }, { inicio: iso(inicio) }, { inicio: iso(inicio + H) }];
    expect(turnosParaPropuesta(turnos, iso(inicio), ahora)).toEqual([{ inicio: iso(inicio + H) }]);
  });
  it('la propuesta se cierra al llegar venceEn', () => {
    expect(propuestaAbierta(iso(Date.now() + 1000))).toBe(true);
    expect(propuestaAbierta(iso(Date.now() - 1000))).toBe(false);
  });
});

describe('Mis citas · cambio propuesto por el odontólogo', () => {
  it('muestra el aviso y acepta uno de los horarios propuestos', async () => {
    red.citas = [cita]; red.propuestas = [propuesta];
    red.aceptar.mockResolvedValue({ ...cita, id: 'c2' });
    render(<PatientAppointments />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ver horarios' }));
    expect(screen.getByText('“Tuve una emergencia, disculpa.”')).toBeTruthy();
    const aceptar = screen.getByRole('button', { name: 'Aceptar horario' }) as HTMLButtonElement;
    expect(aceptar.disabled).toBe(true);

    const grupo = screen.getByRole('group', { name: 'Horarios propuestos' });
    fireEvent.click(grupo.querySelectorAll('button')[1]);
    fireEvent.click(aceptar);

    expect(await screen.findByText(/tu cita quedó en el nuevo horario/)).toBeTruthy();
    expect(red.aceptar).toHaveBeenCalledWith('c1', propuesta.horarios[1]);
  });

  it('"Ninguno me sirve" cancela con devolución completa', async () => {
    red.citas = [cita]; red.propuestas = [propuesta];
    red.rechazar.mockResolvedValue({ ...cita, estado: 'CANCELADA_CON_REEMBOLSO' });
    render(<PatientAppointments />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ver horarios' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ninguno me sirve' }));
    expect(screen.getByText(/depósito completo y no cuenta como falta/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar con devolución' }));

    expect(await screen.findByText(/Te devolveremos el depósito completo/)).toBeTruthy();
    expect(red.rechazar).toHaveBeenCalledWith('c1');
  });

  it('"Elegir otro horario" pide la disponibilidad del odontólogo y envía el turno elegido', async () => {
    red.citas = [cita]; red.propuestas = [propuesta];
    const otro = iso(inicio + 72 * H);
    red.disponibilidad.mockResolvedValue({ turnos: [{ inicio: otro, fin: otro }] });
    red.aceptar.mockResolvedValue({ ...cita, id: 'c3', estado: 'PENDIENTE_CONFIRMACION' });
    render(<PatientAppointments />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ver horarios' }));
    fireEvent.click(screen.getByRole('button', { name: 'Elegir otro horario' }));
    const hora = await screen.findByRole('group', { name: 'Hora' });
    fireEvent.click(hora.querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Pedir este horario' }));

    expect(await screen.findByText(/cuando el odontólogo lo confirme/)).toBeTruthy();
    expect(red.disponibilidad.mock.calls[0].slice(0, 2)).toEqual(['o1', 's1']);
    expect(red.aceptar).toHaveBeenCalledWith('c1', otro);
  });

  it('no muestra propuestas vencidas', async () => {
    red.citas = [cita]; red.propuestas = [{ ...propuesta, venceEn: iso(Date.now() - 1000) }];
    render(<PatientAppointments />);
    expect(await screen.findByText('Manuel Salazar Torres')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver horarios' })).toBeNull();
  });
});
