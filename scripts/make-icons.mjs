// Genera todos los iconos PNG a partir de los SVG de public/.
// Uso: npm run icons   (solo hace falta si cambia el diseño del icono)
import sharp from "sharp";
import opentype from "opentype.js";
import { readFileSync } from "node:fs";
import { mkdirSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const pub = (f) => path.join(ROOT, "public", f);
const res = (d, f) => path.join(ROOT, "android/app/src/main/res", d, f);

// Colores del logotipo (branding/README.md).
const INK = "#24414d";
const CREAM = "#f6f1e7";
const SAND = "#f4d5a8";
const CORAL = "#ee8a6e";
const SAGE = "#a7c29e";

// El logotipo de Nowly: un sol tranquilo (el «ahora») sobre tres pasos en orden.
// `scale` encoge el dibujo para la zona segura de los iconos adaptables de Android.
export function markSvg({ size = 512, scale = 1, background = null, radius = 0 }) {
  const k = (size / 512) * scale;
  const off = (size - 512 * k) / 2;
  const x = (v) => (off + v * k).toFixed(2);
  const d = (v) => (v * k).toFixed(2);
  const bar = (left, top, width, color) =>
    `<rect x="${x(left)}" y="${x(top)}" width="${d(width)}" height="${d(36)}" rx="${d(18)}" fill="${color}"/>`;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>`
    : "";
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  ${bg}
  <circle cx="${x(256)}" cy="${x(172)}" r="${d(94)}" fill="${SAND}"/>
  ${bar(116, 288, 280, CORAL)}
  ${bar(144, 342, 224, SAGE)}
  ${bar(172, 396, 168, CREAM)}
</svg>`);
}

// ---------- Palabra «Nowly» en vector ----------
// Nunito ExtraBold convertida a trazos: así no hace falta cargar la fuente en la app
// y el logotipo es idéntico en todas partes. Tamaño 100: altura de mayúscula ≈ 71.
function wordmarkPath() {
  const buf = readFileSync(path.join(ROOT, "node_modules/@fontsource/nunito/files/nunito-latin-800-normal.woff"));
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const n = (v) => {
    const r = Math.round(v * 100) / 100;
    return Object.is(r, -0) ? "0" : String(r);
  };
  const size = 100;
  const unit = size / font.unitsPerEm;
  let x = 0;
  let prev = null;
  let d = "";
  // Letra a letra: opentype.js no admite todas las sustituciones de Nunito, y
  // toPathData redondea mal algunos valores, así que se serializa a mano.
  for (const ch of "Nowly") {
    const glyph = font.charToGlyph(ch);
    if (prev) x += (font.getKerningValue(prev, glyph) || 0) * unit;
    for (const c of glyph.getPath(x, 0, size).commands) {
      if (c.type === "M" || c.type === "L") d += `${c.type}${n(c.x)} ${n(c.y)}`;
      else if (c.type === "Q") d += `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`;
      else if (c.type === "C") d += `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`;
      else if (c.type === "Z") d += "Z";
    }
    x += glyph.advanceWidth * unit;
    prev = glyph;
  }
  return { d, width: Math.round(x * 100) / 100 };
}

// Composición horizontal (icono + palabra) en unidades del icono (512).
export const LOCKUP = { wordScale: 3.6, gap: 82, baseline: 375 };

async function png(svg, size, file) {
  mkdirSync(path.dirname(file), { recursive: true });
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(file);
}

// ---------- Web / PWA ----------
await png(markSvg({ background: INK, radius: 112 }), 192, pub("icon-192.png"));
await png(markSvg({ background: INK, radius: 112 }), 512, pub("icon-512.png"));
// Maskable: fondo a sangre y dibujo dentro del 80 % central.
await png(markSvg({ background: INK, scale: 0.8 }), 192, pub("icon-maskable-192.png"));
await png(markSvg({ background: INK, scale: 0.8 }), 512, pub("icon-maskable-512.png"));

// ---------- Android ----------
if (existsSync(path.join(ROOT, "android/app/src/main/res"))) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(densities)) {
    const legacy = Math.round(48 * k);
    const adaptive = Math.round(108 * k);
    await png(markSvg({ background: INK, radius: 112 }), legacy, res(`mipmap-${d}`, "ic_launcher.png"));
    await png(markSvg({ background: INK, radius: 256, scale: 0.9 }), legacy, res(`mipmap-${d}`, "ic_launcher_round.png"));
    // Primer plano del icono adaptable: transparente, dibujo en la zona segura (66/108).
    await png(markSvg({ scale: 0.8 }), adaptive, res(`mipmap-${d}`, "ic_launcher_foreground.png"));
  }

  // Pantalla de arranque: solo el fondo crema. La animación del logotipo la
  // hace la propia app (src/components/intro.tsx) en cuanto carga.
  const resDir = path.join(ROOT, "android/app/src/main/res");
  for (const dir of readdirSync(resDir).filter((d) => d.startsWith("drawable"))) {
    const file = path.join(resDir, dir, "splash.png");
    if (!existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const out = await sharp({ create: { width, height, channels: 3, background: CREAM } }).png().toBuffer();
    await sharp(out).toFile(file);
  }
}

// ---------- SVG de la web y del logotipo ----------
writeFileSync(pub("icon.svg"), markSvg({ background: INK, radius: 112 }));
writeFileSync(pub("icon-maskable.svg"), markSvg({ background: INK, scale: 0.8 }));
mkdirSync(path.join(ROOT, "branding"), { recursive: true });
writeFileSync(path.join(ROOT, "branding", "nowly-icon.svg"), markSvg({ background: INK, radius: 112 }));
writeFileSync(path.join(ROOT, "branding", "nowly-mark.svg"), markSvg({}));

const word = wordmarkPath();
const wordWidth = Math.round(word.width * LOCKUP.wordScale);
const lockupWidth = 512 + LOCKUP.gap + wordWidth;
const wordTransform = `translate(${512 + LOCKUP.gap} ${LOCKUP.baseline}) scale(${LOCKUP.wordScale})`;
writeFileSync(
  path.join(ROOT, "branding", "nowly-wordmark.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -78 ${word.width} 104" width="${Math.round(word.width * 4)}" height="416">\n  <path d="${word.d}" fill="${INK}"/>\n</svg>\n`,
);
const iconInner = markSvg({ background: INK, radius: 112 }).toString().replace(/^<svg[^>]*>|<\/svg>$/g, "").trim();
writeFileSync(
  path.join(ROOT, "branding", "nowly-logo.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lockupWidth} 512" width="${lockupWidth}" height="512">\n  ${iconInner}\n  <path transform="${wordTransform}" d="${word.d}" fill="${INK}"/>\n</svg>\n`,
);
// Datos para la animación de entrada (se importan desde la app).
writeFileSync(
  path.join(ROOT, "src", "lib", "brand.ts"),
  `// Archivo generado por scripts/make-icons.mjs (npm run icons). No editar a mano.\n` +
    `export const BRAND = ${JSON.stringify({ ink: INK, cream: CREAM, sand: SAND, coral: CORAL, sage: SAGE })} as const;\n` +
    `export const WORDMARK = ${JSON.stringify({ d: word.d, width: word.width, scale: LOCKUP.wordScale, x: 512 + LOCKUP.gap, baseline: LOCKUP.baseline })} as const;\n` +
    `export const LOCKUP_WIDTH = ${lockupWidth};\n`,
);

console.log("Iconos generados.");
