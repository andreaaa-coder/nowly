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
  android: {
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      // android/app/src/main/res/drawable/ic_stat_nowly.xml
      smallIcon: "ic_stat_nowly",
      iconColor: "#3a5741",
    },
  },
};

export default config;
