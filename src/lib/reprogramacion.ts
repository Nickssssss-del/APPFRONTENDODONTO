import type { CitaApi } from '@/api/citas';
import { diaLima, horaLima } from './format';

/**
 * Al reprogramar (el paciente o por propuesta del odontólogo) la cita original queda REPROGRAMADA y nace otra con
 * `citaOrigenId`. Esta nota une las dos para que no se confundan: "Se movió al…" / "Reprogramada desde el…".
 */
export function notasReprogramacion(citas: CitaApi[]): Map<string, string> {
  const porId = new Map(citas.map((c) => [c.id, c]));
  const notas = new Map<string, string>();
  for (const nueva of citas) {
    const original = nueva.citaOrigenId ? porId.get(nueva.citaOrigenId) : undefined;
    if (!original) continue;
    notas.set(nueva.id, `Reprogramada desde el ${diaLima(original.inicio)}, ${horaLima(original.inicio)}`);
    if (original.estado === 'REPROGRAMADA') {
      notas.set(original.id, `Se movió al ${diaLima(nueva.inicio)}, ${horaLima(nueva.inicio)}`);
    }
  }
  return notas;
}
