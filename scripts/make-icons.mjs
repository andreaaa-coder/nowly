// Genera todos los iconos PNG a partir de los SVG de public/.
// Uso: npm run icons   (solo hace falta si cambia el diseño del icono)
import sharp from "sharp";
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

  // Pantalla de arranque: fondo crema con el icono en el centro, mismas medidas
  // que las imágenes de la plantilla de Capacitor.
  const resDir = path.join(ROOT, "android/app/src/main/res");
  for (const dir of readdirSync(resDir).filter((d) => d.startsWith("drawable"))) {
    const file = path.join(resDir, dir, "splash.png");
    if (!existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const iconSize = Math.round(Math.min(width, height) * 0.28);
    const icon = await sharp(markSvg({ background: INK, radius: 112 }), { density: 384 })
      .resize(iconSize, iconSize)
      .png()
      .toBuffer();
    const out = await sharp({ create: { width, height, channels: 4, background: CREAM } })
      .composite([{ input: icon, gravity: "center" }])
      .png()
      .toBuffer();
    await sharp(out).toFile(file);
  }
}

// ---------- SVG de la web y del logotipo ----------
writeFileSync(pub("icon.svg"), markSvg({ background: INK, radius: 112 }));
writeFileSync(pub("icon-maskable.svg"), markSvg({ background: INK, scale: 0.8 }));
mkdirSync(path.join(ROOT, "branding"), { recursive: true });
writeFileSync(path.join(ROOT, "branding", "nowly-icon.svg"), markSvg({ background: INK, radius: 112 }));
writeFileSync(path.join(ROOT, "branding", "nowly-mark.svg"), markSvg({}));

console.log("Iconos generados.");
