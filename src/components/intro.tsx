"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BRAND, LOCKUP_WIDTH, WORDMARK } from "@/lib/brand";
import type { IntroMode } from "@/lib/model";

/**
 * Animación de entrada: el sol sale de detrás de los pasos y bota como una
 * pelota; después el icono se hace pequeño y se va a la izquierda, y la
 * palabra «Nowly» sale a su lado hasta formar el logotipo completo.
 *
 * El modo se decide antes de pintar con INTRO_SCRIPT (en <head>), leyendo los
 * ajustes guardados: así no hay destellos y no se repite en la misma sesión.
 *   animated → animación completa (≈3 s, se salta con un toque)
 *   static   → solo el logotipo, quieto, un momento (sin movimiento)
 *   skip     → nada
 * Mientras tanto, la app ya está cargando debajo.
 */

import { INTRO_EVENT } from "@/lib/intro-script";

/** Vuelve a mostrar la animación (botón «Ver la animación» de Ajustes). */
export function replayIntro(mode: IntroMode) {
  window.dispatchEvent(new CustomEvent(INTRO_EVENT, { detail: mode }));
}

const TILE_CENTER = "256px 256px";
const START_SHIFT = LOCKUP_WIDTH / 2 - 256;
const START_SCALE = 1.7;
const RISE = "cubic-bezier(.2,.7,.35,1)";
const FALL = "cubic-bezier(.55,0,.85,.4)";
const BARS = [
  { x: 116, y: 288, width: 280, fill: BRAND.coral },
  { x: 144, y: 342, width: 224, fill: BRAND.sage },
  { x: 172, y: 396, width: 168, fill: BRAND.cream },
];

type Phase = "on" | "off";

export function Intro() {
  const [phase, setPhase] = useState<Phase>("on");
  const [run, setRun] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const tileMove = useRef<SVGGElement>(null);
  const tileIn = useRef<SVGGElement>(null);
  const sun = useRef<SVGCircleElement>(null);
  const word = useRef<SVGGElement>(null);
  const bars = useRef<Array<SVGRectElement | null>>([]);
  const finishing = useRef(false);

  const finish = useCallback((fast: boolean) => {
    if (finishing.current) return;
    finishing.current = true;
    const element = root.current;
    const done = () => {
      document.documentElement.setAttribute("data-intro", "done");
      setPhase("off");
    };
    if (!element || typeof element.animate !== "function") {
      done();
      return;
    }
    const fade = element.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: fast ? 180 : 320,
      easing: "ease-out",
      fill: "forwards",
    });
    fade.onfinish = done;
    fade.oncancel = done;
  }, []);

  // Repetir desde Ajustes.
  useEffect(() => {
    function onReplay(event: Event) {
      const wanted = (event as CustomEvent<IntroMode>).detail;
      document.documentElement.setAttribute("data-intro", wanted === "static" ? "static" : "animated");
      finishing.current = false;
      setPhase("on");
      setRun((value) => value + 1);
    }
    window.addEventListener(INTRO_EVENT, onReplay);
    return () => window.removeEventListener(INTRO_EVENT, onReplay);
  }, []);

  useEffect(() => {
    if (phase !== "on") return;
    const mode = document.documentElement.getAttribute("data-intro");
    if (mode !== "animated" && mode !== "static") {
      const timer = window.setTimeout(() => setPhase("off"), 0);
      return () => window.clearTimeout(timer);
    }
    if (mode === "static") {
      const timer = window.setTimeout(() => finish(false), 700);
      return () => window.clearTimeout(timer);
    }

    const parts = [tileMove.current, tileIn.current, sun.current, word.current, ...bars.current];
    if (parts.some((part) => !part || typeof part.animate !== "function")) {
      const timer = window.setTimeout(() => finish(true), 0);
      return () => window.clearTimeout(timer);
    }
    const animations: Animation[] = [];
    const play = (element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = element.animate(keyframes, { fill: "both", ...options });
      animations.push(animation);
      return animation;
    };

    // 1. Aparece el cuadrado, grande y en el centro.
    //    (Hasta el paso 4, el relleno «both» lo mantiene grande y centrado.)
    play(tileIn.current!, [
      { opacity: 0, transform: "scale(0.88)" },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" });

    // 2. Los tres pasos, en orden.
    bars.current.forEach((bar, index) => {
      play(bar!, [
        { opacity: 0, transform: "scaleX(0)" },
        { opacity: 1, transform: "scaleX(1.04)", offset: 0.7 },
        { opacity: 1, transform: "scaleX(1)" },
      ], { duration: 380, delay: 160 + index * 90, easing: "cubic-bezier(.2,.8,.2,1)" });
    });

    // 3. El sol sale de detrás de los pasos y bota como una pelota.
    play(sun.current!, [
      { offset: 0, transform: "translateY(440px) scale(1, 1)", easing: RISE },
      { offset: 0.42, transform: "translateY(-52px) scale(0.97, 1.04)", easing: FALL },
      { offset: 0.62, transform: "translateY(0px) scale(1.08, 0.9)", easing: RISE },
      { offset: 0.76, transform: "translateY(-18px) scale(0.98, 1.02)", easing: FALL },
      { offset: 0.87, transform: "translateY(0px) scale(1.04, 0.96)", easing: RISE },
      { offset: 0.94, transform: "translateY(-5px) scale(1, 1)", easing: "ease-in" },
      { offset: 1, transform: "translateY(0px) scale(1, 1)" },
    ], { duration: 1050, delay: 420 });

    // 4. El icono se hace pequeño y va a la izquierda…
    play(tileMove.current!, [
      { transform: `translate(${START_SHIFT}px, 0px) scale(${START_SCALE})` },
      { transform: "translate(0px, 0px) scale(1)" },
    ], { duration: 620, delay: 1560, easing: "cubic-bezier(.65,0,.35,1)" });

    // 5. …y la palabra sale de detrás, a su lado.
    const last = play(word.current!, [
      { opacity: 0, transform: "translateX(-140px)" },
      { opacity: 1, transform: "translateX(0px)" },
    ], { duration: 560, delay: 1680, easing: "cubic-bezier(.2,.7,.2,1)" });

    let hold = 0;
    last.onfinish = () => {
      hold = window.setTimeout(() => finish(false), 420);
    };
    return () => {
      window.clearTimeout(hold);
      last.onfinish = null;
      animations.forEach((animation) => animation.cancel());
    };
  }, [phase, run, finish]);

  if (phase === "off") return null;

  return (
    <div
      ref={root}
      className="nowly-intro"
      role="img"
      aria-label="Nowly"
      onClick={() => finish(true)}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: BRAND.cream,
        display: "grid",
        placeItems: "center",
        cursor: "pointer",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <svg
        viewBox={`0 0 ${LOCKUP_WIDTH} 512`}
        aria-hidden="true"
        style={{ width: "min(76vw, 360px)", height: "auto", overflow: "visible" }}
      >
        <defs>
          <clipPath id="nowly-intro-tile">
            <rect width="512" height="512" rx="112" />
          </clipPath>
        </defs>
        {/* La palabra va debajo del icono: sale de detrás de él. */}
        <g ref={word} className="ni-word">
          <path
            transform={`translate(${WORDMARK.x} ${WORDMARK.baseline}) scale(${WORDMARK.scale})`}
            d={WORDMARK.d}
            fill={BRAND.ink}
          />
        </g>
        <g ref={tileMove} className="ni-move" style={{ transformOrigin: TILE_CENTER }}>
          <g ref={tileIn} className="ni-tile" style={{ transformOrigin: TILE_CENTER }}>
            <rect width="512" height="512" rx="112" fill={BRAND.ink} />
            <g clipPath="url(#nowly-intro-tile)">
              <circle
                ref={sun}
                cx="256"
                cy="172"
                r="94"
                fill={BRAND.sand}
                style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
              />
            </g>
            {BARS.map((bar, index) => (
              <rect
                key={bar.x}
                ref={(element) => {
                  bars.current[index] = element;
                }}
                className="ni-bar"
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height="36"
                rx="18"
                fill={bar.fill}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
}
