// Biblioteca de plantillas. Los datos viven en archivos JSON, no en el código,
// así que la biblioteca puede crecer sin tocar componentes.
// "Dividir en pasos" busca primero una plantilla, luego un patrón de verbos y,
// si hay conexión de IA activada, la usa al final como último recurso.

import morningEvening from "@/data/templates/morning-evening.json";
import homeFood from "@/data/templates/home-food.json";
import workAdmin from "@/data/templates/work-admin.json";
import peoplePlaces from "@/data/templates/people-places.json";
import shoppingSocialTravel from "@/data/templates/shopping-social-travel.json";
import homeSelfcareCooking from "@/data/templates/home-selfcare-cooking.json";
import workMoneyAdmin from "@/data/templates/work-money-admin.json";
import { newId, type Level, type StepDetail } from "@/lib/model";

export type TemplateCategoryId =
  | "morning"
  | "evening"
  | "home"
  | "cooking"
  | "selfcare"
  | "work"
  | "email"
  | "money"
  | "shopping"
  | "appointments"
  | "social"
  | "sensory"
  | "transitions"
  | "travel";

export type Template = {
  id: string;
  title: string;
  category: TemplateCategoryId;
  tags: { energy: Level; sensory: Level };
  estimateMin: number;
  doneWhen: string;
  steps: { broad: string[]; medium: string[]; tiny: string[] };
  own?: boolean;
};

export const TEMPLATE_CATEGORIES: Array<{
  id: TemplateCategoryId | "all";
  es: string;
  en: string;
}> = [
  { id: "all", es: "Todas las categorías", en: "All categories" },
  { id: "morning", es: "Mañana", en: "Morning" },
  { id: "evening", es: "Noche y descanso", en: "Evening wind-down" },
  { id: "home", es: "Casa y tareas domésticas", en: "Home and chores" },
  { id: "cooking", es: "Cocina y comidas", en: "Cooking and meals" },
  { id: "selfcare", es: "Cuidado personal e higiene", en: "Self-care and hygiene" },
  { id: "work", es: "Empezar a trabajar o estudiar", en: "Work or study start" },
  { id: "email", es: "Correo y gestiones", en: "Email and admin" },
  { id: "money", es: "Dinero y facturas", en: "Money and bills" },
  { id: "shopping", es: "Compras y recados", en: "Shopping and errands" },
  { id: "appointments", es: "Citas: antes y después", en: "Appointments (before and after)" },
  { id: "social", es: "Eventos sociales", en: "Social events" },
  { id: "sensory", es: "Recuperación sensorial y descanso", en: "Sensory recovery and rest" },
  { id: "transitions", es: "Transiciones", en: "Transitions" },
  { id: "travel", es: "Viajes", en: "Travel" },
];

const BUNDLED: Template[] = [
  ...(morningEvening as Template[]),
  ...(homeFood as Template[]),
  ...(workAdmin as Template[]),
  ...(peoplePlaces as Template[]),
  ...(shoppingSocialTravel as Template[]),
  ...(homeSelfcareCooking as Template[]),
  ...(workMoneyAdmin as Template[]),
];

const STOP_WORDS = new Set([
  "el", "la", "los", "las", "de", "del", "un", "una", "unos", "unas", "y", "o", "para", "por", "a",
  "en", "con", "mi", "mis", "que", "the", "of", "to", "and", "for", "a", "an", "my",
]);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-zñ0-9]+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

/** Coincidencia simple por palabras clave, tolerante a singular y plural. */
function score(template: Template, words: string[]): number {
  const target = tokens(`${template.title} ${template.category}`);
  let total = 0;
  for (const word of words) {
    const found = target.find((item) => item === word || item.startsWith(word.slice(0, Math.max(4, word.length - 1))));
    if (found) total += found === word ? 3 : 1;
  }
  return total;
}

/** Devuelve la plantilla que mejor coincide con el título, o null. */
export function matchTemplate(title: string, templates: Template[] = getTemplates()): Template | null {
  const words = tokens(title);
  if (words.length === 0) return null;
  let best: { template: Template; value: number } | null = null;
  for (const template of templates) {
    const value = score(template, words);
    if (value >= 3 && (!best || value > best.value)) best = { template, value };
  }
  return best?.template ?? null;
}

/** Pasos genéricos a partir del verbo del título. */
const VERB_PATTERNS: Array<{ match: RegExp; steps: string[] }> = [
  { match: /limpi|orden|fregar|quit|tira/, steps: ["Decir en voz alta qué zona toca", "Poner un temporizador de 10 minutos", "Recoger tres cosas y llevarlas a su sitio", "Pasar el paño por la superficie", "Tirar lo que sobra", "Guardar lo recogido"] },
  { match: /escrib|redact|informe|documen|carta|corre/, steps: ["Abrir el documento y poner el título", "Escribir tres líneas sin corregir", "Escribir el apartado principal", "Leer una vez y corregir solo lo importante", "Guardar el archivo", "Enviar o cerrar"] },
  { match: /llam|tel[eé]f|marca|pregunt/, steps: ["Escribir en un papel la pregunta exacta", "Buscar el número y dejarlo en pantalla", "Decir tu nombre y la primera frase", "Anotar la respuesta", "Guardar el papel donde lo veas"] },
  { match: /compr|pedir|encargar/, steps: ["Escribir el producto exacto y el precio máximo", "Comprobar si ya hay algo igual en casa", "Abrir la tienda o la aplicación", "Añadir el producto al carrito", "Terminar la compra", "Guardar el recibo"] },
  { match: /prepar|cocin|comida|cena|desayun/, steps: ["Decir en voz alta qué vas a preparar", "Sacar los tres ingredientes", "Poner el fuego o el aparato", "Preparar el primer ingrediente", "Poner un temporizador", "Servir y comer", "Dejar lo usado junto al fregadero"] },
  { match: /pagar|factur|banco|dinero|impuest/, steps: ["Abrir la factura y dejarla en pantalla", "Escribir el importe exacto", "Abrir la app del banco", "Revisar el importe antes de aceptar", "Aceptar el pago", "Guardar el recibo y anotar la fecha"] },
  { match: /estudi|leer|aprend|repas|curso/, steps: ["Sacar solo el material necesario", "Leer o ver una parte corta", "Escribir tres cosas que recuerdes", "Marcar dónde seguir la próxima vez", "Cerrar y guardar el material"] },
  { match: /duch|ducha|ba[ñn]|vest|higiene|dientes/, steps: ["Dejar la ropa y la toalla al alcance", "Abrir el agua y entrar", "Lavarte despacio", "Cerrar el agua y secarte", "Ponerte la ropa preparada"] },
  { match: /salir|salida|llegar|viaj|coche|tren|avion/, steps: ["Decir en voz alta a qué hora hay que estar fuera", "Llaves, móvil y cartera", "Agua, medicación y snack", "Ponerse zapatos y abrigo", "Pararte en la puerta y respirar una vez"] },
  { match: /descans|repos|calm|respir|sobrecarg/, steps: ["Ir a la habitación más tranquila", "Bajar la luz y el sonido", "Quedarte diez minutos sin tarea", "Beber agua", "Decidir si vuelves a la actividad"] },
];

function genericPattern(title: string): string[] {
  const found = VERB_PATTERNS.find((pattern) => pattern.match.test(title));
  return (
    found?.steps ?? [
      "Abrir lo que necesites para esta tarea",
      "Escribir en un papel el primer paso",
      "Hacer solo ese primer paso",
      "Continuar hasta que suene el temporizador",
      "Anotar dónde lo dejas",
      "Guardar y cerrar",
    ]
  );
}

/**
 * Convierte la lista de pasos de una plantilla al nivel elegido (1-5).
 * Niveles 1-2 → amplios, 3 → medios, 4-5 → muy pequeños.
 * El primer paso siempre dura menos de 2 minutos.
 */
export function stepsFromTemplate(
  template: Pick<Template, "steps" | "estimateMin">,
  detail: StepDetail,
): Array<{ text: string; estimateMin: number; order: number }> {
  const list =
    detail <= 2 ? template.steps.broad : detail === 3 ? template.steps.medium : template.steps.tiny;
  const source = list.length > 0 ? list : template.steps.medium;
  const rest = Math.max(2, Math.round((template.estimateMin - 1) / Math.max(1, source.length - 1)));
  return source.map((text, index) => ({
    text,
    estimateMin: index === 0 ? 1 : rest,
    order: index,
  }));
}

export type StepSource = "template" | "pattern" | "generic" | "remote";

/** Construye pasos locales a partir de un título, sin conexión de IA. */
export function buildLocalSteps(
  title: string,
  detail: StepDetail,
): { steps: Array<{ text: string; estimateMin: number; order: number }>; source: StepSource; template?: Template } {
  const template = matchTemplate(title);
  const templateMinutes = template?.estimateMin;
  if (template) {
    return { steps: stepsFromTemplate(template, detail), source: "template", template };
  }
  const pattern = genericPattern(title);
  const list =
    detail <= 2
      ? pattern.slice(0, 3)
      : detail === 3
        ? pattern
        : [
            "Poner el móvil boca abajo y sentarte",
            ...pattern.flatMap((step) => [step, `Comprobar en voz alta: ${step.toLowerCase()}`]),
          ];
  const totalMinutes = templateMinutes ?? 20;
  const rest = Math.max(2, Math.round((totalMinutes - 1) / Math.max(1, list.length - 1)));
  return {
    steps: list.map((text, index) => ({ text, estimateMin: index === 0 ? 1 : rest, order: index })),
    source: "pattern",
    template: template ?? undefined,
  };
}

let userTemplates: Template[] = [];

export function setUserTemplates(list: Template[]) {
  userTemplates = list;
}

export function getTemplates(): Template[] {
  return [...BUNDLED, ...userTemplates];
}

export function getBundledTemplates(): Template[] {
  return BUNDLED;
}

export function searchTemplates(options: {
  query?: string;
  category?: TemplateCategoryId | "all";
  energy?: Level | "any";
  sensory?: Level | "any";
  templates?: Template[];
}): Template[] {
  const list = options.templates ?? getTemplates();
  const words = tokens(options.query ?? "");
  return list.filter((template) => {
    if (options.category && options.category !== "all" && template.category !== options.category) return false;
    if (options.energy && options.energy !== "any" && template.tags.energy !== options.energy) return false;
    if (options.sensory && options.sensory !== "any" && template.tags.sensory !== options.sensory) return false;
    if (words.length === 0) return true;
    return score(template, words) > 0;
  });
}

export function duplicateTemplate(template: Template): Template {
  return {
    ...template,
    id: newId(),
    title: `${template.title} (copia)`,
    own: true,
    steps: {
      broad: [...template.steps.broad],
      medium: [...template.steps.medium],
      tiny: [...template.steps.tiny],
    },
  };
}

export function emptyTemplate(): Template {
  return {
    id: newId(),
    title: "",
    category: "home",
    tags: { energy: "medium", sensory: "low" },
    estimateMin: 20,
    doneWhen: "",
    own: true,
    steps: { broad: [], medium: [], tiny: [] },
  };
}

export function isValidTemplate(value: unknown): value is Template {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Template>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.estimateMin === "number" &&
    typeof item.doneWhen === "string" &&
    !!item.steps &&
    Array.isArray(item.steps.medium)
  );
}

export function parseTemplates(raw: string): Template[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : (parsed as { templates?: unknown[] })?.templates;
    if (!Array.isArray(list)) return null;
    const valid = list.filter(isValidTemplate).map((item) => ({ ...item, own: true }));
    return valid.length > 0 ? (valid as Template[]) : null;
  } catch {
    return null;
  }
}

/**
 * Divide un paso en pasos más pequeños. El primero dura menos de 2 minutos y
 * empieza con una acción física. Se usa en "Simplificar este paso".
 */
export function splitStepIntoSmaller(text: string): string[] {
  const clean = text.trim();
  const lower = clean.charAt(0).toLowerCase() + clean.slice(1);
  const pairs: Array<{ match: RegExp; parts: [string, string, string?] }> = [
    {
      match: /^abrir/i,
      parts: ["Abrir el documento o la aplicación", "Dejarlo en pantalla delante de ti"],
    },
    {
      match: /^escribir/i,
      parts: ["Abrir donde hay que escribir", "Escribir una sola palabra", "Escribir una frase corta"],
    },
    {
      match: /^llamar|^marcar/i,
      parts: ["Buscar el número y dejarlo en pantalla", "Pulsar el botón de llamada", "Decir tu nombre y la primera frase"],
    },
    {
      match: /^buscar/i,
      parts: ["Abrir donde hay que buscar", "Escribir las dos primeras palabras"],
    },
    {
      match: /^leer/i,
      parts: ["Abrir el texto", "Leer solo el primer párrafo"],
    },
    {
      match: /^guardar/i,
      parts: ["Pulsar guardar", "Comprobar que aparece guardado"],
    },
    {
      match: /^enviar|^mandar/i,
      parts: ["Abrir el mensaje", "Pulsar enviar"],
    },
    {
      match: /^recoger|^ordenar|^limpiar/i,
      parts: ["Elegir una sola cosa", "Llevarla a su sitio", "Repetir con la siguiente"],
    },
    {
      match: /^ponerse|^vestir/i,
      parts: ["Coger la ropa", "Ponerse una prenda"],
    },
    {
      match: /^beber|^comer/i,
      parts: ["Llenar el vaso o el plato", "Beber o comer un poco"],
    },
    {
      match: /^poner un temporizador|^temporizad/i,
      parts: ["Abrir el temporizador", "Elegir los minutos", "Pulsar empezar"],
    },
  ];
  const found = pairs.find((item) => item.match.test(clean));
  const base = found ? found.parts.filter((part): part is string => Boolean(part)) : null;
  const parts =
    base ??
    [
      `Decir en voz alta: «${lower}»`,
      `Hacer solo el primer trozo de: ${lower}`,
      `Dejarlo a medio hacer y anotar dónde lo dejas`,
    ];
  return parts.slice(0, 3);
}
