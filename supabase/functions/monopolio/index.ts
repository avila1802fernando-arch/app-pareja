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

import { createClient } from "npm:@supabase/supabase-js@2.45.4";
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
    return responder(await atender({ M, rpc, quien: user.id, datos, azar, ahora: Date.now() }));
  } catch (e) {
    console.error("monopolio", datos.accion, e);
    return responder({ error: "servidor" }, 500);
  }
});
