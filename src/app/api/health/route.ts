// Comprobación simple de que el servidor web responde.
// La app no tiene base de datos: todos los datos viven en el dispositivo.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true, app: "nowly", storage: "local" });
}
