"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { usePlanner } from "@/components/planner-provider";
import { UpdateBanner } from "@/components/settings-sections";
import { AssistantButton } from "@/components/assistant";
import { Button, Card, Field, Icon, Skeleton, type IconName } from "@/components/ui";
import { motionAllowed } from "@/lib/motion";
import { clockText } from "@/lib/model";
import { onNotificationTap } from "@/lib/reminders";

// Claves de traducción, no textos: TabBar las resuelve con t() del idioma
// activo. Antes se renderizaba la clave cruda y se veía «nav.now».
const TABS: Array<{ href: string; labelKey: string; icon: IconName }> = [
  { href: "/now", labelKey: "nav.now", icon: "ahora" },
  { href: "/today", labelKey: "nav.today", icon: "hoy" },
  { href: "/capture", labelKey: "nav.capture", icon: "captura" },
  { href: "/routines", labelKey: "nav.routines", icon: "rutina" },
];

function Header() {
  const { now, settings, data, ready, t } = usePlanner();
  const pathname = usePathname();
  const pending = data.captures.filter((capture) => !capture.processed).length;
  const onboardingLink = pathname === "/onboarding" ? null : (
    <Link href="/onboarding" className="btn btn-quiet btn-sm">
      <Icon name="corazon" size={15} />
      <span className="hidden sm:inline">{t("onboarding.title")}</span>
      <span className="sm:hidden">{t("onboarding.short")}</span>
    </Link>
  );
  return (
    <header
      className="glass sticky top-0 z-30 border-x-0 border-t-0"
      style={{ backdropFilter: settings.motion === "off" ? "none" : undefined }}
    >
      <div className="mx-auto flex w-full max-w-[680px] items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG local, sin optimizar a propósito (exportación estática) */}
          <img src="/icon.svg" alt="" width={32} height={32} className="shrink-0 rounded-[9px]" />
          <div className="min-w-0">
          <p className="caption font-bold" style={{ color: "var(--accent-strong)", letterSpacing: "0.04em" }}>
            Nowly
          </p>
          <p className="truncate text-[0.8rem]" style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
            {settings.profileName ? settings.profileName : "Perfil local"}
            {ready ? ` · ${clockText(now)}` : ""}
          </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {pending > 0 ? (
            <Link href="/capture" className="chip tap" aria-label={`Bandeja de entrada, ${pending} notas`}>
              <Icon name="captura" size={14} />
              {pending} en bandeja
            </Link>
          ) : null}
          <Link href="/settings" className="btn btn-ghost btn-sm" aria-label="Ajustes">
            <Icon name="ajustes" size={18} />
            <span className="hidden sm:inline">Ajustes</span>
          </Link>
          {onboardingLink}
        </div>
      </div>
    </header>
  );
}

function TabBar() {
  const pathname = usePathname();
  const { t, settings } = usePlanner();
  // El perfil puede ocultar la captura rápida: entonces su pestaña tampoco aparece.
  const tabs = TABS.filter((tab) => tab.href !== "/capture" || settings.show.capture);
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(env(safe-area-inset-bottom),6px)]"
    >
      <ul
        className="glass mx-auto flex w-full max-w-[520px] items-stretch justify-between gap-1 rounded-[var(--radius-lg)] p-1.5"
        style={{ backdropFilter: undefined }}
      >
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className="tap flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius)] px-1 py-1.5"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "transparent",
                  color: active ? "var(--accent-strong)" : "var(--text-muted)",
                  fontWeight: active ? 700 : 600,
                  transition: "background-color var(--t-base) var(--ease), color var(--t-base) var(--ease)",
                }}
              >
                <Icon name={tab.icon} size={21} />
                <span className="text-[0.7rem] leading-tight">{t(tab.labelKey)}</span>
                {/* La pestaña activa se marca con forma, color y grosor. */}
                <span
                  aria-hidden="true"
                  style={{
                    height: 3,
                    width: active ? 22 : 0,
                    borderRadius: 3,
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    transition: "width var(--t-base) var(--ease)",
                  }}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Botón de captura siempre visible, en posición fija. */
function CaptureFab() {
  const [open, setOpen] = useState(false);
  const { addCapture, t } = usePlanner();
  const [text, setText] = useState("");

  function save() {
    if (!text.trim()) return;
    addCapture(text);
    setText("");
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Capturar una nota"
        className="tap fixed z-40 flex items-center gap-2 rounded-[var(--radius-pill)] px-4 py-3 font-semibold"
        style={{
          insetInlineEnd: 16,
          bottom: "calc(84px + max(env(safe-area-inset-bottom), 6px))",
          backgroundColor: "var(--accent-strong)",
          color: "var(--on-accent)",
          boxShadow: "var(--shadow-lift)",
          transition: "transform var(--t-fast) var(--ease)",
        }}
      >
        <Icon name="mas" size={20} />
        <span className="text-[0.85rem]">{t("nav.capture")}</span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          style={{ backgroundColor: "color-mix(in srgb, var(--text) 32%, transparent)" }}
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Capturar una nota"
            onClick={(event) => event.stopPropagation()}
            className="rise w-full rounded-t-[var(--radius-lg)] border border-line bg-surface-raised p-5 sm:max-w-md sm:rounded-[var(--radius-lg)]"
            style={{ boxShadow: "var(--shadow-lift)" }}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 className="title">Capturar una nota</h2>
              <Button variant="quiet" size="sm" onClick={() => setOpen(false)} aria-label="Cerrar">
                <Icon name="cerrar" size={18} />
                Cerrar
              </Button>
            </div>
            <Field label="Nota nueva" htmlFor="fab-capture" hint="No hay campos obligatorios.">
              <textarea
                id="fab-capture"
                className="field field-area"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Pedir cita en el dentista"
                autoFocus
              />
            </Field>
            <div className="mt-3 flex flex-col gap-2">
              <Button block onClick={save} disabled={!text.trim()} icon="captura">
                Guardar en la bandeja
              </Button>
              <Link href="/capture" className="btn btn-ghost btn-block">
                <Icon name="lista" size={18} />
                Ver toda la bandeja
              </Link>
            </div>
            <p className="hint mt-2">
              El texto se guarda en la bandeja de entrada. Nada se añade a tu día sin confirmación.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Toast() {
  const { toast, dismissToast, undo } = usePlanner();
  if (!toast) return null;
  return (
    <div className="fixed inset-x-0 bottom-[132px] z-50 flex justify-center px-3">
      <div
        role="status"
        aria-live="polite"
        className="rise glass flex w-full max-w-[520px] items-center gap-2 rounded-[var(--radius)] px-4 py-3"
      >
        <p className="min-w-0 flex-1 text-[0.9rem] leading-snug" style={{ color: "var(--text)" }}>
          {toast.message}
        </p>
        {toast.actionLabel ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              undo();
              dismissToast();
            }}
          >
            {toast.actionLabel}
          </Button>
        ) : (
          <Button variant="quiet" size="sm" onClick={dismissToast}>
            Cerrar
          </Button>
        )}
      </div>
    </div>
  );
}

function LowDemandBanner() {
  const { settings, setLowDemand } = usePlanner();
  if (!settings.lowDemand) return null;
  return (
    <div className="mx-auto mb-4 w-full max-w-[680px]">
      <Card soft className="flex items-center justify-between gap-3">
        <p className="text-[0.9rem] font-semibold" style={{ color: "var(--text)" }}>
          Modo de baja demanda activo
        </p>
        <Button variant="ghost" size="sm" onClick={() => setLowDemand(false)}>
          Salir
        </Button>
      </Card>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, settings } = usePlanner();
  const pathname = usePathname();
  const router = useRouter();
  const hideFab =
    !settings.show.capture ||
    pathname.startsWith("/capture") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/routine-run");

  // Tocar una notificación de rutina abre directamente su modo guiado.
  useEffect(() => onNotificationTap((route) => router.push(route)), [router]);
  // Se calcula fuera del render y se sincroniza con la preferencia del sistema.
  const [motionOn, setMotionOn] = useState(false);
  const wanted = settings.motion;
  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotionOn(motionAllowed(wanted));
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [wanted]);

  // La pantalla se ha abierto bien: se reinicia el contador anti-bucle de la
  // página de entrada, que solo debe acumular intentos fallidos.
  useEffect(() => {
    try {
      window.sessionStorage.removeItem("nowly.entrada");
    } catch {
      // Sin almacenamiento de sesión no hay contador que reiniciar.
    }
  }, [pathname]);

  // Visita guiada: se abre una sola vez, la primera, y nunca vuelve a
  // aparecer. Se puede saltar con un toque desde la propia pantalla.
  useEffect(() => {
    if (!ready) return;
    if (settings.onboardingDone) return;
    if (pathname.startsWith("/onboarding")) return;
    router.replace("/onboarding");
  }, [ready, settings.onboardingDone, pathname, router]);

  return (
    <div className="min-h-dvh pb-[132px]">
      <Header />
      <main id="contenido" className="mx-auto w-full max-w-[680px] px-4 pb-6 pt-5">
        {ready ? (
          <>
            <UpdateBanner />
            <LowDemandBanner />
            <div key={pathname} className={motionOn ? "rise" : undefined}>
              {children}
            </div>
          </>
        ) : (
          <Skeleton reduced={settings.motion === "off"} lines={4} />
        )}
      </main>
      <TabBar />
      {hideFab ? null : <CaptureFab />}
      <AssistantButton />
      <Toast />
      <button
        type="button"
        onClick={() => router.push("/now")}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      >
        Ir a Ahora
      </button>
    </div>
  );
}
