import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.odontosystem.app',
  appName: 'OdontoSystem',
  webDir: 'dist',
  plugins: {
    // Las peticiones fetch/XHR salen por la capa nativa de Android y no por el WebView:
    // el WebView (origen https://localhost) quedaba bloqueado por CORS al llamar al backend en Railway.
    CapacitorHttp: {
      enabled: true,
    },
    // Barras del sistema (Android): la app no tiene modo oscuro, así que van siempre claras con íconos oscuros.
    // El color de fondo de las barras sale de android:windowBackground (res/values/styles.xml).
    SystemBars: {
      style: 'LIGHT',
    },
  },
};

export default config;