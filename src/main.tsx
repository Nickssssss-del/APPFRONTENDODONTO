import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';
import { iniciarTelemetria } from './lib/telemetria';

// Versión instalada y errores para el panel de estado del equipo (solo en el APK).
iniciarTelemetria();

// La pantalla de diagnóstico (?diagnostico=1) la monta App.tsx y solo existe en desarrollo.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
