// Catálogo de paletas. Aquí viven los metadatos que la interfaz necesita para
// mostrarlas (nombre literal, grupo y tres muestras). Los colores reales de los
// tokens están en globals.css; este archivo no duplica la definición completa,
// solo lo necesario para el selector y para comprobar que cada paleta existe.

import { ALL_THEMES, type Theme } from "@/lib/model";

export type PaletteGroup = "claras" | "oscuras" | "contraste";

export type PaletteInfo = {
  id: Theme;
  group: PaletteGroup;
  labelEs: string;
  labelEn: string;
  /** Tres muestras en orden: fondo, acento, texto. Solo para previsualizar. */
  swatch: [string, string, string];
};

export const PALETTES: PaletteInfo[] = [
  // ---------- Claras ----------
  { id: "light", group: "claras", labelEs: "Claro tranquilo", labelEn: "Calm light", swatch: ["#f5f1ea", "#4f7a62", "#26241f"] },
  { id: "mist", group: "claras", labelEs: "Gris azulado", labelEn: "Cool mist", swatch: ["#eef1f4", "#4c6b82", "#232a31"] },
  { id: "blush", group: "claras", labelEs: "Rosa apagado", labelEn: "Dusty blush", swatch: ["#f7eff0", "#9c6268", "#2e2426"] },
  { id: "sand", group: "claras", labelEs: "Arena", labelEn: "Sand", swatch: ["#f4f0e6", "#7d7348", "#292622"] },
  { id: "sea", group: "claras", labelEs: "Verde azulado", labelEn: "Sea", swatch: ["#e9f1f0", "#3f7a72", "#1f2e2c"] },
  { id: "moss", group: "claras", labelEs: "Verde musgo", labelEn: "Moss", swatch: ["#eef1e8", "#5e7a44", "#242a1e"] },
  { id: "lilac", group: "claras", labelEs: "Lila suave", labelEn: "Soft lilac", swatch: ["#f1eff5", "#6e6496", "#262330"] },
  { id: "butter", group: "claras", labelEs: "Manteca", labelEn: "Butter", swatch: ["#f6f2e4", "#846e2e", "#2b281f"] },
  { id: "warm", group: "claras", labelEs: "Cálido suave", labelEn: "Warm low-contrast", swatch: ["#f1e7da", "#8a5a3b", "#3a2e24"] },
  // ---------- Oscuras ----------
  { id: "dark", group: "oscuras", labelEs: "Oscuro tranquilo", labelEn: "Calm dark", swatch: ["#15181a", "#9bc0a8", "#edebe6"] },
  { id: "navy", group: "oscuras", labelEs: "Azul noche", labelEn: "Night navy", swatch: ["#10151c", "#8fb2cf", "#e4eaf0"] },
  { id: "plum", group: "oscuras", labelEs: "Ciruela", labelEn: "Plum", swatch: ["#17131a", "#b39ac2", "#ece6ee"] },
  { id: "forest", group: "oscuras", labelEs: "Bosque", labelEn: "Forest", swatch: ["#101614", "#8fb8a3", "#e3eae7"] },
  { id: "graphite", group: "oscuras", labelEs: "Grafito", labelEn: "Graphite", swatch: ["#141516", "#9aa5ad", "#e8e9ea"] },
  // ---------- Alto contraste ----------
  { id: "contrast", group: "contraste", labelEs: "Alto contraste claro", labelEn: "High-contrast light", swatch: ["#ffffff", "#1b4d3c", "#0b0b0a"] },
  { id: "contrastDark", group: "contraste", labelEs: "Alto contraste oscuro", labelEn: "High-contrast dark", swatch: ["#000000", "#7fd0a8", "#ffffff"] },
];

export const PALETTE_GROUPS: Array<{ id: PaletteGroup; es: string; en: string }> = [
  { id: "claras", es: "Claras", en: "Light" },
  { id: "oscuras", es: "Oscuras", en: "Dark" },
  { id: "contraste", es: "Alto contraste", en: "High contrast" },
];

export function paletteInfo(id: Theme): PaletteInfo | undefined {
  return PALETTES.find((palette) => palette.id === id);
}

export function isKnownTheme(id: string): id is Theme {
  return (ALL_THEMES as string[]).includes(id);
}

export const PALETTE_COUNT = PALETTES.length;
