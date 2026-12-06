// Exporta la web como archivos estáticos para meterlos en el APK.
// CAPACITOR_BUILD=1 activa `output: "export"` en next.config.ts y deja fuera
// las rutas de servidor (/api/*). El resultado queda en dist/ (webDir de Capacitor).
import { execSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";

rmSync("out", { recursive: true, force: true });
rmSync("dist", { recursive: true, force: true });

execSync("npx next build", {
  stdio: "inherit",
  env: { ...process.env, CAPACITOR_BUILD: "1", NEXT_TELEMETRY_DISABLED: "1" },
});

if (!existsSync("out/index.html")) {
  console.error("No se ha generado out/index.html: la exportación estática ha fallado.");
  process.exit(1);
}
cpSync("out", "dist", { recursive: true });
rmSync("out", { recursive: true, force: true });
console.log("Web exportada en dist/");
