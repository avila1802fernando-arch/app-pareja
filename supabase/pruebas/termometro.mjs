// Prueba el termómetro de la relación (termometro.sql) en un Postgres local (PGlite, sin tocar la base real):
// el puntaje, que cada uno responde solo lo suyo, que lo del otro se ve recién después de responder una vez,
// que nadie de afuera lo vea y que no salga ningún aviso.
//   npm install && node termometro.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const ID = { fer: "f1", mar: "a2", eli: "e3" };
const uid = (k) => `00000000-0000-0000-0000-0000000000${ID[k]}`;
let fallas = 0;
const ok = (cond, txt) => { console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };

async function como(quien, sql, params = []) {
  await db.exec("reset role");
  if (quien === "funcion") await db.exec("set role service_role");
  else if (quien === "anon") await db.exec("set role anon");
  else { await db.exec("set role authenticated"); await db.query("select set_config('test.uid', $1, false)", [uid(quien)]); }
  try { return await db.query(sql, params); }
  finally { await db.exec("reset role"); await db.query("select set_config('test.uid', '', false)"); }
}
async function falla(quien, sql, params) {
  try { await como(quien, sql, params); return false; } catch (e) { return e.message; }
}
const uno = async (quien, sql, params) => (await como(quien, sql, params)).rows[0];
const filas = async (quien) => (await como(quien, "select usuario_id from public.termometro order by id")).rows.map((r) => r.usuario_id);
const eventos = async () => (await db.query("select count(*)::int n from public.eventos")).rows[0].n;

await db.exec(leer("./stub-schema.sql"));
await db.exec(leer("../schema.sql"));
for (const [k, usuario, nombre] of [["fer", "fernando", "Fernando"], ["mar", "martina", "Martina"], ["eli", "eli", "Eli"]]) {
  await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [uid(k), `${usuario}@nosotros.invalid`]);
  await db.query("insert into public.perfiles (id, nombre) values ($1, $2)", [uid(k), nombre]);
}
await como("fer", "select public.entrar_pareja()");
await como("mar", "select public.entrar_pareja()");
const SQL = leer("../termometro.sql");
await db.exec(SQL);
await db.exec(SQL);
ok(true, "termometro.sql corre dos veces seguidas sin error");
const eventosAntes = await eventos();

// ---- responder ----
const f1 = await uno("fer", "select * from public.termometro_responder(array[4,4,3,4])");
ok(f1.puntaje === 15 && f1.usuario_id === uid("fer"), "Fernando responde: 4 + 4 + 3 + 4 = 15");
const f2 = await uno("fer", "select * from public.termometro_responder(array[5,4,3,4])");
ok(f2.id === f1.id && f2.puntaje === 16, "si corrige el mismo día, se reemplaza (no se duplica)");
ok((await uno("fer", "select * from public.termometro_responder(array[7,0,0,0])")).id === null, "la primera pregunta va de 0 a 6");
ok((await uno("fer", "select * from public.termometro_responder(array[6,6,0,0])")).id === null, "las otras, de 0 a 5");
ok((await uno("fer", "select * from public.termometro_responder(array[1,2])")).id === null, "con respuestas de menos no se guarda");
ok((await uno("eli", "select * from public.termometro_responder(array[3,3,3,3])")).id === null, "alguien sin pareja no puede responder");
ok(!!(await falla("fer", "insert into public.termometro (pareja_id, usuario_id, respuestas, puntaje) select id, $1, '{0,0,0,0}', 0 from public.parejas", [uid("mar")])),
  "nadie escribe directo (ni responde por el otro)");

// ---- quién ve qué ----
ok(JSON.stringify(await filas("mar")) === "[]", "Martina todavía no ve lo de Fernando: primero responde ella (para no influirse)");
ok(JSON.stringify(await filas("fer")) === JSON.stringify([uid("fer")]), "Fernando ve lo suyo");
await como("mar", "select public.termometro_responder(array[3,3,3,3])");
ok((await filas("mar")).length === 2, "cuando Martina responde, ve los dos");
ok((await filas("fer")).length === 2, "y Fernando también ve lo de Martina");
ok((await filas("eli")).length === 0, "alguien de afuera no ve nada");
ok(!!(await falla("anon", "select count(*) from public.termometro")), "sin sesión ni se puede consultar");
ok((await como("funcion", "select count(*)::int n from public.termometro")).rows[0].n === 2, "Claude (la función) lee los dos");

// ---- dos semanas después ----
await db.query("update public.termometro set creado_en = now() - interval '15 days'");
ok((await uno("fer", "select * from public.termometro_responder(array[5,5,4,5])")).puntaje === 19, "dos semanas después queda una respuesta nueva");
ok((await filas("fer")).length === 3, "y se ve el avance");

ok(await eventos() === eventosAntes, "no sale ningún aviso (no escribe en `eventos`)");

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
