// Servicio de recordatorios con dos implementaciones elegidas al ejecutar:
//   1) Web: temporizadores dentro de la app + API de Notificaciones.
//   2) Nativa (Capacitor): @capacitor/local-notifications, sin servidor.
// La interfaz de usuario nunca llama a ninguna de las dos: usa siempre
// getReminderService() y syncReminders().
//
// El plugin nativo se carga con import() dinámico solo cuando
// Capacitor.isNativePlatform() es verdadero, así que la versión web funciona
// igual aunque el plugin no exista en el dispositivo.

import { hhmmToMinutes, todayKey, type Block } from "@/lib/model";

export type PlannedReminder = {
  id: string;
  blockId: string;
  fireAt: number;
  title: string;
  body: string;
  /** Pantalla que se abre al tocar la notificación (por ejemplo, el modo guiado). */
  route?: string;
};

export type ReminderPlan = {
  /** Avisos que se entregan como notificación del sistema. */
  notifications: PlannedReminder[];
  /** Avisos que solo se muestran dentro de la app (caen en la misma ventana). */
  inAppCues: PlannedReminder[];
  engine: "web" | "native";
};

export type ReminderPermission = "granted" | "denied" | "prompt" | "unsupported";
export type ExactAlarmStatus = "granted" | "denied" | "unsupported";

export type ReminderService = {
  name: "web" | "native";
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  /** Permiso de alarmas exactas (solo Android nativo). */
  exactAlarm(): Promise<ExactAlarmStatus>;
  /** Abre la pantalla del sistema para las alarmas exactas. */
  openExactAlarmSettings(): Promise<boolean>;
  /** Abre los ajustes de notificaciones de esta aplicación. */
  openNotificationSettings(): Promise<boolean>;
  /** Abre los ajustes de optimización de batería. */
  openBatterySettings(): Promise<boolean>;
  schedule(plan: ReminderPlan): Promise<void>;
  cancel(ids: string[]): Promise<void>;
  cancelAll(): Promise<void>;
};

/** Con el teléfono en reposo: como máximo un aviso garantizado cada 9 minutos. */
export const MIN_GUARANTEED_GAP_MS = 9 * 60 * 1000;

/**
 * Regla de espaciado. Se recorre desde el final: el último aviso siempre es
 * notificación; uno anterior solo lo es si queda a 9 minutos o más del
 * siguiente que ya se ha aceptado. El resto pasa a ser aviso dentro de la app.
 */
export function applyBackgroundSpacing(items: PlannedReminder[]): {
  notifications: PlannedReminder[];
  inAppCues: PlannedReminder[];
} {
  const sorted = [...items].sort((a, b) => a.fireAt - b.fireAt);
  const notifications: PlannedReminder[] = [];
  const inAppCues: PlannedReminder[] = [];
  let nextKept = Number.POSITIVE_INFINITY;
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const item = sorted[index];
    if (nextKept - item.fireAt >= MIN_GUARANTEED_GAP_MS) {
      notifications.unshift(item);
      nextKept = item.fireAt;
    } else {
      inAppCues.unshift(item);
    }
  }
  return { notifications, inAppCues };
}

/* ------------------- Avisos dentro de la aplicación ------------------- */

const CUE_EVENT = "nowly:reminder-cue";
type CueDetail = { title: string; body: string; blockId: string };

function emitCue(item: PlannedReminder) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<CueDetail>(CUE_EVENT, {
      detail: { title: item.title, body: item.body, blockId: item.blockId },
    }),
  );
}

export function onReminderCue(handler: (detail: CueDetail) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => handler((event as CustomEvent<CueDetail>).detail);
  window.addEventListener(CUE_EVENT, listener);
  return () => window.removeEventListener(CUE_EVENT, listener);
}

const timers = new Map<string, number>();

function setTimer(id: string, handler: () => void, delay: number) {
  clearTimer(id);
  timers.set(
    id,
    window.setTimeout(() => {
      timers.delete(id);
      handler();
    }, delay),
  );
}

function clearTimer(id: string) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
}

function clearAllTimers() {
  for (const timer of timers.values()) window.clearTimeout(timer);
  timers.clear();
}

/* ------------------------------ Motor web ------------------------------ */

const webService: ReminderService = {
  name: "web",
  async permission() {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const value = Notification.permission;
    return value === "default" ? "prompt" : value;
  },
  async requestPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    try {
      const value = await Notification.requestPermission();
      return value === "default" ? "prompt" : value;
    } catch {
      return "denied";
    }
  },
  async exactAlarm() {
    return "unsupported";
  },
  async openExactAlarmSettings() {
    return false;
  },
  async openNotificationSettings() {
    return false;
  },
  async openBatterySettings() {
    return false;
  },
  async schedule(plan) {
    if (typeof window === "undefined") return;
    for (const item of plan.notifications) {
      setTimer(
        item.id,
        () => {
          try {
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification(item.title, { body: item.body, tag: item.id });
            }
          } catch {
            // Algunos navegadores móviles no permiten new Notification().
          }
          emitCue(item);
        },
        Math.max(0, item.fireAt - Date.now()),
      );
    }
    for (const item of plan.inAppCues) {
      setTimer(item.id, () => emitCue(item), Math.max(0, item.fireAt - Date.now()));
    }
  },
  async cancel(ids) {
    for (const id of ids) clearTimer(id);
  },
  async cancelAll() {
    clearAllTimers();
  },
};

/* ----------------------------- Motor nativo ----------------------------- */

type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string };

function capacitorGlobal(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** Verdadero solo dentro de la app empaquetada con Capacitor. */
export function isNativePlatform(): boolean {
  try {
    return Boolean(capacitorGlobal()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

/**
 * Carga el plugin solo en nativo. En la web este import nunca se ejecuta.
 *
 * Importante: el plugin se devuelve dentro de un objeto. Los plugins de
 * Capacitor son un Proxy que responde a cualquier propiedad; si una función
 * async lo devolviera directamente, la promesa le pediría `.then()` y
 * Capacitor lo trataría como un método nativo que no existe.
 */
async function loadLocalNotifications() {
  const mod = await import("@capacitor/local-notifications");
  return { plugin: mod.LocalNotifications };
}

type SystemSettingsPlugin = {
  openNotificationSettings(): Promise<void>;
  openBatterySettings(): Promise<void>;
  openAppSettings(): Promise<void>;
};

let systemSettings: { plugin: SystemSettingsPlugin } | null = null;

/** Plugin propio (android/app/.../SystemSettingsPlugin.java) para abrir ajustes. */
async function loadSystemSettings(): Promise<{ plugin: SystemSettingsPlugin }> {
  if (!systemSettings) {
    const core = await import("@capacitor/core");
    systemSettings = { plugin: core.registerPlugin<SystemSettingsPlugin>("SystemSettings") };
  }
  return systemSettings;
}

const CHANNEL_ID = "nowly-avisos";
let channelReady = false;

/** Los identificadores nativos son enteros de 32 bits. */
export function toNativeId(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2147483647;
}

function mapPermission(value: string | undefined): ReminderPermission {
  if (value === "granted") return "granted";
  if (value === "denied") return "denied";
  return "prompt";
}

const nativeService: ReminderService = {
  name: "native",
  async permission() {
    try {
      const { plugin } = await loadLocalNotifications();
      return mapPermission((await plugin.checkPermissions()).display);
    } catch {
      return "unsupported";
    }
  },
  async requestPermission() {
    try {
      const { plugin } = await loadLocalNotifications();
      return mapPermission((await plugin.requestPermissions()).display);
    } catch {
      return "denied";
    }
  },
  async exactAlarm() {
    try {
      const { plugin } = await loadLocalNotifications();
      const result = await plugin.checkExactNotificationSetting();
      return result.exact_alarm === "granted" ? "granted" : "denied";
    } catch {
      return "unsupported";
    }
  },
  async openExactAlarmSettings() {
    try {
      const { plugin } = await loadLocalNotifications();
      await plugin.changeExactNotificationSetting();
      return true;
    } catch {
      return false;
    }
  },
  async openNotificationSettings() {
    try {
      const { plugin } = await loadSystemSettings();
      await plugin.openNotificationSettings();
      return true;
    } catch {
      return false;
    }
  },
  async openBatterySettings() {
    try {
      const { plugin } = await loadSystemSettings();
      await plugin.openBatterySettings();
      return true;
    } catch {
      return false;
    }
  },
  async schedule(plan) {
    // Los avisos internos funcionan igual que en la web mientras la app está abierta.
    for (const item of plan.inAppCues) {
      setTimer(item.id, () => emitCue(item), Math.max(0, item.fireAt - Date.now()));
    }
    if (plan.notifications.length === 0) return;
    try {
      const { plugin } = await loadLocalNotifications();
      if (!channelReady) {
        await plugin.createChannel({
          id: CHANNEL_ID,
          name: "Avisos de transición",
          description: "Avisos antes de que termine un bloque",
          importance: 3,
          visibility: 1,
        });
        channelReady = true;
      }
      await plugin.schedule({
        notifications: plan.notifications.map((item) => ({
          id: toNativeId(item.id),
          title: item.title,
          body: item.body,
          channelId: CHANNEL_ID,
          schedule: { at: new Date(Math.max(item.fireAt, Date.now() + 1000)), allowWhileIdle: true },
          extra: { blockId: item.blockId, reminderId: item.id, route: item.route ?? null },
        })),
      });
    } catch {
      // Si el plugin falla, al menos se muestran dentro de la app.
      for (const item of plan.notifications) {
        setTimer(item.id, () => emitCue(item), Math.max(0, item.fireAt - Date.now()));
      }
    }
  },
  async cancel(ids) {
    for (const id of ids) clearTimer(id);
    try {
      const { plugin } = await loadLocalNotifications();
      await plugin.cancel({ notifications: ids.map((id) => ({ id: toNativeId(id) })) });
    } catch {
      // Sin acción.
    }
  },
  async cancelAll() {
    clearAllTimers();
    try {
      const { plugin } = await loadLocalNotifications();
      const pending = await plugin.getPending();
      if (pending.notifications.length > 0) {
        await plugin.cancel({ notifications: pending.notifications.map((item) => ({ id: item.id })) });
      }
    } catch {
      // Sin acción.
    }
  },
};

/** Elige el motor disponible en tiempo de ejecución. */
export function getReminderService(): ReminderService {
  return isNativePlatform() ? nativeService : webService;
}

/* ------------------- Construcción de recordatorios ------------------- */

export type ReminderOptions = {
  warning10: boolean;
  warning5: boolean;
  warning2: boolean;
  warning0: boolean;
  essentialOnly: boolean;
  quietHoursEnabled: boolean;
  quietFrom: string;
  quietTo: string;
  labelFor: (block: Block) => string;
  /** Hora de referencia (solo para pruebas). Por defecto, ahora. */
  now?: number;
};

export function inQuietHours(minuteOfDay: number, from: string, to: string): boolean {
  const start = hhmmToMinutes(from);
  const end = hhmmToMinutes(to);
  return start <= end ? minuteOfDay >= start && minuteOfDay < end : minuteOfDay >= start || minuteOfDay < end;
}

/** Crea la lista de recordatorios pendientes para los bloques de hoy. */
export function buildReminders(blocks: Block[], options: ReminderOptions): PlannedReminder[] {
  const reference = options.now ?? Date.now();
  const date = todayKey(new Date(reference));
  const dayStart = new Date(`${date}T00:00:00`).getTime();
  const result: PlannedReminder[] = [];
  for (const block of blocks) {
    if (block.done || block.date !== date) continue;
    // Los recordatorios son opcionales en cada bloque.
    if (block.reminders === false) continue;
    if (options.essentialOnly && !block.essential) continue;
    const endMinutes = hhmmToMinutes(block.endTime);
    const label = options.labelFor(block);
    const offsets: Array<[boolean, number, string, string]> = [
      [options.warning10, 10, "Aviso de transición", `Quedan 10 minutos de «${label}».`],
      [options.warning5, 5, "Aviso de transición", `Quedan 5 minutos de «${label}».`],
      [options.warning2, 2, "Aviso de transición", `Quedan 2 minutos de «${label}».`],
      [options.warning0, 0, "Bloque terminado", `«${label}» ha terminado. No hay prisa por cambiar.`],
    ];
    for (const [enabled, minutes, title, body] of offsets) {
      if (!enabled) continue;
      const fireMinute = endMinutes - minutes;
      const fireAt = dayStart + fireMinute * 60000;
      if (fireAt <= reference) continue;
      if (options.quietHoursEnabled && inQuietHours(fireMinute, options.quietFrom, options.quietTo)) continue;
      result.push({ id: `${block.id}-${minutes}`, blockId: block.id, fireAt, title, body });
    }
  }
  return result;
}

/**
 * Punto único para la interfaz: cancela lo pendiente y vuelve a programar todo
 * el día desde los datos guardados. Se llama al abrir la app y cada vez que un
 * bloque se edita, se completa, se mueve, se añade o se quita.
 */
export async function syncReminders(
  blocks: Block[],
  options: ReminderOptions,
  /** Avisos extra ya calculados (rutinas repetidas, modo guiado). */
  extra: PlannedReminder[] = [],
): Promise<{ engine: "web" | "native"; notifications: number; inAppCues: number }> {
  const service = getReminderService();
  const spaced = applyBackgroundSpacing([...buildReminders(blocks, options), ...extra]);
  await service.cancelAll();
  await service.schedule({ engine: service.name, ...spaced });
  return { engine: service.name, notifications: spaced.notifications.length, inAppCues: spaced.inAppCues.length };
}

/** Recordatorio de prueba dentro de 1 minuto, por el motor activo. */
export async function scheduleTestReminder(title: string, body: string): Promise<"web" | "native"> {
  const service = getReminderService();
  await service.schedule({
    engine: service.name,
    notifications: [{ id: "nowly-prueba", blockId: "prueba", fireAt: Date.now() + 60000, title, body }],
    inAppCues: [],
  });
  return service.name;
}

/**
 * Al tocar una notificación nativa, avisa con la pantalla que hay que abrir.
 * En la web no hace nada. Devuelve una función para dejar de escuchar.
 */
export function onNotificationTap(handler: (route: string) => void): () => void {
  if (!isNativePlatform()) return () => {};
  let remove: (() => void) | null = null;
  let stopped = false;
  void loadLocalNotifications()
    .then(({ plugin }) =>
      plugin.addListener("localNotificationActionPerformed", (event) => {
        const route = (event.notification.extra as { route?: string | null } | undefined)?.route;
        if (route) handler(route);
      }),
    )
    .then((listener) => {
      if (stopped) void listener.remove();
      else remove = () => void listener.remove();
    })
    .catch(() => undefined);
  return () => {
    stopped = true;
    remove?.();
  };
}
