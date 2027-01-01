// Prueba monopolio.sql y el servidor (functions/monopolio/mesa.js con las reglas de verdad) en un Postgres local
// (PGlite, sin tocar la base real): quién se puede sentar con quién, lo secreto, las jugadas a la vez y los avisos.
//   npm install && node monopolio.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { atender } from "../functions/monopolio/mesa.js";
import { avisosDe } from "../functions/monopolio/avisos.js";
import "../functions/monopolio/motor.js";
const M = globalThis.MonopolioMotor;
const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const ID = { fer: "f1", mar: "a2", eli: "e1", mari: "b2", suelta: "c3", intruso: "d4" };
const uid = (k) => `00000000-0000-0000-0000-0000000000${ID[k]}`;
let fallas = 0;
const ok = (cond, txt) => { console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };
const db = new PGlite();
async function como(quien, sql, params = []) {
  await db.exec("reset role");
  if (quien === "servidor") await db.exec("set role service_role");
  else if (quien === "anon") { await db.exec("set role anon"); await db.query("select set_config('test.uid', '', false)"); }
  else { await db.exec("set role authenticated"); await db.query("select set_config('test.uid', $1, false)", [uid(quien)]); }
  try { return await db.query(sql, params); } finally { await db.exec("reset role"); }
}
async function falla(quien, sql, params) { try { await como(quien, sql, params); return false; } catch (e) { return e.message; } }

await db.exec(leer("./stub.sql"));
await db.exec(`grant usage on schema public, auth to service_role; grant all on all tables in schema public to service_role;
  alter default privileges in schema public grant all on tables to service_role; create schema privado;
  create table privado.llamadas (n serial, funcion text, cuerpo jsonb);
  create function privado.llamar(funcion text, cuerpo jsonb) returns void language sql security definer as $$ insert into privado.llamadas (funcion, cuerpo) values (funcion, cuerpo) $$;`);
await db.exec(leer("../familia.sql"));
const SQL = leer("../monopolio.sql");
await db.exec(SQL); await db.exec(SQL);
ok(true, "monopolio.sql corre dos veces seguidas sin error");
ok(leer("../functions/monopolio/motor.js") === leer("../../public/juegos/monopolio-motor.js"), "las reglas del servidor son las mismas de la app");
for (const k of ["fer", "eli", "mari"]) await como(k, "select public.entrar_familia()");
await db.query("insert into public.familia_miembros (usuario_id, nombre, oculto) values ($1, 'Martina', true) on conflict (usuario_id) do update set oculto = true", [uid("mar")]);

// El servidor de mentira: igual que index.ts, pero hablando con PGlite
const TIPOS = { p_quien: "uuid", p_id: "uuid", p_invitados: "uuid[]", p_esperan: "uuid[]", p_jugadores: "uuid[]", p_partida: "jsonb", p_mazos: "jsonb", p_version: "int", p_estado: "text", p_ganador: "text", p_apuesta: "text" };
let antesDeGuardar = null;
async function rpc(nombre, args) {
  if (nombre === "monopolio_guardar" && antesDeGuardar) { const f = antesDeGuardar; antesDeGuardar = null; await f(); }
  const k = Object.keys(args), v = k.map((x) => { const a = args[x]; return a == null ? null : TIPOS[x] === "jsonb" ? JSON.stringify(a) : TIPOS[x] === "uuid[]" ? `{${a.join(",")}}` : a; });
  return (await como("servidor", `select public.${nombre}(${k.map((x, i) => `${x} => $${i + 1}::${TIPOS[x]}`).join(", ")}) as r`, v)).rows[0].r;
}
function semilla(n) { let s = n >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let azar = semilla(11), ahora = Date.now();
let pushes = []; // lo que le llegaría al teléfono a cada persona por la última jugada
const NOMBRES = { [uid("fer")]: "Fernando", [uid("eli")]: "Eli", [uid("mari")]: "Maritza", [uid("mar")]: "Martina" };
const pide = (quien, datos) => { pushes = []; return atender({ M, rpc, quien: uid(quien), datos, azar, ahora, avisar: (armar) => { pushes = armar(NOMBRES); } }); };
const juega = (quien, id, jugada) => pide(quien, { accion: "jugar", id, jugada });
const avisos = async () => (await db.query("select cuerpo from privado.llamadas order by n")).rows.map((r) => r.cuerpo);
const abiertas = async (quien) => (await como(quien, "select id from public.monopolios where estado in ('espera', 'jugando')")).rows.length;

// ---------- sentarse ----------
let r = await pide("fer", { accion: "crear", invitados: [uid("mar")], ficha: "llama", compus: 1, apuesta: "  Quien pierde canta  " });
ok(r.mesa && r.mesa.estado === "espera" && !r.mesa.familia && r.mesa.pareja_id && r.mesa.apuesta === "Quien pierde canta" && r.mesa.esperan.join() === uid("mar"), "Fernando invita a Martina: mesa de los dos, con una compu");
const dos = r.mesa.id;
ok((await pide("mar", { accion: "crear", invitados: [uid("fer")], ficha: "cuy" })).ya === true, "si Martina también invita, es la misma mesa");
let a = await avisos();
ok(a.length === 1 && a[0].type === "INSERT" && a[0].table === "monopolios" && !a[0].record.partida && a[0].record.jugadores.length === 2, "se avisa una vez, sin mandar la partida");
r = await pide("fer", { accion: "crear", invitados: [uid("eli"), uid("mari")], ficha: "sombrero", compus: 0 });
const tres = r.mesa.id;
ok(r.mesa.familia && !r.mesa.pareja_id && r.mesa.jugadores.length === 3 && (await avisos()).length === 1, "Fernando con Eli y Maritza: mesa de la familia, sin push");
ok((await pide("fer", { accion: "crear", invitados: [uid("mar"), uid("eli")] })).error, "con alguien oculto no se puede armar una mesa de familia");
ok((await pide("eli", { accion: "crear", invitados: [uid("mar")] })).error, "Eli no puede invitar a Martina (está oculta)");
ok((await pide("eli", { accion: "crear", invitados: [uid("intruso")] })).error && (await pide("intruso", { accion: "crear", invitados: [uid("eli")] })).error && (await pide("suelta", { accion: "crear", invitados: [uid("fer")] })).error, "nadie de afuera puede invitar ni sentarse");
ok((await pide("fer", { accion: "crear", invitados: ["x'); drop table"] })).error && (await pide("fer", { accion: "crear" })).error && (await pide("fer", { accion: "robar" })).error, "pedidos raros no pasan");
{ // los cuatro en una mesa
  await db.query("update public.familia_miembros set oculto = false where usuario_id = $1", [uid("mar")]);
  const cuatro = await pide("fer", { accion: "crear", invitados: [uid("mar"), uid("eli"), uid("mari")], ficha: "llama", compus: 0 }), id = cuatro.mesa.id;
  ok(cuatro.mesa.familia && !cuatro.mesa.pareja_id && cuatro.mesa.jugadores.length === 4 && cuatro.mesa.esperan.length === 3 && id !== dos && id !== tres, "sin nadie oculto, Fernando invita a Martina, Eli y Maritza a la misma mesa");
  ok((await pide("eli", { accion: "crear", invitados: [uid("mar"), uid("fer"), uid("mari")] })).ya === true && await abiertas("mar") === 2, "la ven los cuatro, y si otra persona invita a los mismos es la misma mesa");
  await juega("eli", id, { t: "sentarse", ficha: "tortuga" }); await juega("mar", id, { t: "sentarse", ficha: "pinguino" });
  const lista = (await juega("mari", id, { t: "sentarse", ficha: "colibri" })).mesa;
  ok(lista && lista.estado === "jugando" && lista.partida.js.length === 4 && lista.partida.js.every((j) => !j.bot && j.plata === 1500), "se sientan los cuatro y empieza");
  let m = lista, turnos = new Set();
  for (let k = 0; k < 160 && turnos.size < 4; k++) { // una vuelta entera: juega cada uno desde su cuenta
    const S = m.partida, i = S.js.findIndex((j) => j.id === m.esperan[0]), quien = ["fer", "mar", "eli", "mari"].find((x) => uid(x) === S.js[i].id);
    const t = S.fase === "comprar" ? "comprar" : S.fase === "subasta" ? "pasar" : S.fase === "fin" ? "terminar" : S.fase === "deuda" ? "pagar" : "tirar";
    if (t === "terminar") turnos.add(quien);
    const x = await juega(quien, id, { t }); if (x.error) { ok(false, `${quien} no pudo ${t}: ${x.error}`); break; } m = x.mesa;
  }
  ok(turnos.size === 4 && (await avisos()).length === 1, "los cuatro juegan su turno en la misma mesa (y sin push)");
  ok((await pide("mar", { accion: "crear", invitados: [uid("fer")] })).mesa.id === dos, "la mesa de los dos sigue aparte");
  await db.query("update public.monopolios set estado = 'cancelada' where id = $1", [id]);
  await db.query("update public.familia_miembros set oculto = true where usuario_id = $1", [uid("mar")]);
}
ok(await abiertas("fer") === 2 && await abiertas("mar") === 1 && await abiertas("eli") === 1 && await abiertas("intruso") === 0 && await abiertas("anon") === 0, "cada uno ve solo sus mesas (Eli no ve la de Martina)");

// ---------- lo que nadie puede hacer directo ----------
ok(!!(await falla("fer", "update public.monopolios set version = 99")) && !!(await falla("fer", "insert into public.monopolios (creado_por, jugadores, partida, familia) values ($1, array[$1::uuid], '{}', true)", [uid("fer")])) && !!(await falla("fer", "delete from public.monopolios")), "la mesa no se escribe ni se borra directo");
ok(!!(await falla("fer", "select public.monopolio_guardar($1, 1, '{}', null, 'jugando', '{}', '{}', null)", [dos])) && !!(await falla("fer", "select public.monopolio_leer($1, $2)", [dos, uid("fer")])) && !!(await falla("anon", "select public.monopolio_avisar($1)", [dos])), "las funciones del servidor no se pueden llamar desde la app");

// ---------- empezar ----------
ok((await juega("eli", dos, { t: "sentarse", ficha: "cuy" })).error, "Eli no puede meterse en la mesa de los dos");
r = await juega("mar", dos, { t: "sentarse", ficha: "pinguino" });
ok(r.mesa && r.mesa.estado === "jugando" && r.mesa.partida.js.length === 3 && r.mesa.version === 2, "Martina se sienta y empieza (con la compu de tercera)");
ok(!r.mesa.partida.mazos, "la partida no trae el orden de las cartas");
ok(!!(await falla("fer", "select * from public.monopolio_mazos")) && (await db.query("select jsonb_array_length(mazos->'s') n from public.monopolio_mazos where juego_id = $1", [dos])).rows[0].n === 16, "los mazos están guardados y no los lee nadie");
a = await avisos(); ok(a.length === 2 && a[1].type === "EMPIEZA", "a quien invitó le avisa que ya empezó");
ok((await como("fer", "select public.monopolio_avisar($1) r", [dos])).rows[0].r === true && (await como("fer", "select public.monopolio_avisar($1) r", [dos])).rows[0].r === false && (await avisos())[2].de === uid("fer"), "«¡Avisarle!»: uno por minuto");
ok((await como("eli", "select public.monopolio_avisar($1) r", [tres])).rows[0].r === false && (await como("eli", "select public.monopolio_avisar($1) r", [dos])).rows[0].r === false, "en la familia no hay push, y nadie avisa en una mesa ajena");
await juega("eli", tres, { t: "sentarse", ficha: "tortuga" });
r = await juega("mari", tres, { t: "novoy" });
ok(r.mesa.estado === "jugando" && r.mesa.jugadores.length === 2 && !r.mesa.jugadores.includes(uid("mari")) && await abiertas("mari") === 0, "si Maritza no puede, empiezan los otros y la mesa ya no le sale");

// ---------- dos jugadas a la vez ----------
{
  const id = tres, m = (await rpc("monopolio_leer", { p_id: id, p_quien: uid("fer") })).mesa, S = m.partida;
  const orden = S.js.map((j) => (j.id === uid("fer") ? "fer" : "eli")), t = orden[S.turno], o = orden[1 - S.turno];
  azar = (() => { const q = [1, 2].map((v) => (v - 0.5) / 6), z = semilla(5); return () => (q.length ? q.shift() : z()); })();
  r = await juega(t, id, { t: "tirar" }); r = await juega(t, id, { t: "subastar" });
  ok(r.mesa.esperan.length === 2 && r.mesa.partida.sub, "en la subasta se espera a los dos");
  antesDeGuardar = () => juega(o, id, { t: "pujar", m: 30 }).then((x) => ok(!x.error, "una puja entra justo mientras se revisa otra"));
  r = await juega(t, id, { t: "pujar", m: 20 });
  ok(r.error && r.mesa.partida.sub.m === 30, "la de $20 se revisa de nuevo y ya no vale: no se pisan");
  antesDeGuardar = () => juega(o, id, { t: "ofrecer", para: 1, da: { m: 1 }, pide: { m: 1 } });
  r = await juega(t, id, { t: "pujar", m: 60 });
  ok(!r.error && r.mesa.partida.sub.m === 60, "y si sigue valiendo, entra igual");
  ok((await juega(o, id, { t: "tirar" })).error && (await juega(o, id, { t: "constructor" })).error && (await juega(o, id, null)).error, "lo que no vale se rechaza con su explicación");
}

// ---------- cancelar ----------
{
  const hay = (await rpc("monopolio_leer", { p_id: tres, p_quien: uid("fer") })).mesa;
  ok((await juega("mari", tres, { t: "cancelar" })).error, "alguien que no está en la mesa no la puede cancelar");
  r = await juega("eli", tres, { t: "cancelar" });
  ok(!r.error && r.mesa.estado === "cancelada" && r.mesa.ganador === null && r.mesa.partida.cancelo === uid("eli") && r.mesa.version === hay.version + 1, "Eli cancela la mesa con Fernando: no gana nadie");
  ok(await abiertas("eli") === 0 && (await juega("fer", tres, { t: "tirar" })).error, "ya no le sale a nadie ni se puede seguir jugando");
}

// ---------- una partida entera por el servidor ----------
{
  azar = semilla(77);
  const mesa0 = (await rpc("monopolio_leer", { p_id: dos, p_quien: uid("fer") })).mesa;
  let m = mesa0, pasos = 0, tamano = 0, errores = 0;
  const ofrecio = {}, quienes = { [uid("fer")]: "fer", [uid("mar")]: "mar" };
  while (m.estado === "jugando" && pasos++ < 900) {
    const S = m.partida, oferta = S.tratos.find((t) => !S.js[t.para].bot); // primero se contestan las ofertas
    const i = oferta ? oferta.para : S.js.findIndex((j) => j.id === m.esperan[0]);
    if (i < 0) { errores++; console.log("     nadie a quien esperar en", S.fase); break; }
    // cada persona juega como jugaría la compu
    const T = JSON.parse(JSON.stringify(S)); T.js.forEach((j, k) => { j.bot = k === i ? 1 : 0; }); T.js[i].of = ofrecio[i] || 0; T.tratos = T.tratos.filter((t) => t.para === i);
    const p = M.pensar(T, azar);
    if (p.oferta) ofrecio[i] = S.ronda;
    let x = await juega(quienes[S.js[i].id], dos, p.a);
    if (x.error && p.b) x = await juega(quienes[S.js[i].id], dos, p.b);
    if (x.error) { errores++; console.log("     ", S.fase, p.a, x.error); break; }
    if (x.mesa.version !== m.version + 1) errores++;
    m = x.mesa; tamano = Math.max(tamano, JSON.stringify(m).length);
  }
  ok(m.estado === "terminada" && !errores, `una partida entera por el servidor: ${pasos} jugadas, ronda ${m.partida.ronda}, ganó ${quienes[m.ganador] || m.ganador} (${m.partida.fin && m.partida.fin.por})`);
  ok(tamano < 20000, `cada jugada pesa poco (${(tamano / 1024).toFixed(1)} KB como mucho)`);
  ok((await juega("fer", dos, { t: "tirar" })).error, "después de terminar ya no se juega");
  r = await pide("mar", { accion: "crear", invitados: [uid("fer")], ficha: "cuy" });
  ok(r.mesa && !r.ya && r.mesa.id !== dos, "y se puede abrir otra");
  await db.query("update public.monopolios set actualizado_en = now() - interval '4 days' where id = $1", [r.mesa.id]);
  const n = await pide("fer", { accion: "crear", invitados: [uid("mar")], ficha: "cuy" });
  ok(!n.ya && n.mesa.id !== r.mesa.id, "una invitación olvidada se cancela sola");
}
// ---------- pedidos armados a mano ----------
{
  // uid en mayúsculas o repetidos: la misma persona, una sola silla
  await db.query("update public.monopolios set estado = 'cancelada' where estado in ('espera', 'jugando')");
  let x = await pide("fer", { accion: "crear", invitados: [uid("eli").toUpperCase(), uid("eli"), uid("fer").toUpperCase()], ficha: "llama", apuesta: "un\u0000 helado" });
  ok(x.mesa && x.mesa.partida.sillas.length === 2 && x.mesa.apuesta === "un  helado" && (await juega("eli", x.mesa.id, { t: "sentarse", ficha: "cuy" })).mesa.estado === "jugando", "un uid en mayúsculas o repetido es la misma persona, y se puede sentar");
  const t0 = Date.now(); ok((await pide("fer", { accion: "crear", invitados: Array.from({ length: 20000 }, (_, i) => `${String(i).padStart(8, "0")}-0000-0000-0000-000000000000`) })).error && Date.now() - t0 < 1000, "miles de invitados se rechazan al tiro");
  // nada puede inflar la partida hasta que la base no la deje guardar
  const id = x.mesa.id, S = (await rpc("monopolio_leer", { p_id: id, p_quien: uid("fer") })).mesa.partida, e = S.js.findIndex((j) => j.id === uid("eli"));
  M.TABLERO.forEach((q, c) => { if (M.comprable(c)) S.lotes[c] = { d: c % 2 ? e : 1 - e, n: 0, h: 0 }; });
  await db.query("update public.monopolios set partida = $2 where id = $1", [id, JSON.stringify(S)]);
  let nido = 1; for (let k = 0; k < 900; k++) nido = [nido];
  ok(/no existe/.test((await juega("eli", id, { t: "hipotecar", c: nido })).error), "una casilla escondida en mil listas no pasa");
  let mal = 0; for (let k = 0; k < 130; k++) { const q = k % 2 ? "fer" : "eli", i = k % 2 ? 1 - e : e, y = await juega(q, id, { t: "ofrecer", para: 1 - i, da: { m: 1, c: M.lotesDe(S, i) }, pide: { m: 2, c: M.lotesDe(S, 1 - i) } }); if (y.error) mal++; }
  const peso = (await db.query("select pg_column_size(partida || '{}') p from public.monopolios where id = $1", [id])).rows[0].p;
  ok(!mal && peso < 100000, `con 130 ofertas enormes la mesa sigue andando (${(peso / 1024).toFixed(0)} KB de 146)`);
  // si la pareja no puede, no se avisa que «ya se sentó»
  const antes = (await avisos()).length; x = await pide("fer", { accion: "crear", invitados: [uid("mar")], ficha: "llama", compus: 1 }); await juega("mar", x.mesa.id, { t: "novoy" });
  ok((await avisos()).slice(antes).map((y) => y.type).join() === "INSERT", "si dice «no puedo», no llega el aviso de que se sentó");
}
// ---------- las notificaciones ----------
{
  await db.query("update public.monopolios set estado = 'cancelada' where estado in ('espera', 'jugando')");
  const para = () => pushes.map((p) => Object.keys(ID).find((k) => uid(k) === p.para)).sort().join();
  const con = (quien, id, jugada, mirando) => pide(quien, { accion: "jugar", id, jugada, mirando: mirando && mirando.map(uid) });
  let x = await pide("fer", { accion: "crear", invitados: [uid("eli"), uid("mari")], ficha: "llama", apuesta: "un helado" }); const id = x.mesa.id;
  ok(para() === "eli,mari" && /^🎩 Fernando te invita/.test(pushes[0].title) && /un helado/.test(pushes[0].body), "invitar a la familia les avisa, con el nombre y la apuesta");
  await pide("eli", { accion: "crear", invitados: [uid("fer"), uid("mari")] }); ok(!pushes.length, "si la mesa ya estaba, no se avisa de nuevo");
  await con("eli", id, { t: "sentarse", ficha: "cuy" }, []); ok(!pushes.length, "mientras se sientan, nada");
  let m = (await con("mari", id, { t: "sentarse", ficha: "tortuga" }, [])).mesa, antes = m;
  const k = (i) => Object.keys(ID).find((q) => uid(q) === m.partida.js[i].id);
  ok(para() === (k(m.partida.turno) === "mari" ? "" : k(m.partida.turno)) && pushes.every((p) => /Te toca/.test(p.title)), "al empezar, se le avisa a quien parte");
  // una partida entera jugada por las tres, sin nadie mirando: cada vez que hay que esperar a alguien, le llega uno
  let jugadas = 0, turnos = 0, mal = [], tipos = new Set(), callados = 0;
  for (; jugadas < 700 && m.estado === "jugando"; jugadas++) {
    const S = M.juntar(m.partida, (await rpc("monopolio_leer", { p_id: id, p_quien: uid("fer") })).mazos), i = M.esperan(S)[0], copia = JSON.parse(JSON.stringify(S));
    copia.js[i].bot = true; const d = M.pensar(copia, azar), q = k(i);
    const mirando = jugadas % 3 ? [] : ["fer", "eli", "mari"];
    antes = m; let y = await con(q, id, d && d.i === i ? d.a : { t: "pasar" }, mirando);
    if (y.error && d && d.b) y = await con(q, id, d.b, mirando);
    if (y.error) { mal.push([S.fase, y.error, d]); break; }
    m = y.mesa; pushes.forEach((p) => tipos.add(p.title.split(" ")[0]));
    if (mirando.length) { if (pushes.length) mal.push("avisó a quien miraba"); callados++; continue; }
    if (pushes.some((p) => p.para === uid(q))) mal.push("se avisó a quien jugó");
    if (new Set(pushes.map((p) => p.para)).size !== pushes.length) mal.push("dos a la misma persona");
    if (m.estado === "jugando" && m.partida.fase === "tirar" && m.partida.turno !== antes.partida.turno) { turnos++; if (para() !== k(m.partida.turno) && m.partida.js[m.partida.turno].id !== uid(q)) mal.push(["turno sin aviso", para(), k(m.partida.turno)]); }
    if (pushes.some((p) => /undefined|null|NaN|Alguien/.test(p.title + p.body))) mal.push(pushes);
  }
  ok(!mal.length && turnos > 60, `en ${jugadas} jugadas (${turnos} cambios de turno, ${callados} con todos mirando) a cada quien le llega lo suyo: ${[...tipos].join(" ")}`); if (mal.length) console.log(JSON.stringify(mal.slice(0, 3)));
  // casos a mano
  const fila = (P, mas) => Object.assign({ estado: "jugando", jugadores: P.js.map((j) => j.id), esperan: M.esperan(P).map((i) => P.js[i].id), partida: P }, mas), base = () => { const P = JSON.parse(JSON.stringify(antes.partida)); Object.assign(P, { fase: "tirar", turno: 0, cola: [], sub: null, tratos: [] }); P.js.forEach((j) => { j.vivo = true; }); return P; };
  const ve = (A, B, quien, mirando, mas) => avisosDe({ M, antes: fila(A, mas), mesa: fila(B, mas), quien, mirando, nombres: NOMBRES });
  const A = base(), B = base(), yo = A.js[0].id, otro = A.js[1].id, ter = A.js[2].id;
  B.turno = 1; ok(ve(A, B, yo, undefined).length === 0, "una app vieja, que no dice quién mira, no le avisa a nadie"); ok(ve(A, B, yo, []).map((p) => p.para).join() === otro && ve(A, B, yo, [otro]).length === 0, "el turno, solo si no está mirando");
  B.fase = "subasta"; B.sub = { c: 39, j: -1, m: 0, fuera: [] }; let l = ve(A, B, yo, [ter]); ok(l.length === 1 && l[0].para === otro && /Subasta/.test(l[0].title) && /Muelle/.test(l[0].body), `la subasta: «${l[0].body}»`);
  const C = JSON.parse(JSON.stringify(B)); C.sub.j = 1; C.sub.m = 80; l = ve(B, C, otro, []); ok(l.length === 0, "las ofertas que siguen no repiten el aviso a quien ya lo tiene");
  const D = JSON.parse(JSON.stringify(C)); D.sub.j = 2; D.sub.m = 90; l = ve(C, D, ter, []); ok(l.length === 1 && l[0].para === otro && /van \$90/.test(l[0].body), "pero a quien le ganaron la oferta, sí");
  const X = base(); X.fase = "deuda"; X.cola = [{ de: 2, a: 0, m: 240 }]; l = ve(base(), X, yo, []); ok(l.length === 1 && l[0].para === ter && /\$240/.test(l[0].title), `una deuda: «${l[0].title}»`);
  const Y = base(); Y.tratos = [{ id: 7, de: 0, para: 1, da: {}, pide: {} }]; l = ve(base(), Y, yo, []); ok(l.length === 1 && l[0].para === otro && l[0].title === `🤝 ${NOMBRES[yo]} te ofrece un trato` && ve(Y, Y, yo, []).length === 0, `un trato, una sola vez: «${l[0].title}»`);
  const Z = base(); Z.ganador = 2; l = avisosDe({ M, antes: fila(base()), mesa: fila(Z, { estado: "terminada" }), quien: yo, mirando: [], nombres: NOMBRES }); ok(l.length === 2 && l.find((p) => p.para === ter).body === "¡Ganaste! 🏆" && l.find((p) => p.para === otro).body === `Ganó ${NOMBRES[ter]}`, "al terminar, se entera todo el mundo");
  ok(avisosDe({ M, antes: fila(base(), { estado: "espera" }), mesa: fila(B, { pareja_id: 1 }), quien: yo, mirando: [], nombres: NOMBRES }).length === 0, "la mesa de los dos al empezar la avisa la base: no llegan dos");
  await db.query("update public.monopolios set estado = 'cancelada' where estado in ('espera', 'jugando')");
  await pide("fer", { accion: "crear", invitados: [uid("mar")], ficha: "llama" }); ok(!pushes.length, "y la invitación de los dos, también");
}
ok((await db.query("select count(*)::int n from pg_publication_tables where tablename in ('monopolios', 'monopolio_mazos')")).rows[0].n === 1, "en el tiempo real va la mesa, y los mazos no");
console.log(fallas ? `\n${fallas} con problemas` : "\nTodo bien ✓");
process.exit(fallas ? 1 : 0);
