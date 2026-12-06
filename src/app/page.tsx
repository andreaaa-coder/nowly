"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const ROUTES = [
  "/now", "/today", "/capture", "/routines", "/library", "/history", "/checkin", "/focus",
  "/review", "/tone", "/help", "/privacy", "/about", "/support", "/onboarding", "/settings", "/task",
];
const GUARD_KEY = "nowly.entrada";

/**
 * Entrada de la aplicación. Dentro del APK, Capacitor sirve este archivo para
 * cualquier ruta sin extensión, así que aquí se decide a qué pantalla ir con
 * navegación en cliente. Un contador evita bucles si algo fallara.
 */
export default function RootPage() {
  const router = useRouter();
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    let count = 0;
    try {
      const raw = JSON.parse(window.sessionStorage.getItem(GUARD_KEY) ?? "null") as { at: number; count: number } | null;
      count = raw && Date.now() - raw.at < 8000 ? raw.count + 1 : 1;
      window.sessionStorage.setItem(GUARD_KEY, JSON.stringify({ at: Date.now(), count }));
    } catch {
      count = 1;
    }
    if (count > 4) {
      const timer = window.setTimeout(() => setStuck(true), 0);
      return () => window.clearTimeout(timer);
    }
    const path = window.location.pathname.replace(/\/+$/, "");
    const known = ROUTES.find((route) => path === route);
    router.replace(known ? `${known}${window.location.search}` : "/now");
  }, [router]);

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      {stuck ? (
        <div style={{ textAlign: "center", maxWidth: 320 }}>
          <p style={{ fontWeight: 700 }}>No se ha podido abrir la pantalla.</p>
          <p style={{ marginTop: 8 }}>Cierra la aplicación y vuelve a abrirla.</p>
        </div>
      ) : (
        // La animación del logotipo (components/intro.tsx) cubre esta pantalla.
        <p aria-live="polite" className="sr-only">
          Abriendo Nowly
        </p>
      )}
    </main>
  );
}
