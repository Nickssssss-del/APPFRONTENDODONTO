/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  /** Servidor OSRM para dibujar rutas en el mapa. Por defecto, el público de demostración. */
  readonly VITE_RUTAS_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** "true" solo cuando android/app/google-services.json exista (Firebase Cloud Messaging). */
  readonly VITE_PUSH_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** versionName de android/app/build.gradle, puesto por Vite al compilar (vite.config.ts). */
declare const __APP_VERSION__: string;
