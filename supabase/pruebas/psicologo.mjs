// Prueba «Tu espacio» (psicologo.sql) en un Postgres local (PGlite, sin Docker y sin tocar la base real):
// que lo tengan Fernando y Martina, cada uno aparte (ninguno lee lo del otro, ni alguien sin sesión), el turno de Claude,
// el cierre, que no salga ningún aviso y que se pueda repetir. stub-schema.sql imita lo justo de Supabase.
//   npm install && node psicologo.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const ID = { fer: "f1", mar: "a2", eli: "e3" };
const uid = (k) => `00000000-0000-0000-0000-0000000000${ID[k]}`;
let fallas = 0;
const ok = (cond, txt) => { console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };

// Corre algo como una de las cuentas (con las reglas de RLS), como alguien sin sesión (anon) o como la función (service role)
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
const cuantas = async (quien, tabla) => (await como(quien, `select count(*)::int n from public.${tabla}`)).rows[0].n;
const eventos = async () => (await db.query("select count(*)::int n from public.eventos")).rows[0].n;

await db.exec(leer("./stub-schema.sql"));
await db.exec(leer("../schema.sql"));
for (const [k, usuario, nombre] of [["fer", "fernando", "Fernando"], ["mar", "martina", "Martina"], ["eli", "eli", "Eli"]]) {
  await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [uid(k), `${usuario}@nosotros.invalid`]);
  await db.query("insert into public.perfiles (id, nombre) values ($1, $2)", [uid(k), nombre]);
}
await como("fer", "select public.entrar_pareja()");
await como("mar", "select public.entrar_pareja()");
const SQL = leer("../psicologo.sql");
await db.exec(SQL);
await db.exec(SQL); // se puede repetir sin errores (y nadie queda dos veces)
ok(true, "psicologo.sql corre dos veces seguidas sin error");
const eventosAntes = await eventos();

// ---- quién lo tiene: Fernando y Martina, cada uno con lo suyo ----
const solo = async (quien, tabla) => (await como(quien, `select usuario_id from public.${tabla}`)).rows;
ok((await uno("fer", "select public.psico_puedo() as v")).v === true, "Fernando tiene su espacio");
ok((await uno("mar", "select public.psico_puedo() as v")).v === true, "Martina tiene el suyo");
ok((await uno("eli", "select public.psico_puedo() as v")).v === false, "nadie más lo tiene");
const filasP = await solo("fer", "psico_permitidos"), filasM = await solo("mar", "psico_permitidos");
ok(filasP.length === 1 && filasP[0].usuario_id === uid("fer"), "Fernando ve solo su fila de permitido");
ok(filasM.length === 1 && filasM[0].usuario_id === uid("mar"), "Martina ve solo la suya (ninguno sabe si el otro tiene espacio)");
ok(await cuantas("eli", "psico_permitidos") === 0, "alguien sin espacio no ve a nadie");
const trato = (await db.query("select u.email, p.trato from public.psico_permitidos p join auth.users u on u.id = p.usuario_id order by 1")).rows;
ok(trato.length === 2 && trato[0].trato === "el" && trato[1].trato === "ella", "Claude le habla a Fernando en masculino y a Martina en femenino (y nadie quedó dos veces)");
ok(!!(await falla("anon", "select public.psico_puedo()")), "sin sesión no se puede ni preguntar");

// ---- abrir ----
const s1 = await uno("fer", "select * from public.psico_abrir()");
ok(s1.numero === 1 && s1.estado === "abierta" && s1.usuario_id === uid("fer"), "Fernando abre su sesión 1");
ok((await uno("fer", "select * from public.psico_abrir()")).id === s1.id, "si vuelve a tocar «Empezar», cae en la misma");
const sm = await uno("mar", "select * from public.psico_abrir()");
ok(sm.numero === 1 && sm.id !== s1.id && sm.usuario_id === uid("mar"), "Martina abre SU sesión 1, aparte (no cae en la de Fernando)");
ok((await uno("eli", "select * from public.psico_abrir()")).id === null, "alguien sin permiso no puede abrir una");

// ---- escribir ----
const m1 = await uno("fer", "select * from public.psico_escribir($1, $2)", [s1.id, "  Hoy llego con un 5  "]);
ok(m1.texto === "Hoy llego con un 5" && m1.de_claude === false, "Fernando escribe (sin espacios de más)");
ok((await uno("fer", "select * from public.psico_escribir($1, '   ')", [s1.id])).id === null, "un mensaje vacío no se guarda");
const mm = await uno("mar", "select * from public.psico_escribir($1, $2)", [sm.id, "Lo mío es privado"]);
ok(mm.id !== null && mm.usuario_id === uid("mar"), "Martina escribe en la suya");
ok((await uno("mar", "select * from public.psico_escribir($1, 'hola')", [s1.id])).id === null, "Martina no puede escribir en la sesión de Fernando");
ok((await uno("fer", "select * from public.psico_escribir($1, 'hola')", [sm.id])).id === null, "Fernando no puede escribir en la sesión de Martina");
ok(!!(await falla("fer", "insert into public.psico_mensajes (sesion_id, usuario_id, de_claude, texto) values ($1, $2, true, 'falso Claude')", [s1.id, uid("fer")])),
  "nadie escribe directo en la tabla (ni haciéndose pasar por Claude)");
ok(!!(await falla("fer", "update public.psico_sesiones set estado = 'cerrada' where id = $1", [s1.id])), "nadie cambia la sesión directo");

// ---- cada uno lee solo lo suyo ----
await como("funcion", "insert into public.psico_perfil (usuario_id, formulacion) values ($1, '{\"quien_eres\":\"x\"}'), ($2, '{\"quien_eres\":\"y\"}')", [uid("fer"), uid("mar")]);
for (const t of ["psico_sesiones", "psico_mensajes", "psico_perfil"]) {
  const deF = await solo("fer", t), deM = await solo("mar", t);
  ok(deF.length === 1 && deF.every((r) => r.usuario_id === uid("fer")), `Fernando lee solo lo suyo en ${t}`);
  ok(deM.length === 1 && deM.every((r) => r.usuario_id === uid("mar")), `Martina lee solo lo suyo en ${t}`);
  ok(await cuantas("eli", t) === 0, `nadie más ve nada en ${t}`);
  ok(!!(await falla("anon", `select count(*) from public.${t}`)), `sin sesión, ${t} ni se puede consultar`);
}
ok((await uno("fer", "select count(*)::int n from public.psico_mensajes where sesion_id = $1", [sm.id])).n === 0, "aunque Fernando sepa el id de la sesión de Martina, no ve sus mensajes");
ok((await uno("mar", "select public.psico_descartar($1) as v", [s1.id])).v === false, "Martina no puede descartar la sesión de Fernando");
ok((await uno("fer", "select public.psico_descartar($1) as v", [sm.id])).v === false, "Fernando no puede descartar la de Martina");
ok((await uno("eli", "select public.psico_borrar_todo() as n")).n === 0, "si alguien más toca «borrar todo», no borra nada de nadie");
ok(await cuantas("fer", "psico_mensajes") === 1 && await cuantas("mar", "psico_mensajes") === 1, "lo de los dos sigue intacto");

// ---- el turno de Claude (función) ----
ok(!!(await falla("fer", "select public.psico_tomar_turno($1)", [s1.id])), "la app no puede tomar el turno de Claude");
ok((await uno("funcion", "select public.psico_tomar_turno($1) as v", [s1.id])).v === true, "la función toma el turno");
ok((await uno("funcion", "select public.psico_tomar_turno($1) as v", [s1.id])).v === false, "una segunda llamada no puede tomarlo a la vez");
await como("funcion", "insert into public.psico_mensajes (sesion_id, usuario_id, de_claude, texto) values ($1, $2, true, 'Hola, Fernando')", [s1.id, uid("fer")]);
await como("funcion", "select public.psico_soltar_turno($1)", [s1.id]);
ok((await uno("fer", "select pensando_desde from public.psico_sesiones where id = $1", [s1.id])).pensando_desde === null, "al soltar el turno ya no está «escribiendo»");
await db.query("update public.psico_sesiones set pensando_desde = now() - interval '3 minutes' where id = $1", [s1.id]);
ok((await uno("funcion", "select public.psico_tomar_turno($1) as v", [s1.id])).v === true, "un turno colgado se puede volver a tomar");
await como("funcion", "select public.psico_soltar_turno($1)", [s1.id]);

// ---- terminar ----
ok((await uno("fer", "select public.psico_descartar($1) as v", [s1.id])).v === false, "una sesión en la que ya escribió no se descarta");
ok((await uno("funcion", "select public.psico_empezar_cierre($1) as v", [s1.id])).v === true, "la función empieza el cierre");
ok((await uno("funcion", "select public.psico_empezar_cierre($1) as v", [s1.id])).v === false, "no se cierra dos veces a la vez");
ok((await uno("fer", "select * from public.psico_escribir($1, 'una cosa más')", [s1.id])).id === null, "mientras se resume ya no se escribe");
await como("funcion", "update public.psico_sesiones set estado = 'cerrada', tema = 'El trabajo', cerrada_en = now(), pensando_desde = null where id = $1", [s1.id]);
const s2 = await uno("fer", "select * from public.psico_abrir()");
ok(s2.numero === 2 && s2.id !== s1.id, "después de cerrar, la siguiente es la número 2");
ok((await uno("fer", "select public.psico_descartar($1) as v", [s2.id])).v === true, "una recién abierta, sin escribir, se descarta");

// ---- herramientas: ¿cómo estás hoy? ----
const d1 = await uno("fer", "select * from public.psico_anotar_dia(current_date, 6, array['calma','ansiedad','inventada','calma'], '  dormí poco  ')");
ok(d1.animo === 6 && d1.nota === "dormí poco" && JSON.stringify(d1.emociones) === JSON.stringify(["ansiedad", "calma"]),
  "Fernando anota cómo está hoy (las emociones, solo las de la lista y sin repetir)");
const d2 = await uno("fer", "select * from public.psico_anotar_dia(current_date, 8, '{}', '')");
ok(d2.animo === 8 && d2.nota === null && await cuantas("fer", "psico_diario") === 1, "si lo corrige el mismo día, se reemplaza (uno por día)");
ok((await uno("fer", "select * from public.psico_anotar_dia(current_date - 3, 4, null, null)")).animo === 4, "puede anotar un día que se le olvidó");
ok((await uno("fer", "select * from public.psico_anotar_dia(current_date - 30, 4, null, null)")).animo === null, "pero no un mes atrás");
ok((await uno("fer", "select * from public.psico_anotar_dia(current_date, 11, null, null)")).animo === null, "el ánimo va de 0 a 10");
ok((await uno("eli", "select * from public.psico_anotar_dia(current_date, 5, null, null)")).animo === null, "alguien sin espacio no puede anotar");
await como("mar", "select public.psico_anotar_dia(current_date, 3, array['tristeza'], 'lo mío')");
ok(!!(await falla("fer", "insert into public.psico_diario (usuario_id, dia, animo) values ($1, current_date - 5, 9)", [uid("fer")])), "nadie escribe directo en el diario");

// ---- herramientas: la revisión de cada dos semanas ----
const phq = await uno("fer", "select * from public.psico_responder_cuestionario('phq9', array[1,2,1,0,3,1,0,0,0])");
ok(phq.puntaje === 8 && phq.tipo === "phq9", "el PHQ-9 suma sus 9 respuestas (8)");
const phq2 = await uno("fer", "select * from public.psico_responder_cuestionario('phq9', array[1,2,1,0,3,1,0,0,1])");
ok(phq2.id === phq.id && phq2.puntaje === 9, "si lo repite el mismo día, se reemplaza (no se duplica)");
ok((await uno("fer", "select * from public.psico_responder_cuestionario('gad7', array[3,3,3,3,3,3,3])")).puntaje === 21, "el GAD-7 llega hasta 21");
ok((await uno("fer", "select * from public.psico_responder_cuestionario('who5', array[3,2,3,1,4])")).puntaje === 52, "el WHO-5 se lee de 0 a 100 (13 × 4 = 52)");
ok((await uno("fer", "select * from public.psico_responder_cuestionario('phq9', array[1,2,1])")).id === null, "con respuestas de menos no se guarda");
ok((await uno("fer", "select * from public.psico_responder_cuestionario('gad7', array[4,0,0,0,0,0,0])")).id === null, "en el GAD-7 no hay respuestas mayores que 3");
ok((await uno("fer", "select * from public.psico_responder_cuestionario('otro', array[1])")).id === null, "solo los tres cuestionarios conocidos");
await db.query("update public.psico_cuestionarios set creado_en = now() - interval '15 days' where id = $1", [phq.id]);
ok((await uno("fer", "select * from public.psico_responder_cuestionario('phq9', array[0,1,0,0,1,0,0,0,0])")).id !== phq.id, "dos semanas después queda una revisión nueva (para ver el avance)");
await como("mar", "select public.psico_responder_cuestionario('who5', array[5,5,5,5,5])");

// ---- herramientas: plan de seguridad ----
const plan = await uno("fer", "select * from public.psico_guardar_plan($1)", [JSON.stringify({ senales: "  no duermo  ", razones: "mi familia", inventado: "x", calmarme: "" })]);
ok(plan.plan.senales === "no duermo" && plan.plan.razones === "mi familia" && !("inventado" in plan.plan) && !("calmarme" in plan.plan),
  "el plan guarda solo sus partes conocidas, sin espacios ni vacíos");
ok((await uno("fer", "select * from public.psico_guardar_plan($1)", [JSON.stringify({ senales: "otra" })])).plan.senales === "otra" && await cuantas("fer", "psico_plan") === 1, "se puede corregir");
await como("mar", "select public.psico_guardar_plan('{\"razones\":\"lo mío\"}')");

// ---- herramientas: la tarea y el recordatorio ----
await db.query("update public.psico_sesiones set tarea = 'Caminar 10 minutos' where id = $1", [s1.id]);
ok((await uno("fer", "select * from public.psico_marcar_tarea($1, 'a_medias')", [s1.id])).tarea_estado === "a_medias", "marca cómo le fue con la tarea");
ok((await uno("fer", "select * from public.psico_marcar_tarea($1, 'inventado')", [s1.id])).id === null, "solo hecha, a medias o pendiente");
ok((await uno("mar", "select * from public.psico_marcar_tarea($1, 'hecha')", [s1.id])).id === null, "Martina no puede marcar la tarea de Fernando");
ok((await uno("fer", "select tarea_estado from public.psico_sesiones where id = $1", [s1.id])).tarea_estado === "a_medias", "(sigue como la dejó él)");
ok((await uno("fer", "select * from public.psico_poner_recordatorio(21)")).hora === 21, "activa un recordatorio a las 21");
ok((await uno("fer", "select * from public.psico_poner_recordatorio(25)")).hora === null, "la hora va de 0 a 23");
await como("mar", "select public.psico_poner_recordatorio(9)");

// ---- herramientas: cada uno ve solo lo suyo ----
for (const t of ["psico_diario", "psico_cuestionarios", "psico_plan", "psico_recordatorio"]) {
  const deF = await solo("fer", t), deM = await solo("mar", t);
  ok(deF.length >= 1 && deF.every((r) => r.usuario_id === uid("fer")), `Fernando lee solo lo suyo en ${t}`);
  ok(deM.length >= 1 && deM.every((r) => r.usuario_id === uid("mar")), `Martina lee solo lo suyo en ${t}`);
  ok(await cuantas("eli", t) === 0, `nadie más ve nada en ${t}`);
  ok(!!(await falla("anon", `select count(*) from public.${t}`)), `sin sesión, ${t} ni se puede consultar`);
}
ok((await uno("fer", "select * from public.psico_poner_recordatorio(null)")).hora === null && await cuantas("fer", "psico_recordatorio") === 0, "apaga el recordatorio");
ok((await como("funcion", "select count(*)::int n from public.psico_recordatorio")).rows[0].n === 1, "(el de Martina sigue: la función lo ve para mandarlo)");

// ---- sin avisos ----
ok(await eventos() === eventosAntes, "nada de esto escribe en `eventos`: no hay avisos ni notificaciones para el otro");

// ---- borrar todo ----
ok((await uno("fer", "select public.psico_borrar_todo() as n")).n === 1, "Fernando borra todo su espacio");
ok(await cuantas("fer", "psico_sesiones") === 0 && await cuantas("fer", "psico_mensajes") === 0 && await cuantas("fer", "psico_perfil") === 0,
  "no queda nada: ni sesiones, ni mensajes, ni lo que Claude entendió");
ok(await cuantas("fer", "psico_diario") === 0 && await cuantas("fer", "psico_cuestionarios") === 0 && await cuantas("fer", "psico_plan") === 0,
  "ni su diario, ni sus revisiones, ni su plan de seguridad");
ok((await uno("fer", "select public.psico_puedo() as v")).v === true, "y sigue teniendo su espacio para empezar de nuevo");
ok(await cuantas("mar", "psico_sesiones") === 1 && await cuantas("mar", "psico_perfil") === 1, "borrar lo de Fernando no toca nada de Martina");
ok(await cuantas("mar", "psico_diario") === 1 && await cuantas("mar", "psico_cuestionarios") === 1 && await cuantas("mar", "psico_plan") === 1
  && await cuantas("mar", "psico_recordatorio") === 1, "ni sus herramientas");

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
