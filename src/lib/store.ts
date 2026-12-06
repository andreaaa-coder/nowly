"use client";

// Capa de acceso a datos. Hoy guarda en localStorage; mañana puede apuntar a un
// backend implementando la misma interfaz `PlannerStore`.

import {
  STORAGE_KEY,
  createSeedData,
  normalizePlannerData,
  parseImportedData,
  todayKey,
  type PlannerData,
  type RawPlannerData,
} from "@/lib/model";

// Reexportado para que los módulos existentes sigan funcionando.
export { parseImportedData as parseImported };

export type PlannerStore = {
  load(): PlannerData;
  save(data: PlannerData): void;
  clear(): void;
};

export const localStore: PlannerStore = {
  load() {
    if (typeof window === "undefined") return createSeedData();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedData();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      return normalizePlannerData(JSON.parse(raw) as RawPlannerData);
    } catch {
      return createSeedData();
    }
  },
  save(data) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Si el almacenamiento está lleno, la app sigue funcionando en memoria.
    }
  },
  clear() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // sin acción
    }
  },
};
