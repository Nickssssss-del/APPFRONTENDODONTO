import { Capacitor } from '@capacitor/core';
import { API_URL } from '@/api/http';

/**
 * Telemetría de la app para el panel de estado del equipo (sección «Web y app»).
 *
 * - Versión: al abrirse, una vez al día, manda qué versión tiene instalada este celular. Va con un id al azar que
 *   genera la app la primera vez (no es el usuario ni el celular real): solo sirve para no contar dos veces el mismo.
 *   Así el equipo ve cuántos celulares siguen con un APK viejo.
 * - Errores: los de JavaScript que no se atraparon y los que muestran la pantalla de error. Como mucho 5 por sesión
 *   y sin repetir el mismo mensaje. Llegan al panel como «App Android».
 *
 * No manda nada del usuario. Solo corre en el APK (no en el navegador ni en desarrollo) y nunca frena la app:
 * si falla el envío, se ignora.
 */

const RUTA = `${API_URL}/api/public/telemetria`;
const CLAVE_DISPOSITIVO = 'odontosystem.telemetria.dispositivo';
const CLAVE_ULTIMO = 'odontosystem.telemetria.version';
const MAX_ERRORES = 5;

/** La pone Vite al compilar, leída de versionName en android/app/build.gradle. */
export const VERSION_APP: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0';

type Evento =
  | { tipo: 'app'; version: string; dispositivo: string }
  | { tipo: 'error'; canal: 'app'; ruta: string; mensaje: string };

const enviados = new Set<string>();
let iniciada = false;

function activa(): boolean {
  return import.meta.env.PROD && Capacitor.isNativePlatform();
}

function enviar(evento: Evento) {
  try {
    const cuerpo = JSON.stringify(evento);
    // text/plain: el navegador no pide permiso CORS antes y el envío no frena la app.
    if (navigator.sendBeacon?.(RUTA, new Blob([cuerpo], { type: 'text/plain' }))) return;
    void fetch(RUTA, { method: 'POST', body: cuerpo, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(
      () => undefined,
    );
  } catch {
    // La telemetría nunca debe romper la app.
  }
}

function idAlAzar(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

/** El id anónimo de este celular; se crea la primera vez y se guarda. */
export function dispositivo(almacen: Pick<Storage, 'getItem' | 'setItem'> = localStorage): string {
  const guardado = almacen.getItem(CLAVE_DISPOSITIVO);
  if (guardado && /^[0-9a-f-]{36}$/i.test(guardado)) return guardado;
  const nuevo = idAlAzar();
  almacen.setItem(CLAVE_DISPOSITIVO, nuevo);
  return nuevo;
}

/** true si hoy todavía no se informó esta versión (o se actualizó la app). */
export function tocaInformar(ultimo: string | null, version: string, hoy: string): boolean {
  return ultimo !== `${hoy}|${version}`;
}

/** El texto del error en una línea, sin el stack. */
export function mensajeDeError(error: unknown): string {
  if (error === null || error === undefined) return '';
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 300);
  if (typeof error === 'string') return error.slice(0, 300);
  try {
    return (JSON.stringify(error) ?? '').slice(0, 300);
  } catch {
    return 'Error desconocido';
  }
}

/** Manda un error al panel (como mucho 5 por sesión, sin repetir el mismo mensaje). */
export function reportarError(error: unknown) {
  if (!activa()) return;
  const mensaje = mensajeDeError(error).trim();
  if (!mensaje || enviados.has(mensaje) || enviados.size >= MAX_ERRORES) return;
  enviados.add(mensaje);
  enviar({ tipo: 'error', canal: 'app', ruta: window.location.pathname || '/', mensaje });
}

/** Se llama una vez al arrancar: informa la versión (una vez al día) y empieza a escuchar errores. */
export function iniciarTelemetria() {
  if (iniciada || !activa()) return;
  iniciada = true;
  try {
    const hoy = new Date().toISOString().slice(0, 10);
    if (tocaInformar(localStorage.getItem(CLAVE_ULTIMO), VERSION_APP, hoy)) {
      enviar({ tipo: 'app', version: VERSION_APP, dispositivo: dispositivo() });
      localStorage.setItem(CLAVE_ULTIMO, `${hoy}|${VERSION_APP}`);
    }
  } catch {
    // Sin almacenamiento disponible: no se informa la versión, la app sigue igual.
  }
  window.addEventListener('error', (e) => reportarError(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => reportarError(e.reason));
}
