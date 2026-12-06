import type { NextConfig } from "next";

/**
 * Dos modos de construcción:
 * - Normal (`npm run build`): servidor Next, con /api/health.
 * - CAPACITOR_BUILD=1: exportación estática en `out/`, sin código de servidor,
 *   lista para copiar a `dist/` y empaquetar con Capacitor.
 *
 * Las rutas de los archivos son absolutas (/_next/…) a propósito: Capacitor
 * sirve `dist/` desde la raíz de https://localhost, y las rutas relativas
 * romperían las pantallas que están en subcarpetas (/now/, /today/…).
 */
const capacitorMode = process.env.CAPACITOR_BUILD === "1";

const nextConfig: NextConfig = capacitorMode
  ? {
      output: "export",
      trailingSlash: true,
      images: { unoptimized: true },
      // Solo páginas .tsx: así quedan fuera los manejadores de ruta de servidor (route.ts).
      pageExtensions: ["tsx"],
    }
  : {};

export default nextConfig;
