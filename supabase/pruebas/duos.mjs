// Prueba duos.sql (Sintonía, Carta a ciegas y Constelaciones) en un Postgres local (PGlite, sin tocar la base real):
// turnos, respuestas secretas hasta responder, líneas secretas hasta terminar, resultados, avisos y que nadie de
// afuera vea nada.
//   npm install && node duos.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const ID = { fer: "f1", mar: "a2", suelta: "c3", intruso: "d4" };
const uid = (k) => `00000000-0000-0000-0000-0000000000${ID[k]}`;
let fallas = 0;
const ok = (cond, txt) => { console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };
async function como(quien, sql, params = []) {
  await db.exec("reset role");
  if (quien === "anon") { await db.exec("set role anon"); await db.query("select set_config('test.uid', '', false)"); }
  else { await db.exec("set role authenticated"); await db.query("select set_config('test.uid', $1, false)", [uid(quien)]); }
  try { return await db.query(sql, params); } finally { await db.exec("reset role"); }
}
const fila = async (quien, sql, params) => (await como(quien, sql, params)).rows[0];
const filas = async (quien, sql, params) => (await como(quien, sql, params)).rows;
async function falla(quien, sql, params) { try { await como(quien, sql, params); return false; } catch (e) { return e.message; } }
const crear = (q, juego, datos) => fila(q, "select (d).* from (select public.duo_crear($1, $2::jsonb) d) x", [juego, JSON.stringify(datos)]);
const jugar = (q, id, ronda, dato, extra) => fila(q, "select (d).* from (select public.duo_jugar($1, $2, $3::jsonb, $4::jsonb) d) x",
  [id, ronda, JSON.stringify(dato), extra ? JSON.stringify(extra) : null]);
const jugadas = (q, id) => filas(q, "select usuario_id, ronda, dato from public.duo_jugadas where duo_id = $1 order by id", [id]);
const llamadas = async () => (await db.query("select cuerpo from privado.llamadas")).rows.map((r) => r.cuerpo);
const limpiarLlamadas = () => db.exec("delete from privado.llamadas");

await db.exec(leer("./stub.sql"));
await db.exec(`create schema privado;
  create table privado.llamadas (funcion text, cuerpo jsonb);
  create function privado.llamar(funcion text, cuerpo jsonb) returns void language sql as $$ insert into privado.llamadas values (funcion, cuerpo) $$;`);
const SQL = leer("../duos.sql");
await db.exec(SQL);
await db.exec(SQL);
ok(true, "duos.sql corre dos veces seguidas sin error");
ok(!!(await db.query("select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('duos', 'duo_jugadas')")).rows.length,
  "las dos tablas van por el tiempo real");

// ---------- crear ----------
ok((await crear("fer", "sintonia", { preguntas: [1, 2, 3] })).id == null, "Sintonía con menos de 5 preguntas: no");
ok((await crear("fer", "sintonia", { preguntas: [1, 1, 2, 3, 4] })).id == null, "preguntas repetidas: no");
ok((await crear("fer", "sintonia", {})).id == null, "sin preguntas: no");
ok((await crear("fer", "carta", { tema: "hola" })).id == null && (await crear("fer", "carta", {})).id == null, "carta sin tema numérico: no");
ok((await crear("fer", "constelacion", { estrellas: [[0, 0], [1, 1]] })).id == null, "carta celeste con 2 estrellas: no");
ok((await crear("fer", "constelacion", { estrellas: Array.from({ length: 10 }, (_, i) => [i / 10, 1.5]) })).id == null, "estrellas fuera del cielo: no");
ok((await crear("fer", "ajedrez", {})).id == null, "un juego que no existe: no");
ok((await crear("suelta", "carta", { tema: 1 })).id == null, "sin pareja completa: no");
ok((await crear("intruso", "carta", { tema: 1 })).id == null, "alguien de afuera: no");
ok(!(await llamadas()).length, "nada de eso avisó a nadie");

// ---------- Sintonía ----------
const S = await crear("fer", "sintonia", { preguntas: [4, 8, 15, 16, 23] });
ok(S.id && S.estado === "jugando" && S.total === 5 && S.ronda === 1 && S.turno === null, "Sintonía: 5 preguntas, van a la vez");
ok((await crear("mar", "sintonia", { preguntas: [1, 2, 3, 4, 5] })).id === S.id, "si ya hay una en curso, devuelve esa (también a la otra persona)");
let ll = await llamadas();
ok(ll.length === 1 && ll[0].type === "INSERT" && ll[0].table === "duos" && ll[0].de === uid("fer"), "la partida nueva avisa (de parte de quien la crea)");
await limpiarLlamadas();
ok((await jugar("fer", S.id, 1, { mia: 4, suya: 1 })).id == null, "una opción que no existe: no");
ok((await jugar("fer", S.id, 2, { mia: 1, suya: 1 })).id == null, "responder otra pregunta que la de ahora: no");
let d = await jugar("fer", S.id, 1, { mia: 2, suya: 1 });
ok(d.ronda === 1 && d.listos.length === 1 && d.listos[0] === uid("fer"), "Fernando respondió: sigue la 1 y queda listo");
ok((await jugar("fer", S.id, 1, { mia: 0, suya: 0 })).id == null, "no se responde dos veces");
ok((await jugadas("mar", S.id)).length === 0, "Martina NO ve la respuesta de Fernando antes de responder");
ok((await jugadas("fer", S.id)).length === 1, "Fernando ve la suya");
ok((await jugadas("intruso", S.id)).length === 0 && (await filas("intruso", "select * from public.duos")).length === 0, "alguien de afuera no ve nada");
ok((await filas("anon", "select * from public.duos")).length === 0, "sin sesión no se ve nada");
ok(await falla("mar", "insert into public.duo_jugadas (duo_id, usuario_id, ronda, dato) values ($1, $2, 2, '{}')", [S.id, uid("mar")]), "no se escribe directo en las jugadas");
ok(await falla("mar", "update public.duos set estado = 'terminada' where id = $1", [S.id]) || (await fila("fer", "select estado from public.duos where id = $1", [S.id])).estado === "jugando",
  "no se cambia la partida directo");
d = await jugar("mar", S.id, 1, { mia: 1, suya: 2 });
ok(d.ronda === 2 && d.listos.length === 0, "respondieron los dos: pasa a la pregunta 2");
ok((await jugadas("mar", S.id)).length === 2 && (await jugadas("fer", S.id)).length === 2, "ahora los dos ven las dos respuestas de la 1");
ok(!(await llamadas()).length, "las respuestas de Sintonía no mandan push");
// pregunta 2: Martina primero; Fernando todavía no ve la de ella
await jugar("mar", S.id, 2, { mia: 3, suya: 3 });
ok((await jugadas("fer", S.id)).length === 2, "pregunta 2: Fernando no ve la de Martina hasta responder");
await jugar("fer", S.id, 2, { mia: 3, suya: 0 });
// 3, 4 y 5
await jugar("fer", S.id, 3, { mia: 0, suya: 0 }); await jugar("mar", S.id, 3, { mia: 0, suya: 0 });
await jugar("fer", S.id, 4, { mia: 1, suya: 2 }); await jugar("mar", S.id, 4, { mia: 3, suya: 1 });
await jugar("mar", S.id, 5, { mia: 2, suya: 2 });
d = await jugar("fer", S.id, 5, { mia: 2, suya: 2 });
// aciertos de Fernando (su "suya" = "mia" de Martina): r1 1=1 ✓, r2 0≠3, r3 0=0 ✓, r4 2≠3, r5 2=2 ✓ → 3
// aciertos de Martina: r1 2=2 ✓, r2 3=3 ✓, r3 0=0 ✓, r4 1=1 ✓, r5 2=2 ✓ → 5; iguales: r2 (3,3), r3 (0,0), r5 (2,2) → 3
ok(d.estado === "terminada", "con la última respuesta, terminada");
ok(+d.resultado.aciertos[uid("fer")] === 3 && +d.resultado.aciertos[uid("mar")] === 5 && +d.resultado.iguales === 3,
  `resultado: Fernando 3, Martina 5, coinciden en 3 (${JSON.stringify(d.resultado)})`);
ll = await llamadas();
ok(ll.length === 1 && ll[0].type === "UPDATE" && ll[0].de === uid("fer") && ll[0].record.estado === "terminada", "el final avisa (al que no respondió último)");
await limpiarLlamadas();
ok((await jugar("mar", S.id, 6, { mia: 0, suya: 0 })).id == null, "terminada: ya no se juega");
const S2 = await crear("mar", "sintonia", { preguntas: [0, 1, 2, 3, 4, 5, 6] });
ok(S2.id && S2.id !== S.id && S2.total === 7, "después se puede empezar otra");

// ---------- Carta a ciegas ----------
await limpiarLlamadas();
const C = await crear("mar", "carta", { tema: 3 });
ok(C.total === 8 && C.turno === uid("mar") && C.datos.tema === 3, "Carta: 8 líneas, empieza quien la crea");
ok((await jugar("fer", C.id, 1, { texto: "hola" })).id == null, "no es su turno: no");
ok((await jugar("mar", C.id, 1, { texto: "   " })).id == null, "una línea vacía: no");
ok((await jugar("mar", C.id, 1, { texto: "x".repeat(141) })).id == null, "más de 140 letras: no");
await limpiarLlamadas();
d = await jugar("mar", C.id, 1, { texto: "Querido  nosotros del futuro,   cuando leas esto ya habrá pasado el avión" });
ok(d.turno === uid("fer") && d.ronda === 2 && d.datos.cola === "pasado el avión", `pasa a Fernando con la cola «${d.datos.cola}»`);
ll = await llamadas();
ok(ll.length === 1 && ll[0].record.turno === uid("fer"), "el turno de la carta avisa a quien le toca");
ok((await jugadas("fer", C.id)).length === 0, "Fernando no ve la línea de Martina");
ok((await jugadas("mar", C.id))[0].dato.texto === "Querido nosotros del futuro, cuando leas esto ya habrá pasado el avión", "se guarda sin espacios de más");
for (let r = 2; r <= 7; r++) await jugar(r % 2 ? "mar" : "fer", C.id, r, { texto: `línea ${r} con algunas palabras` });
ok((await jugadas("mar", C.id)).length === 4 && (await jugadas("fer", C.id)).length === 3, "a mitad: cada uno ve solo las suyas");
d = await jugar("fer", C.id, 8, { texto: "y colorín colorado" });
ok(d.estado === "terminada" && d.turno === null && d.datos.cola === undefined, "la línea 8 la cierra (y la cola se borra)");
ok((await jugadas("fer", C.id)).length === 8 && (await jugadas("mar", C.id)).length === 8, "terminada: los dos leen la carta entera");

// ---------- Constelaciones ----------
const EST = [[0.1, 0.1], [0.9, 0.1], [0.5, 0.9], [0.5, 0.4], [0.2, 0.6], [0.8, 0.6], [0.3, 0.25], [0.7, 0.3]];
const K = await crear("fer", "constelacion", { estrellas: EST });
ok(K.total === 18 && [uid("fer"), uid("mar")].includes(K.turno), "Constelaciones: 8 estrellas, máximo 18 trazos, la suerte elige quién empieza");
const t1 = K.turno === uid("fer") ? "fer" : "mar", t2 = t1 === "fer" ? "mar" : "fer";
ok((await jugar(t2, K.id, 1, { a: 0, b: 1 })).id == null, "no es su turno: no");
ok((await jugar(t1, K.id, 1, { a: 1, b: 0 })).id == null, "a tiene que ser menor que b");
ok((await jugar(t1, K.id, 1, { a: 0, b: 8 })).id == null, "una estrella que no existe: no");
d = await jugar(t1, K.id, 1, { a: 0, b: 1 });
ok(d.turno === uid(t2) && d.ronda === 2, "sin triángulo: pasa el turno");
ok((await jugar(t2, K.id, 2, { a: 0, b: 1 })).id == null, "un trazo repetido: no");
d = await jugar(t2, K.id, 2, { a: 0, b: 3 }, { triangulos: 0 });
d = await jugar(t1, K.id, 3, { a: 1, b: 3 }, { triangulos: 1 });
ok(d.turno === uid(t1), "cerró un triángulo: vuelve a jugar");
ok((await jugadas(t2, K.id)).length === 3, "los trazos se ven al tiro (no son secretos)");
d = await jugar(t1, K.id, 4, { a: 3, b: 4 }, { triangulos: 9 });
ok(d.turno === uid(t1), "triángulos de más se cuentan como 2 como mucho");
d = await jugar(t1, K.id, 5, { a: 4, b: 6 }, { triangulos: 0, fin: true });
ok(d.estado === "terminada" && +d.resultado.puntos[uid(t1)] === 3 && +d.resultado.puntos[uid(t2)] === 0 && d.resultado.ganador === uid(t1),
  `fin: ${t1} 3, ${t2} 0 y gana ${t1} (${JSON.stringify(d.resultado)})`);
const K2 = await crear("mar", "constelacion", { estrellas: EST });
const q = K2.turno === uid("fer") ? "fer" : "mar";
d = await jugar(q, K2.id, 1, { fin: true });
ok(d.estado === "terminada" && d.resultado.ganador === null, "se puede cerrar sin trazos (empate a 0)");

// ---------- dejar y avisar ----------
const C2 = await crear("fer", "carta", { tema: 0 });
ok((await fila("intruso", "select (public.duo_dejar($1)).id", [C2.id])).id == null, "alguien de afuera no la puede dejar");
d = await fila("mar", "select (d).* from (select public.duo_dejar($1) d) x", [C2.id]);
ok(d.estado === "cancelada", "cualquiera de los dos la puede dejar");
ok((await jugadas("fer", C2.id)).length === 0, "una carta dejada no muestra nada del otro");
const C3 = await crear("fer", "carta", { tema: 0 });
await limpiarLlamadas();
ok((await fila("mar", "select public.duo_avisar($1) v", [C3.id])).v === true, "¡Avisarle! se manda");
ok((await fila("mar", "select public.duo_avisar($1) v", [C3.id])).v === false, "y no otra vez en el mismo minuto");
ll = await llamadas();
ok(ll.length === 1 && ll[0].type === "AVISO" && ll[0].de === uid("mar"), "el aviso va a notificar de parte de quien lo pide");
ok((await fila("intruso", "select public.duo_avisar($1) v", [C3.id])).v === false, "alguien de afuera no avisa");
ok((await fila("anon", "select count(*)::int n from public.duo_jugadas")).n === 0, "sin sesión no se ve ninguna jugada");
ok(!!(await falla("anon", "select public.duo_crear('carta', '{\"tema\":1}')")), "sin sesión no se puede llamar a las funciones");

console.log(fallas ? `\n${fallas} cosas fallaron` : "\nTodo bien ✓");
process.exit(fallas ? 1 : 0);
