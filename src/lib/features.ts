// Partes de la app que cada persona puede mostrar u ocultar.
// Los perfiles rellenan `settings.show`; aquí están los textos para elegir.

import type { FeatureVisibility } from "@/lib/model";

export const FEATURES: Array<{ key: keyof FeatureVisibility; label: string; description: string }> = [
  { key: "capture", label: "Captura rápida", description: "La pestaña Captura y el botón flotante para apuntar ideas al vuelo." },
  { key: "assistant", label: "Asistente con IA", description: "Botón de chat con opciones rápidas. Necesita conectar una IA con tu clave." },
  { key: "checkin", label: "Registro de cómo estás", description: "Energía y carga sensorial del día. Ayuda a elegir la versión mínima de una rutina." },
  { key: "review", label: "Revisión del día", description: "Repaso corto al final del día." },
  { key: "focus", label: "Temporizador de foco", description: "Temporizador para concentrarte en una tarea." },
  { key: "history", label: "Historial", description: "Lo que hiciste otros días." },
  { key: "library", label: "Biblioteca de plantillas", description: "Pasos ya preparados para tareas habituales." },
  { key: "lowDemand", label: "Modo de baja demanda", description: "Botón para reducir la app al mínimo en días difíciles." },
];
