"use client";

import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";

/* ============================================================
   Iconos redondeados. Siempre con etiqueta de texto al lado.
   ============================================================ */
export type IconName =
  | "ahora"
  | "hoy"
  | "captura"
  | "rutina"
  | "ajustes"
  | "reloj"
  | "check"
  | "flecha"
  | "flecha-izq"
  | "mas"
  | "cerrar"
  | "arriba"
  | "abajo"
  | "lapiz"
  | "basura"
  | "sol"
  | "luna"
  | "escritorio"
  | "descanso"
  | "libre"
  | "energia"
  | "sensor"
  | "estrella"
  | "voz"
  | "bajar"
  | "alerta"
  | "lista"
  | "rayo"
  | "corazon"
  | "tema"
  | "tipografia"
  | "chat"
  | "enviar";

const PATHS: Record<IconName, ReactNode> = {
  ahora: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 1.5" />
    </>
  ),
  hoy: (
    <>
      <rect x="3.5" y="4.5" width="17" height="16" rx="4" />
      <path d="M8 3v3M16 3v3M3.5 10h17M8 14.5h3M8 17.5h6" />
    </>
  ),
  captura: (
    <>
      <path d="M12 4.5v10M8 9l4-4.5 4 4.5" />
      <path d="M4.5 15v3A1.5 1.5 0 006 19.5h12a1.5 1.5 0 001.5-1.5v-3" />
    </>
  ),
  rutina: (
    <>
      <path d="M4 7.5h9a4 4 0 010 8H7" />
      <path d="M9.5 5L6.5 7.5l3 2.5" />
      <path d="M4 17.5h16" />
    </>
  ),
  ajustes: (
    <>
      <path d="M4 8h9M17.5 8h2.5M4 16h2.5M11 16h9" />
      <circle cx="15" cy="8" r="2.2" />
      <circle cx="8.5" cy="16" r="2.2" />
    </>
  ),
  reloj: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 6.5" />,
  flecha: <path d="M5 12h13M13 6.5l6 5.5-6 5.5" />,
  "flecha-izq": <path d="M19 12H6M11 17.5L5 12l6-5.5" />,
  mas: <path d="M12 5.5v13M5.5 12h13" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  arriba: <path d="M6 14.5L12 8l6 6.5" />,
  abajo: <path d="M6 9.5L12 16l6-6.5" />,
  lapiz: (
    <>
      <path d="M4.5 19.5h3.5L19 8.5a2 2 0 00-3-3L5 16.5v3z" />
      <path d="M14.5 7l2.5 2.5" />
    </>
  ),
  basura: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l.7 11.5a1.6 1.6 0 001.6 1.5h5.4a1.6 1.6 0 001.6-1.5L17 7" />
      <path d="M10.5 11v5M13.5 11v5" />
    </>
  ),
  sol: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4l1.4-1.4M17 7l1.4-1.4" />
    </>
  ),
  luna: <path d="M20 15.5A8.5 8.5 0 019.2 4a8.5 8.5 0 1010.8 11.5z" />,
  escritorio: (
    <>
      <rect x="3" y="5" width="18" height="11" rx="3" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  descanso: (
    <>
      <path d="M4 12h9a3 3 0 10-3-3" />
      <path d="M4 16h13a3 3 0 11-3 3" />
      <path d="M4 8h5" />
    </>
  ),
  libre: (
    <>
      <path d="M4 8h10M4 12h14M4 16h7" />
    </>
  ),
  energia: (
    <>
      <rect x="2.5" y="8" width="15" height="8" rx="3" />
      <path d="M20.5 11v2M6 10.5v3M9.5 10.5v3" />
    </>
  ),
  sensor: (
    <>
      <path d="M11 4a7 7 0 017 7M11 8a3 3 0 013 3" />
      <path d="M4 20l7-9" />
      <circle cx="11" cy="11" r="1.4" />
    </>
  ),
  estrella: <path d="M12 4l2.4 5 5.6.7-4.1 3.9 1 5.6-4.9-2.8-4.9 2.8 1-5.6L4 9.7l5.6-.7L12 4z" />,
  voz: (
    <>
      <rect x="9" y="3.5" width="6" height="11" rx="3" />
      <path d="M5.5 12a6.5 6.5 0 0013 0M12 18.5V21" />
    </>
  ),
  bajar: (
    <>
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 20h14" />
    </>
  ),
  alerta: (
    <>
      <path d="M12 4.5l8 14.5H4l8-14.5z" />
      <path d="M12 10v4M12 16.5v.5" />
    </>
  ),
  lista: (
    <>
      <path d="M8 6.5h12M8 12h12M8 17.5h12" />
      <path d="M4 6.5h.5M4 12h.5M4 17.5h.5" />
    </>
  ),
  rayo: <path d="M13 3L5.5 13.5H11l-1 7.5 8-11H12l1-7z" />,
  chat: <path d="M5 5.5h14a1.5 1.5 0 011.5 1.5v8.5a1.5 1.5 0 01-1.5 1.5h-8l-4.5 3.5v-3.5H5a1.5 1.5 0 01-1.5-1.5V7A1.5 1.5 0 015 5.5zM8 10h8M8 13h5" />,
  enviar: <path d="M4.5 12L19.5 5l-4 14-3.5-5.5L4.5 12zM12 13.5l7.5-8.5" />,
  corazon: <path d="M12 20s-7-4.2-7-9.2A4 4 0 0112 7.6 4 4 0 0119 10.8c0 5-7 9.2-7 9.2z" />,
  tema: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17a8.5 8.5 0 000-17z" fill="currentColor" stroke="none" opacity="0.35" />
    </>
  ),
  tipografia: (
    <>
      <path d="M5 17.5L10 6l5 11.5" />
      <path d="M6.8 13.5h6.4" />
      <path d="M16 17.5l3-7 3 7" />
    </>
  ),
};

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}

/* ============================================================
   Button
   ============================================================ */
export function Button({
  variant = "primary",
  block,
  size,
  icon,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "quiet" | "danger";
  block?: boolean;
  size?: "lg" | "sm";
  icon?: IconName;
}) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} ${block ? "btn-block" : ""} ${size ? `btn-${size}` : ""} ${className}`}
      {...rest}
    >
      {icon ? <Icon name={icon} size={size === "sm" ? 16 : 20} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

/* ============================================================
   Card: superficie en capas con sombra suave
   ============================================================ */
export function Card({
  children,
  className = "",
  soft = false,
  glass = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  soft?: boolean;
  glass?: boolean;
  style?: CSSProperties;
}) {
  const base = glass ? "glass" : soft ? "card-soft" : "card";
  return (
    <div className={`${base} ${className}`} style={style}>
      {children}
    </div>
  );
}

export type BlockTone = "accent" | "routine" | "rest" | "buffer";

const TONE_STYLE: Record<BlockTone, { bar: string; chip: string; bg: string }> = {
  accent: {
    bar: "var(--accent)",
    chip: "color-mix(in srgb, var(--accent) 14%, var(--surface-raised))",
    bg: "color-mix(in srgb, var(--accent) 8%, var(--surface-raised))",
  },
  routine: {
    bar: "var(--rest)",
    chip: "color-mix(in srgb, var(--rest) 14%, var(--surface-raised))",
    bg: "color-mix(in srgb, var(--rest) 8%, var(--surface-raised))",
  },
  rest: {
    bar: "color-mix(in srgb, var(--rest) 70%, var(--surface-raised))",
    chip: "var(--rest-soft)",
    bg: "color-mix(in srgb, var(--rest) 6%, var(--surface-raised))",
  },
  buffer: {
    bar: "var(--line)",
    chip: "var(--surface-sunken)",
    bg: "var(--surface-raised)",
  },
};

/**
 * Block: color + icono + etiqueta de texto. Nunca solo color.
 */
export function Block({
  tone = "accent",
  icon,
  label,
  time,
  title,
  now = false,
  done = false,
  lifted = false,
  children,
  footer,
  onSummary,
  style,
  sharedName,
  rootProps,
}: {
  tone?: BlockTone;
  icon: IconName;
  label: string;
  time?: string;
  title: string;
  now?: boolean;
  done?: boolean;
  lifted?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  onSummary?: () => void;
  style?: CSSProperties;
  sharedName?: string;
  rootProps?: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> };
}) {
  const toneStyle = TONE_STYLE[tone];
  return (
    <div
      {...rootProps}
      className="block-card p-4"
      data-now={now ? "true" : "false"}
      data-lift={lifted ? "true" : "false"}
      style={{ ...style, viewTransitionName: sharedName }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 14,
          bottom: 14,
          width: 5,
          borderRadius: 0,
          borderTopRightRadius: 6,
          borderBottomRightRadius: 6,
          backgroundColor: toneStyle.bar,
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="chip"
          style={{ backgroundColor: toneStyle.chip, color: "var(--accent-strong)" }}
        >
          <Icon name={icon} size={14} />
          {label}
        </span>
        {time ? (
          <span className="chip" style={{ fontVariantNumeric: "tabular-nums" }}>
            <Icon name="reloj" size={13} />
            {time}
          </span>
        ) : null}
        {now ? (
          <span
            className="chip"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)", fontWeight: 700 }}
          >
            Ahora
          </span>
        ) : null}
        {done ? <span className="chip">Hecho</span> : null}
        {onSummary ? (
          <button
            type="button"
            className="btn btn-quiet btn-sm ml-auto"
            onClick={onSummary}
            aria-label={`Opciones de ${title}`}
          >
            <Icon name="lista" size={15} />
            Opciones
          </button>
        ) : null}
      </div>
      <p
        className="title mt-2"
        style={{
          textDecoration: done ? "line-through" : undefined,
          color: done ? "var(--text-muted)" : "var(--text)",
        }}
      >
        {title}
      </p>
      {children}
      {footer ? <div className="mt-2 flex flex-wrap gap-2">{footer}</div> : null}
    </div>
  );
}

/* ============================================================
   Sheet: panel inferior con fondo atenuado
   ============================================================ */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ backgroundColor: "color-mix(in srgb, var(--text) 32%, transparent)" }}
      onClick={onClose}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="rise max-h-[92dvh] w-full overflow-y-auto rounded-t-[var(--radius-lg)] border border-line bg-surface-raised p-5 sm:max-w-md sm:rounded-[var(--radius-lg)]"
        style={{ boxShadow: "var(--shadow-lift)" }}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="title">{title}</h2>
          <Button variant="quiet" size="sm" onClick={onClose} aria-label="Cerrar">
            <Icon name="cerrar" size={18} />
            Cerrar
          </Button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer ? <div className="mt-4">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ============================================================
   Toggle: interruptor que se desliza
   ============================================================ */
export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-b-0">
      <span className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-[0.95rem] font-semibold" style={{ color: "var(--text)" }}>
          {label}
        </label>
        {description ? <span className="mt-0.5 block hint">{description}</span> : null}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className="switch tap"
        data-on={checked ? "true" : "false"}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" aria-hidden="true" />
      </button>
    </div>
  );
}

/* ============================================================
   Slider: control deslizante accesible
   ============================================================ */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  hint,
  marks,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  label: string;
  hint?: string;
  marks?: string[];
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="label mb-0">
          {label}
        </label>
        {hint ? <span className="hint">{hint}</span> : null}
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-11 w-full"
        style={{ accentColor: "var(--accent)" }}
        aria-label={label}
        aria-valuetext={marks?.[value - min] ?? String(value)}
      />
    </div>
  );
}

export function StepDetailSlider({
  value,
  onChange,
  id,
}: {
  value: number;
  onChange: (value: 1 | 2 | 3 | 4 | 5) => void;
  id?: string;
}) {
  const labels = ["Muy amplios", "Amplios", "Medios", "Pequeños", "Muy pequeños"];
  return (
    <Slider
      value={value}
      min={1}
      max={5}
      onChange={(next) => onChange(next as 1 | 2 | 3 | 4 | 5)}
      label={`Nivel de detalle: ${value} de 5`}
      hint={labels[value - 1]}
      marks={labels}
    />
  );
}

/* ============================================================
   Timeline: línea vertical suave que conecta los bloques
   ============================================================ */
export function Timeline({ children }: { children: ReactNode }) {
  return (
    <ol className="relative space-y-3 ps-6" aria-label="Línea de tiempo del día">
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInlineStart: 9,
          top: 6,
          bottom: 6,
          width: 2,
          borderRadius: 2,
          backgroundColor: "color-mix(in srgb, var(--accent) 22%, var(--line))",
        }}
      />
      {children}
    </ol>
  );
}

export function TimelineItem({
  children,
  dotTone = "accent",
  marker,
}: {
  children: ReactNode;
  dotTone?: BlockTone;
  marker?: ReactNode;
}) {
  return (
    <li className="relative">
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInlineStart: -22,
          top: 18,
          height: 12,
          width: 12,
          borderRadius: 999,
          backgroundColor: TONE_STYLE[dotTone].bar,
          boxShadow: "0 0 0 4px var(--bg)",
        }}
      />
      {marker ? <div className="mb-2">{marker}</div> : null}
      {children}
    </li>
  );
}

/* ============================================================
   ProgressBar y Ring
   ============================================================ */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div className="space-y-1">
      <div
        className="h-3 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--surface-sunken)" }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        aria-label={label}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${clamped * 100}%`,
            backgroundColor: "var(--accent)",
            transition: "width 1000ms linear",
          }}
        />
      </div>
      <p className="hint" style={{ fontVariantNumeric: "tabular-nums" }}>
        {label}
      </p>
    </div>
  );
}

/** Anillo de progreso: se llena despacio y nunca parpadea. */
export function Ring({
  value,
  size = 168,
  children,
}: {
  value: number;
  size?: number;
  children?: ReactNode;
}) {
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true" style={{ display: "block" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-sunken)"
          strokeWidth={stroke}
        />
        <circle
          className="ring-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/* ============================================================
   EmptyState: ilustración abstracta + una frase + una acción
   ============================================================ */
export type IllustrationName = "dia" | "bandeja" | "rutinas" | "tarea" | "calma";

/** Formas abstractas originales: blobs, anillos y ondas suaves. */
export function Illustration({ name, size = 104 }: { name: IllustrationName; size?: number }) {
  const stroke = "var(--accent)";
  const soft = "var(--accent-soft)";
  const rest = "var(--rest-soft)";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", margin: "0 auto" }}
    >
      {name === "dia" ? (
        <>
          <path d="M20 78c14-16 30-16 44-2s26 12 36-4" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <circle cx="42" cy="42" r="18" fill={soft} />
          <circle cx="42" cy="42" r="9" fill="none" stroke={stroke} strokeWidth="3" />
        </>
      ) : null}
      {name === "bandeja" ? (
        <>
          <rect x="24" y="46" width="72" height="40" rx="14" fill={soft} />
          <path d="M36 62h48M36 72h30" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <circle cx="88" cy="34" r="12" fill="none" stroke={rest} strokeWidth="3" />
        </>
      ) : null}
      {name === "rutinas" ? (
        <>
          <circle cx="60" cy="60" r="30" fill="none" stroke={stroke} strokeWidth="3" />
          <circle cx="60" cy="60" r="18" fill={soft} />
          <circle cx="60" cy="60" r="6" fill={rest} />
        </>
      ) : null}
      {name === "tarea" ? (
        <>
          <rect x="30" y="26" width="60" height="68" rx="16" fill={soft} />
          <path d="M44 48h32M44 60h32M44 72h20" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : null}
      {name === "calma" ? (
        <>
          <path d="M18 70c12-18 26-18 38-6s24 10 34-8" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <circle cx="82" cy="40" r="14" fill={soft} />
          <circle cx="82" cy="40" r="6" fill={rest} />
        </>
      ) : null}
    </svg>
  );
}

export function EmptyState({
  illustration = "calma",
  title,
  text,
  action,
}: {
  illustration?: IllustrationName;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-soft py-6 text-center">
      <Illustration name={illustration} />
      <p className="title mt-3" style={{ color: "var(--text)" }}>
        {title}
      </p>
      <p className="hint mx-auto mt-1 max-w-sm">{text}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/* ============================================================
   Resto de piezas
   ============================================================ */
export function ScreenTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="space-y-1.5">
      <h1 className="display" style={{ color: "var(--text)" }}>
        {title}
      </h1>
      {subtitle ? <p className="text-[0.92rem]" style={{ color: "var(--text-muted)" }}>{subtitle}</p> : null}
      {children ? <div className="pt-1">{children}</div> : null}
    </header>
  );
}

export function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
            className={`btn btn-sm ${value === option.value ? "btn-primary" : "btn-ghost"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 hint">{hint}</p> : null}
    </div>
  );
}

export function Skeleton({ reduced, lines = 3 }: { reduced: boolean; lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando</span>
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className={`skeleton-bit rounded-[var(--radius)]`}
          style={{
            height: index === 0 ? 96 : 64,
            backgroundColor: "var(--surface-sunken)",
            animation: reduced ? "none" : undefined,
          }}
        />
      ))}
    </div>
  );
}

export function Chip({ children, tone }: { children: ReactNode; tone?: BlockTone }) {
  return (
    <span className="chip" style={tone ? { backgroundColor: TONE_STYLE[tone].chip } : undefined}>
      {children}
    </span>
  );
}
