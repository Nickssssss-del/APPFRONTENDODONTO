import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Download, Calendar, Share2, Loader2 } from 'lucide-react';
import { ApiError } from '../../api/http';
import { descargarConstancia, guardarArchivo } from '../../api/panel';
import { Button } from '../../components/ui';
import type { Treatment } from '../../types';

interface Props {
  open: boolean;
  treatment: Treatment;
  selectedDay: string;
  selectedTime: string;
  guarantee: number;
  balance: number;
  dentistName: string;
  /** true si el odontólogo debe confirmar a mano (la cita queda PENDIENTE_CONFIRMACION). */
  pendingConfirmation?: boolean;
  /** true si el backend procesó el pago en modo de pruebas. */
  simulated?: boolean;
  /** Id de la cita pagada, para descargar su constancia (la misma de Perfil → Comprobantes). */
  citaId?: string | null;
  /** Inicio y fin ISO de la cita, para el enlace de Google Calendar. */
  startIso?: string | null;
  endIso?: string | null;
  onClose: () => void;
}

/** Check SVG path animation */
function AnimatedCheck() {
  return (
    <motion.svg
      viewBox="0 0 52 52"
      className="w-14 h-14 text-success-500"
      fill="none"
    >
      <motion.circle
        cx="26"
        cy="26"
        r="25"
        stroke="currentColor"
        strokeWidth="2"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="text-success-200"
      />
      <motion.path
        d="M14 26l8 8 16-16"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, delay: 0.4, ease: 'easeOut' }}
      />
    </motion.svg>
  );
}

/** Confetti burst */
function Confetti() {
  const COLORS = ['#0D9488', '#F59E0B', '#22C55E', '#6366F1', '#EC4899'];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 1, y: -10, x: (i % 6) * 55 }}
          animate={{ opacity: 0, y: 380, rotate: i % 2 === 0 ? 360 : -360 }}
          transition={{ duration: 1.6, delay: i * 0.04, ease: 'easeOut' }}
          className="absolute w-2.5 h-1.5 rounded-sm"
          style={{
            backgroundColor: COLORS[i % COLORS.length],
            left: `${(i * 17) % 100}%`,
          }}
        />
      ))}
    </div>
  );
}

export function SuccessModal({
  open,
  treatment,
  selectedDay,
  selectedTime,
  guarantee,
  balance,
  dentistName,
  pendingConfirmation = false,
  simulated = false,
  citaId,
  startIso,
  endIso,
  onClose,
}: Props) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => closeBtnRef.current?.focus(), 700);
      return () => clearTimeout(t);
    }
  }, [open]);

  const handleAddToCalendar = () => {
    if (!startIso) return;
    const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const fin = endIso ?? new Date(new Date(startIso).getTime() + treatment.duration * 60_000).toISOString();
    const url =
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${encodeURIComponent(`Cita dental: ${treatment.name}`)}` +
      `&dates=${fmt(startIso)}/${fmt(fin)}` +
      `&details=${encodeURIComponent(`Con ${dentistName} (OdontoSystem)`)}`;
    window.open(url, '_blank', 'noopener');
  };


  const handleWhatsApp = () => {
    const text = encodeURIComponent(
      `¡Reservé mi cita con ${dentistName}!\n` +
        `Fecha: ${selectedDay} a las ${selectedTime}\n` +
        `Servicio: ${treatment.name}\n` +
        `Descarga OdontoSystem y reserva la tuya.`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const [bajando, setBajando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!citaId || bajando) return;
    setBajando(true);
    setErrorDescarga(null);
    try {
      await guardarArchivo(await descargarConstancia(citaId), `constancia-${citaId.slice(0, 8)}.pdf`);
    } catch (e) {
      setErrorDescarga(
        e instanceof ApiError
          ? e.message
          : `No se pudo descargar la constancia${e instanceof Error && e.message ? ` (${e.message})` : ''}.`,
      );
    } finally {
      setBajando(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="success-title"
        >
          <div className="absolute inset-0 bg-slatey-900/50 backdrop-blur-sm" />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto scrollbar-hide"
          >
            <Confetti />
            <div className="p-6 flex flex-col items-center text-center gap-4 relative z-10">
              {/* Animated check */}
              <AnimatedCheck />

              <div>
                <h3
                  id="success-title"
                  className="text-xl font-bold text-slatey-900 font-display"
                >
                  ¡Depósito confirmado!
                </h3>
                <p className="text-sm text-slatey-500 mt-1">
                  {pendingConfirmation ? (
                    <>
                      Tu horario está reservado. <strong>{dentistName}</strong> debe confirmar la cita.
                    </>
                  ) : (
                    <>
                      Tu cita con <strong>{dentistName}</strong> está confirmada.
                    </>
                  )}
                  {simulated && <span className="block text-xs text-slatey-500 mt-1">Pago simulado (modo de pruebas).</span>}
                </p>
              </div>

              {/* Summary card */}
              <div className="w-full bg-slatey-50 rounded-2xl p-4 space-y-2 text-sm">
                <Row label="Servicio" value={treatment.name} />
                <Row label="Fecha" value={`${selectedDay} · ${selectedTime}`} />
                <Row label="Odontólogo" value={dentistName} />
                <div className="h-px bg-slatey-200" />
                <Row
                  label="Depósito pagado (20%)"
                  value={`S/ ${guarantee.toFixed(2)}`}
                  valueClass="text-success-600 font-bold"
                />
                <Row
                  label="Saldo en clínica"
                  value={`S/ ${balance.toFixed(2)}`}
                />
              </div>

              {/* Action buttons */}
              <Button ref={closeBtnRef} fullWidth size="lg" onClick={onClose}>
                Ver mi cita
              </Button>

              <div className="grid grid-cols-3 gap-2 w-full">
                <ActionBtn
                  icon={bajando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  label={bajando ? 'Descargando…' : 'Comprobante'}
                  onClick={handleDownload}
                  disabled={!citaId || bajando}
                />
                <ActionBtn icon={<Calendar className="w-4 h-4" />} label="Calendario" onClick={handleAddToCalendar} />
                <ActionBtn icon={<Share2 className="w-4 h-4" />} label="WhatsApp" onClick={handleWhatsApp} />
              </div>

              {errorDescarga && (
                <p role="alert" className="text-xs font-medium text-error-600 -mt-2">
                  {errorDescarga}
                </p>
              )}

              <p className="text-[11px] text-slatey-500 leading-snug">
                <CheckCircle2 className="w-3 h-3 inline mr-1 text-success-400" />
                Tus datos están protegidos conforme a la{' '}
                <strong>Ley N.° 29733</strong> de protección de datos personales.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({
  label,
  value,
  valueClass = 'text-slatey-800 font-semibold',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex justify-between items-start gap-2">
      <span className="text-slatey-500 text-xs">{label}</span>
      <span className={`text-xs ${valueClass} text-right`}>{value}</span>
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-slatey-100 hover:bg-slatey-200 transition-colors text-slatey-600 disabled:opacity-60 disabled:cursor-default"
    >
      {icon}
      <span className="text-[11px] font-semibold">{label}</span>
    </button>
  );
}

