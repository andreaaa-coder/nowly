// Guardar un archivo de texto (copias de seguridad, plantillas).
// - En la web: descarga normal con <a download>.
// - En el APK: el WebView de Android ignora las descargas de blobs, así que se
//   escribe el archivo en la caché de la app y se abre el menú "Compartir" del
//   sistema (Google Drive, Archivos, WhatsApp, correo…).

import { isNativePlatform } from "@/lib/reminders";

export type SaveResult = "downloaded" | "shared" | "cancelled" | "failed";

// Los plugins se devuelven dentro de un objeto: si se devolvieran directamente
// desde una función async, la promesa preguntaría por `.then` al proxy de
// Capacitor y fallaría.
async function loadNative() {
  const [fs, share] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
  return { Filesystem: fs.Filesystem, Directory: fs.Directory, Encoding: fs.Encoding, Share: share.Share };
}

function downloadInBrowser(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveTextFile(
  filename: string,
  text: string,
  options: { mime?: string; shareTitle?: string } = {},
): Promise<SaveResult> {
  const mime = options.mime ?? "application/json";
  if (!isNativePlatform()) {
    try {
      downloadInBrowser(filename, text, mime);
      return "downloaded";
    } catch {
      return "failed";
    }
  }
  try {
    const { Filesystem, Directory, Encoding, Share } = await loadNative();
    const written = await Filesystem.writeFile({
      path: filename,
      data: text,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: options.shareTitle ?? filename, files: [written.uri], dialogTitle: options.shareTitle });
      return "shared";
    } catch (error) {
      // Cerrar el menú de compartir sin elegir nada no es un error.
      const message = error instanceof Error ? error.message : String(error);
      return /cancel/i.test(message) ? "cancelled" : "failed";
    }
  } catch {
    return "failed";
  }
}
