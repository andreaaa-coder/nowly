"use client";

// Ayudas de movimiento. Todas respetan el nivel elegido en Ajustes y
// la preferencia del sistema (prefers-reduced-motion fuerza "off").

import type { MotionLevel } from "@/lib/model";

type DocumentWithTransitions = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

export function motionAllowed(level: MotionLevel): boolean {
  if (level === "off") return false;
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return true;
}

/**
 * Navega marcando el elemento como origen de una transición compartida.
 * Si el navegador no admite View Transitions, navega de forma normal.
 */
export function sharedNavigate(
  push: (href: string) => void,
  href: string,
  element: HTMLElement | null,
  name: string,
  level: MotionLevel,
) {
  const doc = typeof document !== "undefined" ? (document as DocumentWithTransitions) : undefined;
  if (!doc?.startViewTransition || !motionAllowed(level) || !element) {
    push(href);
    return;
  }
  element.style.viewTransitionName = name;
  const transition = doc.startViewTransition(() => {
    push(href);
  });
  void transition.finished.finally(() => {
    element.style.viewTransitionName = "";
  });
}

/** Confirma con un pequeño asentamiento o una ráfaga corta de partículas. */
export function celebrate(element: HTMLElement | null, level: MotionLevel) {
  if (level === "off" || !element || typeof document === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (level === "vivo") {
    const rect = element.getBoundingClientRect();
    const holder = document.createElement("span");
    holder.style.cssText = `position:fixed;inset-inline-start:${rect.left + rect.width / 2}px;top:${
      rect.top + rect.height / 2
    }px;pointer-events:none;z-index:60;`;
    const colors = ["var(--accent)", "var(--success)", "var(--rest)", "var(--warning)"];
    for (let index = 0; index < 10; index += 1) {
      const bit = document.createElement("span");
      const angle = (Math.PI * 2 * index) / 10;
      const distance = 26 + (index % 3) * 8;
      bit.className = "confetti-bit";
      bit.style.cssText = `position:absolute;width:7px;height:7px;border-radius:3px;background:${
        colors[index % colors.length]
      };--dx:${Math.round(Math.cos(angle) * distance)}px;--dy:${Math.round(
        Math.sin(angle) * distance - 10,
      )}px;`;
      holder.appendChild(bit);
    }
    document.body.appendChild(holder);
    window.setTimeout(() => holder.remove(), 950);
    return;
  }

  // Sutil: un único asentamiento breve.
  element.classList.remove("settle");
  void element.offsetWidth;
  element.classList.add("settle");
  window.setTimeout(() => element.classList.remove("settle"), 400);
}

/** Franja horaria para el modo ambiente. Sin animación en bucle. */
export function daypart(date: Date): "morning" | "afternoon" | "evening" | "night" {
  const hour = date.getHours();
  if (hour >= 6 && hour < 13) return "morning";
  if (hour >= 13 && hour < 19) return "afternoon";
  if (hour >= 19 && hour < 23) return "evening";
  return "night";
}
