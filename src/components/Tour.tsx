import { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, X } from 'lucide-react';
import { useApp } from '../storeHooks';

export type TourStep = {
  id: string;
  targetSelector: string;
  title: string;
  description: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  offset?: { x: number; y: number };
};

export type TourConfig = {
  key: string;
  steps: TourStep[];
  storageKey: string;
};

type TourContextType = {
  startTour: (config: TourConfig) => void;
  isTourActive: boolean;
  currentStepIndex: number;
  currentStep: TourStep | null;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
};

const TourContext = createContext<TourContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
}

type TourProviderProps = {
  children: ReactNode;
};

function getElementPosition(selector: string): DOMRect | null {
  const element = document.querySelector(selector);
  return element?.getBoundingClientRect() || null;
}

const mismoRect = (a: DOMRect | null, b: DOMRect | null) =>
  a === b ||
  (!!a && !!b && Math.round(a.top) === Math.round(b.top) && Math.round(a.left) === Math.round(b.left) &&
    Math.round(a.width) === Math.round(b.width) && Math.round(a.height) === Math.round(b.height));

/** Tiempo que se sigue midiendo el objetivo al cambiar de paso: la barra inferior entra con animación. */
const MEDIR_DURANTE_MS = 1500;

/** Capas por encima de todo, también del mapa (Leaflet usa z-index de 400 a 1000). */
const Z_OVERLAY = 2000;

export function TourProvider({ children }: TourProviderProps) {
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [storageKey, setStorageKey] = useState('');
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const currentStep = steps[currentStepIndex] || null;

  const updateTargetRect = useCallback(() => {
    if (currentStep) {
      const rect = getElementPosition(currentStep.targetSelector);
      setTargetRect((prev) => (mismoRect(prev, rect) ? prev : rect));
    }
  }, [currentStep]);

  useEffect(() => {
    if (!currentStep) return;
    // Si el objetivo está fuera de la pantalla, se trae a la vista antes de resaltarlo
    document.querySelector(currentStep.targetSelector)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });

    // Se mide varias veces durante el primer segundo y medio: si se mide una sola vez, mientras la barra inferior
    // (u otro objetivo) todavía entra con su animación, la tarjeta queda encima de lo que explica.
    const inicio = performance.now();
    let cuadro = 0;
    const medir = () => {
      updateTargetRect();
      if (performance.now() - inicio < MEDIR_DURANTE_MS) cuadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [currentStep, updateTargetRect]);

  const skipTour = useCallback(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, 'true');
    }
    setIsTourActive(false);
    setSteps([]);
    setStorageKey('');
    setCurrentStepIndex(0);
    document.body.style.overflow = '';
  }, [storageKey]);

  const startTour = useCallback((config: TourConfig) => {
    const hasSeenTour = localStorage.getItem(config.storageKey);
    if (hasSeenTour) return;

    setSteps(config.steps);
    setStorageKey(config.storageKey);
    setCurrentStepIndex(0);
    setIsTourActive(true);
    document.body.style.overflow = 'hidden';
  }, []);

  const nextStep = useCallback(() => {
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      skipTour();
    }
  }, [currentStepIndex, steps.length, skipTour]);

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  }, [currentStepIndex]);

  const contextValue: TourContextType = {
    startTour,
    isTourActive,
    currentStepIndex,
    currentStep,
    nextStep,
    prevStep,
    skipTour,
  };

  return (
    <TourContext.Provider value={contextValue}>
      {children}
      <AnimatePresence>
        {isTourActive && currentStep && (
          <TourOverlay
            step={currentStep}
            stepIndex={currentStepIndex}
            totalSteps={steps.length}
            targetRect={targetRect}
            onNext={nextStep}
            onPrev={prevStep}
            onSkip={skipTour}
          />
        )}
      </AnimatePresence>
    </TourContext.Provider>
  );
}

type TourOverlayProps = {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  targetRect: DOMRect | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
};

function TourOverlay({ step, stepIndex, totalSteps, targetRect, onNext, onPrev, onSkip }: TourOverlayProps) {
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tooltipPlacement, setTooltipPlacement] = useState<'top' | 'bottom' | 'left' | 'right'>('bottom');
  // Alto real de la tarjeta (depende del largo del texto); antes se suponía 140 px y en textos largos se encimaba
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const [tooltipHeight, setTooltipHeight] = useState(150);
  // Posición horizontal de la flecha (px desde el borde de la tarjeta) para que apunte al objetivo
  const [flechaX, setFlechaX] = useState<number | null>(null);

  useLayoutEffect(() => {
    const alto = tarjetaRef.current?.offsetHeight;
    if (alto && alto !== tooltipHeight) setTooltipHeight(alto);
  }, [step, tooltipHeight]);

  useEffect(() => {
    if (!targetRect) return;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipWidth = Math.min(280, viewportWidth - 32);
    const gap = 12;
    const margen = 16;
    const centroX = targetRect.left + targetRect.width / 2;
    const centroY = targetRect.top + targetRect.height / 2;
    // Arriba o abajo, la tarjeta se corre hacia adentro de la pantalla en vez de descartarse: antes, con el objetivo
    // pegado a un borde (la pestaña «Inicio»), ninguna posición «cabía» y la tarjeta terminaba encima del objetivo.
    const xCentrada = Math.max(margen, Math.min(viewportWidth - tooltipWidth - margen, centroX - tooltipWidth / 2));
    const yCentrada = Math.max(margen, Math.min(viewportHeight - tooltipHeight - margen, centroY - tooltipHeight / 2));

    const positions = [
      { name: 'bottom' as const, x: xCentrada, y: targetRect.bottom + gap },
      { name: 'top' as const, x: xCentrada, y: targetRect.top - tooltipHeight - gap },
      { name: 'right' as const, x: targetRect.right + gap, y: yCentrada },
      { name: 'left' as const, x: targetRect.left - tooltipWidth - gap, y: yCentrada },
    ];

    for (const pos of positions) {
      const fitsX = pos.x >= margen && pos.x + tooltipWidth <= viewportWidth - margen;
      const fitsY = pos.y >= margen && pos.y + tooltipHeight <= viewportHeight - margen;
      if (fitsX && fitsY) {
        setTooltipPosition({ x: pos.x, y: pos.y });
        setTooltipPlacement(pos.name);
        setFlechaX(pos.name === 'top' || pos.name === 'bottom' ? centroX - pos.x : null);
        return;
      }
    }

    // Objetivo muy grande o pantalla muy chica: del lado con más espacio, aunque toque el objetivo
    const arriba = targetRect.top > viewportHeight - targetRect.bottom;
    setTooltipPosition({
      x: xCentrada,
      y: arriba ? margen : Math.max(margen, viewportHeight - tooltipHeight - margen),
    });
    setTooltipPlacement(arriba ? 'top' : 'bottom');
    setFlechaX(null);
  }, [targetRect, step, tooltipHeight]);

  const arrowPositions: Record<string, { x: string; y: string; transform: string }> = {
    top: { x: '50%', y: '100%', transform: 'translateX(-50%) rotate(180deg)' },
    bottom: { x: '50%', y: '0', transform: 'translateX(-50%)' },
    left: { x: '100%', y: '50%', transform: 'translateY(-50%) rotate(90deg)' },
    right: { x: '0', y: '50%', transform: 'translateY(-50%) rotate(-90deg)' },
  };

  const arrowStyle = arrowPositions[tooltipPlacement];
  const flechaLeft =
    flechaX === null ? arrowStyle.x : `${Math.max(16, Math.min(flechaX, (tarjetaRef.current?.offsetWidth ?? 280) - 16))}px`;

  const highlightStyle = targetRect
    ? {
        top: targetRect.top - 4,
        left: targetRect.left - 4,
        width: targetRect.width + 8,
        height: targetRect.height + 8,
      }
    : { top: 0, left: 0, width: 0, height: 0 };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: Z_OVERLAY }}
      onClick={onSkip}
    >
      <div
        className="absolute inset-0 bg-slatey-900/70 backdrop-blur-sm"
        style={{
          // evenodd: el rectángulo interior queda como hueco (con la regla por defecto se oscurecía también el objetivo)
          clipPath: targetRect
            ? `polygon(evenodd,
                0 0,
                100% 0,
                100% 100%,
                0 100%,
                0 0,
                ${highlightStyle.left}px ${highlightStyle.top}px,
                ${highlightStyle.left + highlightStyle.width}px ${highlightStyle.top}px,
                ${highlightStyle.left + highlightStyle.width}px ${highlightStyle.top + highlightStyle.height}px,
                ${highlightStyle.left}px ${highlightStyle.top + highlightStyle.height}px,
                ${highlightStyle.left}px ${highlightStyle.top}px
              )`
            : 'none',
        }}
        onClick={(e) => e.stopPropagation()}
      />

      {targetRect && (
        <motion.div
          initial={{ boxShadow: '0 0 0 4px rgba(45, 212, 191, 0)' }}
          animate={{ boxShadow: '0 0 0 4px rgba(45, 212, 191, 0.7), 0 0 20px 8px rgba(45, 212, 191, 0.3)' }}
          transition={{ duration: 1, repeat: Infinity, repeatType: 'reverse' }}
          className="fixed pointer-events-none rounded-xl"
          style={{
            top: highlightStyle.top,
            left: highlightStyle.left,
            width: highlightStyle.width,
            height: highlightStyle.height,
            zIndex: Z_OVERLAY + 1,
          }}
        />
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: -10 }}
        ref={tarjetaRef}
        className="fixed pointer-events-auto w-[min(280px,calc(100vw-2rem))] bg-white rounded-2xl shadow-2xl border border-slatey-100 p-4"
        style={{
          left: tooltipPosition.x,
          top: tooltipPosition.y,
          zIndex: Z_OVERLAY + 2,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <div
            className="absolute w-2 h-2 bg-white border-l border-t border-slatey-100 rotate-45"
            style={{
              left: flechaLeft,
              top: arrowStyle.y,
              transform: arrowStyle.transform,
            }}
          />
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <p className="text-sm font-bold text-slatey-900">{step.title}</p>
                <p className="text-xs text-slatey-500 mt-0.5">{step.description}</p>
              </div>
              <button
                onClick={onSkip}
                className="-m-2 p-3 rounded-lg hover:bg-slatey-100 transition-colors text-slatey-500 flex-shrink-0"
                aria-label="Saltar tour"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slatey-100">
              <div className="flex gap-1">
                {Array.from({ length: totalSteps }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ scale: 0.8 }}
                    animate={{ scale: i === stepIndex ? 1.2 : 1 }}
                    className={`w-1.5 h-1.5 rounded-full transition-all ${
                      i === stepIndex ? 'bg-primary-500' : 'bg-slatey-300'
                    }`}
                  />
                ))}
              </div>

              <div className="flex gap-2">
                {stepIndex > 0 && (
                  <button
                    onClick={onPrev}
                    className="text-xs font-semibold text-slatey-500 hover:text-slatey-700 px-3 py-1.5 rounded-xl hover:bg-slatey-100 transition-colors"
                  >
                    Anterior
                  </button>
                )}
                <button
                  onClick={onNext}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors active:scale-[0.98]"
                >
                  {stepIndex === totalSteps - 1 ? 'Finalizar' : 'Siguiente'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function TourTrigger({ config, triggerScreen }: { config: TourConfig; triggerScreen: string }) {
  const { startTour, isTourActive } = useTour();
  const { screen } = useApp();

  useEffect(() => {
    if (screen === triggerScreen && !isTourActive) {
      const hasSeenTour = localStorage.getItem(config.storageKey);
      if (!hasSeenTour) {
        const timer = setTimeout(() => startTour(config), 500);
        return () => clearTimeout(timer);
      }
    }
  }, [screen, triggerScreen, isTourActive, config, startTour]);

  return null;
}