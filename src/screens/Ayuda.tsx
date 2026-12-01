import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Bot, ChevronDown, PlayCircle } from 'lucide-react';
import { useApp } from '@/storeHooks';
import { CLAVE_TUTORIAL_PACIENTE, PREGUNTAS_FRECUENTES } from '@/lib/ayuda';

/** Ayuda del paciente: preguntas frecuentes, volver a ver el tutorial y abrir OdontoBot. Se entra desde Perfil. */
export default function Ayuda() {
  const { setScreen } = useApp();
  const [abierta, setAbierta] = useState<string | null>(null);

  const verTutorial = () => {
    try {
      localStorage.removeItem(CLAVE_TUTORIAL_PACIENTE);
    } catch {
      /* sin almacenamiento: el tutorial igual se muestra en esta sesión */
    }
    // El tutorial arranca solo al llegar a Inicio si no está marcado como visto (TourTrigger en App.tsx)
    setScreen('patientDashboard');
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-slatey-50">
      <div className="sticky top-0 z-30 glass border-b border-slatey-100">
        <div className="flex items-center gap-3 px-4 py-3 max-w-md horizontal:max-w-3xl mx-auto">
          <button
            onClick={() => setScreen('patientProfile')}
            aria-label="Volver al perfil"
            className="p-2.5 -ml-2 rounded-xl hover:bg-slatey-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slatey-700" />
          </button>
          <h2 className="text-lg font-bold text-slatey-900 font-display flex-1">Ayuda</h2>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        <div className="max-w-md horizontal:max-w-3xl mx-auto p-4 pb-28 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={verTutorial}
              className="flex flex-col items-start gap-2 rounded-2xl bg-white border border-slatey-100 p-4 text-left hover:border-primary-200 transition-colors"
            >
              <PlayCircle className="w-6 h-6 text-primary-500" aria-hidden />
              <span className="text-sm font-bold text-slatey-900 leading-tight">Ver el tutorial otra vez</span>
              <span className="text-xs text-slatey-500">Te mostramos para qué sirve cada botón.</span>
            </button>
            <button
              onClick={() => setScreen('chatbot')}
              className="flex flex-col items-start gap-2 rounded-2xl bg-white border border-slatey-100 p-4 text-left hover:border-primary-200 transition-colors"
            >
              <span className="flex w-6 h-6 items-center justify-center rounded-full bg-primary-500">
                <Bot className="w-4 h-4 text-white" aria-hidden />
              </span>
              <span className="text-sm font-bold text-slatey-900 leading-tight">Preguntar a OdontoBot</span>
              <span className="text-xs text-slatey-500">Busca odontólogos y revisa tus citas por chat.</span>
            </button>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slatey-500 uppercase tracking-wide mb-2 px-1">Preguntas frecuentes</p>
            <ul className="bg-white rounded-2xl border border-slatey-100 divide-y divide-slatey-100 overflow-hidden">
              {PREGUNTAS_FRECUENTES.map((p) => {
                const abiertaEsta = abierta === p.id;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setAbierta(abiertaEsta ? null : p.id)}
                      aria-expanded={abiertaEsta}
                      aria-controls={`ayuda-${p.id}`}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slatey-50 transition-colors"
                    >
                      <span className="text-sm font-semibold text-slatey-900">{p.pregunta}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-slatey-500 transition-transform ${abiertaEsta ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {abiertaEsta && (
                        <motion.div
                          id={`ayuda-${p.id}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <p className="px-4 pb-4 text-sm leading-relaxed text-slatey-600">{p.respuesta}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
