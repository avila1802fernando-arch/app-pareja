// Prueba familia.sql en un Postgres local (PGlite, sin Docker y sin tocar la base real): permisos, ranking y
// que se pueda repetir. stub.sql imita lo justo de Supabase y de Nosotros.
//   npm install && node familia.mjs            (lee ../familia.sql)
//   node familia.mjs ruta/a/otro.sql           (otra copia del SQL)
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const SQL = process.argv[2] ? readFileSync(process.argv[2], "utf8") : leer("../familia.sql");
const ID = { fer: "f1", mar: "a2", eli: "e1", mam: "b2", suelta: "c3", intruso: "d4", sinconf: "e5", max: "f6" };
const uid = (k) => `00000000-0000-0000-0000-0000000000${ID[k]}`;
let fallas = 0;
const ok = (cond, txt) => { console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };

async function como(quien, sql, params = []) {
  await db.exec("reset role");
  if (quien === "anon") { await db.exec("set role anon"); await db.query("select set_config('test.uid', '', false)"); }
  else { await db.exec("set role authenticated"); await db.query("select set_config('test.uid', $1, false)", [uid(quien)]); }
  try { return await db.query(sql, params); } finally { await db.exec("reset role"); }
}
async function falla(quien, sql, params) {
  try { await como(quien, sql, params); return false; } catch (e) { return e.message; }
}

await db.exec(leer("./stub.sql"));
await db.exec(SQL);
await db.exec(SQL); // se puede repetir sin errores ni duplicados
ok(true, "familia.sql corre dos veces seguidas sin error");

const sembrados = (await db.query("select nombre, avatar, color from public.familia_miembros order by nombre")).rows;
ok(sembrados.length === 2, `al principio solo están Fernando y Martina (${sembrados.map((r) => r.nombre).join(", ")})`);
const ocultos = async () => (await db.query("select nombre from public.familia_miembros where oculto")).rows.map((r) => r.nombre).join();
ok(await ocultos() === "", "nadie queda oculto");
await db.query("update public.familia_miembros set oculto = true where nombre = 'Martina'"); // como estaba la base real hasta el 2026-12-31
await db.exec(SQL);
ok(await ocultos() === "", "Martina estaba oculta: al correr familia.sql otra vez, vuelve a aparecer");
// lo que sigue prueba que esconder a alguien sigue funcionando; al final, Martina vuelve a salir
await db.query("update public.familia_miembros set oculto = true where nombre = 'Martina'");
ok(sembrados.some((r) => r.nombre === "Fernando" && r.avatar === "🦊"), "Fernando sale con su usuario, no con el apodo 'Tu amorcito'");

// Maritza todavía no entró: no ve nada
ok((await como("mam", "select * from public.familia_miembros")).rows.length === 0, "antes de entrar, Maritza no ve a nadie");
ok((await como("mam", "select * from public.ranking_familia(now() - interval '1 day')")).rows.length === 0, "antes de entrar, Maritza no ve el ranking");

// Entrar
const eli = (await como("eli", "select * from public.entrar_familia()")).rows[0];
ok(eli && eli.nombre === "Eli", `Eli entra y queda como "${eli && eli.nombre}"`);
ok(eli && +eli.creado_en === +eli.actualizado_en, "Eli todavía no elige personaje (creado_en = actualizado_en)");
const otraVez = (await como("eli", "select * from public.entrar_familia()")).rows[0];
ok(otraVez.usuario_id === eli.usuario_id, "entrar dos veces devuelve la misma fila");
const mam = (await como("mam", "select * from public.entrar_familia()")).rows[0];
ok(mam && mam.nombre === "Maritza", `Maritza entra y queda como "${mam && mam.nombre}"`);
const max = (await como("max", "select * from public.entrar_familia()")).rows[0];
ok(max && max.nombre === "Max" && +max.creado_en === +max.actualizado_en, `Max entra, queda como "${max && max.nombre}" y elige su personaje`);
const fer = (await como("fer", "select * from public.entrar_familia()")).rows[0];
ok(fer && fer.avatar === "🦊", "Fernando entra con su cuenta de Nosotros y conserva su personaje");

const nadie = async (k) => { const r = (await como(k, "select * from public.entrar_familia()")).rows[0]; return !r || r.usuario_id == null; };
ok(await nadie("suelta"), "una cuenta @nosotros.invalid sin pareja completa NO entra");
ok(await nadie("intruso"), "una cuenta de otro dominio NO entra");
ok(await nadie("sinconf"), "una cuenta sin confirmar NO entra");
ok(!!(await falla("anon", "select * from public.entrar_familia()")), "sin sesión no se puede llamar entrar_familia");

// Ver y jugar
ok((await como("eli", "select * from public.familia_miembros")).rows.length === 4, "Eli ve a 4 del Recreo (no a Martina)");
ok((await como("mar", "select * from public.entrar_familia()")).rows.every((f) => f.usuario_id == null), "Martina NO puede entrar al Recreo");
ok((await como("mar", "select * from public.ranking_familia(now())")).rows.length === 0, "Martina no ve el ranking");
await db.query("insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'memoria', 7777)", [uid("mar")]);
ok(!(await como("eli", "select * from public.familia_partidas")).rows.some((f) => f.usuario_id === uid("mar")), "Eli no ve partidas de Martina (tampoco en tiempo real)");
await como("eli", "insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'lluvia', 1800)", [uid("eli")]);
ok(true, "Eli guarda su partida");
ok(!!(await falla("eli", "insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'lluvia', 9999)", [uid("mam")])),
  "Eli NO puede guardar una partida a nombre de Maritza");
ok(!!(await falla("eli", "insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'corazones', 10)", [uid("eli")])),
  "el juego 'corazones' no existe en el Recreo (se llama 'lluvia')");
ok(!!(await falla("suelta", "insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'lluvia', 10)", [uid("suelta")])),
  "quien no es del Recreo no puede guardar partidas");
await como("eli", "update public.familia_partidas set puntos = 99999");
await como("eli", "delete from public.familia_partidas");
const eliPts = (await db.query("select puntos from public.familia_partidas where usuario_id = $1", [uid("eli")])).rows;
ok(eliPts.length === 1 && eliPts[0].puntos === 1800, "las partidas no se pueden editar ni borrar");

// Nada de Nosotros
ok((await como("eli", "select * from public.partidas")).rows.length === 0, "Eli NO lee la tabla partidas de Nosotros");
ok((await como("eli", "select * from public.perfiles")).rows.length === 0, "Eli NO lee perfiles de Nosotros");
ok((await como("eli", "select * from public.parejas")).rows.length === 0, "Eli NO lee parejas");
ok(!!(await falla("eli", "select * from public.familia_todas()")), "familia_todas() no se puede llamar desde la app");

// Ranking
const rk = (await como("eli", "select * from public.ranking_familia(now() - interval '12 hours')")).rows;
const de = (k, j) => rk.find((r) => r.usuario_id === uid(k) && r.juego === j);
ok(de("fer", "lluvia") && de("fer", "lluvia").mejor === 2100 && de("fer", "lluvia").partidas === 2, "Fernando: corazones de Nosotros cuenta como lluvia (mejor 2100, 2 partidas)");
ok(de("fer", "lluvia").mejor_hoy === 1500, "su mejor de hoy es 1500 (la de hace 1 hora)");
ok(!rk.some((r) => r.usuario_id === uid("mar")), "los récords de Martina NO salen en el ranking");
ok(de("eli", "lluvia").mejor === 1800, "Eli: 1800 en lluvia");
ok(!rk.some((r) => r.juego === "otro_juego" || r.juego === "corazones"), "solo los 4 juegos, con los nombres del Recreo");
ok(!rk.some((r) => r.usuario_id === uid("suelta")), "la cuenta suelta (5000 pts) no aparece");
ok(!("detalle" in (rk[0] || {})), "el ranking no trae el detalle de las partidas");
ok((await como("suelta", "select * from public.ranking_familia(now())")).rows.length === 0, "quien no es del Recreo no ve el ranking");
ok(!!(await falla("anon", "select * from public.ranking_familia(now())")), "sin sesión no hay ranking");

const act = (await como("mam", "select * from public.actividad_familia(3)")).rows;
ok(act.length === 3 && +new Date(act[0].creado_en) >= +new Date(act[1].creado_en), "actividad: las 3 más nuevas, de la más reciente a la más vieja");
ok(!(await como("mam", "select * from public.actividad_familia(50)")).rows.some((r) => r.usuario_id === uid("mar")), "actividad sin Martina");
ok(!act.some((r) => r.usuario_id === uid("suelta")), "actividad sin la cuenta suelta");

// Editar
const ed = (await como("eli", "select * from public.editar_familia('  Eli  ', '🦋', 'uva')")).rows[0];
ok(ed.nombre === "Eli" && ed.avatar === "🦋" && ed.color === "uva" && +ed.actualizado_en > +ed.creado_en, "Eli elige 🦋 y uva (y ya no se le vuelve a pedir)");
ok(!!(await falla("eli", "select * from public.editar_familia(null, null, 'rosado')")), "un color fuera de la lista se rechaza");
const ed2 = (await como("eli", "select * from public.editar_familia(null, null, null)")).rows[0];
ok(ed2.avatar === "🦋" && ed2.nombre === "Eli", "editar con todo null no cambia nada");
await como("eli", "update public.familia_miembros set nombre = 'Hackeado' where usuario_id = $1", [uid("mam")]);
ok((await db.query("select nombre from public.familia_miembros where usuario_id = $1", [uid("mam")])).rows[0].nombre === "Maritza",
  "Eli no puede cambiarle el nombre a Maritza");

// Gente nueva: desde el 2026-12-31 cualquiera con el link se crea su cuenta (@familia.invalid)
{
  const nueva = (k, correo) => { ID[k] = k; return db.query("insert into auth.users values ($1, $2, now())", [uid(k), correo]); };
  await db.exec("begin"); // (al final se deshace: lo que sigue cuenta con los cinco de siempre)
  await nueva("10", "camila23@familia.invalid"); await nueva("11", "fernando@familia.invalid");
  // (dentro de una transacción, un error hay que deshacerlo antes de seguir)
  const niega = async (sql, params) => {
    await db.exec("savepoint s; set role authenticated"); await db.query("select set_config('test.uid', $1, false)", [uid("10")]);
    let e = ""; try { await db.query(sql, params); } catch (x) { e = x.message; }
    await db.exec("rollback to savepoint s; reset role"); return e;
  };
  const entra = async (k) => (await como(k, "select * from public.entrar_familia()")).rows[0];
  const cami = await entra("10"), falso = await entra("11");
  ok(cami.nombre === "Camila23" && +cami.creado_en === +cami.actualizado_en, "una cuenta nueva entra sola y todavía tiene que elegir su personaje");
  ok(falso.nombre === "Fernando 2", `quien se llame igual que otra persona entra como «${falso.nombre}»`);
  ok((await como("10", "select * from public.editar_familia('Camila Ñ', '🦜', 'sol')")).rows[0].nombre === "Camila Ñ", "elige su nombre, su personaje y su color");
  ok((await como("10", "select * from public.editar_familia('camila ñ', null, null)")).rows[0].nombre === "camila ñ", "puede volver a escribir su propio nombre");
  for (const n of ["Maritza", "  MARITZA ", "marítza"]) {
    ok(/nombre_ocupado/.test(await niega("select * from public.editar_familia($1, null, null)", [n])), `no puede llamarse «${n}»: ya es de otra persona`);
  }
  ok((await como("10", "select * from public.familia_miembros")).rows.length >= 5, "ve a las demás personas del Recreo");
  await como("10", "insert into public.familia_partidas (usuario_id, juego, puntos) values ($1, 'vuelo', 500)", [uid("10")]);
  ok((await como("eli", "select * from public.ranking_familia(now() - interval '1 day')")).rows.some((r) => r.usuario_id === uid("10") && r.mejor === 500), "juega y sale en el ranking");
  for (const t of ["partidas", "perfiles", "parejas"]) ok((await como("10", `select * from public.${t}`)).rows.length === 0, `no lee ${t} de Nosotros`);
  ok((await como("10", "select * from public.records_familia()")).rows.length === 0, "ni puede usar records_familia");
  // Las notificaciones: cada teléfono a nombre de quien lo usa
  const suscribe = (k, e) => como(k, "select public.guardar_push_familia($1, 'clave', 'secreto')", [e]), G = "https://fcm.googleapis.com/fcm/send/";
  const telefonos = async (k) => (await db.query("select endpoint from public.familia_push where usuario_id = $1 order by endpoint", [uid(k)])).rows.map((r) => r.endpoint);
  await suscribe("10", G + "a"); await suscribe("eli", "https://web.push.apple.com/b"); await suscribe("10", G + "a");
  ok((await telefonos("10")).join() === G + "a" && (await telefonos("eli")).length === 1, "guarda el teléfono de cada persona, sin repetir");
  ok((await como("10", "select * from public.familia_push")).rows.length === 1, "y cada una ve solo el suyo");
  for (const e of ["https://malo.com/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.malo.com/x", "https://malo.com/googleapis.com/", "https://127.0.0.1/apple.com/"]) await suscribe("10", e);
  ok((await telefonos("10")).length === 1, "una dirección que no es de un servicio de notificaciones no se guarda");
  ok(/permission denied/.test(await niega("insert into public.familia_push values ($1, $2, 'a', 'b')", [G + "z", uid("10")])), "no se escribe directo en la tabla");
  await como("10", "delete from public.familia_push where endpoint = 'https://web.push.apple.com/b'"); ok((await telefonos("eli")).length === 1, "nadie borra el de otra persona");
  await suscribe("eli", G + "a"); ok((await telefonos("10")).length === 0 && (await telefonos("eli")).length === 2, "si otra persona entra en ese teléfono, queda a nombre de ella");
  for (let i = 0; i < 9; i++) await suscribe("10", G + "n" + i); ok((await telefonos("10")).length === 6, "hasta 6 teléfonos por persona");
  await como("10", "delete from public.familia_push"); ok((await telefonos("10")).length === 0 && (await telefonos("eli")).length === 2, "y puede dejar de recibirlas");
  ok((await como("10", "select public.guardar_push_familia(null, 'a', 'b')").then(() => telefonos("10"), () => [])).length === 0, "sin dirección no guarda nada");
  ok(/permission denied/.test(await niega("select public.nombre_ocupado('Eli', $1)", [uid("10")])), "nombre_ocupado() no se puede llamar desde la app");
  await db.query("update public.familia_miembros set oculto = true where usuario_id = $1", [uid("10")]);
  ok((await entra("10")).usuario_id == null && (await como("10", "select * from public.familia_miembros")).rows.length === 0, "si Fernando la esconde, ya no entra ni ve nada");
  await suscribe("10", G + "q"); ok((await telefonos("10")).length === 0, "ni puede pedir notificaciones");
  await db.exec("rollback");
}

// La familia en Nosotros: Fernando y Martina ven los récords de Eli y Maritza
const rf = (await como("fer", "select * from public.records_familia()")).rows;
ok(rf.length === 1 && rf[0].nombre === "Eli" && rf[0].juego === "corazones" && rf[0].mejor === 1800,
  "Fernando ve el récord de Eli (lluvia del Recreo = corazones en Nosotros)");
ok(!rf.some((r) => r.nombre === "Martina" || r.nombre === "Fernando"), "ahí solo sale la familia, no la pareja");
ok((await como("mar", "select * from public.records_familia()")).rows.length === 1, "Martina también los ve (aunque esté oculta en el Recreo)");
ok((await como("eli", "select * from public.records_familia()")).rows.length === 0, "Eli no puede usar records_familia");
await db.query("update public.familia_miembros set oculto = false where nombre = 'Martina'");
ok((await como("eli", "select * from public.familia_miembros")).rows.length === 5 && (await como("mar", "select * from public.familia_miembros")).rows.length === 5, "sin nadie oculto, los cinco se ven entre ellos");
{ const f = (await como("mar", "select * from public.entrar_familia()")).rows[0]; ok(f && f.nombre === "Martina" && f.avatar === "🐧", "Martina entra al Recreo con su cuenta de siempre"); }
ok((await como("eli", "select * from public.ranking_familia(now())")).rows.some((r) => r.usuario_id === uid("mar") && r.juego === "memoria" && r.mejor === 7777), "y sus récords salen en el ranking");
ok((await como("mar", "select * from public.records_familia()")).rows.every((r) => r.nombre === "Eli"), "en Nosotros, los récords de la familia siguen siendo solo los de ellas");
ok((await como("suelta", "select * from public.records_familia()")).rows.length === 0, "una cuenta suelta tampoco");
ok(!!(await falla("anon", "select * from public.records_familia()")), "sin sesión, nada");

// Borrar una cuenta de la familia no toca nada de Nosotros
await db.exec(`delete from auth.users where id = '${uid("eli")}'`);
ok((await db.query("select count(*)::int n from public.familia_partidas where usuario_id = $1", [uid("eli")])).rows[0].n === 0, "borrar a Eli borra sus partidas del Recreo");
ok((await db.query("select count(*)::int n from public.partidas")).rows[0].n === 7, "y las partidas de Nosotros siguen intactas");

console.log(fallas ? `\n${fallas} PRUEBA(S) FALLARON` : "\nTodo bien ✓");
process.exit(fallas ? 1 : 0);
