import localFont from "next/font/local";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Intro } from "@/components/intro";
import { INTRO_SCRIPT } from "@/lib/intro-script";

export const metadata: Metadata = {
  title: "Nowly — planificación diaria con apoyo",
  description:
    "Planificador diario para personas autistas y con TDAH: vista Ahora/Siguiente, línea de tiempo visual, pasos pequeños, rutinas, temporizador y ajustes sensoriales.",
  applicationName: "Nowly",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Nowly", statusBarStyle: "default" },
};

// Atkinson Hyperlegible va incluida en la app (no se descarga de Google en
// tiempo de compilación ni de ejecución): funciona sin conexión y en el APK.
const hyperlegible = localFont({
  src: [
    { path: "../../node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
  variable: "--font-atkinson",
});

export const viewport: Viewport = {
  themeColor: "#f6f3ec",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <html
        lang="es"
        data-theme="light"
        data-font="system"
        data-scale="base"
        data-spacing="normal"
        data-intensity="soft"
        data-motion="subtle"
        data-ambient="off"
        data-density="normal"
        suppressHydrationWarning
      >
        <head>
          {/* Decide la animación de entrada antes de pintar (sin destellos). */}
          <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        </head>
        <body className={`antialiased ${hyperlegible.variable}`}>
          <Intro />
          {children}
        </body>
      </html>
    </>
  );
}
