// Genera todos los iconos PNG a partir de los SVG de public/.
// Uso: npm run icons   (solo hace falta si cambia el diseño del icono)
import sharp from "sharp";
import { mkdirSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const pub = (f) => path.join(ROOT, "public", f);
const res = (d, f) => path.join(ROOT, "android/app/src/main/res", d, f);

const GREEN = "#3a5741";
const CREAM = "#f6f3ec";

// Dos anillos entrelazados: el logotipo de Nowly. `scale` permite encogerlo
// para la zona segura de los iconos adaptables de Android.
function rings({ size = 512, scale = 1, background = null, radius = 0 }) {
  const c = size / 2;
  const s = (size / 512) * scale;
  const r = 100 * s;
  const w = 30 * s;
  const off = 37 * s;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>`
    : "";
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  ${bg}
  <circle cx="${c - off}" cy="${c - off}" r="${r}" fill="none" stroke="${CREAM}" stroke-width="${w}"/>
  <circle cx="${c + off}" cy="${c + off}" r="${r}" fill="none" stroke="#d9e6d9" stroke-width="${w}" opacity="0.85"/>
</svg>`);
}

async function png(svg, size, file) {
  mkdirSync(path.dirname(file), { recursive: true });
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(file);
}

// ---------- Web / PWA ----------
await png(rings({ background: GREEN, radius: 112 }), 192, pub("icon-192.png"));
await png(rings({ background: GREEN, radius: 112 }), 512, pub("icon-512.png"));
// Maskable: fondo a sangre y dibujo dentro del 80 % central.
await png(rings({ background: GREEN, scale: 0.8 }), 192, pub("icon-maskable-192.png"));
await png(rings({ background: GREEN, scale: 0.8 }), 512, pub("icon-maskable-512.png"));

// ---------- Android ----------
if (existsSync(path.join(ROOT, "android/app/src/main/res"))) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(densities)) {
    const legacy = Math.round(48 * k);
    const adaptive = Math.round(108 * k);
    await png(rings({ background: GREEN, radius: 112 }), legacy, res(`mipmap-${d}`, "ic_launcher.png"));
    await png(rings({ background: GREEN, radius: 256 }), legacy, res(`mipmap-${d}`, "ic_launcher_round.png"));
    // Primer plano del icono adaptable: transparente, dibujo en la zona segura (66/108).
    await png(rings({ scale: 0.6 }), adaptive, res(`mipmap-${d}`, "ic_launcher_foreground.png"));
  }

  // Pantalla de arranque: fondo crema con el icono en el centro, mismas medidas
  // que las imágenes de la plantilla de Capacitor.
  const resDir = path.join(ROOT, "android/app/src/main/res");
  for (const dir of readdirSync(resDir).filter((d) => d.startsWith("drawable"))) {
    const file = path.join(resDir, dir, "splash.png");
    if (!existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const iconSize = Math.round(Math.min(width, height) * 0.28);
    const icon = await sharp(rings({ background: GREEN, radius: 112 }), { density: 384 })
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

console.log("Iconos generados.");
