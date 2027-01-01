// Edge Function "monopolio" 🎩
// La mesa del Monopolio: tira los dados, baraja, revisa cada jugada con las reglas y mueve a la compu. La llaman las dos
// apps (Nosotros y el Recreo) con la sesión de quien juega. Qué se le puede pedir: ver mesa.js.
//
// Las reglas son motor.js, una copia exacta de public/juegos/monopolio-motor.js (lo revisa
// familia/herramientas/paridad.mjs). Si cambian, copiar el archivo y publicar la función:
//   cp public/juegos/monopolio-motor.js supabase/functions/monopolio/motor.js
//   npx supabase functions deploy monopolio --project-ref lrsrmblmqvkpltajegqw --no-verify-jwt --use-api
// Se publica con --no-verify-jwt porque la revisión la hace la función misma: le pregunta a Supabase Auth quién llama.
// Quién puede sentarse con quién lo decide la base (supabase/monopolio.sql). SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY
// ya vienen inyectados por Supabase.
// Las notificaciones («¡Te toca!») usan las mismas claves VAPID de las demás funciones; sin ellas, no se manda ninguna.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";
import "./motor.js";
import { atender } from "./mesa.js";

// deno-lint-ignore no-explicit-any
const M = (globalThis as any).MonopolioMotor;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, "content-type": "application/json" } });
// Los dados: azar del bueno, no el de Math.random
const azar = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

// ---------- notificaciones ----------
// Llegan a Nosotros si la persona las tiene ahí (push_subs) y, si no, al Recreo (familia_push): una sola, aunque use las dos
type Aviso = { para: string; title: string; body: string };
type Mesa = { id: string; jugadores: string[] };
const conPush = (() => {
  const [a, b, c] = ["VAPID_SUBJECT", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"].map((k) => Deno.env.get(k));
  if (!a || !b || !c) return false;
  try { webpush.setVapidDetails(a, b, c); return true; } catch (e) { console.error("vapid", e); return false; }
})();
async function mandar(armar: (nombres: Record<string, string>) => Aviso[], mesa: Mesa) {
  if (!armar({}).length) return; // lo más común: todos están mirando
  const { data } = await admin.from("familia_miembros").select("usuario_id, nombre").in("usuario_id", mesa.jugadores);
  const nombres = Object.fromEntries((data ?? []).map((m) => [m.usuario_id, m.nombre]));
  await Promise.all(armar(nombres).map(async (a) => {
    for (const [tabla, url] of [["push_subs", "/?juego=monopolio#juegos"], ["familia_push", "/?juego=monopolio"]]) {
      const { data: subs } = await admin.from(tabla).select("endpoint, p256dh, auth").eq("usuario_id", a.para);
      const llegaron = await Promise.all((subs ?? []).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: a.title, body: a.body, tag: `monopolio-${mesa.id}`, url, vibrate: [200, 90, 200, 90, 380] }), { TTL: 6 * 3600, urgency: "high" });
          return true;
        } catch (e) {
          const codigo = (e as { statusCode?: number }).statusCode;
          if (codigo === 404 || codigo === 410) await admin.from(tabla).delete().eq("endpoint", s.endpoint); // ese teléfono se dio de baja
          else console.error("push", tabla, codigo, e);
          return false;
        }
      }));
      if (llegaron.some(Boolean)) return;
    }
  }));
}
function avisar(armar: (nombres: Record<string, string>) => Aviso[], mesa: Mesa) {
  if (!conPush) return;
  const p = mandar(armar, mesa).catch((e) => console.error("avisos", e));
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime?.waitUntil?.(p); // (sigue después de contestar: nadie espera por esto)
}

async function rpc(nombre: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(nombre, args);
  if (error) throw error;
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "metodo" }, 405);
  let datos: Record<string, unknown>;
  try { datos = await req.json(); } catch { return responder({ error: "datos" }, 400); }
  if (!datos || typeof datos !== "object") return responder({ error: "datos" }, 400);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return responder({ error: "sin_sesion" }, 401);
  try {
    return responder(await atender({ M, rpc, quien: user.id, datos, azar, ahora: Date.now(), avisar }));
  } catch (e) {
    console.error("monopolio", datos.accion, e);
    return responder({ error: "servidor" }, 500);
  }
});
