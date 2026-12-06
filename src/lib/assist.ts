// Servicio de apoyo "tipo IA". Los valores por defecto son plantillas locales y
// deterministas. Para conectar un modelo de lenguaje, basta con registrar otra
// implementación con `registerAssistService`, sin cambiar la interfaz ni la UI.

import { newId, type Step, type StepDetail } from "@/lib/model";

export type TaskCandidate = {
  id: string;
  title: string;
  estimateMin: number;
  doneWhen: string;
};

export type ToneReading = {
  label: "neutro" | "directo" | "cordial" | "tenso" | "ambiguo";
  summary: string;
  signals: string[];
};

export type AssistService = {
  name: string;
  suggestEstimate(title: string): number;
  suggestDoneWhen(title: string): string;
  compileCapture(texts: string[]): TaskCandidate[];
  breakIntoSteps(input: { title: string; doneWhen: string; detail: StepDetail }): Array<Omit<Step, "id" | "done">>;
  simplifyStep(text: string): string;
  readTone(message: string): ToneReading;
};

const SIZE_BY_DETAIL: Record<StepDetail, number> = { 1: 3, 2: 4, 3: 6, 4: 8, 5: 10 };

const TEMPLATES: Array<{ match: RegExp; minutes: number; doneWhen: string; actions: string[] }> = [
  {
    match: /(correo|email|bandeja|responder)/i,
    minutes: 25,
    doneWhen: "Los correos elegidos tienen respuesta enviada.",
    actions: [
      "Abrir el correo y cerrar las demás pestañas",
      "Leer los mensajes uno por uno",
      "Escribir la primera respuesta corta",
      "Enviar la primera respuesta",
      "Responder los dos siguientes",
      "Cerrar el correo",
    ],
  },
  {
    match: /(llamar|teléfono|telefono|farmacia|dentista|médico|medico|cita)/i,
    minutes: 10,
    doneWhen: "La llamada ha terminado y la respuesta está anotada.",
    actions: [
      "Escribir en un papel la pregunta exacta",
      "Buscar el número y marcarlo",
      "Decir la primera frase y esperar",
      "Anotar la respuesta",
      "Guardar el papel donde lo veas",
    ],
  },
  {
    match: /(informe|propuesta|documento|escribir|redactar|trabajo)/i,
    minutes: 45,
    doneWhen: "El documento está guardado y enviado.",
    actions: [
      "Abrir el documento y poner el título",
      "Escribir tres líneas sin corregir",
      "Escribir el apartado principal",
      "Añadir los pendientes",
      "Leer una vez y corregir solo lo importante",
      "Guardar el archivo",
      "Enviarlo a la persona que toca",
    ],
  },
  {
    match: /(comprar|detergente|tienda|supermercado|regalo)/i,
    minutes: 20,
    doneWhen: "La compra está hecha o pedida.",
    actions: [
      "Abrir la lista y escribir el producto exacto",
      "Comprobar si hay algo igual en casa",
      "Abrir la tienda o la app",
      "Añadir el producto al carrito",
      "Terminar la compra",
      "Guardar el recibo",
    ],
  },
  {
    match: /(limpiar|ordenar|cocina|casa|basura|ropa|lavadora)/i,
    minutes: 20,
    doneWhen: "La zona elegida está despejada.",
    actions: [
      "Elegir una sola zona o una sola tarea",
      "Poner un temporizador de 10 minutos",
      "Recoger lo que esté fuera de sitio",
      "Limpiar la superficie",
      "Tirar lo que sobra",
      "Guardar lo recogido",
    ],
  },
  {
    match: /(médico|medico|salud|pastilla|medicación|medicacion)/i,
    minutes: 15,
    doneWhen: "La siguiente acción de salud está hecha o agendada.",
    actions: [
      "Escribir qué necesitas exactamente",
      "Buscar el número o la app",
      "Hacer la llamada o el trámite",
      "Anotar la respuesta",
      "Poner la fecha en el calendario",
    ],
  },
];

function templateFor(title: string) {
  return TEMPLATES.find((template) => template.match.test(title));
}

/** Añade un inicio físico de menos de 2 minutos si la plantilla no lo trae. */
function withPhysicalStart(actions: string[]): string[] {
  const first = actions[0] ?? "";
  const physical = /(abrir|escribir|beber|levantar|coger|buscar|poner|mover|cerrar|guardar|marcar|salir)/i;
  if (physical.test(first)) return actions;
  return ["Poner el móvil boca abajo", "Respirar una vez y abrir el material", ...actions];
}

const localService: AssistService = {
  name: "plantillas-locales",
  suggestEstimate(title) {
    return templateFor(title)?.minutes ?? (title.length > 40 ? 30 : 15);
  },
  suggestDoneWhen(title) {
    return (
      templateFor(title)?.doneWhen ??
      `He hecho la parte más pequeña de «${title}» y lo puedo dejar aquí.`
    );
  },
  compileCapture(texts) {
    const parts = texts
      .flatMap((text) => text.split(/\n|\.|;|,(?=\s*[A-ZÁÉÍÓÚÑ])/))
      .map((part) => part.trim())
      .filter((part) => part.length > 2);
    return parts.map((part) => ({
      id: newId(),
      title: part.charAt(0).toUpperCase() + part.slice(1),
      estimateMin: templateFor(part)?.minutes ?? 15,
      doneWhen: templateFor(part)?.doneWhen ?? `«${part}» está hecho y lo puedo dejar aquí.`,
    }));
  },
  breakIntoSteps({ title, doneWhen, detail }) {
    const base = withPhysicalStart(templateFor(title)?.actions ?? [
      "Abrir lo que necesites para esta tarea",
      "Escribir el primer paso en un papel",
      "Hacer solo ese primer paso",
      "Continuar hasta que el temporizador suene",
      "Anotar dónde lo dejas",
      "Guardar y cerrar",
    ]);
    const size = SIZE_BY_DETAIL[detail];
    const steps: string[] = [];
    for (let index = 0; index < size; index += 1) {
      const source = base[index % base.length];
      const round = Math.floor(index / base.length);
      steps.push(round === 0 ? source : `${source} (parte ${round + 1})`);
    }
    if (detail >= 4) {
      steps.unshift("Dejar el móvil boca abajo y sentarte");
      steps.push(`Comprobar: ${doneWhen}`);
    }
    const total = Math.max(3, templateFor(title)?.minutes ?? 20);
    return steps.slice(0, Math.max(3, size)).map((text, index) => ({
      text,
      // El primer paso siempre dura menos de 2 minutos y es una acción física.
      estimateMin: index === 0 ? 1 : Math.max(2, Math.round((total - 1) / Math.max(1, steps.length - 1))),
      order: index,
    }));
  },
  simplifyStep(text) {
    if (/escribir/i.test(text)) return "Abrir el documento y escribir una sola palabra";
    if (/llamar|marcar/i.test(text)) return "Buscar el número y dejarlo en pantalla";
    if (/abrir/i.test(text)) return text.replace(/^Abrir/i, "Poner la mano en");
    return `Hacer solo la primera mitad de: ${text.toLowerCase()}`;
  },
  readTone(message) {
    const text = message.trim();
    const signals: string[] = [];
    if (/[A-ZÁÉÍÓÚÑ]{3,}/.test(text)) signals.push("Hay palabras escritas en mayúsculas.");
    if (/!/.test(text)) signals.push("Hay signos de exclamación.");
    if (/(pero|aunque|en realidad|deberías|tienes que)/i.test(text)) signals.push("Aparecen matices o correcciones.");
    if (/(por favor|gracias|cuando puedas|sin prisa)/i.test(text)) signals.push("Hay fórmulas de cortesía.");
    const label: ToneReading["label"] = /!/.test(text)
      ? "directo"
      : /(por favor|gracias)/i.test(text)
        ? "cordial"
        : /(deberías|tienes que)/i.test(text)
          ? "tenso"
          : text.length < 12
            ? "ambiguo"
            : "neutro";
    const summary =
      label === "cordial"
        ? "El texto incluye cortesía explícita. Lo más probable es que sea un mensaje amable."
        : label === "directo"
          ? "El texto va al punto, con exclamaciones. Puede ser solo brevedad."
          : label === "tenso"
            ? "El texto incluye una indicación de obligación. Puede ser una petición normal."
            : label === "ambiguo"
              ? "El texto es muy corto. Con tan poco contexto no se puede saber el tono."
              : "El texto no incluye señales fuertes. Lo más probable es que sea neutro.";
    return { label, summary, signals: signals.slice(0, 3) };
  },
};

let activeService: AssistService = localService;

export function getAssistService(): AssistService {
  return activeService;
}

/** Punto de conexión para un proveedor externo (LLM). */
export function registerAssistService(service: AssistService) {
  activeService = service;
}

export const assistServiceName = () => activeService.name;
