import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { cspEnBuild } from './csp';

/** La versión de la app vive en un solo lugar: versionName de android/app/build.gradle (la que se sube en cada APK). */
function versionApp(): string {
  try {
    const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8');
    return /versionName\s+"([^"]+)"/.exec(gradle)?.[1] ?? '0.0';
  } catch {
    return '0.0';
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), cspEnBuild()],
  define: {
    __APP_VERSION__: JSON.stringify(versionApp()),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    host: true,
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
