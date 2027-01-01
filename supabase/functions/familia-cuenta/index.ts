// Edge Function "familia-cuenta" — las cuentas del Recreo
// (La función `cuenta` de Nosotros no se toca: esta es aparte.)
//
// Desde el 2026-12-31 cualquier persona con el link se puede crear una cuenta (antes había una lista). Igual que
// `cuenta`: usuario y contraseña, sin correo. Supabase Auth necesita un email, así que se usa uno interno
// usuario@familia.invalid. OJO: NUNCA @nosotros.invalid, que es el de la pareja: con ese dominio entrar_pareja()
// le armaría una "pareja" nueva a quien entre a Nosotros y le llegarían los mesiversarios. Una cuenta
// @familia.invalid no puede leer nada de Nosotros (lo prueba supabase/pruebas/familia.mjs).
//   POST { accion: "estado", usuario }        → { existe }   (¿ese usuario ya está ocupado?)
//   POST { accion: "crear", usuario, clave }  → { ok: true }
//
// Se publica con --no-verify-jwt porque la llama alguien que todavía no tiene sesión.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya vienen inyectados por Supabase. Lo demás es opcional:
// MAX_CUENTAS (por defecto 300): tope de cuentas del Recreo.
// CUENTAS_POR_HORA (por defecto 30): cuántas nuevas se aceptan en una hora, para que un robot no lo llene.
// RECREO_CERRADO=1: deja de aceptar gente nueva, salvo los de FAMILIA_PERMITIDOS ("eli,maritza,max").

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const DOMINIO = "familia.invalid"; // el mismo que en familia/app.js
const USUARIO = /^[a-z0-9._-]{3,24}$/;
const numero = (nombre: string, porDefecto: number) => Number(Deno.env.get(nombre)) || porDefecto;
const MAX_CUENTAS = numero("MAX_CUENTAS", 300);
const POR_HORA = numero("CUENTAS_POR_HORA", 30);
const CERRADO = Deno.env.get("RECREO_CERRADO") === "1";
const PERMITIDOS = (Deno.env.get("FAMILIA_PERMITIDOS") ?? "").split(",").map((u) => u.trim().toLowerCase());
// Entran con su cuenta de Nosotros (YA_TIENEN_CUENTA en familia/config.js): nadie más puede llamarse así
const OCUPADOS = ["fernando", "martina"];
const OCUPADO = "Ese usuario ya está ocupado. Si es tuyo, entra con tu contraseña; si no, prueba con otro.";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, "content-type": "application/json" } });

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Las cuentas que ya existen en el Recreo (con una página alcanza: MAX_CUENTAS es mucho menos que 1000)
async function cuentasDelRecreo(): Promise<{ correo: string; creada: number }[]> {
  const { data, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.map((u) => ({ correo: u.email ?? "", creada: Date.parse(u.created_at) || 0 }))
    .filter((u) => u.correo.endsWith(`@${DOMINIO}`));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ error: "Método no permitido." }, 405);

  let datos: { accion?: unknown; usuario?: unknown; clave?: unknown };
  try { datos = await req.json(); } catch { return responder({ error: "Datos no válidos." }, 400); }
  const usuario = String(datos.usuario ?? "").trim().toLowerCase();
  if (!USUARIO.test(usuario)) {
    return responder({ error: "El usuario lleva entre 3 y 24 letras o números, sin espacios ni tildes." }, 400);
  }
  if (CERRADO && !PERMITIDOS.includes(usuario)) {
    return responder({ error: "Por ahora el Recreo no recibe cuentas nuevas." }, 403);
  }

  let cuentas: { correo: string; creada: number }[];
  try { cuentas = await cuentasDelRecreo(); }
  catch { return responder({ error: "No se pudo revisar las cuentas. Intenta de nuevo." }, 500); }
  const existe = OCUPADOS.includes(usuario) || cuentas.some((c) => c.correo === `${usuario}@${DOMINIO}`);

  if (datos.accion === "estado") return responder({ existe });
  if (datos.accion !== "crear") return responder({ error: "Acción no válida." }, 400);

  const clave = String(datos.clave ?? "");
  if (clave.length < 8 || clave.length > 72) {
    return responder({ error: "La contraseña debe tener entre 8 y 72 letras o números." }, 400);
  }
  if (existe) return responder({ error: OCUPADO }, 409);
  if (cuentas.length >= MAX_CUENTAS) return responder({ error: "El Recreo ya está lleno: no caben más cuentas." }, 403);
  if (cuentas.filter((c) => c.creada > Date.now() - 3600_000).length >= POR_HORA) {
    return responder({ error: "Se están creando muchas cuentas a la vez. Prueba de nuevo en un rato." }, 429);
  }

  const { error } = await sb.auth.admin.createUser({
    email: `${usuario}@${DOMINIO}`,
    password: clave,
    email_confirm: true,
    user_metadata: { usuario, recreo: true },
  });
  if (error) {
    const yaExiste = /already|registered|exists/i.test(error.message);
    return responder(
      { error: yaExiste ? OCUPADO : "No se pudo crear la cuenta: " + error.message },
      yaExiste ? 409 : 400,
    );
  }
  return responder({ ok: true });
});
