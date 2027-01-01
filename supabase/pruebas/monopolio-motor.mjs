// Prueba el motor del Monopolio (public/juegos/monopolio-motor.js) en Node, sin base ni pantalla: cada regla con los
// dados arreglados, y cientos de partidas enteras entre compus revisando que nada se pierda ni se invente.
//   node monopolio-motor.mjs reglas            (cada regla)
//   node monopolio-motor.mjs partidas 0 60     (de la partida 0 a la 59; se puede repartir en varios a la vez)
//   node monopolio-motor.mjs                   (todo, con 60 partidas)
import { readFileSync } from "node:fs";
const cargar = (f) => { const g = {}; new Function("window", "module", readFileSync(new URL(f, import.meta.url), "utf8"))(g, undefined); return g.MonopolioMotor; };
const M = cargar("../../public/juegos/monopolio-motor.js");
let fallas = 0;
const ok = (cond, txt) => { if (!cond || !process.env.CALLADO) console.log(`${cond ? "OK " : "MAL"} ${txt}`); if (!cond) fallas++; };

// ---------- azar arreglado ----------
// dados(3, 4, …): lo que va saliendo; al acabarse, sigue un azar normal
function semilla(n) { let s = n >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dados(...v) { const q = v.slice(), r = semilla(7); return () => (q.length ? (q.shift() - 0.5) / 6 : r()); }
const ID = ["fer", "eli", "mari", "otra"];
// Una mesa lista para probar: n personas, parte la primera y con todo a mano para cambiarlo
function mesa(n = 2, cambios = {}) {
  const S = M.nueva({ asientos: ID.slice(0, n).map((id, i) => ({ id, ficha: M.FICHAS[i].id })), azar: semilla(1) });
  S.inicio = 0; S.turno = 0;
  return Object.assign(S, cambios);
}
const dar = (S, i, ...cs) => { cs.forEach((c) => { S.lotes[c] = { d: i, n: 0, h: 0 }; }); return S; };
const va = (S, quien, a, azar = semilla(3), ahora = Date.now()) => { const r = M.aplicar(S, ID[quien], a, azar, ahora); if (!r.ok) throw new Error(`${a.t}: ${r.por}`); return r.S; };
const no = (S, quien, a, azar = semilla(3), ahora = Date.now()) => { const r = M.aplicar(S, ID[quien], a, azar, ahora); return r.ok ? null : r.por; };
const plata = (S) => S.js.map((j) => j.plata).join(",");
// pone arriba del mazo la carta k
const arriba = (S, z, k) => { S.mazos[z] = [k].concat(S.mazos[z].filter((x) => x !== k)); return S; };

const [QUE = "todo", DESDE = 0, HASTA = 60] = process.argv.slice(2);
if (QUE !== "partidas") {
// ---------- el tablero ----------
const T = M.TABLERO;
ok(T.length === 40 && T.filter((q) => q.t === "calle").length === 22 && M.TRENES.every((c) => T[c].t === "tren") && M.SERVICIOS.every((c) => T[c].t === "servicio"), "40 casillas: 22 calles, 4 estaciones y 2 servicios");
ok(T.reduce((s, q) => s + (q.p || 0), 0) === 5690, "los precios son los tradicionales (suman $5690)");
ok(Object.values(M.GRUPOS).every((g) => g.lotes.every((c) => T[c].t === "calle" && T[c].r.length === 6)) && T.filter((q) => q.g).every((q) => M.GRUPOS[q.g].lotes.includes(T.indexOf(q))), "cada calle está en su color, con sus 6 rentas");
ok(M.SUERTE.length === 16 && M.ARCA.length === 16, "16 cartas de Suerte y 16 del Arca");
ok([0, 10, 20, 30].map((c) => T[c].t).join() === "salida,carcel,libre,policia", "las cuatro esquinas");

// ---------- comenzar ----------
{
  let S = M.abrir({ quien: "fer", ficha: "llama", invitados: ["eli", "mari"], compus: 1, largo: 0 });
  ok(S.fase === "espera" && M.resumen(S).esperan.join() === "eli,mari" && M.resumen(S).estado === "espera", "al invitar se espera a quienes faltan");
  ok(M.aplicar(S, "eli", { t: "sentarse", ficha: "llama" }, semilla(1)).por, "no se puede elegir una ficha que ya tiene alguien");
  S = M.aplicar(S, "eli", { t: "sentarse", ficha: "tortuga" }, semilla(1)).S;
  ok(S.fase === "espera", "con uno que falta, todavía no empieza");
  const S2 = M.aplicar(S, "mari", { t: "sentarse", ficha: "cuy" }, semilla(1)).S;
  ok(S2.fase === "tirar" && S2.js.length === 4 && S2.js.every((j) => j.plata === 1500 && j.pos === 0) && new Set(S2.js.map((j) => j.ficha)).size === 4, "al sentarse todos empieza: $1500 cada uno, en la Salida y con fichas distintas");
  const o = S2.log[0], ult = o.tiros[0];
  ok(o.t === "orden" && S2.turno === o.j && Math.max(...ult.map((x) => x[1] + x[2])) === ult.find((x) => x[0] === o.j)[1] + ult.find((x) => x[0] === o.j)[2], "parte quien saca el número más alto");
  const S3 = M.aplicar(S, "fer", { t: "empezar" }, semilla(1)).S;
  ok(S3.js.length === 3 && !S3.js.some((j) => j.id === "mari"), "quien invitó puede empezar sin quien no se sentó");
  ok(M.aplicar(S, "eli", { t: "empezar" }, semilla(1)).por, "solo quien invitó puede empezar antes");
  ok(M.aplicar(M.abrir({ quien: "fer", invitados: ["eli"], compus: 0 }), "eli", { t: "novoy" }, semilla(1)).S.fase === "cancelada", "si entre dos alguien dice que no, se cancela");
  ok(!M.abrir({ quien: "fer", invitados: [], compus: 0 }) && !M.abrir({ quien: "a", invitados: ["b", "c", "d", "e"], compus: 2 }), "ni una persona sola ni más de 6");
  const p = M.separar(S2);
  ok(!("mazos" in p.partida) && p.mazos.s.length === 16 && !JSON.stringify(p.partida).includes("mazos"), "el orden de las cartas va aparte: no se ve");
}

// ---------- tirar, comprar y la Salida ----------
{
  let S = va(mesa(), 0, { t: "tirar" }, dados(1, 2));
  ok(S.js[0].pos === 3 && S.fase === "comprar" && M.esperan(S).join() === "0", "1 + 2: cae en la 3, que está libre, y puede comprarla");
  ok(no(S, 1, { t: "comprar" }) && no(S, 0, { t: "tirar" }), "nadie más la compra y no puede tirar otra vez");
  S = va(S, 0, { t: "comprar" });
  ok(S.js[0].plata === 1440 && S.lotes[3].d === 0 && S.fase === "fin", "la compra por $60 y le queda pasar los dados");
  S = va(S, 0, { t: "terminar" });
  ok(S.turno === 1 && S.fase === "tirar", "le toca al otro");
  S = va(S, 1, { t: "tirar" }, dados(1, 2));
  ok(plata(S) === "1444,1496", "el otro cae ahí y le paga $4");
  S = mesa(); S.js[0].pos = 38;
  S = va(S, 0, { t: "tirar" }, dados(2, 3));
  ok(S.js[0].pos === 3 && S.js[0].plata === 1700, "al pasar por la Salida cobra $200");
  S = mesa(); S.js[0].pos = 35; S = va(S, 0, { t: "tirar" }, dados(2, 3));
  ok(S.js[0].pos === 0 && S.js[0].plata === 1700, "y al caer justo en ella también");
  S = va(mesa(), 0, { t: "tirar" }, dados(1, 3));
  ok(S.js[0].plata === 1300 && S.fase === "fin", "impuesto a la renta: $200");
  S = mesa(); S.js[0].pos = 35; S = va(S, 0, { t: "tirar" }, dados(1, 2));
  ok(S.js[0].plata === 1400, "impuesto de lujo: $100");
  S = mesa(); S.js[0].plata = 50; S = va(S, 0, { t: "tirar" }, dados(1, 2));
  ok(no(S, 0, { t: "comprar" }) && S.fase === "comprar", "sin plata no puede comprar (pero sí hipotecar algo o subastarla)");
}

// ---------- dobles y cárcel ----------
{
  let S = dar(mesa(), 0, 4 - 1, 6, 8, 9, 11, 12, 13, 14);
  S = va(S, 0, { t: "tirar" }, dados(3, 3));
  ok(S.fase === "tirar" && S.turno === 0 && S.js[0].pos === 6, "con dobles tira otra vez");
  S = va(S, 0, { t: "tirar" }, dados(1, 1));
  ok(S.js[0].pos === 8 && S.fase === "tirar", "segundos dobles: otra más");
  S = va(S, 0, { t: "tirar" }, dados(2, 2));
  ok(S.js[0].pos === 10 && S.js[0].preso === 1 && S.fase === "fin", "terceros dobles: a la cárcel, sin avanzar");
  S = va(va(S, 0, { t: "terminar" }), 1, { t: "tirar" }, dados(4, 6)); // visita la cárcel
  ok(S.js[1].pos === 10 && !S.js[1].preso, "caer en la cárcel es solo de visita");
  S = va(S, 1, { t: "terminar" });
  let P = va(S, 0, { t: "tirar" }, dados(1, 2));
  ok(P.js[0].preso === 2 && P.js[0].pos === 10 && P.fase === "fin", "preso y sin dobles: se queda");
  P = va(S, 0, { t: "tirar" }, dados(3, 3));
  ok(!P.js[0].preso && P.js[0].pos === 16 && P.base === "fin", "preso y con dobles: sale, avanza y no tira de nuevo");
  P = va(S, 0, { t: "fianza" });
  ok(!P.js[0].preso && P.js[0].plata === 1450 && P.fase === "tirar", "paga $50 y tira");
  P = JSON.parse(JSON.stringify(S)); P.js[0].salvos = ["s"]; P.mazos.s = P.mazos.s.filter((k) => k !== 8);
  P = va(P, 0, { t: "salvo" });
  ok(!P.js[0].preso && P.js[0].plata === 1500 && P.mazos.s.length === 16 && P.mazos.s[15] === 8, "usa su carta y vuelve al fondo del mazo");
  P = JSON.parse(JSON.stringify(S)); P.js[0].preso = 3; P = va(P, 0, { t: "tirar" }, dados(1, 2));
  ok(!P.js[0].preso && P.js[0].pos === 13 && P.js[0].plata === 1450, "al tercer intento sin dobles paga $50 y avanza lo que salió");
  P = JSON.parse(JSON.stringify(S)); P.js[0].preso = 3; P.js[0].plata = 20; P = va(P, 0, { t: "tirar" }, dados(1, 2));
  ok(P.fase === "deuda" && P.js[0].preso && no(P, 0, { t: "pagar" }), "si no le alcanza para la fianza, queda debiendo");
  P = va(va(P, 0, { t: "hipotecar", c: 6 }), 0, { t: "pagar" });
  ok(P.js[0].pos === 13 && !P.js[0].preso && P.js[0].plata === 20, "hipoteca, paga y avanza");
  S = mesa(); S.js[0].pos = 27; S = va(S, 0, { t: "tirar" }, dados(1, 2));
  ok(S.js[0].pos === 10 && S.js[0].preso === 1 && S.js[0].plata === 1500, "la casilla «¡A la cárcel!» manda preso sin cobrar la Salida");
  S = dar(mesa(), 0, 11); S.js[0].pos = 10; S.js[0].preso = 1; S.turno = 1; S.js[1].pos = 1; S = va(S, 1, { t: "tirar" }, dados(4, 6));
  ok(S.js[0].plata === 1510, "desde la cárcel se siguen cobrando las rentas");
}

// ---------- rentas ----------
{
  const R = (S, c, suma, x) => M.renta(S, c, suma, x);
  let S = dar(mesa(), 1, 1);
  ok(R(S, 1, 7) === 2, "una calle suelta: la renta base");
  dar(S, 1, 3); ok(R(S, 1, 7) === 4 && R(S, 3, 7) === 8, "con el color completo: el doble");
  S.lotes[1].n = 3; ok(R(S, 1, 7) === 90 && R(S, 3, 7) === 8, "con 3 casas: $90 (y la otra sigue al doble)");
  S.lotes[1].n = 5; ok(R(S, 1, 7) === 250, "con hotel: $250");
  S.lotes[3].h = 1; ok(R(S, 3, 7) === 0, "hipotecada no cobra");
  S = dar(mesa(), 1, 5); const t = [R(S, 5, 7)]; dar(S, 1, 15); t.push(R(S, 5, 7)); dar(S, 1, 25); t.push(R(S, 5, 7)); dar(S, 1, 35); t.push(R(S, 5, 7));
  ok(t.join() === "25,50,100,200" && R(S, 5, 7, { doble: true }) === 400, "ferrocarriles: 25, 50, 100, 200 (y el doble con la carta)");
  S = dar(mesa(), 1, 12); ok(R(S, 12, 7) === 28, "un servicio: 4 veces los dados"); dar(S, 1, 28); ok(R(S, 12, 7) === 70, "los dos: 10 veces");
}

// ---------- las cartas ----------
{
  const saca = (z, k, pre = (x) => x, n = 2, tira = [3, 4]) => { const S = pre(arriba(mesa(n), z, k)); S.js[0].pos = z === "s" ? 0 : 26; return va(S, 0, { t: "tirar" }, dados(...tira)); };
  let S = saca("s", 0); ok(S.js[0].pos === 39 && S.fase === "comprar", "Suerte: avanza a la 39 y la puede comprar");
  S = saca("s", 1); ok(S.js[0].pos === 0 && S.js[0].plata === 1700, "Suerte: a la Salida, cobra $200");
  S = saca("s", 4, (x) => dar(x, 1, 15)); ok(S.js[0].pos === 15 && plata(S) === "1450,1550", "Suerte: al ferrocarril más cercano, paga el doble ($50)");
  S = saca("s", 4); ok(S.js[0].pos === 15 && S.fase === "comprar", "…y si está libre la puede comprar");
  S = saca("s", 6, (x) => dar(x, 1, 12), 2, [3, 4, 2, 4]); ok(S.js[0].pos === 12 && plata(S) === "1440,1560", "Suerte: al servicio más cercano, tira de nuevo (6) y paga 10 veces");
  S = saca("s", 9); ok(S.js[0].pos === 4 && S.js[0].plata === 1300, "Suerte: retrocede tres (cae en el impuesto)");
  S = saca("s", 10); ok(S.js[0].preso === 1 && S.js[0].pos === 10, "Suerte: a la cárcel");
  S = saca("s", 8); ok(S.js[0].salvos.join() === "s" && S.mazos.s.length === 15, "Suerte: guarda la carta para salir de la cárcel");
  S = saca("s", 11, (x) => { dar(x, 0, 1, 3, 37, 39); x.lotes[1].n = 5; x.lotes[37].n = 3; x.lotes[39].n = 2; return x; }); ok(S.js[0].plata === 1500 - 125 - 100, "Suerte: arreglos de $25 por casa y $100 por hotel");
  S = saca("s", 14, undefined, 4); ok(plata(S) === "1350,1550,1550,1550", "Suerte: paga $50 a cada uno");
  S = saca("s", 2); ok(S.js[0].pos === 24 && S.js[0].plata === 1500, "Suerte: avanza a la 24 sin pasar por la Salida");
  S = saca("a", 8, undefined, 4); ok(plata(S) === "1530,1490,1490,1490", "Arca: en tu cumpleaños cada uno te da $10");
  S = saca("a", 1); ok(S.js[0].plata === 1700 && S.mazos.a[15] === 1, "Arca: el banco se equivoca, +$200 (y la carta va al fondo)");
  S = saca("a", 13, (x) => { dar(x, 0, 1, 3); x.lotes[1].n = 5; x.lotes[3].n = 4; return x; }); ok(S.js[0].plata === 1500 - 160 - 115, "Arca: calles, $40 por casa y $115 por hotel");
  S = saca("a", 8, (x) => { x.js[1].plata = 5; return x; }); ok(S.fase === "deuda" && M.esperan(S).join() === "1", "si alguien no puede dar los $10, la mesa lo espera a él");
  S = va(S, 1, { t: "quebrar" }); ok(S.fase === "terminada" && S.ganador === 0 && S.js[0].plata === 1505, "…y si no puede, pierde y entrega lo que tenía");
}

// ---------- casas y hoteles ----------
{
  let S = dar(mesa(), 0, 1); ok(no(S, 0, { t: "construir", c: 1 }), "sin el color completo no se construye");
  dar(S, 0, 3); S = va(S, 0, { t: "construir", c: 1 });
  ok(S.lotes[1].n === 1 && S.js[0].plata === 1450 && S.casas === 31, "una casa: $50 y queda una menos en el banco");
  ok(no(S, 0, { t: "construir", c: 1 }), "hay que construir parejo");
  ok(no(S, 0, { t: "hipotecar", c: 3 }), "con casas en el color no se hipoteca");
  for (let k = 0; k < 7; k++) S = va(S, 0, { t: "construir", c: k % 2 ? 1 : 3 });
  ok(S.lotes[1].n === 4 && S.lotes[3].n === 4 && S.casas === 24, "cuatro y cuatro");
  S = va(S, 0, { t: "construir", c: 1 });
  ok(S.lotes[1].n === 5 && S.casas === 28 && S.hoteles === 11, "el hotel devuelve 4 casas al banco");
  ok(no(S, 0, { t: "construir", c: 1 }) && no(S, 0, { t: "vender", c: 3 }), "no hay nada más que un hotel, y se vende parejo");
  let P = va(S, 0, { t: "vender", c: 1 });
  ok(P.lotes[1].n === 4 && P.casas === 24 && P.hoteles === 12 && P.js[0].plata === S.js[0].plata + 25, "vender el hotel: $25 y vuelve a 4 casas");
  P = JSON.parse(JSON.stringify(S)); P.casas = 2;
  ok(no(P, 0, { t: "vender", c: 1 }), "sin 4 casas en el banco no se puede cambiar el hotel");
  P = va(P, 0, { t: "demoler", g: "cafe" }); ok(!P.lotes[1].n && !P.lotes[3].n && P.js[0].plata === S.js[0].plata + 225 && P.casas === 6, "pero sí vender todo el color de una vez");
  P = JSON.parse(JSON.stringify(S)); P.casas = 0; dar(P, 0, 6, 8, 9); ok(/casas/.test(no(P, 0, { t: "construir", c: 6 })), "cuando se acaban las 32 casas, no hay más");
  P = va(P, 1 - 1, { t: "hipotecar", c: 6 }); ok(P.lotes[6].h && P.js[0].plata === S.js[0].plata + 50, "hipotecar da la mitad del precio");
  P.casas = 5; ok(/hipoteca/.test(no(P, 0, { t: "construir", c: 8 })), "con una hipotecada en el color no se construye");
  const Q = va(P, 0, { t: "levantar", c: 6 }); ok(!Q.lotes[6].h && Q.js[0].plata === P.js[0].plata - 55, "levantarla cuesta la hipoteca más 10 % ($55)");
  P = dar(mesa(), 0, 1, 3); P.turno = 1; ok(!no(P, 0, { t: "construir", c: 1 }), "también se construye entre los turnos de los demás");
}

// ---------- subastas ----------
{
  let S = va(va(mesa(3), 0, { t: "tirar" }, dados(1, 2)), 0, { t: "subastar" });
  ok(S.fase === "subasta" && S.sub.c === 3 && M.esperan(S).join() === "0,1,2", "si no la quiere, se subasta entre todos (también quien no la compró)");
  S = va(S, 1, { t: "pujar", m: 10 });
  ok(no(S, 0, { t: "pujar", m: 10 }) && no(S, 1, { t: "pujar", m: 20 }) && no(S, 1, { t: "pasar" }), "hay que subir la puja y no se puede competir con uno mismo");
  S = va(S, 0, { t: "pasar" }); ok(no(S, 0, { t: "pujar", m: 50 }), "quien se retira ya no vuelve");
  S = va(S, 2, { t: "pujar", m: 25 }); S = va(S, 1, { t: "pasar" });
  ok(S.fase === "fin" && S.lotes[3].d === 2 && S.js[2].plata === 1475 && S.turno === 0, "se la lleva la puja más alta y sigue el turno");
  S = va(va(mesa(), 0, { t: "tirar" }, dados(1, 2)), 0, { t: "subastar" }); S = va(va(S, 0, { t: "pasar" }), 1, { t: "pasar" });
  ok(S.fase === "fin" && !S.lotes[3], "si nadie puja, queda para el banco");
  S = mesa(); S.js[1].plata = 30; S = va(va(S, 0, { t: "tirar" }, dados(1, 2)), 0, { t: "subastar" }); S = va(S, 0, { t: "pujar", m: 30 });
  ok(S.fase === "fin" && S.lotes[3].d === 0, "si el otro ya no puede ofrecer más, termina al tiro");
}

// ---------- tratos ----------
{
  let S = dar(dar(mesa(3), 0, 1, 6), 1, 3); S.js[1].salvos = ["a"]; S.lotes[6].h = 1;
  ok(no(S, 0, { t: "ofrecer", para: 1, da: { m: 100 }, pide: {} }) && no(S, 0, { t: "ofrecer", para: 1, da: { c: [3] }, pide: { m: 1 } }), "un trato lleva algo de cada lado, y solo se ofrece lo propio");
  let P = va(S, 0, { t: "ofrecer", para: 1, da: { m: 100, c: [6] }, pide: { c: [3], s: 1 } });
  ok(P.tratos.length === 1 && P.fase === "tirar" && P.turno === 0, "la oferta queda sobre la mesa y el juego sigue");
  ok(no(P, 2, { t: "aceptar", id: 1 }), "solo responde a quien se la hicieron");
  const Q = va(P, 1, { t: "aceptar", id: 1 });
  ok(Q.lotes[3].d === 0 && Q.lotes[6].d === 1 && Q.js[0].salvos.length === 1 && !Q.js[1].salvos.length && plata(Q) === "1400,1595,1500", "al aceptar cambia todo de manos, y quien recibe la hipotecada paga su 10 % ($5)");
  P = va(P, 1, { t: "ofrecer", para: 0, contra: 1, da: { c: [3] }, pide: { m: 200 } });
  ok(P.tratos.length === 1 && P.tratos[0].de === 1 && P.tratos[0].pide.m === 200, "una contraoferta reemplaza a la anterior");
  P = va(P, 0, { t: "rechazar", id: P.tratos[0].id }); ok(!P.tratos.length, "se puede rechazar");
  dar(S, 0, 3); S.lotes[1].n = 1; ok(/casas/.test(no(S, 0, { t: "ofrecer", para: 1, da: { c: [3] }, pide: { m: 50 } })), "no se cambian calles de un color con casas");
  S = dar(mesa(3), 0, 1); S = va(S, 0, { t: "ofrecer", para: 1, da: { c: [1] }, pide: { m: 50 } }); S = va(S, 0, { t: "ofrecer", para: 2, da: { c: [1] }, pide: { m: 60 } });
  S = va(S, 2, { t: "aceptar", id: 2 }); ok(!S.tratos.length && S.lotes[1].d === 2, "si la propiedad ya se fue, las otras ofertas por ella se borran");
  // hipotecar algo que ya está ofrecido (de cualquiera de los dos lados) borra la oferta
  S = va(dar(dar(mesa(3), 1, 39), 0, 5), 0, { t: "ofrecer", para: 1, da: { m: 100, c: [5] }, pide: { c: [39] } });
  ok(/ya no está/.test(no(va(S, 1, { t: "hipotecar", c: 39 }), 1, { t: "aceptar", id: 1 })) && /ya no está/.test(no(va(S, 0, { t: "hipotecar", c: 5 }), 1, { t: "aceptar", id: 1 })) && !no(S, 1, { t: "aceptar", id: 1 }), "no se puede hipotecar lo ofrecido y cobrar igual: la oferta se borra");
  // el 10 % de una hipotecada que se recibe: una sola vez si se levanta antes de terminar el turno
  S = dar(mesa(2), 1, 37); S.lotes[37].h = 1; S = va(va(S, 0, { t: "ofrecer", para: 1, da: { m: 100 }, pide: { c: [37] } }), 1, { t: "aceptar", id: 1 });
  ok(S.js[0].plata === 1400 - 18 && va(S, 0, { t: "levantar", c: 37 }).js[0].plata === 1400 - 18 - 175, "levantarla al recibirla cuesta la hipoteca y un solo 10 %");
  ok(va(va(va(S, 0, { t: "levantar", c: 37 }), 0, { t: "hipotecar", c: 37 }), 0, { t: "levantar", c: 37 }).js[0].plata === 1400 - 18 - 175 - 18, "…si la hipoteca de nuevo, ya no");
  S = va(va(S, 0, { t: "tirar" }, dados(1, 3)), 0, { t: "terminar" }); ok(M.costoLevantar(S, 37) === 193, "…y pasado su turno, cuesta otra vez el 10 %");
  // casillas y colores que no existen
  ok([[1], [[1]], "1", -1, 40, 1.5, null, {}].every((c) => /no existe/.test(no(dar(mesa(2), 0, 1), 0, { t: "hipotecar", c }))) && ["__proto__", "constructor", "toString", ["cafe"], 1, null].every((g) => /no existe/.test(no(mesa(2), 0, { t: "demoler", g }))), "una casilla o un color inventados no pasan");
}

// ---------- deudas y bancarrota ----------
{
  let S = dar(mesa(3), 1, 37, 39); S.lotes[39].n = 5; S.lotes[37].n = 4; dar(S, 0, 1, 3, 5); S.lotes[1].n = 2; S.lotes[3].n = 1; S.lotes[5].h = 1; S.js[0].pos = 33; S.js[0].plata = 100; S.js[0].salvos = ["s"]; S.mazos.s = S.mazos.s.filter((k) => k !== 8); S.casas -= 7; S.hoteles--;
  S = va(S, 0, { t: "tirar" }, dados(2, 4));
  ok(S.fase === "deuda" && S.cola[0].m === 2000 && S.cola[0].a === 1, "si no le alcanza para la renta, queda debiendo");
  ok(no(S, 0, { t: "terminar" }) && no(S, 0, { t: "construir", c: 3 }) && !no(S, 0, { t: "vender", c: 1 }), "debiendo solo puede juntar plata");
  const P = va(S, 0, { t: "quebrar" });
  ok(!P.js[0].vivo && P.js[1].plata === 1500 + 100 + 75 - 10 && P.lotes[1].d === 1 && P.lotes[5].d === 1 && P.lotes[5].h === 1 && P.js[1].salvos.length === 1, "bancarrota con alguien: le entrega todo (casas a mitad de precio) y quien recibe paga el 10 % de la hipotecada");
  ok(P.casas === 28 && P.turno === 1 && P.fase === "tirar", "las casas vuelven al banco y sigue la partida entre los demás");
  S = dar(mesa(3), 0, 1, 12); S.js[0].pos = 1; S.js[0].plata = 100; S = va(S, 0, { t: "tirar" }, dados(1, 2)); ok(/puedes juntar/.test(no(S, 0, { t: "quebrar" })), "si todavía puede juntar lo que debe, no hay bancarrota"); S.js[0].plata = 50; S = va(S, 0, { t: "quebrar" });
  ok(S.fase === "subasta" && S.sub.c === 1 && !S.js[0].vivo, "bancarrota con el banco: sus propiedades se subastan una por una");
  S = va(va(S, 1, { t: "pujar", m: 20 }), 2, { t: "pasar" }); ok(S.sub && S.sub.c === 12, "…la siguiente");
  S = va(va(S, 1, { t: "pasar" }), 2, { t: "pasar" }); ok(S.fase === "tirar" && S.turno === 1 && S.lotes[1].d === 1, "…y sigue el turno del próximo");
  { // cancelar: nadie gana. Entre dos, cualquiera; si son más, solo quien armó la mesa
    const id = (T, k) => T.js[k].id, pide = (T, k, creo) => M.jugar(T, id(T, k), { t: "cancelar" }, { azar: semilla(1), creo });
    const A = mesa(2), B = mesa(3), a = pide(A, 1, id(A, 0)), x = M.resumen(a.S);
    ok(a.ok && a.S.cancelo === id(A, 1) && x.estado === "cancelada" && x.ganador === null && !x.esperan.length && x.jugadores.length === 2, "entre dos, cualquiera puede cancelar: no gana nadie");
    ok(!pide(B, 1, id(B, 0)).ok && pide(B, 0, id(B, 0)).ok, "entre tres, solo quien armó la mesa");
    ok(!M.jugar(a.S, id(A, 0), { t: "cancelar" }, {}).ok && !M.jugar(A, "nadie", { t: "cancelar" }, { creo: id(A, 0) }).ok, "ni dos veces, ni alguien de afuera");
    const C = va(mesa(4), 1, { t: "rendirse" }); ok(!pide(C, 1, id(C, 1)).ok, "quien ya se retiró no puede cancelarla");
    const e = M.abrir({ quien: "fer", invitados: ["eli"], compus: 0 });
    ok(!M.jugar(e, "eli", { t: "cancelar" }, { creo: "fer" }).ok && M.resumen(M.jugar(e, "fer", { t: "cancelar" }, { creo: "fer" }).S).estado === "cancelada", "antes de empezar, la cancela quien invitó");
  }
  S = va(mesa(2), 1, { t: "rendirse" }); ok(S.fase === "terminada" && S.ganador === 0 && S.fin.por === "quiebra", "si entre dos alguien se retira, gana el otro");
  S = dar(mesa(3), 1, 1); S = va(S, 1, { t: "rendirse" }); ok(S.fase === "subasta", "si se retira uno de tres, lo suyo se subasta"); S = va(va(S, 0, { t: "pasar" }), 2, { t: "pasar" });
  ok(S.fase === "tirar" && S.turno === 0, "…y el turno sigue donde estaba");
  S = va(mesa(3), 0, { t: "tirar" }, dados(1, 2)); S = va(S, 0, { t: "rendirse" }); ok(S.fase === "subasta" && S.sub.c === 3, "si se va en plena compra, la casilla se subasta");
}

// ---------- que la mesa nunca se quede pegada ----------
{
  let mal = 0;
  for (let k = 0; k < 40; k++) { // una compu quiebra con todo el tablero: las otras dos se lo subastan entero
    const S = M.nueva({ asientos: [{ id: "fer", ficha: "llama" }].concat([1, 2, 3].map((n) => ({ id: `compu-${n}`, ficha: M.FICHAS[n + 1].id, bot: 1, nombre: "Robi" }))), azar: semilla(k) });
    M.TABLERO.forEach((q, c) => { if (M.comprable(c)) S.lotes[c] = { d: 1, n: 0, h: 1 }; });
    [0, 0, 6000, 6000].forEach((m, i) => { S.js[i].plata = m; }); S.inicio = 0; S.turno = 1; S.base = "fin"; S.fase = "deuda"; S.cola = [{ t: "cobro", de: 1, a: -1, m: 200, por: "impuesto", c: 4 }];
    const x = M.resumen(M.jugarCompus(S, semilla(k), 1e12)); if (x.estado === "jugando" && !x.esperan.length) mal++;
  }
  ok(!mal, "las compus terminan sus subastas aunque sean 28 seguidas");
  let S = mesa(4); M.TABLERO.forEach((q, c) => { if (M.comprable(c)) S.lotes[c] = { d: c % 4, n: 0, h: 0 }; });
  for (let k = 0; k < 150; k++) { const i = k % 4, p = (i + 1 + (k % 3)) % 4; const x = M.jugar(S, ID[i], { t: "ofrecer", para: p, da: { m: 1, c: M.lotesDe(S, i) }, pide: { m: 2, c: M.lotesDe(S, p) } }, { azar: semilla(k), ahora: 1 }); S = x.S; }
  ok(JSON.stringify(S.log).length < 16200 && S.log[S.log.length - 1].n === S.n, "con ofertas enormes la historia se acorta sola");
}

// ---------- terminar antes ----------
{
  let S = mesa(2, { largo: 20 }); S.ronda = 20; S.turno = 1; S.fase = "fin"; dar(S, 1, 39);
  S = va(S, 1, { t: "terminar" }); ok(S.fase === "terminada" && S.fin.por === "rondas" && S.ganador === 1 && S.fin.tabla[0].total === 1900, "la partida corta termina en su ronda y gana quien tiene más");
  S = va(mesa(2), 0, { t: "cerrar" }); ok(S.fase !== "terminada" && S.votos.length === 1, "para terminar antes tienen que estar todos de acuerdo"); S.js[1].plata = 1600; S = va(S, 1, { t: "cerrar" });
  ok(S.fase === "terminada" && S.fin.por === "acuerdo" && S.ganador === 1, "…y entonces se cuenta quién va ganando");
  // el plazo de quien no aparece: cuenta desde que se le espera, aunque los demás sigan tocando cosas
  const H = 3600000, juega = (S, k, a, h) => { const x = M.jugar(S, ID[k], a, { azar: semilla(1), ahora: 1e12 + h * H }); if (!x.ok) throw new Error(x.por); return x.S; };
  S = juega(dar(mesa(3), 1, 1), 1, { t: "hipotecar", c: 1 }, 0); S = juega(S, 1, { t: "levantar", c: 1 }, 20);
  ok(S.desde[0] === 1e12 && !S.desde[1] && no(S, 1, { t: "sacar", j: 0 }, semilla(1), 1e12 + 23 * H) && no(S, 1, { t: "sacar", j: 2 }, semilla(1), 1e12 + 99 * H), "no se saca a nadie antes de un día, ni a quien no se está esperando");
  ok(M.puedeSacar(S, 0, 1e12 + 25 * H) && !M.puedeSacar(S, 1, 1e12 + 99 * H), "lo que hagan los demás no reinicia el día");
  ok(juega(S, 0, { t: "ofrecer", para: 1, da: { m: 5 }, pide: { c: [1] } }, 22).desde[0] === 1e12 + 22 * H, "si la persona hace algo, su día empieza de nuevo");
  S = va(S, 1, { t: "sacar", j: 0 }, semilla(1), 1e12 + 25 * H); ok(!S.js[0].vivo && S.turno === 1, "tras un día sin aparecer, la mesa puede seguir");
  S = dar(mesa(3), 0, 1, 3); S.js[0].plata = 100; S.fase = "deuda"; S.cola = [{ t: "cobro", de: 0, a: 1, m: 900, por: "renta", c: 39 }]; S.desde = { 0: 1 };
  S = va(S, 2, { t: "sacar", j: 0 }); ok(S.js[1].plata === 1600 && S.lotes[1].d === 1 && S.lotes[3].d === 1, "si el ausente le debía a alguien, lo suyo es para esa persona");
  S = va(va(mesa(3), 0, { t: "cerrar" }), 1, { t: "cerrar" }); ok(S.fase === "tirar", "faltando un voto se sigue"); S = va(S, 2, { t: "rendirse" }); ok(S.fase === "terminada" && S.fin.por === "acuerdo", "…y si se va quien faltaba, termina");
  const m = M.nueva({ asientos: [{ id: "fer", ficha: "llama" }, { id: "compu-1", ficha: "cuy", bot: 1, nombre: "Robi" }, { id: "compu-2", ficha: "chiva", bot: 1, nombre: "Tuerca" }], azar: semilla(5) });
  ok(M.aplicar(m, "fer", { t: "rendirse" }, semilla(1)).S.fin.por === "compus", "si solo quedan compus, se termina");
}


// ---------- cuando casi no quedan casas: a subasta ----------
{
  const lista = (x = {}) => dar(dar(mesa(2, Object.assign({ casas: 1 }, x)), 0, 1, 3), 1, 6, 8, 9); // fer: café; eli: celeste
  let S = va(lista(), 0, { t: "construir", c: 1 });
  ok(S.fase === "subasta" && S.sub.que === "casa" && S.sub.j === 0 && S.sub.m === 50 && S.lotes[1].n === 0 && M.esperan(S).join() === "1", "queda una casa y la pueden querer dos: se subasta, y parte con el precio de quien la pidió");
  ok(no(S, 1, { t: "pujar", m: 60 }) && no(S, 1, { t: "pujar", m: 60, c: 1 }) && no(S, 1, { t: "pujar", m: 50, c: 6 }), "para ofrecer hay que decir en qué calle propia iría, y subir");
  ok(no(S, 0, { t: "hipotecar", c: 1 }) && no(S, 1, { t: "hipotecar", c: 6 }) && no(S, 1, { t: "ofrecer", para: 0, da: { m: 1 }, pide: { m: 2 } }), "mientras tanto no se mueven los colores completos");
  const gana = va(va(S, 1, { t: "pujar", m: 75, c: 8 }), 0, { t: "pasar" });
  ok(gana.lotes[8].n === 1 && gana.casas === 0 && plata(gana) === "1500,1425" && gana.fase === "tirar" && gana.turno === 0 && !gana.sub && gana.log.slice(-1)[0].sub === 1, "gana la oferta más alta: la casa va a su calle y sigue el turno de antes");
  const queda = va(S, 1, { t: "pasar" });
  ok(queda.lotes[1].n === 1 && plata(queda) === "1450,1500" && queda.casas === 0, "si nadie da más, se la lleva a precio normal quien la pidió");
  ok(no(queda, 1, { t: "construir", c: 6 }) === "El banco ya no tiene casas: hay que esperar a que alguien venda", "sin casas en el banco, hay que esperar");
  ok(va(lista({ casas: 2 }), 0, { t: "construir", c: 1 }).lotes[1].n === 1, "si alcanza para todos, no hay subasta");
  { const T = lista(); T.js[1].plata = 40; ok(va(T, 0, { t: "construir", c: 1 }).lotes[1].n === 1, "si nadie más la puede pagar, tampoco"); }
  { const T = lista(); T.lotes[6].h = 1; ok(va(T, 0, { t: "construir", c: 1 }).lotes[1].n === 1, "ni si el otro no tiene dónde ponerla"); }
  { const T = dar(dar(mesa(2, { casas: 1 }), 0, 1, 3), 1, 31, 32, 34), U = va(T, 0, { t: "construir", c: 1 });
    ok(/200/.test(no(U, 1, { t: "pujar", m: 90, c: 31 })) && va(va(U, 1, { t: "pujar", m: 200, c: 31 }), 0, { t: "pasar" }).lotes[31].n === 1, "en una calle cara no vale ofrecer menos que lo que cuesta ahí la casa"); }
  { const T = lista({ casas: 12, hoteles: 1 }); [1, 3, 6, 8, 9].forEach((c) => { T.lotes[c].n = 4; });
    const U = va(T, 0, { t: "construir", c: 3 }), W = va(va(U, 1, { t: "pujar", m: 120, c: 9 }), 0, { t: "pasar" });
    ok(U.sub.que === "hotel" && W.lotes[9].n === 5 && W.hoteles === 0 && W.casas === 16 && W.lotes[3].n === 4, "con el último hotel pasa lo mismo, y sus 4 casas vuelven al banco"); }
  { const T = dar(dar(mesa(3, { casas: 1 }), 0, 1, 3), 1, 6, 8, 9), U = va(T, 0, { t: "construir", c: 1 });
    ok(M.esperan(U).join() === "1", "quien no tiene dónde ponerla no demora la subasta");
    const W = va(U, 0, { t: "rendirse" }); ok(W.fase === "subasta" && W.sub.que === "casa" && W.sub.j === -1 && W.sub.m === 0, "si se va quien iba ganando, se empieza de nuevo");
    const X = va(W, 1, { t: "pujar", m: 50, c: 6 }); ok(X.lotes[6].n === 1 && X.casas === 0 && !X.sub.que, "y se la puede llevar otro; después se subasta lo de quien se fue"); }
}

// ---------- lo que se festeja y se cuenta al final ----------
{
  let S = dar(mesa(2), 0, 1); S.js[0].pos = 1; S = va(va(S, 0, { t: "tirar" }, dados(1, 1)), 0, { t: "comprar" });
  ok(S.log.some((e) => e.t === "color" && e.j === 0 && e.g === "cafe") && S.est.d[0] === 1, "al completar un color se anota para festejarlo, y se cuentan los dobles");
  S = dar(mesa(2), 1, 6); S.js[0].pos = 1; S = va(S, 0, { t: "tirar" }, dados(2, 3));
  ok(S.est.r.join() === "0,6" && S.est.c[6] === 6, "se cuentan las rentas: quién las cobró y en qué casilla");
  S = mesa(2); S.js[0].pos = 27; S = va(S, 0, { t: "tirar" }, dados(1, 2)); ok(S.est.k[0] === 1 && S.est.v[0] === 0, "ir a la cárcel se cuenta, y no es una vuelta");
  S = mesa(2); S.js[0].pos = 38; S = va(S, 0, { t: "tirar" }, dados(1, 3)); ok(S.est.v[0] === 1, "pasar por la Salida es una vuelta");
  S = dar(dar(mesa(2), 0, 1), 1, 3); S = va(va(S, 0, { t: "ofrecer", para: 1, da: { m: 90 }, pide: { c: [3] } }), 1, { t: "aceptar", id: 1 });
  ok(S.est.t.join() === "1,1" && S.log.some((e) => e.t === "color" && e.j === 0), "un trato cuenta para los dos, y también puede completar un color");
  const vieja = mesa(2); delete vieja.est; vieja.js[0].pos = 27; ok(va(vieja, 0, { t: "tirar" }, dados(1, 2)).est.k[0] === 1, "una mesa que empezó antes de que existieran las cuentas sigue igual");
  S = mesa(2, { largo: 2, fase: "fin", base: "fin", turno: 1 }); S = va(S, 1, { t: "terminar" });
  ok(S.ronda === 2 && S.log.slice(-1)[0].u === 1, "al empezar la última ronda, se avisa");
}

}

// ---------- partidas enteras ----------
if (QUE !== "reglas") {
const DE = Number(DESDE), N = Number(HASTA) - DE;
const cuenta = { partidas: 0, terminadas: 0, turnos: 0, eventos: 0, tratos: 0, ofertas: 0, subastas: 0, disputas: 0, hoteles: 0, quiebras: 0, deudas: 0, max: 0 };
const errores = new Map();
const raro = (txt, k) => { if (!errores.has(txt)) errores.set(txt, k); };
function revisar(S, k) {
  let casas = 0, hoteles = 0;
  Object.keys(S.lotes).forEach((c) => {
    const l = S.lotes[c]; if (l.n === 5) hoteles++; else casas += l.n;
    if (!S.js[l.d].vivo) raro("un dueño que ya no juega", k);
    if (l.h && l.n) raro("casas en una hipotecada", k);
    if (l.n < 0 || l.n > 5) raro("casas imposibles", k);
  });
  if (casas + S.casas !== 32 || hoteles + S.hoteles !== 12) raro(`casas perdidas (${casas}+${S.casas}, ${hoteles}+${S.hoteles})`, k);
  Object.values(M.GRUPOS).forEach((g) => { const n = g.lotes.map((c) => (S.lotes[c] ? S.lotes[c].n : 0)); if (Math.max(...n) - Math.min(...n) > 1) raro("casas disparejas", k); if (Math.max(...n) > 0 && new Set(g.lotes.map((c) => S.lotes[c] && S.lotes[c].d)).size > 1) raro("casas sin el color completo", k); });
  S.js.forEach((j) => { if (j.plata < 0 || !Number.isInteger(j.plata)) raro(`plata imposible (${j.plata})`, k); if (j.preso && j.pos !== 10) raro("preso fuera de la cárcel", k); });
  ["s", "a"].forEach((z) => { const t = S.mazos[z].length + S.js.reduce((s, j) => s + j.salvos.filter((x) => x === z).length, 0); if (t !== 16 || new Set(S.mazos[z]).size !== S.mazos[z].length) raro(`mazo ${z} con ${t} cartas`, k); });
}
for (let k = DE; k < DE + N; k++) {
  const azar = semilla(1000 + k), n = 2 + (k % 5);
  let S = M.nueva({ asientos: Array.from({ length: n }, (_, i) => ({ id: `c${i}`, ficha: M.FICHAS[i].id, bot: 1, nombre: `C${i}` })), azar, simulacro: true, largo: k % 7 === 6 ? 20 : 0 });
  const V = M.vistaInicial(S); let visto = 0;
  const ponerse = () => {
    S.log.filter((e) => e.n > visto).forEach((e) => {
      if (e.n !== visto + 1) raro("se saltó una anotación", k);
      visto = e.n; M.mostrar(V, e); cuenta.eventos++;
      if (e.t === "turno") cuenta.turnos++; if (e.t === "trato") cuenta.tratos++; if (e.t === "oferta") cuenta.ofertas++; if (e.t === "sub") cuenta.subastas++; if (e.t === "sub" && e.que) cuenta.disputas++;
      if (e.t === "casa" && e.k === 5) cuenta.hoteles++; if (e.t === "quiebra") cuenta.quiebras++; if (e.t === "deuda") cuenta.deudas++;
    });
    if (JSON.stringify(V) !== JSON.stringify(M.vista(S)) && JSON.stringify(ordena(V)) !== JSON.stringify(ordena(M.vista(S)))) raro(`lo que se ve no calza con la partida tras «${S.log[S.log.length - 1].t}»`, k);
  };
  const ordena = (v) => ({ turno: v.turno, js: v.js.map((j) => [j.plata, j.pos, j.preso, j.vivo, j.salvos]), lotes: Object.keys(v.lotes).sort().map((c) => [c, v.lotes[c].d, v.lotes[c].n, v.lotes[c].h]) });
  ponerse();
  let pasos = 0;
  for (; pasos < 20000 && S.fase !== "terminada"; pasos++) {
    const antes = S.n;
    S = M.jugarCompus(S, azar, 0, 1);
    if (S.n === antes && S.fase !== "terminada") { raro(`la compu se quedó pegada en «${S.fase}»`, k); break; }
    ponerse(); revisar(S, k);
    S.log = S.log.slice(-110);
  }
  cuenta.partidas++; if (S.fase === "terminada") cuenta.terminadas++;
  cuenta.max = Math.max(cuenta.max, JSON.stringify(M.separar(S).partida).length);
}
ok(!errores.size, `${N} partidas completas entre compus sin nada raro${errores.size ? "\n      " + [...errores].slice(0, 12).map(([t, k]) => `${t} (partida ${k})`).join("\n      ") : ""}`);
ok(cuenta.terminadas > N * 0.8, `terminan ${cuenta.terminadas} de ${N}`);
ok(cuenta.tratos > 0 && cuenta.subastas > 0 && cuenta.hoteles > 0 && cuenta.quiebras > 0 && cuenta.deudas > 0, `pasó de todo: ${JSON.stringify(cuenta)}`);
}
console.log(fallas ? `\n${fallas} con problemas` : "\nTodo bien ✓");
process.exit(fallas ? 1 : 0);
