/**
 * Preguntas frecuentes del paciente. Las usan la pantalla «Ayuda» (Perfil) y el botón «Ayuda» de OdontoBot.
 *
 * Los números salen de las reglas del backend; si cambian allá, hay que cambiarlos aquí:
 * - PORCENTAJE_DEPOSITO_GARANTIA = 20 y el plazo de 15 minutos para pagar (CitaService)
 * - HORAS_MINIMAS_CANCELACION_REEMBOLSO = 12 y HORAS_CANCELACION_CON_STRIKE = 2 (CitaService.cancelar)
 * - HORAS_MINIMAS_REPROGRAMACION = 24 y MAX_REPROGRAMACIONES_POR_CITA = 1 (src/components/citas/reglas.ts)
 * - LIMITE_MAXIMO_STRIKES = 3 y DIAS_SUSPENSION_STRIKES = 30 (ReputacionService)
 * - TOLERANCIA_MINUTOS_TARDANZA = 15
 */
export type PreguntaFrecuente = {
  id: string;
  pregunta: string;
  respuesta: string;
};

/** Tutorial de la barra inferior del paciente (App.tsx, patientTourConfig.storageKey). */
export const CLAVE_TUTORIAL_PACIENTE = 'tour_paciente_visto';

export const PREGUNTAS_FRECUENTES: PreguntaFrecuente[] = [
  {
    id: 'reservar',
    pregunta: '¿Cómo reservo una cita?',
    respuesta:
      'Toca «Buscar odontólogo» en Inicio, elige al profesional, el servicio, el día y la hora. Luego pagas el depósito: tienes 15 minutos para hacerlo mientras el turno queda apartado para ti. Si no pagas a tiempo, el turno se libera.',
  },
  {
    id: 'deposito',
    pregunta: '¿Cuánto pago al reservar?',
    respuesta:
      'Solo el depósito: el 20 % del precio del servicio. El resto lo pagas en el consultorio. Por ejemplo, en un servicio de S/ 165.00 pagas S/ 33.00 al reservar y S/ 132.00 en la clínica.',
  },
  {
    id: 'pagar',
    pregunta: '¿Cómo pago el depósito?',
    respuesta:
      'Con Yape (escaneas el QR y escribes el número de operación de 6 dígitos) o con tarjeta Visa, Mastercard o American Express. Plin estará disponible pronto.',
  },
  {
    id: 'cancelar',
    pregunta: '¿Puedo cancelar y recuperar mi depósito?',
    respuesta:
      'Sí, si cancelas con 12 horas o más de anticipación te devolvemos el depósito. Con menos de 12 horas no hay devolución, y con menos de 2 horas además se suma un strike. Si el odontólogo cancela, siempre te devolvemos el depósito.',
  },
  {
    id: 'reprogramar',
    pregunta: '¿Puedo cambiar la fecha de mi cita?',
    respuesta:
      'Sí, una sola vez por cita y hasta 24 horas antes, si está confirmada o esperando confirmación. Hazlo desde «Mis citas».',
  },
  {
    id: 'tarde',
    pregunta: '¿Qué pasa si llego tarde?',
    respuesta:
      'Tienes 15 minutos de tolerancia desde la hora de tu cita. Después, el odontólogo puede marcarla como inasistencia.',
  },
  {
    id: 'strikes',
    pregunta: '¿Qué son los strikes?',
    respuesta:
      'Sumas un strike si no te presentas a una cita o la cancelas con menos de 2 horas. Cada cita a la que asistes te quita uno. Con 3 strikes tu cuenta queda suspendida 30 días sin poder reservar y, al terminar, vuelves a 0. Si faltaste por un imprevisto médico, puedes apelar desde Inicio con tu certificado.',
  },
  {
    id: 'constancia',
    pregunta: '¿Dónde está mi constancia de pago?',
    respuesta:
      'En Perfil → Comprobantes → «Descargar constancia (PDF)». Se abre el menú de tu celular para guardarla o compartirla. La constancia acredita el depósito; la boleta o factura del servicio la emite el odontólogo.',
  },
  {
    id: 'verificados',
    pregunta: '¿Los odontólogos están verificados?',
    respuesta:
      'Sí. Solo aparecen profesionales con colegiatura validada ante el Colegio Odontológico del Perú (COP). Lo ves en la insignia «COP» de cada perfil.',
  },
  {
    id: 'notificaciones',
    pregunta: 'No me llegan las notificaciones, ¿qué hago?',
    respuesta:
      'Revisa en Ajustes → Apps → OdontoSystem → Notificaciones que estén permitidas. Luego cierra sesión en la app y vuelve a entrar: tu celular se registra para recibir avisos al iniciar sesión. Los avisos también te llegan por correo.',
  },
  {
    id: 'problema',
    pregunta: 'Tuve un problema con una cita, ¿a quién aviso?',
    respuesta:
      'Regístralo en Perfil → Reclamos. Recibes un código de seguimiento (REC-…) y la respuesta del odontólogo aparece ahí mismo, con la fecha límite para responderte.',
  },
];
