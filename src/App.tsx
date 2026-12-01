import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Component, ErrorInfo, ReactNode, useEffect } from 'react';
import { AppProvider } from './store';
import { useApp } from './storeHooks';
import { pantallaVisible } from './lib/acceso';
import SplashScreen from './screens/SplashScreen';
import WelcomeTutorial from './screens/WelcomeTutorial';
import Onboarding from './screens/Onboarding';
import Marketplace from './screens/Marketplace';
import Checkout from './screens/Checkout';
import PatientDashboard from './screens/PatientDashboard';
import PatientAppointments from './screens/PatientAppointments';
import PatientNotifications from './screens/PatientNotifications';
import DentistPanel from './screens/DentistPanel';
import Chatbot from './screens/Chatbot';
import DentistProfile from './screens/DentistProfile';
import PatientProfile from './screens/PatientProfile';
import ConfirmarCita from './screens/ConfirmarCita';
import ApelacionScreen from './screens/ApelacionScreen';
import Ayuda from './screens/Ayuda';
import { CLAVE_TUTORIAL_PACIENTE } from './lib/ayuda';
import DiagnosticoConexion from './screens/DiagnosticoConexion';
import SettingsModal from './components/SettingsModal';
import AvisosSistema from './components/AvisosSistema';
import PatientBottomNav from './components/PatientBottomNav';
import { TourProvider, TourTrigger } from './components/Tour';
import type { TourConfig } from './components/Tour';
import type { Screen } from './types';
import AvisoSinConexion from '@/components/AvisoSinConexion';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slatey-50 flex items-center justify-center px-4">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-full bg-error-50 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-error-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slatey-900 mb-2">Algo salió mal</h2>
            <p className="text-sm text-slatey-500 mb-6">La aplicación encontró un error inesperado. Por favor, recarga la página.</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-2xl bg-primary-500 text-white font-semibold text-sm hover:bg-primary-600 transition-colors"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const PATIENT_SCREENS = new Set<Screen>([
  'patientDashboard',
  'misCitas',
  'notificaciones',
  'marketplace',
  'checkout',
  'confirmarCita',
  'chatbot',
  'patientProfile',
  'ayuda',
]);

const patientTourConfig: TourConfig = {
  key: 'patient',
  // La misma clave usa «Ver el tutorial otra vez» (pantalla Ayuda)
  storageKey: CLAVE_TUTORIAL_PACIENTE,
  steps: [
    {
      id: 'nav-inicio',
      targetSelector: '#nav-patientDashboard',
      title: 'Inicio',
      description: 'Tu panel principal con dentistas cercanos, cita del día y acceso rápido.',
      position: 'top',
    },
    {
      id: 'nav-citas',
      targetSelector: '#nav-misCitas',
      title: 'Citas',
      description: 'Gestiona tus citas programadas, historial y reprogramaciones.',
      position: 'top',
    },
    {
      id: 'nav-odontbot',
      targetSelector: '#nav-chatbot',
      title: 'OdontoBot',
      description: 'Asistente IA para orientación dental y resolver dudas al instante.',
      position: 'top',
    },
    {
      id: 'nav-notificaciones',
      targetSelector: '#nav-notificaciones',
      title: 'Notificaciones',
      description: 'Alertas de citas, recordatorios y novedades de tu tratamiento.',
      position: 'top',
    },
    {
      id: 'nav-perfil',
      targetSelector: '#nav-patientProfile',
      title: 'Perfil',
      description: 'Tus datos, historial médico, configuración y preferencias.',
      position: 'top',
    },
  ],
};

const dentistTourConfig: TourConfig = {
  key: 'dentist',
  storageKey: 'tour_doctor_visto',
  steps: [
    {
      id: 'lock-agenda',
      targetSelector: '#dentist-lock-agenda-button',
      title: 'Bloquear agenda',
      description: 'Activa o desactiva la disponibilidad de tu agenda para nuevas citas hoy.',
      position: 'right',
    },
    {
      id: 'pending-requests',
      targetSelector: '#dentist-pending-requests',
      title: 'Solicitudes pendientes',
      description: 'Revisa y aprueba las solicitudes de cita que enviaron los pacientes.',
      position: 'bottom',
    },
    {
      id: 'chatbot-access',
      targetSelector: '[data-testid="dentist-chatbot-fab"]',
      title: 'OdontoBot',
      description: 'Acceso rápido al asistente IA para consultas clínicas y apoyo diagnóstico.',
      position: 'left',
    },
  ],
};

/** Abre el diagnóstico de conexión con el backend: http://localhost:5173/?diagnostico=1 */
const SHOW_DIAGNOSTICO = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('diagnostico');

function AppContent() {
  const { screen, setScreen, isAuth, role, sessionLoading, perfilListo } = useApp();
  const visible = pantallaVisible(screen, { sessionLoading, isAuth, perfilListo, role });
  const isPatientScreen = PATIENT_SCREENS.has(visible);
  // El odontólogo también abre el chat, pero no usa la barra inferior del paciente.
  const showPatientBottomNav = isPatientScreen && visible !== 'checkout' && !(visible === 'chatbot' && role === 'dentist');

  // Alinea el estado con la pantalla permitida. No corre mientras el rol todavía es el valor por defecto.
  useEffect(() => {
    if (visible !== screen) setScreen(visible);
  }, [visible, screen, setScreen]);

  if (SHOW_DIAGNOSTICO) {
    return (
      <div className="min-h-screen bg-slatey-100">
        <div className="w-full max-w-md horizontal:max-w-3xl mx-auto min-h-screen bg-slatey-50 relative shadow-xl">
          <DiagnosticoConexion />
        </div>
      </div>
    );
  }

  return (
    <TourProvider>
      <div className="h-full bg-slatey-100">
        {/* Mobile app container - full width, no sidebar */}
        <div className="flex h-full w-full max-w-md horizontal:max-w-3xl mx-auto flex-col bg-slatey-50 relative shadow-xl">
          {/* Franja «Sin conexión» y avisos del equipo (panel de estado) fijos arriba, uno debajo del otro */}
          <div className="sticky top-0 z-[60]">
            <AvisoSinConexion />
            {screen !== 'splash' && <AvisosSistema />}
          </div>
          <ErrorBoundary>
            <AnimatePresence mode="wait">
              <motion.div
                key={visible}
                className={isPatientScreen ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-full'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {visible === 'splash' && <SplashScreen />}
                {visible === 'tutorial' && <WelcomeTutorial />}
                {visible === 'onboarding' && <Onboarding />}
                {visible === 'marketplace' && <Marketplace />}
                {visible === 'checkout' && <Checkout />}
                {visible === 'patientDashboard' && <PatientDashboard />}
                {visible === 'misCitas' && <PatientAppointments />}
                {visible === 'notificaciones' && <PatientNotifications />}
                {visible === 'dentistPanel' && <DentistPanel />}
                {visible === 'chatbot' && <Chatbot />}
                {visible === 'dentistProfile' && <DentistProfile />}
                {visible === 'patientProfile' && <PatientProfile />}
                {visible === 'confirmarCita' && <ConfirmarCita />}
                {visible === 'apelacion' && <ApelacionScreen />}
                {visible === 'ayuda' && <Ayuda />}
              </motion.div>
            </AnimatePresence>
          </ErrorBoundary>

          <SettingsModal />
          {showPatientBottomNav && <PatientBottomNav />}

          <TourTrigger config={patientTourConfig} triggerScreen="patientDashboard" />
          <TourTrigger config={dentistTourConfig} triggerScreen="dentistPanel" />
        </div>
      </div>
    </TourProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppContent />
      </AppProvider>
    </MotionConfig>
  );
}
