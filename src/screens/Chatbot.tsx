import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Send, Bot, Calendar, ShieldCheck, Clock, LifeBuoy } from 'lucide-react';
import { useApp } from '../storeHooks';
import type { ChatMessage } from '../types';
import { enviarMensaje, type OpcionChat } from '@/api/chatbot';
import { detalleCita } from '@/api/citas';
import { ApiError } from '@/api/http';
import { diaLima, horaLima } from '@/lib/format';
import { PREGUNTAS_FRECUENTES } from '@/lib/ayuda';

/** Mensaje del chat; los del bot pueden traer botones sugeridos (opciones). */
type ChatItem = ChatMessage & { opciones?: OpcionChat[] };

// Acciones de ayuda que resuelve la app sin llamar al backend (preguntas frecuentes de src/lib/ayuda.ts)
const AYUDA_MENU = 'ayuda_menu';
const AYUDA_PREGUNTA = 'ayuda_pregunta';
const AYUDA_ABRIR = 'ayuda_abrir';
/** Las dudas que se ofrecen primero en el chat; el resto está en la pantalla Ayuda. */
const AYUDA_EN_CHAT = ['reservar', 'deposito', 'cancelar', 'reprogramar', 'strikes', 'constancia'];

const opcionesAyuda = (): OpcionChat[] => [
  ...PREGUNTAS_FRECUENTES.filter((p) => AYUDA_EN_CHAT.includes(p.id)).map((p) => ({
    etiqueta: p.pregunta,
    accion: AYUDA_PREGUNTA,
    valor: p.id,
  })),
  { etiqueta: 'Ver todas las preguntas', accion: AYUDA_ABRIR, valor: null },
];

// Atajos: se envían al backend como cualquier mensaje escrito, salvo «Ayuda», que responde la app.
const QUICK_REPLIES_PACIENTE: { label: string; icon: typeof Calendar; accion?: string }[] = [
  { label: 'Buscar odontólogo', icon: Calendar },
  { label: 'Mis citas', icon: Clock },
  { label: 'Ayuda', icon: LifeBuoy, accion: AYUDA_MENU },
  { label: 'Menú', icon: ShieldCheck },
];
// El odontólogo no reserva por chat: el backend le responde con su agenda.
const QUICK_REPLIES_ODONTOLOGO: { label: string; icon: typeof Calendar; accion?: string }[] = [
  { label: 'Mis citas', icon: Clock },
  { label: 'Menú', icon: ShieldCheck },
];

export default function Chatbot() {
  const { role, setScreen, setActiveCita, setSelectedTreatment, setSelectedDay, setSelectedTime, setSelectedDentistName } = useApp();
  const [sesionId, setSesionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: '1',
      sender: 'bot',
      text: role === 'dentist'
        ? '¡Hola, doctor/a! Soy OdontoBot. Puedo mostrarte tu agenda de los próximos días. ¿Qué necesitas?'
        : '¡Hola! Soy OdontoBot, tu asistente de orientación dental. ¿En qué puedo ayudarte hoy?',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const quickReplies = role === 'dentist' ? QUICK_REPLIES_ODONTOLOGO : QUICK_REPLIES_PACIENTE;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const agregarBot = (text: string, opciones?: OpcionChat[]) =>
    setMessages((prev) => [...prev, { id: String(Date.now() + Math.random()), sender: 'bot', text, timestamp: Date.now(), opciones }]);

  // El chat no cobra: la acción "pagar_deposito" lleva a la pantalla de pago con la cita que creó el bot.
  const irAPagar = async (citaId: string) => {
    setTyping(true);
    try {
      const c = await detalleCita(citaId);
      setActiveCita(c);
      setSelectedDentistName(c.odontologo.nombre);
      setSelectedTreatment({
        id: c.servicio.id,
        name: c.servicio.titulo,
        price: c.precio,
        description: '',
        duration: Math.max(1, Math.round((new Date(c.fin).getTime() - new Date(c.inicio).getTime()) / 60000)),
        deposit: c.depositoRequerido,
      });
      setSelectedDay(diaLima(c.inicio));
      setSelectedTime(horaLima(c.inicio));
      setScreen('checkout');
    } catch (e) {
      agregarBot(e instanceof ApiError ? e.message : 'No pude abrir el pago. Revisa "Mis citas".');
    } finally {
      setTyping(false);
    }
  };

  const sendMessage = async (text: string, accion?: string, valor?: string | null) => {
    if (!text.trim() || typing) return;

    if (accion === 'pagar_deposito' && valor) {
      void irAPagar(valor);
      return;
    }

    // Ayuda: la responde la app con las preguntas frecuentes, sin pasar por el backend
    if (accion === AYUDA_ABRIR) {
      setScreen('ayuda');
      return;
    }
    if (accion === AYUDA_MENU || accion === AYUDA_PREGUNTA) {
      const pregunta = accion === AYUDA_PREGUNTA ? PREGUNTAS_FRECUENTES.find((p) => p.id === valor) : undefined;
      setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'user', text, timestamp: Date.now() }]);
      setInput('');
      if (pregunta) {
        agregarBot(pregunta.respuesta, [
          { etiqueta: 'Otra duda', accion: AYUDA_MENU, valor: null },
          { etiqueta: 'Ver todas las preguntas', accion: AYUDA_ABRIR, valor: null },
        ]);
      } else {
        agregarBot('Estas son las dudas más comunes. Toca una y te respondo:', opcionesAyuda());
      }
      return;
    }

    setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'user', text, timestamp: Date.now() }]);
    setInput('');
    setTyping(true);
    try {
      const r = await enviarMensaje(text, sesionId, accion, valor);
      setSesionId(r.sesionId);
      agregarBot(r.mensaje, r.opciones);
    } catch (e) {
      agregarBot(
        e instanceof ApiError && e.status === 0
          ? 'No pude conectarme con el servidor. Revisa tu internet e inténtalo de nuevo.'
          : e instanceof ApiError
          ? e.message
          : 'Ocurrió un error. Inténtalo de nuevo.',
      );
    } finally {
      setTyping(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-slatey-50 max-w-md horizontal:max-w-3xl mx-auto relative overflow-hidden">
      {/* Header */}
      <div className="sticky top-0 z-30 glass border-b border-slatey-100 bg-white/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            onClick={() => setScreen(role === 'dentist' ? 'dentistPanel' : 'patientDashboard')}
            aria-label="Volver al inicio"
            className="p-2.5 -ml-2 rounded-xl hover:bg-slatey-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slatey-700" />
          </button>
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-primary-500 flex items-center justify-center shadow-sm">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-success-500 border-2 border-white" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-bold text-slatey-900 font-display leading-tight">OdontoBot</h2>
            <p className="text-xs text-success-600 font-medium">En línea</p>
          </div>
        </div>
      </div>

      {/* Area de Mensajes */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3 w-full"
        style={{
          backgroundImage: `radial-gradient(circle at 20% 80%, rgba(13, 148, 136, 0.03) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(245, 158, 11, 0.03) 0%, transparent 50%)`,
        }}
      >
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                  msg.sender === 'user'
                    ? 'bg-primary-500 text-white rounded-br-xs'
                    : 'bg-white text-slatey-800 rounded-bl-xs border border-slatey-100'
                }`}
              >
                {msg.sender === 'bot' && (
                  <div className="flex items-center gap-1.5 mb-1">
                    <Bot className="w-3.5 h-3.5 text-primary-500" />
                    <span className="text-xs font-bold text-primary-600">OdontoBot</span>
                  </div>
                )}
                <p className="whitespace-pre-line">{msg.text}</p>
                {msg.sender === 'bot' && msg.opciones && msg.opciones.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {msg.opciones.map((op, k) => (
                      <button
                        key={`${op.accion}-${op.valor ?? k}`}
                        onClick={() => sendMessage(op.etiqueta, op.accion, op.valor)}
                        disabled={typing || msg.id !== messages[messages.length - 1]?.id}
                        className="px-3 py-1.5 rounded-full bg-primary-50 border border-primary-200 text-primary-700 text-xs font-semibold hover:bg-primary-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {op.etiqueta}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {typing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-xs border border-slatey-100 shadow-sm">
              <div className="flex gap-1.5 items-center">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                    className="w-2 h-2 rounded-full bg-slatey-300"
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Quick Replies */}
      {messages.length <= 2 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 pb-2 w-full bg-transparent shrink-0"
        >
          {/* En dos filas si no caben: con la fila deslizable, «Ayuda» quedaba escondida en el borde */}
          <div className="flex flex-wrap gap-2 pb-1">
            {quickReplies.map((qr) => {
              const Icon = qr.icon;
              return (
                <button
                  key={qr.label}
                  onClick={() => sendMessage(qr.label, qr.accion)}
                  className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-primary-200 text-primary-700 text-xs font-medium hover:bg-primary-50 active:scale-95 transition-all shadow-xs"
                >
                  <Icon className="w-3.5 h-3.5" />
                  {qr.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Input Flotante / Inferior */}
      <div className={`bg-white border-t border-slatey-100 px-4 py-3 shrink-0 ${role === 'dentist' ? 'pb-[max(1rem,env(safe-area-inset-bottom))]' : 'pb-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))]'}`}>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            aria-label="Mensaje para OdontoBot"
            placeholder="Escribe tu mensaje..."
            className="flex-1 px-4 py-3 rounded-2xl bg-slatey-100 text-slatey-900 placeholder:text-slatey-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-400 transition-all text-sm"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim()}
            aria-label="Enviar mensaje"
            className="w-11 h-11 rounded-2xl bg-primary-500 text-white flex items-center justify-center hover:bg-primary-600 disabled:opacity-40 active:scale-95 transition-all shrink-0 shadow-sm"
          >
            <Send className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}