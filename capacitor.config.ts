import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Configuración de Capacitor. La web exportada (npm run build:web-android)
 * queda en `dist/` y Capacitor la sirve dentro de la app desde https://localhost.
 */
const config: CapacitorConfig = {
  appId: "app.nowly.planner",
  appName: "Nowly",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  // Mismo crema que la pantalla de arranque y la animación de entrada: sin destellos blancos.
  backgroundColor: "#F6F1E7",
  android: {
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      // android/app/src/main/res/drawable/ic_stat_nowly.xml
      smallIcon: "ic_stat_nowly",
      iconColor: "#24414D",
    },
  },
};

export default config;
