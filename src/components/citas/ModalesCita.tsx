import { useState } from 'react';
import { Loader2, AlertCircle, MapPin, CheckCircle2, XCircle } from 'lucide-react';
import { Button, Modal, Badge } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { ApiError } from '@/api/http';
import { obtenerDisponibilidad } from '@/api/catalog';
import {
  reprogramarCita, responderAsistencia, reembolsosDeCita, aceptarPropuesta, rechazarPropuesta,
  type CitaApi, type EstadoReembolso, type PropuestaCambio,
} from '@/api/citas';
import { diaLima, horaLima, proximosDias, soles } from '@/lib/format';
import { HORA, turnosParaPropuesta } from './reglas';

const mensaje = (e: unknown, defecto: string) => (e instanceof ApiError ? e.message : defecto);

/* ───────── Reprogramar ───────── */

export function ReprogramarModal({ cita, onClose, onHecho }: { cita: CitaApi | null; onClose: () => void; onHecho: () => void }) {
  const dias = proximosDias(14).slice(1);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const [turno, setTurno] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disponibilidad = useAsync(
    (signal) => (cita ? obtenerDisponibilidad(cita.odontologo.id, cita.servicio.id, fecha, signal) : Promise.resolve(null)),
    [cita?.id, fecha],
  );
  const turnos = (disponibilidad.data?.turnos ?? []).filter((t) => new Date(t.inicio).getTime() - Date.now() >= 24 * HORA);

  const confirmar = async () => {
    if (!cita || !turno) return;
    setGuardando(true);
    setError(null);
    try {
      await reprogramarCita(cita.id, turno);
      setTurno(null);
      onHecho();
    } catch (e) {
      setError(mensaje(e, 'No se pudo reprogramar la cita.'));
      if (e instanceof ApiError && e.status === 409) disponibilidad.reload();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal open={!!cita} onClose={() => !guardando && onClose()} title="Reprogramar cita">
      {cita && (
        <div className="space-y-4">
          <p className="text-sm text-slatey-600">
            {cita.servicio.titulo} · actualmente es el {diaLima(cita.inicio)} a las {horaLima(cita.inicio)}. Solo puedes reprogramar una vez y
            se mantiene tu depósito.
          </p>
          <div role="group" aria-label="Día" className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {dias.map((d) => (
              <button key={d.fecha} type="button" aria-pressed={fecha === d.fecha} onClick={() => { setFecha(d.fecha); setTurno(null); }}
                className={`min-h-[44px] flex-shrink-0 rounded-xl border-2 px-3 text-xs font-semibold ${fecha === d.fecha ? 'border-primary-400 bg-primary-500 text-white' : 'border-slatey-200 bg-white text-slatey-600'}`}>
                {d.etiqueta}
              </button>
            ))}
          </div>
          {disponibilidad.loading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-slatey-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Buscando horarios…</div>
          ) : disponibilidad.error ? (
            <p role="alert" className="text-sm text-error-600">{disponibilidad.error}</p>
          ) : turnos.length === 0 ? (
            <p className="rounded-xl bg-accent-50 p-3 text-sm text-accent-700">No hay horarios libres este día.</p>
          ) : (
            <div role="group" aria-label="Hora" className="grid grid-cols-4 gap-2">
              {turnos.map((t) => (
                <button key={t.inicio} type="button" aria-pressed={turno === t.inicio} onClick={() => setTurno(t.inicio)}
                  className={`min-h-[44px] rounded-xl border-2 text-sm font-semibold ${turno === t.inicio ? 'border-primary-400 bg-primary-50 text-primary-700' : 'border-slatey-200 bg-white text-slatey-600'}`}>
                  {horaLima(t.inicio)}
                </button>
              ))}
            </div>
          )}
          {error && <p role="alert" className="text-xs font-semibold text-error-600">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={onClose} disabled={guardando}>Volver</Button>
            <Button loading={guardando} disabled={!turno} onClick={confirmar}>Confirmar</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ───────── Propuesta de cambio del odontólogo ───────── */

type ResultadoPropuesta = 'aceptada' | 'otro' | 'rechazada';

export function PropuestaModal({
  propuesta, onClose, onHecho,
}: { propuesta: PropuestaCambio | null; onClose: () => void; onHecho: (r: ResultadoPropuesta) => void }) {
  const [vista, setVista] = useState<'propuestos' | 'otro' | 'rechazar'>('propuestos');
  const dias = proximosDias(30);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const [turno, setTurno] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disponibilidad = useAsync(
    (signal) =>
      propuesta && vista === 'otro'
        ? obtenerDisponibilidad(propuesta.odontologoId, propuesta.servicioId, fecha, signal)
        : Promise.resolve(null),
    [propuesta?.id, vista, fecha],
  );
  const libres = propuesta ? turnosParaPropuesta(disponibilidad.data?.turnos ?? [], propuesta.inicioActual) : [];

  const cerrar = () => {
    if (enviando) return;
    setVista('propuestos');
    setTurno(null);
    setError(null);
    onClose();
  };

  const enviar = async (accion: () => Promise<unknown>, resultado: ResultadoPropuesta) => {
    setEnviando(true);
    setError(null);
    try {
      await accion();
      setVista('propuestos');
      setTurno(null);
      onHecho(resultado);
    } catch (e) {
      setError(mensaje(e, 'No se pudo enviar tu respuesta.'));
      if (e instanceof ApiError && e.status === 409 && vista === 'otro') disponibilidad.reload();
    } finally {
      setEnviando(false);
    }
  };

  const botonTurno = (inicio: string, etiqueta: string) => (
    <button key={inicio} type="button" aria-pressed={turno === inicio} onClick={() => setTurno(inicio)}
      className={`min-h-[44px] rounded-xl border-2 px-3 text-sm font-semibold ${turno === inicio ? 'border-primary-400 bg-primary-50 text-primary-700' : 'border-slatey-200 bg-white text-slatey-600'}`}>
      {etiqueta}
    </button>
  );

  return (
    <Modal open={!!propuesta} onClose={cerrar} title={vista === 'rechazar' ? 'Cancelar la cita' : 'Elige tu nuevo horario'}>
      {propuesta && (
        <div className="space-y-4">
          {vista === 'propuestos' && (
            <>
              <p className="text-sm text-slatey-600">
                {propuesta.odontologo} no podrá atenderte el {diaLima(propuesta.inicioActual)} a las {horaLima(propuesta.inicioActual)} ({propuesta.servicio}).
                Tu cita sigue igual hasta que elijas.
              </p>
              {propuesta.mensaje && (
                <blockquote className="rounded-xl border-l-4 border-primary-300 bg-primary-50 px-3 py-2 text-sm text-slatey-700">“{propuesta.mensaje}”</blockquote>
              )}
              <div role="group" aria-label="Horarios propuestos" className="grid gap-2">
                {propuesta.horarios.map((h) => botonTurno(h, `${diaLima(h)} · ${horaLima(h)}`))}
              </div>
              <p className="text-xs text-slatey-500">
                Tu depósito pasa a la nueva cita y no gasta tu reprogramación. Responde antes del {diaLima(propuesta.venceEn)}, {horaLima(propuesta.venceEn)}; si no, la cita se cancela con devolución completa.
              </p>
            </>
          )}

          {vista === 'otro' && (
            <>
              <p className="text-sm text-slatey-600">Elige cualquier horario libre de {propuesta.odontologo}. El odontólogo deberá confirmarlo.</p>
              <div role="group" aria-label="Día" className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {dias.map((d) => (
                  <button key={d.fecha} type="button" aria-pressed={fecha === d.fecha} onClick={() => { setFecha(d.fecha); setTurno(null); }}
                    className={`min-h-[44px] flex-shrink-0 rounded-xl border-2 px-3 text-xs font-semibold ${fecha === d.fecha ? 'border-primary-400 bg-primary-500 text-white' : 'border-slatey-200 bg-white text-slatey-600'}`}>
                    {d.etiqueta}
                  </button>
                ))}
              </div>
              {disponibilidad.loading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-sm text-slatey-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Buscando horarios…</div>
              ) : disponibilidad.error ? (
                <p role="alert" className="text-sm text-error-600">{disponibilidad.error}</p>
              ) : libres.length === 0 ? (
                <p className="rounded-xl bg-accent-50 p-3 text-sm text-accent-700">No hay horarios libres este día.</p>
              ) : (
                <div role="group" aria-label="Hora" className="grid grid-cols-4 gap-2">
                  {libres.map((t) => botonTurno(t.inicio, horaLima(t.inicio)))}
                </div>
              )}
            </>
          )}

          {vista === 'rechazar' && (
            <p className="text-sm text-slatey-600">
              Si ningún horario te sirve, cancelamos tu cita del {diaLima(propuesta.inicioActual)} a las {horaLima(propuesta.inicioActual)}. Te devolvemos el depósito completo y no cuenta como falta.
            </p>
          )}

          {error && <p role="alert" className="text-xs font-semibold text-error-600">{error}</p>}

          {vista === 'rechazar' ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setVista('propuestos')} disabled={enviando}>Volver</Button>
              <Button variant="danger" loading={enviando} onClick={() => enviar(() => rechazarPropuesta(propuesta.citaId), 'rechazada')}>Cancelar con devolución</Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Button fullWidth loading={enviando} disabled={!turno}
                onClick={() => turno && enviar(() => aceptarPropuesta(propuesta.citaId, turno), vista === 'otro' ? 'otro' : 'aceptada')}>
                {vista === 'otro' ? 'Pedir este horario' : 'Aceptar horario'}
              </Button>
              {vista === 'propuestos' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" disabled={enviando} onClick={() => { setVista('otro'); setTurno(null); setError(null); }}>Elegir otro horario</Button>
                  <Button variant="ghost" size="sm" className="text-error-600" disabled={enviando} onClick={() => { setVista('rechazar'); setError(null); }}>Ninguno me sirve</Button>
                </div>
              ) : (
                <Button variant="outline" fullWidth disabled={enviando} onClick={() => { setVista('propuestos'); setTurno(null); setError(null); }}>Ver los horarios propuestos</Button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ───────── ¿Te atendieron? ───────── */

function ubicacionActual(): Promise<{ latitud: number; longitud: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Tu equipo no permite obtener la ubicación.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitud: p.coords.latitude, longitud: p.coords.longitude }),
      () => reject(new Error('Activa la ubicación para reportar que el odontólogo no llegó.')),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  });
}

export function AsistenciaModal({ cita, onClose, onHecho }: { cita: CitaApi | null; onClose: () => void; onHecho: () => void }) {
  const [enviando, setEnviando] = useState<'si' | 'no' | null>(null);
  const [resultado, setResultado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const durante = !!cita && Date.now() <= new Date(cita.fin).getTime() + 2 * HORA;

  const responder = async (atendido: boolean) => {
    if (!cita) return;
    setEnviando(atendido ? 'si' : 'no');
    setError(null);
    try {
      const ubicacion = !atendido && durante ? await ubicacionActual() : undefined;
      const r = await responderAsistencia(cita.id, atendido, ubicacion);
      setResultado(r.mensaje);
      onHecho();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message || 'No se pudo enviar tu respuesta.');
    } finally {
      setEnviando(null);
    }
  };

  const cerrar = () => {
    if (enviando) return;
    setResultado(null);
    setError(null);
    onClose();
  };

  return (
    <Modal open={!!cita} onClose={cerrar} title="¿Te atendieron?">
      {cita && (
        <div className="space-y-4">
          {resultado ? (
            <>
              <p role="status" className="rounded-xl bg-success-50 p-3 text-sm text-success-700">{resultado}</p>
              <Button fullWidth onClick={cerrar}>Listo</Button>
            </>
          ) : (
            <>
              <p className="text-sm text-slatey-600">{cita.servicio.titulo} con {cita.odontologo.nombre}, {diaLima(cita.inicio)} a las {horaLima(cita.inicio)}.</p>
              {durante && (
                <p className="flex gap-2 rounded-xl bg-slatey-50 p-3 text-xs text-slatey-600">
                  <MapPin className="h-4 w-4 flex-shrink-0 text-primary-600" aria-hidden="true" />
                  Si el odontólogo no llegó, te pediremos tu ubicación: debes estar a menos de 200 m del consultorio.
                </p>
              )}
              {error && <p role="alert" className="text-xs font-semibold text-error-600">{error}</p>}
              <div className="grid grid-cols-1 gap-2">
                <Button variant="success" loading={enviando === 'si'} disabled={!!enviando} onClick={() => responder(true)}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Sí, me atendieron
                </Button>
                <Button variant="outline" loading={enviando === 'no'} disabled={!!enviando} onClick={() => responder(false)}>
                  <XCircle className="h-4 w-4" aria-hidden="true" /> No, el odontólogo no llegó
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ───────── Reembolsos ───────── */

const ESTADO_REEMBOLSO: Record<EstadoReembolso, { texto: string; variante: 'success' | 'warning' | 'error' | 'accent' }> = {
  SOLICITADO: { texto: 'Solicitado', variante: 'warning' },
  PROCESANDO: { texto: 'En proceso', variante: 'accent' },
  REEMBOLSADO: { texto: 'Reembolsado', variante: 'success' },
  RECHAZADO: { texto: 'Rechazado', variante: 'error' },
  ERROR: { texto: 'Con error', variante: 'error' },
};

export function ReembolsosModal({ cita, onClose }: { cita: CitaApi | null; onClose: () => void }) {
  const lista = useAsync((): Promise<Awaited<ReturnType<typeof reembolsosDeCita>> | null> => (cita ? reembolsosDeCita(cita.id) : Promise.resolve(null)), [cita?.id]);
  return (
    <Modal open={!!cita} onClose={onClose} title="Reembolsos">
      {lista.loading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary-500" aria-label="Cargando reembolsos" /></div>
      ) : lista.error ? (
        <p role="alert" className="flex items-center gap-2 text-sm text-error-600"><AlertCircle className="h-4 w-4" aria-hidden="true" /> {lista.error}</p>
      ) : (lista.data ?? []).length === 0 ? (
        <p className="text-sm text-slatey-600">Esta cita no tiene reembolsos.</p>
      ) : (
        <ul className="space-y-3">
          {(lista.data ?? []).map((r) => (
            <li key={r.id} className="space-y-1 rounded-2xl border border-slatey-100 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slatey-900">{soles(r.monto)}</span>
                <Badge variant={ESTADO_REEMBOLSO[r.estado].variante} size="sm">{ESTADO_REEMBOLSO[r.estado].texto}</Badge>
              </div>
              {r.motivo && <p className="text-xs text-slatey-600">{r.motivo}</p>}
              <p className="text-[11px] text-slatey-500">
                Solicitado el {diaLima(r.solicitadoEn)}{r.procesadoEn ? ` · procesado el ${diaLima(r.procesadoEn)}` : ''}{r.simulado ? ' · pago de prueba' : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
