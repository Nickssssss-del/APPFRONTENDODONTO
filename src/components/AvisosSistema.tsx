import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Info, Wrench, X } from 'lucide-react';
import { api } from '../api/http';
import { useEstadoConexion } from '@/lib/offline';

/**
 * Avisos que publica el equipo desde el panel de estado (mantenimientos, novedades, incidentes) marcados para la app.
 * Lee GET /api/public/avisos?canal=app (público, sin sesión) al abrir la app, cada 5 minutos y al volver a ella.
 * Si una recarga falla (sin internet, backend caído), se conservan los avisos que ya estaban en pantalla; nunca
 * bloquea la app. Cerrar un aviso lo oculta hasta que se cierre la app.
 */
type Aviso = {
  id: number;
  titulo: string;
  mensaje: string;
  tipo: 'MANTENIMIENTO' | 'INFORMATIVO' | 'URGENTE';
};

const CERRADOS = 'odonto_avisos_cerrados';
const CADA_MS = 5 * 60 * 1000;

const ESTILO = {
  URGENTE: { caja: 'bg-error-50 border-error-500/40 text-error-700', icono: 'text-error-600', Icono: AlertTriangle },
  MANTENIMIENTO: { caja: 'bg-warning-50 border-warning-500/40 text-slatey-800', icono: 'text-warning-600', Icono: Wrench },
  INFORMATIVO: { caja: 'bg-primary-50 border-primary-500/30 text-slatey-800', icono: 'text-primary-500', Icono: Info },
} as const;

function leerCerrados(): number[] {
  try {
    return JSON.parse(sessionStorage.getItem(CERRADOS) ?? '[]') as number[];
  } catch {
    return [];
  }
}

export default function AvisosSistema() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [cerrados, setCerrados] = useState<number[]>(leerCerrados);
  // Si arriba ya está la franja «Sin conexión», ella reserva el espacio del notch; aquí no se suma otra vez
  const { sinConexion } = useEstadoConexion();

  const cargar = useCallback(() => {
    api<Aviso[]>('/api/public/avisos', { query: { canal: 'app' }, auth: false })
      .then((lista) => {
        if (Array.isArray(lista)) setAvisos(lista);
      })
      // Sin respuesta no se sabe si los avisos siguen vigentes: se dejan los que ya se veían
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    cargar();
    const intervalo = window.setInterval(cargar, CADA_MS);
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [cargar]);

  const visibles = avisos.filter((a) => !cerrados.includes(a.id));
  if (!visibles.length) return null;

  const cerrar = (id: number) => {
    const lista = [...cerrados, id];
    setCerrados(lista);
    try {
      sessionStorage.setItem(CERRADOS, JSON.stringify(lista));
    } catch {
      /* sin almacenamiento: queda cerrado hasta recargar */
    }
  };

  return (
    <div
      className={`flex flex-col gap-2 px-3 ${sinConexion ? 'pt-3' : 'pt-[max(0.75rem,env(safe-area-inset-top))]'}`}
      role="region"
      aria-label="Avisos del sistema"
    >
      {visibles.map((a) => {
        const { caja, icono, Icono } = ESTILO[a.tipo] ?? ESTILO.INFORMATIVO;
        return (
          <div
            key={a.id}
            role={a.tipo === 'URGENTE' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-2xl border px-3.5 py-3 shadow-sm animate-slide-down ${caja}`}
          >
            <Icono className={`mt-0.5 h-5 w-5 shrink-0 ${icono}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{a.titulo}</p>
              <p className="mt-0.5 text-[13px] leading-snug opacity-90">{a.mensaje}</p>
            </div>
            <button
              type="button"
              onClick={() => cerrar(a.id)}
              className="-mr-1 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:bg-black/5 hover:opacity-100"
              aria-label={`Cerrar aviso: ${a.titulo}`}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
