"use client";

import Link from "next/link";
import { replayIntro } from "@/components/intro";
import { useRef, useState, type ReactNode } from "react";
import { usePlanner } from "@/components/planner-provider";
import { Button, Card, Field, Icon, OptionGroup, ScreenTitle, StepDetailSlider, Toggle } from "@/components/ui";
import { celebrate } from "@/lib/motion";
import { paletteInfo } from "@/lib/palettes";
import { AiSection, InfoLinks, InstallSection, LanguageSection, PalettePicker, RemindersSection } from "@/components/settings-sections";
import { presetSettings, type Preset, type Settings } from "@/lib/model";
import { FEATURES } from "@/lib/features";
import { PROFILE_LABEL, profileOf } from "@/lib/routine-support";

type ProfileKey = Exclude<Preset, "custom">;

/**
 * Apartados de Ajustes que interesan a cada perfil. En la vista «mi perfil»
 * solo se ven estos; el resto sigue en «Ver todos los ajustes».
 */
const SECTION_PROFILES: Record<string, ProfileKey[]> = {
  "Cómo se ve": ["autism", "both"],
  "Cambios en el día": ["autism", "both"],
  "Ayudas para empezar": ["adhd", "both"],
  "Tareas y estimaciones": ["adhd", "both"],
  "Novedad (solo cosmética)": ["adhd"],
  Accesibilidad: ["autism", "both"],
};


function Section({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  const { settings } = usePlanner();
  const profiles = SECTION_PROFILES[title];
  // «custom» no tiene perfil fijo: se ve todo.
  if (settings.settingsView === "profile" && settings.preset !== "custom" && profiles && !profiles.includes(settings.preset)) {
    return null;
  }
  return (
    <details className="card" open={open}>
      <summary className="cursor-pointer list-none text-[1.02rem] font-bold text-ink">
        <span className="flex items-center justify-between gap-2">
          {title}
          <Icon name="abajo" size={18} />
        </span>
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, applyPreset, exportData, importData, clearAll, resetDemo, data, locale } = usePlanner();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [name, setName] = useState(settings.profileName);

  return (
    <div className="space-y-4">
      <ScreenTitle
        title="Ajustes"
        subtitle="Cada opción se puede cambiar por separado. Los perfiles solo rellenan las opciones; después puedes cambiarlas."
      />

      <ProfileViewSwitch />

      <Card className="space-y-3">
        <LanguageSection />
        <InfoLinks />
        <InstallSection />
      </Card>

      <Section title="Perfil local (opcional)" open>
        <p className="hint">
          No hace falta cuenta ni correo. El nombre solo se usa para saludarte. Los datos se guardan en este
          dispositivo.
        </p>
        <Field label="Nombre" htmlFor="profile-name">
          <div className="flex gap-2">
            <input
              id="profile-name"
              className="field"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Cómo quieres que te llame"
            />
            <Button variant="secondary" onClick={() => updateSettings({ profileName: name.trim() })}>
              Guardar
            </Button>
          </div>
        </Field>
      </Section>

      <Section title="Perfiles de ajustes">
        <p className="hint">Solo cambian los interruptores de abajo. Puedes modificarlos después uno a uno.</p>
        <div className="flex flex-col gap-2">
          <Button variant={settings.preset === "autism" ? "primary" : "ghost"} block onClick={() => applyPreset("autism")}>
            Perfil orientado al autismo
          </Button>
          <p className="hint">
            Aviso previo de cualquier cambio con explicación, “qué pasa después” siempre visible, menos
            movimiento, sin sonidos, avisos suaves y sin novedades.
          </p>
          <Button variant={settings.preset === "adhd" ? "primary" : "ghost"} block onClick={() => applyPreset("adhd")}>
            Perfil orientado al TDAH
          </Button>
          <p className="hint">
            “Empezar 2 minutos” y sugerencias de “qué viene después”, tiempo transcurrido visible, avisos
            opcionales y novedad cosmética disponible.
          </p>
          <Button variant={settings.preset === "both" ? "primary" : "ghost"} block onClick={() => applyPreset("both")}>
            Perfil combinado
          </Button>
          <p className="hint">
            Diseño estable, explicaciones activadas, avisos suaves, visuales de tiempo no urgentes y novedad
            limitada al color de acento.
          </p>
        </div>
      </Section>

      <Section title="Qué se muestra en la app">
        <p className="hint">
          Lo que no necesitas puede desaparecer de la app. El perfil lo rellena; aquí lo cambias una a una. Nada se borra:
          puedes volver a mostrarlo cuando quieras.
        </p>
        {FEATURES.map((feature) => (
          <Toggle
            key={feature.key}
            checked={settings.show[feature.key]}
            onChange={(value) => updateSettings({ show: { ...settings.show, [feature.key]: value } })}
            label={feature.label}
            description={feature.description}
          />
        ))}
        {settings.preset !== "custom" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateSettings({ show: { ...presetSettings[settings.preset as ProfileKey].show! } })}
          >
            Volver a lo recomendado para el perfil
          </Button>
        ) : null}
      </Section>

      <Section title="Diseño" open>
        <p className="hint">
          Previsualización en vivo. Los cambios se aplican de inmediato a toda la aplicación.
        </p>
        <div className="card-soft">
          <p className="label">Tarjeta de ejemplo</p>
          <div
            className="block-card mt-1 p-4"
            style={{ borderInlineStart: "5px solid var(--accent)" }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip" style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-strong)" }}>
                <Icon name="check" size={13} />
                Tarea
              </span>
              <span className="chip" style={{ fontVariantNumeric: "tabular-nums" }}>
                <Icon name="reloj" size={13} />
                09:00–09:45 · 45 min
              </span>
            </div>
            <p className="title mt-2" style={{ color: "var(--text)" }}>
              Escribir el informe semanal
            </p>
            <p className="hint mt-1">
              Cada bloque lleva color, icono y texto. Nunca solo color. Paleta activa:{" "}
              {locale === "es"
                ? paletteInfo(settings.theme)?.labelEs
                : paletteInfo(settings.theme)?.labelEn}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => {}}>
                Empezar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => {}}>
                Opciones
              </Button>
            </div>
          </div>
        </div>
        <PalettePicker />
        <OptionGroup<Settings["motion"]>
          label="Movimiento"
          value={settings.motion}
          onChange={(value) => updateSettings({ motion: value })}
          options={[
            { value: "off", label: "Sin movimiento" },
            { value: "subtle", label: "Sutil" },
            { value: "vivo", label: "Vivo" },
          ]}
        />
        <p className="hint">
          Sutil es el valor inicial. Con “Sin movimiento” no hay transiciones. Con “Vivo” se añade una ráfaga
          breve al terminar algo. Si el sistema pide menos movimiento, se aplica “Sin movimiento”.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={(event) => celebrate(event.currentTarget, settings.motion)}
          >
            Probar el efecto de terminar
          </Button>
        </div>
        <OptionGroup<Settings["intro"]>
          label="Al abrir la app"
          value={settings.intro}
          onChange={(value) => updateSettings({ intro: value })}
          options={[
            { value: "auto", label: "Según el movimiento" },
            { value: "animated", label: "Logo animado" },
            { value: "static", label: "Logo quieto" },
            { value: "none", label: "Nada" },
          ]}
        />
        <p className="hint">
          Con «Según el movimiento», el logo se anima salvo con «Sin movimiento». La animación dura unos 3 segundos,
          solo sale al abrir la app y se salta con un toque.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => replayIntro(settings.intro === "static" ? "static" : "animated")}
          >
            Ver la animación
          </Button>
        </div>
        <Toggle
          checked={settings.ambient}
          onChange={(value) => updateSettings({ ambient: value })}
          label="Tinte ambiental del fondo"
          description="El color de fondo cambia despacio según la hora del día. No es una animación."
        />
        <div className="card-soft grid grid-cols-2 gap-2">
          {[
            ["Superficie", "var(--surface-raised)"],
            ["Fondo", "var(--bg)"],
            ["Texto", "var(--text)"],
            ["Texto suave", "var(--text-muted)"],
            ["Acento", "var(--accent)"],
            ["Éxito", "var(--success)"],
            ["Descanso", "var(--rest)"],
            ["Aviso", "var(--warning)"],
          ].map(([name, token]) => (
            <div key={name} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                style={{
                  height: 22,
                  width: 22,
                  borderRadius: 8,
                  border: "1px solid var(--line)",
                  backgroundColor: token,
                }}
              />
              <span className="caption">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Cómo se ve">
        <p className="hint">
          Hay 16 paletas. Cada una lleva muestras y su nombre escrito. El resto de opciones están en la
          sección Diseño.
        </p>
        <PalettePicker />
        <OptionGroup<Settings["font"]>
          label="Tipografía"
          value={settings.font}
          onChange={(value) => updateSettings({ font: value })}
          options={[
            { value: "system", label: "Del sistema" },
            { value: "hyperlegible", label: "Atkinson Hyperlegible" },
          ]}
        />
        <OptionGroup<Settings["textScale"]>
          label="Tamaño del texto"
          value={settings.textScale}
          onChange={(value) => updateSettings({ textScale: value })}
          options={[
            { value: "base", label: "Normal" },
            { value: "large", label: "Grande" },
            { value: "xlarge", label: "Muy grande" },
          ]}
        />
        <OptionGroup<Settings["spacing"]>
          label="Espaciado"
          value={settings.spacing}
          onChange={(value) => updateSettings({ spacing: value })}
          options={[
            { value: "normal", label: "Normal" },
            { value: "spacious", label: "Amplio" },
          ]}
        />
        <OptionGroup<Settings["paletteIntensity"]>
          label="Intensidad del color"
          value={settings.paletteIntensity}
          onChange={(value) => updateSettings({ paletteIntensity: value })}
          options={[
            { value: "soft", label: "Suave" },
            { value: "medium", label: "Media" },
            { value: "strong", label: "Alta" },
          ]}
        />
        <OptionGroup<Settings["motion"]>
          label="Movimiento"
          value={settings.motion}
          onChange={(value) => updateSettings({ motion: value })}
          options={[
            { value: "off", label: "Sin movimiento" },
            { value: "subtle", label: "Sutil" },
            { value: "vivo", label: "Vivo" },
          ]}
        />
        <p className="hint">
          “Sutil” es el valor inicial. “Sin movimiento” quita las transiciones. Si el sistema pide menos
          movimiento, se aplica “Sin movimiento” de forma automática.
        </p>
      </Section>

      <Section title="Sonido y avisos">
        <Toggle
          checked={settings.sounds}
          onChange={(value) => updateSettings({ sounds: value })}
          label="Sonidos"
          description="Desactivado por defecto. Solo afecta al temporizador y a los avisos."
        />
        <Toggle
          checked={settings.haptics}
          onChange={(value) => updateSettings({ haptics: value })}
          label="Vibración"
          description="Si el dispositivo lo permite."
        />
        <Toggle
          checked={settings.visualOnlyCues}
          onChange={(value) => updateSettings({ visualOnlyCues: value })}
          label="Avisos solo visuales"
          description="El texto y el color son el aviso principal."
        />
        <OptionGroup<string>
          label="Nivel de avisos"
          value={String(settings.notificationLevel)}
          onChange={(value) => updateSettings({ notificationLevel: Number(value) as 1 | 2 })}
          options={[
            { value: "1", label: "1 · Suave y previsible" },
            { value: "2", label: "2 · Recordatorio más fuerte" },
          ]}
        />
        <Toggle
          checked={settings.essentialOnly}
          onChange={(value) => updateSettings({ essentialOnly: value })}
          label="Avisar solo de lo esencial"
          description="Silencia todo lo que no esté marcado como esencial."
        />
        <Toggle
          checked={settings.quietHoursEnabled}
          onChange={(value) => updateSettings({ quietHoursEnabled: value })}
          label="Horas de silencio"
          description="No se muestran avisos dentro de este horario."
        />
        {settings.quietHoursEnabled ? (
          <div className="flex gap-2">
            <Field label="Desde" htmlFor="quiet-from">
              <input
                id="quiet-from"
                type="time"
                className="field"
                value={settings.quietFrom}
                onChange={(event) => updateSettings({ quietFrom: event.target.value })}
              />
            </Field>
            <Field label="Hasta" htmlFor="quiet-to">
              <input
                id="quiet-to"
                type="time"
                className="field"
                value={settings.quietTo}
                onChange={(event) => updateSettings({ quietTo: event.target.value })}
              />
            </Field>
          </div>
        ) : null}
      </Section>

      <Section title="Avisos de transición">
        <p className="hint">Puedes activar cada aviso por separado. Se muestran antes de que termine un bloque.</p>
        <Toggle checked={settings.warning10} onChange={(value) => updateSettings({ warning10: value })} label="Avisar 10 minutos antes" />
        <Toggle checked={settings.warning5} onChange={(value) => updateSettings({ warning5: value })} label="Avisar 5 minutos antes" />
        <Toggle checked={settings.warning2} onChange={(value) => updateSettings({ warning2: value })} label="Avisar 2 minutos antes" />
        <Toggle
          checked={settings.warning0}
          onChange={(value) => updateSettings({ warning0: value })}
          label="Avisar al terminar el bloque"
        />
      </Section>

      <Section title="Cambios en el día">
        <Toggle
          checked={settings.explainChanges}
          onChange={(value) => updateSettings({ explainChanges: value })}
          label="Explicar siempre los cambios"
          description="Cada movimiento muestra qué cambió y por qué, con opción de deshacer."
        />
        <Toggle
          checked={settings.confirmSuggestions}
          onChange={(value) => updateSettings({ confirmSuggestions: value })}
          label="Confirmar antes de sugerir cambios"
          description="La app propone y espera tu respuesta. Nunca cambia el día sola."
        />
      </Section>

      <Section title="Ayudas para empezar">
        <Toggle
          checked={settings.startTwoMinutes}
          onChange={(value) => updateSettings({ startTwoMinutes: value })}
          label="Botón “Empezar 2 minutos”"
        />
        <Toggle
          checked={settings.suggestNext}
          onChange={(value) => updateSettings({ suggestNext: value })}
          label="Sugerir qué viene después"
          description="Muestra el siguiente bloque en lugar de una lista larga."
        />
        <Toggle
          checked={settings.showWhatNext}
          onChange={(value) => updateSettings({ showWhatNext: value })}
          label="Mostrar “qué pasa después” en Ahora"
        />
        <Toggle
          checked={settings.completionFeedback}
          onChange={(value) => updateSettings({ completionFeedback: value })}
          label="Confirmaciones pequeñas al terminar"
        />
        <Toggle
          checked={settings.rewards}
          onChange={(value) => updateSettings({ rewards: value })}
          label="Mensajes de recompensa"
          description="Son pequeños y opcionales. No hay rachas ni pérdidas."
        />
      </Section>

      <Section title="Tiempo">
        <Toggle
          checked={settings.showElapsedRemaining}
          onChange={(value) => updateSettings({ showElapsedRemaining: value })}
          label="Mostrar tiempo transcurrido y restante"
        />
        <Toggle
          checked={settings.countdownVisuals}
          onChange={(value) => updateSettings({ countdownVisuals: value })}
          label="Mostrar cuenta atrás"
          description="Se puede desactivar si los números generan presión."
        />
        <Toggle
          checked={settings.showBuffers}
          onChange={(value) => updateSettings({ showBuffers: value })}
          label="Mostrar tiempo libre y descansos en Hoy"
        />
      </Section>

      <Section title="Tareas y estimaciones">
        <StepDetailSlider
          value={settings.stepDetailDefault}
          onChange={(value) => updateSettings({ stepDetailDefault: value })}
        />
        <p className="hint">
          Nivel 1 crea pocos pasos amplios. Nivel 5 crea acciones pequeñas y concretas. Se guarda en este
          dispositivo.
        </p>
        <Toggle
          checked={settings.estimateSuggestions}
          onChange={(value) => updateSettings({ estimateSuggestions: value })}
          label="Sugerencias de duración"
          description="Son estimaciones orientativas. Siempre se pueden editar."
        />
        <Toggle
          checked={settings.checkToneEnabled}
          onChange={(value) => updateSettings({ checkToneEnabled: value })}
          label="Herramienta de revisar el tono"
          description="Está desactivada por defecto."
        />
        <Link href="/tone" className="btn btn-ghost btn-sm">
          <Icon name="lista" size={16} />
          Abrir revisar el tono
        </Link>
      </Section>

      <Section title="Novedad (solo cosmética)">
        <p className="hint">
          Si se activa, solo cambia el color de acento. La estructura, la navegación y la posición de los
          controles no cambian nunca.
        </p>
        <Toggle
          checked={settings.novelty}
          onChange={(value) => updateSettings({ novelty: value })}
          label="Rotar el color de acento"
        />
        {settings.novelty ? (
          <OptionGroup<Settings["noveltySchedule"]>
            label="Frecuencia"
            value={settings.noveltySchedule}
            onChange={(value) => updateSettings({ noveltySchedule: value })}
            options={[
              { value: "week", label: "Cada semana" },
              { value: "month", label: "Cada mes" },
            ]}
          />
        ) : null}
      </Section>

      {settings.show.lowDemand || settings.settingsView === "all" ? (
      <Section title="Modo de baja demanda">
        <p className="hint">
          Reduce Ahora a una tarea y la opción de descansar. En Hoy se muestran solo los próximos 2 bloques. Los
          avisos se silencian salvo lo esencial.
        </p>
        <Toggle
          checked={settings.lowDemand}
          onChange={(value) => updateSettings({ lowDemand: value })}
          label="Activar modo de baja demanda"
          description="Se puede salir en cualquier momento."
        />
      </Section>
      ) : null}

      <Section title="Recordatorios">
        <RemindersSection />
      </Section>

      <Section title="Conexión de IA (clave propia)">
        <AiSection />
      </Section>

      <Section title="Biblioteca de plantillas">
        <p className="hint">
          Plantillas listas para usar en archivos JSON, con búsqueda, filtros y niveles de detalle.
        </p>
        <Link href="/library" className="btn btn-ghost btn-sm">
          <Icon name="lista" size={16} />
          Biblioteca de plantillas
        </Link>
        <Toggle
          checked={settings.resourcesEnabled}
          onChange={(value) => updateSettings({ resourcesEnabled: value })}
          label="Página de apoyo y recursos"
          description="Muestra un enlace desde el registro diario."
        />
      </Section>

      <Section title="Datos">
        <p className="hint">
          Los datos están en este navegador. Puedes exportarlos siempre, sin condiciones.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" block onClick={exportData}>
            <Icon name="bajar" size={18} />
            Exportar todos los datos (JSON)
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="sr-only"
            id="import-file"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              importData(text);
              if (fileRef.current) fileRef.current.value = "";
            }}
          />
          <Button variant="ghost" block onClick={() => fileRef.current?.click()}>
            <Icon name="captura" size={18} />
            Importar datos desde un archivo
          </Button>
          <Button variant="ghost" block onClick={resetDemo}>
            <Icon name="rutina" size={18} />
            Restaurar el día de ejemplo
          </Button>
          {confirmClear ? (
            <div className="card-soft space-y-2">
              <p className="text-[0.92rem] font-semibold text-ink">
                ¿Borrar todas las tareas, rutinas y registros de este dispositivo?
              </p>
              <Button
                variant="danger"
                block
                onClick={() => {
                  clearAll();
                  setConfirmClear(false);
                }}
              >
                Sí, borrar todo
              </Button>
              <Button variant="quiet" block onClick={() => setConfirmClear(false)}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button variant="danger" block onClick={() => setConfirmClear(true)}>
              <Icon name="basura" size={18} />
              Borrar todos los datos
            </Button>
          )}
        </div>
        <p className="hint">
          {data.tasks.length} tareas · {data.routines.length} rutinas · {data.captures.length} notas capturadas
        </p>
      </Section>

      <Section title="Accesibilidad">
        <ul className="space-y-1.5">
          <li className="hint">· Todos los botones tienen una altura mínima de 48 píxeles.</li>
          <li className="hint">· Se puede usar toda la app con el teclado. El foco siempre es visible.</li>
          <li className="hint">· Los iconos van siempre acompañados de texto.</li>
          <li className="hint">· No hay rojo de urgencia ni mensajes de culpa.</li>
          <li className="hint">· El contraste mínimo es AA en los cuatro temas.</li>
        </ul>
      </Section>

      <Card soft>
        <p className="text-[0.92rem] font-semibold text-ink">Herramientas</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {settings.show.focus ? (
            <Link href="/focus" className="btn btn-ghost btn-sm">
              <Icon name="reloj" size={16} />
              Temporizador
            </Link>
          ) : null}
          {settings.show.checkin ? (
            <Link href="/checkin" className="btn btn-ghost btn-sm">
              <Icon name="energia" size={16} />
              Registro de hoy
            </Link>
          ) : null}
          {settings.show.review ? (
            <Link href="/review" className="btn btn-ghost btn-sm">
              <Icon name="lista" size={16} />
              Revisión del día
            </Link>
          ) : null}
        </div>
        <p className="hint mt-2">Nowly · versión local 1. Ninguna función se elimina sin aviso.</p>
      </Card>
    </div>
  );
}

/** Cambia entre ver solo los ajustes del perfil o todos. */
function ProfileViewSwitch() {
  const { settings, updateSettings } = usePlanner();
  if (settings.preset === "custom") return null;
  const label = PROFILE_LABEL[profileOf(settings.preset)];
  const all = settings.settingsView === "all";
  return (
    <Card soft className="flex flex-col gap-2">
      <p className="text-[0.92rem] font-semibold text-ink">
        {all ? "Estás viendo todos los ajustes." : `Estás viendo los ajustes pensados para tu perfil (${label}).`}
      </p>
      <p className="hint">
        {all
          ? "Puedes volver a ver solo lo que suele hacer falta en tu perfil."
          : "Los demás siguen ahí; no se ha desactivado nada."}
      </p>
      <Button variant="ghost" size="sm" onClick={() => updateSettings({ settingsView: all ? "profile" : "all" })}>
        {all ? "Ver solo los de mi perfil" : "Ver todos los ajustes"}
      </Button>
    </Card>
  );
}
