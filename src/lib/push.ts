import { registrarDispositivo, quitarDispositivo } from '@/api/usuarios';

/**
 * Notificaciones push (Firebase Cloud Messaging) → POST /api/usuarios/yo/dispositivos.
 *
 * Apagado por defecto: en Android, PushNotifications.register() cierra la app si falta
 * android/app/google-services.json. Cuando el proyecto de Firebase esté listo:
 *   1) copiar google-services.json a android/app/
 *   2) VITE_PUSH_ENABLED=true en .env  →  npm run build && npx cap sync android
 */
const HABILITADO = import.meta.env.VITE_PUSH_ENABLED === 'true';
const CLAVE = 'odonto:push-token';

let tokenActual: string | null = null;

type EstadoPermiso = 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied';

/**
 * Si hay que mostrar la ventana «¿Permitir notificaciones?». En Android 13+, si la persona cerró o rechazó esa
 * ventana una vez, el estado pasa a «prompt-with-rationale»: antes solo se pedía con «prompt», así que el permiso
 * no se volvía a pedir nunca y el celular nunca se registraba para push (sin ningún aviso).
 */
export function debePedirPermiso(estado: EstadoPermiso): boolean {
  return estado === 'prompt' || estado === 'prompt-with-rationale';
}

export async function activarPush(): Promise<void> {
  if (!HABILITADO) return;
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return;
  const { PushNotifications } = await import('@capacitor/push-notifications');

  let permiso = await PushNotifications.checkPermissions();
  if (debePedirPermiso(permiso.receive)) permiso = await PushNotifications.requestPermissions();
  if (permiso.receive !== 'granted') {
    console.warn(`Push sin permiso (${permiso.receive}): actívalo en Ajustes → Apps → OdontoSystem → Notificaciones`);
    return;
  }

  await PushNotifications.removeAllListeners();
  // Antes un fallo al obtener el token de Firebase no dejaba ningún rastro
  await PushNotifications.addListener('registrationError', (e: { error: string }) =>
    console.error('Firebase no entregó el token para push', e.error),
  );
  await PushNotifications.addListener('registration', async ({ value }: { value: string }) => {
    tokenActual = value;
    try {
      localStorage.setItem(CLAVE, value);
    } catch {
      /* sin almacenamiento: se usa el token en memoria */
    }
    // Se llama en cada inicio de sesión y cada vez que Firebase renueva el token
    await registrarDispositivo(value, Capacitor.getPlatform() === 'ios' ? 'IOS' : 'ANDROID').catch((e) =>
      console.error('No se pudo registrar el dispositivo para push', e),
    );
  });
  await PushNotifications.register();
}

/** Llamar ANTES de cerrar sesión (mientras el access token sigue vigente). */
export async function desactivarPush(): Promise<void> {
  if (!HABILITADO) return;
  let token = tokenActual;
  try {
    token = token ?? localStorage.getItem(CLAVE);
    localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento */
  }
  tokenActual = null;
  if (token) await quitarDispositivo(token).catch(() => undefined);
}
