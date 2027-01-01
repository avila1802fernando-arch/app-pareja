// Monopolio 🎩 · el motor (sin pantalla)
// Las reglas tradicionales completas: 40 casillas, comprar o subastar, rentas, casas y hoteles parejos (32 y 12 en el
// banco), hipotecas con su 10 %, cárcel, las 16 cartas de Suerte y las 16 del Arca, tratos entre jugadores, deudas y
// bancarrota. De 2 a 6 en la mesa; los puestos que falten los puede llenar la compu.
// Es el único lugar donde están las reglas y lo usan todos: el servidor (supabase/functions/monopolio, que tira los
// dados, baraja y revisa cada jugada), la práctica contra la compu y la pantalla (monopolio.js), para saber qué se
// puede hacer. El archivo es el mismo en las dos apps y en el servidor (lo revisa familia/herramientas/paridad.mjs).
//
// La partida es un objeto JSON (S). Todo lo que hay ahí se puede ver, menos `mazos` (el orden de las cartas), que el
// servidor guarda aparte: ver separar() y juntar(). Cada cosa que pasa queda anotada en S.log con su número (n): la
// pantalla anima, en orden, lo que todavía no ha mostrado; con mostrar() cada anotación se aplica a lo que se ve.
(function (raiz) {
  "use strict";

  // ---------- el tablero ----------
  // p: precio; r: renta sola, con 1–4 casas y con hotel; n: nombre. Las calles y los ferrocarriles llevan los nombres
  // tradicionales, los de Atlantic City (lo pidió Fernando el 2026-12-31), en las dos apps.
  const GRUPOS = {
    cafe: { nombre: "Café", casa: 50, lotes: [1, 3] },
    celeste: { nombre: "Celeste", casa: 50, lotes: [6, 8, 9] },
    rosa: { nombre: "Rosa", casa: 100, lotes: [11, 13, 14] },
    naranja: { nombre: "Naranja", casa: 100, lotes: [16, 18, 19] },
    rojo: { nombre: "Rojo", casa: 150, lotes: [21, 23, 24] },
    amarillo: { nombre: "Amarillo", casa: 150, lotes: [26, 27, 29] },
    verde: { nombre: "Verde", casa: 200, lotes: [31, 32, 34] },
    azul: { nombre: "Azul", casa: 200, lotes: [37, 39] },
  };
  const calle = (g, n, p, r) => ({ t: "calle", g, n, p, r });
  const tren = (n) => ({ t: "tren", n, p: 200 });
  const TABLERO = [
    { t: "salida", n: "Salida" },
    calle("cafe", "Avenida Mediterráneo", 60, [2, 10, 30, 90, 160, 250]),
    { t: "arca", n: "Arca comunal" },
    calle("cafe", "Avenida Báltica", 60, [4, 20, 60, 180, 320, 450]),
    { t: "impuesto", n: "Impuesto sobre ingresos", m: 200 },
    tren("Ferrocarril Reading"),
    calle("celeste", "Avenida Oriental", 100, [6, 30, 90, 270, 400, 550]),
    { t: "suerte", n: "Suerte" },
    calle("celeste", "Avenida Vermont", 100, [6, 30, 90, 270, 400, 550]),
    calle("celeste", "Avenida Connecticut", 120, [8, 40, 100, 300, 450, 600]),
    { t: "carcel", n: "Cárcel" },
    calle("rosa", "Plaza San Carlos", 140, [10, 50, 150, 450, 625, 750]),
    { t: "servicio", n: "Compañía de Electricidad", p: 150 },
    calle("rosa", "Avenida Estados", 140, [10, 50, 150, 450, 625, 750]),
    calle("rosa", "Avenida Virginia", 160, [12, 60, 180, 500, 700, 900]),
    tren("Ferrocarril Pensilvania"),
    calle("naranja", "Plaza St. James", 180, [14, 70, 200, 550, 750, 950]),
    { t: "arca", n: "Arca comunal" },
    calle("naranja", "Avenida Tennessee", 180, [14, 70, 200, 550, 750, 950]),
    calle("naranja", "Avenida Nueva York", 200, [16, 80, 220, 600, 800, 1000]),
    { t: "libre", n: "Parada libre" },
    calle("rojo", "Avenida Kentucky", 220, [18, 90, 250, 700, 875, 1050]),
    { t: "suerte", n: "Suerte" },
    calle("rojo", "Avenida Indiana", 220, [18, 90, 250, 700, 875, 1050]),
    calle("rojo", "Avenida Illinois", 240, [20, 100, 300, 750, 925, 1100]),
    tren("Ferrocarril B. & O."),
    calle("amarillo", "Avenida Atlántico", 260, [22, 110, 330, 800, 975, 1150]),
    calle("amarillo", "Avenida Ventnor", 260, [22, 110, 330, 800, 975, 1150]),
    { t: "servicio", n: "Compañía de Agua", p: 150 },
    calle("amarillo", "Jardines Marvin", 280, [24, 120, 360, 850, 1025, 1200]),
    { t: "policia", n: "¡A la cárcel!" },
    calle("verde", "Avenida Pacífico", 300, [26, 130, 390, 900, 1100, 1275]),
    calle("verde", "Avenida Carolina del Norte", 300, [26, 130, 390, 900, 1100, 1275]),
    { t: "arca", n: "Arca comunal" },
    calle("verde", "Avenida Pensilvania", 320, [28, 150, 450, 1000, 1200, 1400]),
    tren("Ferrocarril Short Line"),
    { t: "suerte", n: "Suerte" },
    calle("azul", "Plaza del Parque", 350, [35, 175, 500, 1100, 1300, 1500]),
    { t: "impuesto", n: "Impuesto de lujo", m: 100 },
    calle("azul", "El Muelle", 400, [50, 200, 600, 1400, 1700, 2000]),
  ];
  const TRENES = [5, 15, 25, 35], SERVICIOS = [12, 28], RENTA_TREN = [0, 25, 50, 100, 200];
  const CARCEL = 10, POR_SALIDA = 200, FIANZA = 50, PLATA_INICIAL = 1500, CASAS = 32, HOTELES = 12, MAX = 6;
  const hipoteca = (c) => TABLERO[c].p / 2;
  const interes = (c) => Math.ceil(hipoteca(c) / 10);          // el 10 % (se redondea hacia arriba, como el banco)
  const deQuitar = (c) => hipoteca(c) + interes(c);              // lo que cuesta levantar una hipoteca

  // ---------- las cartas ----------
  // x: lo que dice ({24} es el nombre de esa casilla); f: lo que hace
  const SUERTE = [
    { x: "Avanza hasta {39}.", f: "ir", c: 39 },
    { x: "Avanza hasta la Salida y cobra $200.", f: "ir", c: 0 },
    { x: "Viaje sorpresa: avanza hasta {24}. Si pasas por la Salida, cobra $200.", f: "ir", c: 24 },
    { x: "Avanza hasta {11}. Si pasas por la Salida, cobra $200.", f: "ir", c: 11 },
    { x: "Avanza hasta el ferrocarril más cercano. Si es de alguien, paga el doble del pasaje; si no, lo puedes comprar.", f: "tren" },
    { x: "¡Se te va el tren! Avanza hasta el ferrocarril más cercano. Si es de alguien, paga el doble; si no, lo puedes comprar.", f: "tren" },
    { x: "Avanza hasta el servicio más cercano, luz o agua. Si es de alguien, tira los dados y paga 10 veces lo que salga.", f: "servicio" },
    { x: "El banco te paga un dividendo de $50.", f: "cobra", m: 50 },
    { x: "Sales gratis de la cárcel. Guarda esta carta para cuando la necesites, o cámbiala.", f: "salvo" },
    { x: "Retrocede tres casillas.", f: "atras", m: 3 },
    { x: "Vas directo a la cárcel. No pasas por la Salida ni cobras $200.", f: "preso" },
    { x: "Hay que arreglar tus propiedades: paga $25 por cada casa y $100 por cada hotel.", f: "repara", m: [25, 100] },
    { x: "Multa por exceso de velocidad: paga $15.", f: "paga", m: 15 },
    { x: "Toma el {5}. Si pasas por la Salida, cobra $200.", f: "ir", c: 5 },
    { x: "Ahora presides el directorio: paga $50 a cada persona de la mesa.", f: "acada", m: 50 },
    { x: "Tu préstamo para construir rinde sus frutos: cobra $150.", f: "cobra", m: 150 },
  ];
  const ARCA = [
    { x: "Avanza hasta la Salida y cobra $200.", f: "ir", c: 0 },
    { x: "El banco se equivocó a tu favor: cobra $200.", f: "cobra", m: 200 },
    { x: "Consulta médica: paga $50.", f: "paga", m: 50 },
    { x: "Vendes unas acciones: cobra $50.", f: "cobra", m: 50 },
    { x: "Sales gratis de la cárcel. Guarda esta carta para cuando la necesites, o cámbiala.", f: "salvo" },
    { x: "Vas directo a la cárcel. No pasas por la Salida ni cobras $200.", f: "preso" },
    { x: "Tu ahorro de las vacaciones ya está listo: cobra $100.", f: "cobra", m: 100 },
    { x: "Te devuelven impuestos: cobra $20.", f: "cobra", m: 20 },
    { x: "¡Es tu cumpleaños! Cada persona de la mesa te regala $10.", f: "decada", m: 10 },
    { x: "Vence tu seguro de vida: cobra $100.", f: "cobra", m: 100 },
    { x: "Cuenta del hospital: paga $100.", f: "paga", m: 100 },
    { x: "Matrícula de la escuela: paga $50.", f: "paga", m: 50 },
    { x: "Te pagan una asesoría: cobra $25.", f: "cobra", m: 25 },
    { x: "Arreglo de las calles: paga $40 por cada casa y $115 por cada hotel.", f: "repara", m: [40, 115] },
    { x: "Segundo lugar en el concurso de disfraces: cobra $10.", f: "cobra", m: 10 },
    { x: "Recibes una herencia: cobra $100.", f: "cobra", m: 100 },
  ];
  const CARTAS = { s: SUERTE, a: ARCA };

  // Las fichas: cada una con su color (con él se marcan sus propiedades). El dibujo está en monopolio-tablero.js.
  const FICHAS = [
    { id: "tortuga", nombre: "la tortuga", color: "#1f9d5c" },
    { id: "llama", nombre: "la llama", color: "#e2559b" },
    { id: "sombrero", nombre: "el sombrero", color: "#e8503a" },
    { id: "pinguino", nombre: "el pingüino", color: "#2f6fe0" },
    { id: "barco", nombre: "el barquito", color: "#12a5b0" },
    { id: "colibri", nombre: "el colibrí", color: "#8a4fd8" },
    { id: "chiva", nombre: "la chiva", color: "#e09a00" },
    { id: "cuy", nombre: "el cuy", color: "#8a5a3c" },
  ];
  const COMPUS = ["Robi", "Tuerca", "Chispa"];
  const ficha = (id) => FICHAS.find((f) => f.id === id) || FICHAS[0];

  // ---------- utilidades ----------
  const clonar = (o) => JSON.parse(JSON.stringify(o));
  const copia = (o, x) => Object.assign({}, o, x);
  function barajar(a, azar) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(azar() * (i + 1)); const t = r[i]; r[i] = r[k]; r[k] = t; }
    return r;
  }
  const dado = (azar) => 1 + Math.floor(azar() * 6);
  const entero = (m) => typeof m === "number" && isFinite(m) && Math.floor(m) === m;
  // Una jugada que no vale se corta aquí, con la explicación para quien la hizo
  function exigir(cond, por) { if (!cond) throw { por }; }
  const LARGO_LOG = 110, PESO_LOG = 16000; // cuántas anotaciones se guardan, y cuánto pueden ocupar (letras)
  function recortar(log) {
    let k = log.length, peso = 0;
    while (k > 0 && log.length - k < LARGO_LOG && (peso += JSON.stringify(log[k - 1]).length) < PESO_LOG) k--;
    return log.slice(k);
  }
  function anotar(S, t, x) { S.n++; S.log.push(Object.assign({ n: S.n, t }, x)); }

  // ---------- lo que se sabe de la mesa ----------
  const comprable = (c) => TABLERO[c].p != null;
  const lote = (S, c) => S.lotes[c] || null;
  const dueno = (S, c) => (S.lotes[c] ? S.lotes[c].d : -1);
  const vivos = (S) => S.js.map((_, i) => i).filter((i) => S.js[i].vivo);
  const lotesDe = (S, i) => Object.keys(S.lotes).map(Number).filter((c) => S.lotes[c].d === i).sort((a, b) => a - b);
  const grupoDe = (c) => (TABLERO[c].g ? GRUPOS[TABLERO[c].g].lotes : TABLERO[c].t === "tren" ? TRENES : TABLERO[c].t === "servicio" ? SERVICIOS : [c]);
  const completo = (S, c) => { const d = dueno(S, c); return d >= 0 && grupoDe(c).every((x) => dueno(S, x) === d); };
  const conEdificios = (S, c) => !!TABLERO[c].g && grupoDe(c).some((x) => S.lotes[x] && S.lotes[x].n > 0);
  // Si con estas casillas alguien completó un color, se anota (para festejarlo)
  function completados(S, i, cs) {
    Object.keys(GRUPOS).forEach((g) => { if (cs.some((c) => TABLERO[c].g === g) && GRUPOS[g].lotes.every((c) => dueno(S, c) === i)) anotar(S, "color", { j: i, g }); });
  }
  const cuantos = (S, i, lista) => lista.filter((c) => dueno(S, c) === i).length;
  const precioCasa = (c) => GRUPOS[TABLERO[c].g].casa;
  // Levantar una hipoteca cuesta la hipoteca más el 10 %. Si la acaba de recibir ya pagó ese 10 %: hasta que termine su
  // turno no se cobra otra vez (S.pagado: las casillas que están así)
  const costoLevantar = (S, c) => hipoteca(c) + (S.pagado.indexOf(c) < 0 ? interes(c) : 0);
  function edificios(S, i) {
    let casas = 0, hoteles = 0;
    lotesDe(S, i).forEach((c) => { const n = S.lotes[c].n; if (n === 5) hoteles++; else casas += n; });
    return { casas, hoteles };
  }
  // Lo que se paga por caer en c con esa suma en los dados. x: { doble, diez } por una carta
  function renta(S, c, suma, x) {
    const l = S.lotes[c], q = TABLERO[c];
    if (!l || l.h) return 0;
    if (q.t === "tren") return RENTA_TREN[cuantos(S, l.d, TRENES)] * (x && x.doble ? 2 : 1);
    if (q.t === "servicio") return suma * (x && x.diez ? 10 : cuantos(S, l.d, SERVICIOS) === 2 ? 10 : 4);
    if (l.n > 0) return q.r[l.n];
    return q.r[0] * (completo(S, c) ? 2 : 1);
  }
  // Todo lo que tiene: plata, propiedades (la mitad si están hipotecadas) y lo que costaron sus casas
  function patrimonio(S, i) {
    return lotesDe(S, i).reduce((s, c) => {
      const l = S.lotes[c];
      return s + (l.h ? hipoteca(c) : TABLERO[c].p) + (l.n ? l.n * precioCasa(c) : 0);
    }, S.js[i].plata);
  }
  // Lo más que puede juntar vendiendo sus casas al banco e hipotecando
  function liquidez(S, i) {
    return lotesDe(S, i).reduce((s, c) => {
      const l = S.lotes[c];
      return s + (l.h ? 0 : hipoteca(c)) + (l.n ? (l.n * precioCasa(c)) / 2 : 0);
    }, S.js[i].plata);
  }
  // A quién espera la mesa (índices)
  function esperan(S) {
    if (S.fase === "tirar" || S.fase === "fin" || S.fase === "comprar") return [S.turno];
    if (S.fase === "deuda") return [S.cola[0].de];
    if (S.fase === "subasta") return vivos(S).filter((i) => i !== S.sub.j && S.sub.fuera.indexOf(i) < 0);
    return [];
  }

  // ---------- mover la plata y las fichas ----------
  // de/a: índice de un jugador, o -1 (el banco)
  function pagar(S, de, a, m, por, c) {
    if (!m) return;
    if (de >= 0) S.js[de].plata -= m;
    if (a >= 0) S.js[a].plata += m;
    if (por === "interes") S.pagado.push(c);
    if (por === "renta") { S.est.r[a] += m; S.est.c[c] = (S.est.c[c] || 0) + m; }
    if (por === "salida") S.est.v[a]++;
    anotar(S, "plata", c == null ? { de, a, m, por } : { de, a, m, por, c });
  }
  const cobrar = (S, de, a, m, por, c) => { if (m > 0) S.cola.push({ t: "cobro", de, a, m, por, c }); };
  function mover(S, i, hasta, modo) {
    const j = S.js[i], de = j.pos;
    j.pos = hasta;
    anotar(S, "mueve", { j: i, de, a: hasta, modo });
    if (modo === "paso" && hasta < de) pagar(S, -1, i, POR_SALIDA, "salida"); // pasó por la Salida, o cayó en ella
  }
  function encarcelar(S, i, por) {
    const j = S.js[i];
    anotar(S, "preso", { j: i, de: j.pos, por });
    j.pos = CARCEL; j.preso = 1; S.est.k[i]++;
    if (i === S.turno) S.base = "fin"; // ahí se acaba el turno, aunque haya sacado dobles
  }
  function sacarCarta(S, i, z, azar) {
    const k = S.mazos[z].shift(), carta = CARTAS[z][k];
    anotar(S, "carta", { j: i, z, k });
    if (carta.f === "salvo") { S.js[i].salvos.push(z); return; } // se la queda (vuelve al mazo al usarla)
    S.mazos[z].push(k);
    const pos = S.js[i].pos;
    if (carta.f === "ir") { mover(S, i, carta.c, "paso"); caer(S, i, null, azar); }
    else if (carta.f === "tren" || carta.f === "servicio") {
      const lista = carta.f === "tren" ? TRENES : SERVICIOS;
      const c = lista.find((x) => x > pos);
      mover(S, i, c == null ? lista[0] : c, "paso");
      caer(S, i, carta.f === "tren" ? { doble: true } : { diez: true }, azar);
    } else if (carta.f === "atras") { mover(S, i, pos - carta.m, "atras"); caer(S, i, null, azar); }
    else if (carta.f === "preso") encarcelar(S, i, "carta");
    else if (carta.f === "cobra") pagar(S, -1, i, carta.m, "carta");
    else if (carta.f === "paga") cobrar(S, i, -1, carta.m, "carta");
    else if (carta.f === "acada") vivos(S).forEach((k2) => { if (k2 !== i) cobrar(S, i, k2, carta.m, "carta"); });
    else if (carta.f === "decada") vivos(S).forEach((k2) => { if (k2 !== i) cobrar(S, k2, i, carta.m, "regalo"); });
    else if (carta.f === "repara") {
      const e = edificios(S, i);
      cobrar(S, i, -1, e.casas * carta.m[0] + e.hoteles * carta.m[1], "arreglos");
    }
  }
  // Lo que pasa al llegar a una casilla
  function caer(S, i, x, azar) {
    const c = S.js[i].pos, q = TABLERO[c];
    if (q.t === "suerte") sacarCarta(S, i, "s", azar);
    else if (q.t === "arca") sacarCarta(S, i, "a", azar);
    else if (q.t === "impuesto") cobrar(S, i, -1, q.m, "impuesto", c);
    else if (q.t === "policia") encarcelar(S, i, "casilla");
    else if (comprable(c)) {
      const d = dueno(S, c);
      if (d < 0) S.cola.push({ t: "compra", c, j: i });
      else if (d !== i && !S.lotes[c].h) {
        let suma = S.dados[0] + S.dados[1];
        if (x && x.diez) { // la carta manda tirar de nuevo para saber cuánto se paga
          S.dados = [dado(azar), dado(azar)]; suma = S.dados[0] + S.dados[1];
          anotar(S, "dados", { j: i, a: S.dados[0], b: S.dados[1], para: "servicio" });
        }
        cobrar(S, i, d, renta(S, c, suma, x), "renta", c);
      }
    }
  }

  // ---------- el turno ----------
  function empezarTurno(S, i, ultima) {
    S.turno = i; S.dobles = 0; S.base = "tirar"; S.fase = "tirar";
    anotar(S, "turno", ultima ? { j: i, u: 1 } : { j: i }); // u: con este turno empieza la última ronda
  }
  function siguiente(S) {
    const n = S.js.length, lejos = (k) => (k - S.inicio + n) % n;
    let k = S.turno, ultima = false;
    S.pagado = S.pagado.filter((c) => dueno(S, c) !== S.turno);
    do { k = (k + 1) % n; } while (!S.js[k].vivo);
    if (lejos(k) <= lejos(S.turno)) {
      S.ronda++;
      if (S.largo && S.ronda > S.largo) { terminar(S, "rondas"); return; }
      ultima = !!S.largo && S.ronda === S.largo;
    }
    empezarTurno(S, k, ultima);
  }
  function terminar(S, por) {
    const orden = vivos(S).map((j) => ({ j, total: patrimonio(S, j), plata: S.js[j].plata, lotes: lotesDe(S, j).length, vivo: true }))
      .sort((a, b) => b.total - a.total || b.plata - a.plata || a.j - b.j);
    S.js.map((j, i) => ({ j: i, salio: j.salio || 0, vivo: j.vivo })).filter((x) => !x.vivo).sort((a, b) => b.salio - a.salio)
      .forEach((x) => orden.push({ j: x.j, total: 0, plata: 0, lotes: 0, vivo: false }));
    S.fase = "terminada"; S.cola = []; S.sub = null; S.tratos = []; S.votos = [];
    S.fin = { por, tabla: orden };
    S.ganador = orden[0].j;
    anotar(S, "fin", { j: S.ganador, por });
  }
  // Resuelve lo que quedó en la cola (cobros, compras, subastas…) hasta que haya que esperar a alguien
  function avanzar(S, azar) {
    for (let vueltas = 0; vueltas < 1000; vueltas++) {
      if (S.fase === "terminada") return;
      const v = vivos(S);
      if (v.length <= 1) { terminar(S, "quiebra"); return; }
      if (!S.simulacro && v.every((i) => S.js[i].bot)) { terminar(S, "compus"); return; }
      const t = S.cola[0];
      if (!t) {
        if (!S.js[S.turno].vivo) { siguiente(S); continue; }
        S.fase = S.base;
        return;
      }
      if (t.t === "cobro") {
        if (!S.js[t.de].vivo) { S.cola.shift(); continue; }
        if (t.a >= 0 && !S.js[t.a].vivo) t.a = -1;
        if (S.js[t.de].plata >= t.m) { S.cola.shift(); pagar(S, t.de, t.a, t.m, t.por, t.c); if (t.por === "fianza") salirDeCarcel(S, t.de, "fianza"); continue; }
        if (!t.dicho) { t.dicho = 1; anotar(S, "deuda", { j: t.de, a: t.a, m: t.m, por: t.por }); }
        S.fase = "deuda";
        return;
      }
      if (t.t === "mover") {
        S.cola.shift();
        if (S.js[t.j].vivo) { mover(S, t.j, (S.js[t.j].pos + t.m) % 40, "paso"); caer(S, t.j, null, azar); }
        continue;
      }
      if (t.t === "compra") {
        if (!S.js[t.j].vivo) { S.cola[0] = { t: "subasta", c: t.c }; continue; }
        S.fase = "comprar";
        return;
      }
      if (t.t === "subasta") {
        if (!S.sub && t.que) { // la pide j: su oferta es el precio normal, y se la lleva si nadie da más
          if (!S.js[t.j].vivo) { S.cola.shift(); continue; }
          S.sub = Object.assign(abrirSubasta(S, t.c, t.que), { m: precioCasa(t.c), j: t.j, en: t.c });
          anotar(S, "sub", { c: t.c, que: t.que, j: t.j, m: S.sub.m });
        }
        if (!S.sub) { S.sub = abrirSubasta(S, t.c); anotar(S, "sub", { c: t.c }); }
        S.fase = "subasta";
        if (cerrarSubasta(S)) continue;
        return;
      }
      S.cola.shift();
    }
  }
  function salirDeCarcel(S, i, por) { S.js[i].preso = 0; anotar(S, "libre", { j: i, por }); }

  // ---------- construir ----------
  // Por qué i no puede poner la siguiente casa (o el hotel) en c, sin mirar la plata ni lo que queda en el banco
  function problemaObra(S, i, c) {
    const l = lote(S, c);
    if (!l || l.d !== i || !TABLERO[c].g) return "Esa calle no es tuya";
    if (!completo(S, c)) return "Necesitas todas las calles de ese color";
    if (grupoDe(c).some((x) => S.lotes[x].h)) return "Primero levanta las hipotecas de ese color";
    if (l.n >= 5) return "Ya tiene hotel";
    if (l.n > Math.min.apply(null, grupoDe(c).map((x) => S.lotes[x].n))) return "Hay que construir parejo: primero en las otras del mismo color";
    return null;
  }
  const queObra = (S, c) => (S.lotes[c].n === 4 ? "hotel" : "casa");
  const enBanco = (S, que) => (que === "hotel" ? S.hoteles : S.casas);
  const sitiosObra = (S, i, que) => lotesDe(S, i).filter((c) => !problemaObra(S, i, c) && queObra(S, c) === que);
  // Si quedan menos que las personas que podrían querer una, van a subasta (como manda el reglamento)
  function seDisputa(S, i, que) {
    const otros = vivos(S).filter((k) => k !== i && sitiosObra(S, k, que).some((c) => S.js[k].plata >= precioCasa(c))).length;
    return otros > 0 && enBanco(S, que) > 0 && otros + 1 > enBanco(S, que);
  }
  function edificar(S, i, c, m, sub) {
    const l = S.lotes[c];
    if (l.n === 4) { S.hoteles--; S.casas += 4; } else S.casas--;
    l.n++; S.js[i].plata -= m;
    anotar(S, "casa", sub ? { j: i, c, k: l.n, m, sub: 1 } : { j: i, c, k: l.n, m });
  }

  // ---------- las subastas ----------
  // que: "casa" o "hotel" cuando se subasta una de las últimas (solo pujan quienes tienen dónde ponerla); en: dónde iría
  function abrirSubasta(S, c, que) {
    const s = { c, m: 0, j: -1, fuera: que ? vivos(S).filter((k) => !sitiosObra(S, k, que).length) : [] };
    if (que) s.que = que;
    return s;
  }
  // Hasta cuánto podría ofrecer (en la de casas no se pueden vender casas ni hipotecar los colores completos)
  function alcance(S, i) {
    if (!S.sub.que) return liquidez(S, i);
    return lotesDe(S, i).reduce((s, c) => s + (S.lotes[c].h || (TABLERO[c].g && completo(S, c)) ? 0 : hipoteca(c)), S.js[i].plata);
  }
  // Sin reloj: cada uno puja cuando quiere o se retira; termina cuando solo queda quien puso más (o nadie)
  function cerrarSubasta(S) {
    const s = S.sub, piso = (i) => (s.que ? Math.min.apply(null, sitiosObra(S, i, s.que).map(precioCasa)) - 1 : 0);
    vivos(S).forEach((i) => { // quien ya no puede ofrecer más, ni vendiendo todo, queda fuera
      if (i !== s.j && s.fuera.indexOf(i) < 0 && alcance(S, i) <= Math.max(s.m, piso(i))) s.fuera.push(i);
    });
    if (vivos(S).some((i) => i !== s.j && s.fuera.indexOf(i) < 0)) return false;
    S.cola.shift(); S.sub = null;
    if (s.que && s.j >= 0) { edificar(S, s.j, s.en, s.m, true); return true; }
    if (s.j >= 0) {
      S.js[s.j].plata -= s.m;
      S.lotes[s.c] = { d: s.j, n: 0, h: 0 };
    }
    anotar(S, "subfin", s.que ? { c: s.c, j: -1, m: 0, que: s.que } : { c: s.c, j: s.j, m: s.m });
    if (s.j >= 0) completados(S, s.j, [s.c]);
    return true;
  }

  // ---------- los tratos ----------
  const vacio = (l) => !l.m && !l.c.length && !l.s;
  function lado(x) {
    const l = x || {}, c = Array.isArray(l.c) ? l.c.map(Number) : [];
    const r = { m: l.m || 0, c: c.filter((v, i) => c.indexOf(v) === i).sort((a, b) => a - b), s: l.s || 0 };
    exigir(entero(r.m) && r.m >= 0 && entero(r.s) && r.s >= 0 && r.c.every((v) => entero(v) && v >= 0 && v < 40), "Esa oferta no se entiende");
    return r;
  }
  // ¿Por qué no se puede? (null: se puede)
  function problemaTrato(S, t) {
    const lados = [[t.de, t.da, t.pide], [t.para, t.pide, t.da]];
    for (let k = 0; k < 2; k++) {
      const [i, da, recibe] = lados[k], j = S.js[i];
      if (!j || !j.vivo) return "Alguien ya no está en la partida";
      if (da.c.some((c) => dueno(S, c) !== i)) return "Esa propiedad cambió de dueño";
      if (da.c.some((c) => conEdificios(S, c))) return "Primero hay que vender las casas de ese color";
      if (da.s > j.salvos.length) return "Falta la carta para salir de la cárcel";
      const extra = recibe.c.reduce((s, c) => s + (S.lotes[c] && S.lotes[c].h ? interes(c) : 0), 0);
      if (da.m > j.plata) return "No alcanza la plata";
      if (extra && j.plata - da.m + recibe.m < extra) return "No alcanza para el 10 % de las hipotecadas";
    }
    return null;
  }
  function cerrarTrato(S, t) {
    S.tratos = S.tratos.filter((x) => x.id !== t.id);
    const pasar = (de, a, l) => {
      S.js[de].plata -= l.m; S.js[a].plata += l.m;
      l.c.forEach((c) => { S.lotes[c].d = a; });
      for (let k = 0; k < l.s; k++) S.js[a].salvos.push(S.js[de].salvos.shift());
    };
    pasar(t.de, t.para, t.da); pasar(t.para, t.de, t.pide);
    anotar(S, "trato", { de: t.de, para: t.para, da: t.da, pide: t.pide });
    S.est.t[t.de]++; S.est.t[t.para]++;
    completados(S, t.para, t.da.c); completados(S, t.de, t.pide.c);
    // el 10 % de cada hipotecada que se recibe
    [[t.para, t.da], [t.de, t.pide]].forEach(([i, l]) => l.c.forEach((c) => { if (S.lotes[c].h) pagar(S, i, -1, interes(c), "interes", c); }));
  }
  const hipotecadas = (S, t) => t.da.c.concat(t.pide.c).filter((c) => S.lotes[c] && S.lotes[c].h).join();
  // Las ofertas que ya no son lo que se ofreció (una propiedad cambió de manos, o se hipotecó después) se borran solas
  function limpiarTratos(S) {
    if (!S.tratos || !S.tratos.length) return;
    S.tratos = S.tratos.filter((t) => S.js[t.de].vivo && S.js[t.para].vivo && t.h === hipotecadas(S, t)
      && t.da.c.every((c) => dueno(S, c) === t.de) && t.pide.c.every((c) => dueno(S, c) === t.para));
  }

  // ---------- la bancarrota ----------
  // A quién le está debiendo ahora mismo (-1: a nadie, o al banco)
  function acreedor(S, i) {
    const t = S.fase === "deuda" ? S.cola[0] : null;
    return t && t.de === i && t.a >= 0 && S.js[t.a].vivo ? t.a : -1;
  }
  // a: a quién le debía (se queda con todo), o -1 (el banco: sus propiedades se subastan)
  function quebrar(S, i, a, por) {
    const j = S.js[i], suyos = lotesDe(S, i);
    let m = j.plata;
    suyos.forEach((c) => { // las casas vuelven al banco, a mitad de precio
      const l = S.lotes[c];
      if (!l.n) return;
      m += (l.n * precioCasa(c)) / 2;
      if (l.n === 5) S.hoteles++; else S.casas += l.n;
      l.n = 0;
    });
    j.plata = 0; j.vivo = false; j.preso = 0; j.salio = S.n + 1;
    anotar(S, "quiebra", { j: i, a, m, por });
    S.cola = S.cola.filter((t) => t.de !== i);
    if (a >= 0) {
      S.js[a].plata += m;
      const deudas = [];
      suyos.forEach((c) => {
        S.lotes[c].d = a;
        if (S.lotes[c].h) deudas.push({ t: "cobro", de: a, a: -1, m: interes(c), por: "interes", c });
      });
      S.cola = deudas.concat(S.cola);
      S.js[a].salvos = S.js[a].salvos.concat(j.salvos);
      completados(S, a, suyos);
    } else {
      suyos.forEach((c) => { delete S.lotes[c]; });
      j.salvos.forEach((z) => S.mazos && S.mazos[z].push(z === "s" ? 8 : 4)); // las cartas de la cárcel vuelven a su mazo
      S.cola = S.cola.concat(suyos.map((c) => ({ t: "subasta", c })));
    }
    j.salvos = [];
    S.votos = S.votos.filter((v) => v !== i);
    if (S.sub) {
      if (S.sub.j === i) S.sub = abrirSubasta(S, S.sub.c, S.sub.que); // su puja ya no vale: se empieza de nuevo
      S.sub.fuera = S.sub.fuera.filter((k) => k !== i);
    }
  }

  // ---------- las jugadas ----------
  const JUGADAS = {
    tirar(S, i, a, azar) {
      exigir(S.fase === "tirar" && S.turno === i, "Todavía no te toca tirar");
      const j = S.js[i], d1 = dado(azar), d2 = dado(azar), dobles = d1 === d2;
      S.dados = [d1, d2];
      if (dobles) S.est.d[i]++;
      anotar(S, "dados", { j: i, a: d1, b: d2 });
      if (j.preso) {
        if (dobles) { salirDeCarcel(S, i, "dobles"); S.base = "fin"; S.cola.push({ t: "mover", j: i, m: d1 + d2 }); }
        else if (j.preso >= 3) { // al tercer intento se paga la fianza y se avanza con lo que salió
          S.base = "fin";
          S.cola.push({ t: "cobro", de: i, a: -1, m: FIANZA, por: "fianza" }, { t: "mover", j: i, m: d1 + d2 });
        } else { j.preso++; S.base = "fin"; anotar(S, "sigue", { j: i, k: j.preso }); }
      } else {
        S.dobles = dobles ? S.dobles + 1 : 0;
        if (S.dobles === 3) encarcelar(S, i, "dobles");
        else { S.base = dobles ? "tirar" : "fin"; S.cola.push({ t: "mover", j: i, m: d1 + d2 }); }
      }
      avanzar(S, azar);
    },
    fianza(S, i) {
      const j = S.js[i];
      exigir(S.fase === "tirar" && S.turno === i && j.preso, "Ahora no se puede");
      exigir(j.plata >= FIANZA, "No te alcanza para la fianza");
      pagar(S, i, -1, FIANZA, "fianza"); salirDeCarcel(S, i, "fianza");
    },
    salvo(S, i) {
      const j = S.js[i];
      exigir(S.fase === "tirar" && S.turno === i && j.preso, "Ahora no se puede");
      exigir(j.salvos.length, "No tienes esa carta");
      const z = j.salvos.shift();
      if (S.mazos) S.mazos[z].push(z === "s" ? 8 : 4);
      salirDeCarcel(S, i, "salvo");
    },
    comprar(S, i, a, azar) {
      exigir(S.fase === "comprar" && S.turno === i, "Ahora no se puede comprar");
      const c = S.cola[0].c, p = TABLERO[c].p;
      exigir(S.js[i].plata >= p, "No te alcanza: puedes hipotecar algo o mandarla a subasta");
      S.cola.shift();
      S.js[i].plata -= p; S.lotes[c] = { d: i, n: 0, h: 0 };
      anotar(S, "compra", { j: i, c, m: p });
      completados(S, i, [c]);
      avanzar(S, azar);
    },
    subastar(S, i, a, azar) {
      exigir(S.fase === "comprar" && S.turno === i, "Ahora no se puede");
      S.cola[0] = { t: "subasta", c: S.cola[0].c };
      avanzar(S, azar);
    },
    pujar(S, i, a, azar) {
      const s = S.sub;
      exigir(S.fase === "subasta" && s, "La subasta ya terminó");
      exigir(s.fuera.indexOf(i) < 0, "Ya te retiraste de esta subasta");
      exigir(s.j !== i, "Tu puja ya es la más alta");
      exigir(entero(a.m) && a.m > s.m, `Hay que ofrecer más de $${s.m}`);
      exigir(a.m <= S.js[i].plata, "No te alcanza la plata");
      if (s.que) {
        exigir(sitiosObra(S, i, s.que).indexOf(a.c) >= 0, "Elige en qué calle la pondrías");
        exigir(a.m >= precioCasa(a.c), `En esa calle vale $${precioCasa(a.c)} o más`);
        s.en = a.c;
      }
      s.m = a.m; s.j = i;
      anotar(S, "puja", { j: i, m: a.m });
      avanzar(S, azar);
    },
    pasar(S, i, a, azar) {
      const s = S.sub;
      exigir(S.fase === "subasta" && s, "La subasta ya terminó");
      exigir(s.j !== i, "Tu puja es la más alta: ya no te puedes retirar");
      exigir(s.fuera.indexOf(i) < 0, "Ya te retiraste de esta subasta");
      s.fuera.push(i);
      anotar(S, "fuera", { j: i });
      avanzar(S, azar);
    },
    construir(S, i, a, azar) {
      exigir(S.fase === "tirar" || S.fase === "fin", "Espera a que se resuelva la jugada");
      const c = a.c, mal = problemaObra(S, i, c);
      exigir(!mal, mal);
      const m = precioCasa(c), que = queObra(S, c);
      exigir(S.js[i].plata >= m, "No te alcanza la plata");
      exigir(enBanco(S, que) > 0, que === "hotel" ? "El banco ya no tiene hoteles" : "El banco ya no tiene casas: hay que esperar a que alguien venda");
      if (seDisputa(S, i, que)) { S.cola.push({ t: "subasta", c, que, j: i }); avanzar(S, azar); } else edificar(S, i, c, m);
    },
    vender(S, i, a) {
      exigir(!S.sub || !S.sub.que, "Espera a que termine la subasta");
      const c = a.c, l = lote(S, c);
      exigir(l && l.d === i && l.n > 0, "Ahí no hay nada que vender");
      exigir(l.n >= Math.max.apply(null, grupoDe(c).map((x) => S.lotes[x].n)), "Hay que vender parejo: primero en la que tiene más");
      if (l.n === 5) { exigir(S.casas >= 4, "El banco no tiene 4 casas para cambiarlas por el hotel: puedes vender todo el color"); S.casas -= 4; S.hoteles++; }
      else S.casas++;
      const m = precioCasa(c) / 2;
      l.n--; S.js[i].plata += m;
      anotar(S, "vende", { j: i, c, k: l.n, m });
    },
    // vender de una vez todas las casas y hoteles de un color
    demoler(S, i, a) {
      exigir(!S.sub || !S.sub.que, "Espera a que termine la subasta");
      const g = GRUPOS[a.g];
      exigir(g && g.lotes.some((c) => dueno(S, c) === i && S.lotes[c].n > 0), "Ahí no hay nada que vender");
      let m = 0;
      g.lotes.forEach((c) => {
        const l = S.lotes[c];
        if (!l || !l.n) return;
        m += (l.n * g.casa) / 2;
        if (l.n === 5) S.hoteles++; else S.casas += l.n;
        l.n = 0;
      });
      S.js[i].plata += m;
      anotar(S, "demuele", { j: i, g: a.g, m });
    },
    hipotecar(S, i, a) {
      const c = a.c, l = lote(S, c);
      exigir(l && l.d === i, "Esa propiedad no es tuya");
      exigir(!l.h, "Ya está hipotecada");
      exigir(!conEdificios(S, c), "Primero vende las casas de ese color");
      exigir(!S.sub || !S.sub.que || !TABLERO[c].g || !completo(S, c), "Espera a que termine la subasta: ahí se puede construir");
      l.h = 1; S.js[i].plata += hipoteca(c);
      S.pagado = S.pagado.filter((x) => x !== c);
      anotar(S, "hipo", { j: i, c, m: hipoteca(c) });
    },
    levantar(S, i, a) {
      exigir(S.fase !== "subasta" && S.fase !== "terminada" && !(S.fase === "deuda" && S.cola[0].de === i), "Ahora no se puede");
      const c = a.c, l = lote(S, c);
      exigir(l && l.d === i && l.h, "Esa propiedad no está hipotecada");
      const m = costoLevantar(S, c);
      exigir(S.js[i].plata >= m, "No te alcanza la plata");
      l.h = 0; S.js[i].plata -= m;
      S.pagado = S.pagado.filter((x) => x !== c);
      anotar(S, "levanta", { j: i, c, m });
    },
    pagar(S, i, a, azar) {
      exigir(S.fase === "deuda" && S.cola[0].de === i, "No tienes nada pendiente");
      exigir(S.js[i].plata >= S.cola[0].m, "Todavía no te alcanza");
      avanzar(S, azar);
    },
    quebrar(S, i, a, azar) {
      exigir(S.fase === "deuda" && S.cola[0].de === i, "No tienes nada pendiente");
      exigir(S.js[i].bot || liquidez(S, i) < S.cola[0].m, "Todavía puedes juntar lo que debes: hipoteca o vende");
      quebrar(S, i, acreedor(S, i), "deuda");
      avanzar(S, azar);
    },
    terminar(S, i, a, azar) {
      exigir(S.fase === "fin" && S.turno === i, "Todavía no puedes pasar los dados");
      siguiente(S);
      avanzar(S, azar);
    },
    ofrecer(S, i, a) {
      exigir(S.fase !== "subasta" && S.fase !== "terminada", "Espera a que termine la subasta");
      const para = a.para;
      exigir(entero(para) && para !== i && S.js[para] && S.js[para].vivo, "¿A quién le ofreces?");
      const t = { id: S.sigT, de: i, para, da: lado(a.da), pide: lado(a.pide) };
      exigir(!vacio(t.da) && !vacio(t.pide), "Un trato necesita algo de cada lado");
      const mal = problemaTrato(S, t);
      exigir(!mal, mal);
      if (a.contra != null) S.tratos = S.tratos.filter((x) => !(x.id === a.contra && x.para === i)); // contraoferta: reemplaza a la que recibió
      t.h = hipotecadas(S, t); // cómo estaban al ofrecer
      S.sigT++;
      S.tratos = S.tratos.filter((x) => !(x.de === i && x.para === para)).concat(t); // una a la vez con cada uno
      anotar(S, "oferta", { id: t.id, de: i, para, da: t.da, pide: t.pide, contra: a.contra != null ? 1 : 0 });
    },
    aceptar(S, i, a) {
      exigir(S.fase !== "subasta" && S.fase !== "terminada", "Espera a que termine la subasta");
      const t = S.tratos.find((x) => x.id === a.id && x.para === i);
      exigir(t, "Esa oferta ya no está");
      const mal = problemaTrato(S, t);
      exigir(!mal, mal);
      cerrarTrato(S, t);
    },
    rechazar(S, i, a) {
      const t = S.tratos.find((x) => x.id === a.id && (x.para === i || x.de === i));
      exigir(t, "Esa oferta ya no está");
      S.tratos = S.tratos.filter((x) => x !== t);
      if (t.para === i && S.js[t.de].bot) { // la compu no vuelve a pedir lo mismo por un buen rato
        const no = S.js[t.de].no || (S.js[t.de].no = {});
        t.pide.c.forEach((c) => { no[c] = S.ronda; });
      }
      anotar(S, t.de === i ? "retira" : "rechaza", { de: t.de, para: t.para });
    },
    // irse de la partida: lo suyo vuelve al banco y se subasta (si le debía a alguien, es para esa persona)
    rendirse(S, i, a, azar) {
      quebrar(S, i, acreedor(S, i), "retiro");
      avanzar(S, azar);
    },
    // terminar antes y contar quién va ganando: cuando todas las personas de la mesa están de acuerdo
    cerrar(S, i, a) {
      S.votos = S.votos.filter((v) => v !== i);
      if (a.si !== false) S.votos.push(i);
      anotar(S, "voto", { j: i, si: a.si === false ? 0 : 1 }); // (si ya están todos, termina aplicar)
    },
    // seguir sin alguien que tiene detenida la mesa hace más de un día (si le debía a alguien, lo suyo es para esa persona)
    sacar(S, i, a, azar, ahora) {
      const k = a.j;
      exigir(entero(k) && k !== i && esperan(S).indexOf(k) >= 0, "La mesa no está esperando a esa persona");
      exigir(puedeSacar(S, k, ahora), "Todavía puede volver: espera un día completo");
      quebrar(S, k, acreedor(S, k), "ausente");
      avanzar(S, azar);
    },
  };
  const ESPERA_MAX = 24 * 3600000;
  // S.desde: desde cuándo la mesa espera a cada persona (lo que hagan las demás no reinicia la cuenta)
  const puedeSacar = (S, k, ahora) => !!S.desde && !!S.desde[k] && ahora - S.desde[k] > ESPERA_MAX;
  const acuerdo = (S) => S.votos.length > 0 && vivos(S).every((k) => S.js[k].bot || S.votos.indexOf(k) >= 0);

  // Hace una jugada. Devuelve { ok: true, S } con la partida nueva, o { ok: false, por } con la explicación.
  function aplicar(S0, quien, a, azar, ahora) {
    const S = clonar(S0);
    if (S.js && !S.est) S.est = cuentas(S.js.length); // (una mesa que empezó antes de que existieran las cuentas)
    try {
      if (S.fase === "espera") aplicarEspera(S, quien, a, azar);
      else {
        exigir(S.fase !== "terminada", "La partida ya terminó");
        const i = S.js.findIndex((j) => j.id === quien);
        exigir(i >= 0 && S.js[i].vivo, "Ya no estás en esta partida");
        exigir(a && Object.prototype.hasOwnProperty.call(JUGADAS, a.t), "Esa jugada no existe");
        exigir(a.c === undefined || (entero(a.c) && a.c >= 0 && a.c < TABLERO.length), "Esa casilla no existe");
        exigir(a.g === undefined || (typeof a.g === "string" && Object.prototype.hasOwnProperty.call(GRUPOS, a.g)), "Ese color no existe");
        JUGADAS[a.t](S, i, a, azar, ahora);
        limpiarTratos(S);
        if (S.fase !== "terminada" && acuerdo(S)) terminar(S, "acuerdo"); // (también si se fue quien faltaba)
      }
    } catch (e) {
      if (e && e.por) return { ok: false, por: e.por };
      throw e;
    }
    return { ok: true, S };
  }
  // ¿Por qué no puedo hacer esto? (null: se puede). Para prender y apagar los botones de la pantalla.
  function motivo(S, i, a) {
    const r = aplicar(S, S.js[i].id, a, Math.random, Date.now());
    return r.ok ? null : r.por;
  }

  // ---------- antes de empezar: la sala de espera ----------
  // sillas: { id, ficha } de cada persona invitada (ficha null: todavía no se sienta); compus: cuántos puestos llena la
  // compu; largo: 0 (hasta que quede uno, la tradicional) o cuántas rondas
  function abrir(op) {
    const compus = Math.max(0, Math.min(COMPUS.length, op.compus || 0));
    const ids = [op.quien].concat(op.invitados || []).filter((v, i, t) => v && t.indexOf(v) === i);
    if (ids.length + compus < 2 || ids.length + compus > MAX) return null;
    const f = FICHAS.some((x) => x.id === op.ficha) ? op.ficha : FICHAS[0].id;
    return { v: 1, fase: "espera", n: 0, log: [], sillas: ids.map((id, i) => ({ id, ficha: i ? null : f })), compus, largo: [0, 20, 40].indexOf(op.largo) >= 0 ? op.largo : 0 };
  }
  function aplicarEspera(S, quien, a, azar) {
    const k = S.sillas.findIndex((x) => x.id === quien);
    exigir(k >= 0, "No tienes invitación a esta mesa");
    if (a.t === "sentarse") {
      exigir(FICHAS.some((f) => f.id === a.ficha), "Esa ficha no existe");
      exigir(!S.sillas.some((x, i) => i !== k && x.ficha === a.ficha), "Esa ficha ya la eligió alguien");
      S.sillas[k].ficha = a.ficha;
      if (S.sillas.every((x) => x.ficha)) repartir(S, azar); // ya están todos: se empieza
    } else if (a.t === "empezar") {
      exigir(k === 0, "La partida la empieza quien invitó");
      exigir(S.sillas.filter((x) => x.ficha).length + S.compus >= 2, "Falta alguien más en la mesa");
      S.sillas = S.sillas.filter((x) => x.ficha);
      repartir(S, azar);
    } else if (a.t === "novoy") {
      if (k === 0 || S.sillas.length - 1 + S.compus < 2) { S.fase = "cancelada"; S.cancelo = quien; return; }
      S.sillas.splice(k, 1);
      if (S.sillas.every((x) => x.ficha)) repartir(S, azar);
    } else exigir(false, "La partida todavía no empieza");
  }
  // Sienta a todos, reparte $1500 a cada uno, baraja y tira los dados para ver quién parte (el más alto)
  function repartir(S, azar) {
    const usadas = S.sillas.map((x) => x.ficha), libres = barajar(FICHAS.map((f) => f.id).filter((f) => usadas.indexOf(f) < 0), azar);
    const asientos = S.sillas.map((x) => ({ id: x.id, ficha: x.ficha, bot: 0 }));
    for (let i = 0; i < S.compus; i++) asientos.push({ id: `compu-${i + 1}`, nombre: COMPUS[i], ficha: libres[i], bot: 1 });
    Object.assign(S, nueva({ asientos: barajar(asientos, azar), largo: S.largo, azar }));
    delete S.sillas; delete S.compus;
  }
  // Para contarlo al final. De cada uno: r rentas cobradas, k veces en la cárcel, v vueltas, d dobles, t tratos; y c: lo que
  // dejó cada casilla en rentas
  const cuentas = (n) => { const c = () => Array.from({ length: n }, () => 0); return { r: c(), k: c(), v: c(), d: c(), t: c(), c: {} }; };
  function nueva(op) {
    const azar = op.azar || Math.random;
    const S = {
      v: 1, n: 0, log: [], fase: "tirar", base: "tirar", turno: 0, inicio: 0, dobles: 0, ronda: 1, largo: op.largo || 0, dados: [1, 1],
      js: op.asientos.map((a) => ({ id: a.id, nombre: a.nombre || null, ficha: a.ficha, bot: a.bot ? 1 : 0, plata: PLATA_INICIAL, pos: 0, preso: 0, salvos: [], vivo: true })),
      lotes: {}, casas: CASAS, hoteles: HOTELES, cola: [], sub: null, tratos: [], sigT: 1, pagado: [], votos: [], desde: {},
      est: cuentas(op.asientos.length), fin: null, ganador: null,
      mazos: { s: barajar(SUERTE.map((_, i) => i), azar), a: barajar(ARCA.map((_, i) => i), azar) },
    };
    if (op.simulacro) S.simulacro = 1;
    let quedan = S.js.map((_, i) => i);
    const tiros = [];
    while (quedan.length > 1) { // si hay empate, tiran de nuevo los que empataron
      const t = quedan.map((i) => [i, dado(azar), dado(azar)]);
      tiros.push(t);
      const mejor = Math.max.apply(null, t.map((x) => x[1] + x[2]));
      quedan = t.filter((x) => x[1] + x[2] === mejor).map((x) => x[0]);
    }
    S.inicio = quedan[0];
    anotar(S, "orden", { j: S.inicio, tiros });
    empezarTurno(S, S.inicio);
    return S;
  }

  // ---------- la compu ----------
  // Cuánto vale c para i: el precio, más si completa un color o se lo tapa a otro
  function valorPara(S, i, c) {
    const q = TABLERO[c], g = grupoDe(c), otros = g.filter((x) => x !== c), mios = otros.filter((x) => dueno(S, x) === i).length;
    if (q.t === "tren") return q.p * (1 + 0.22 * mios);
    if (q.t === "servicio") return q.p * (mios ? 1.15 : 0.8);
    let v = q.p * (1 + 0.18 * mios);
    if (mios === otros.length) v = q.p * 2.1 + 80;
    else if (otros.length && otros.every((x) => dueno(S, x) >= 0 && dueno(S, x) === dueno(S, otros[0]) && dueno(S, x) !== i)) v = q.p * 1.45;
    return v;
  }
  const colchon = (S, i) => 80 + Math.min(220, S.ronda * 12) + (S.js.some((j, k) => k !== i && j.vivo && lotesDe(S, k).some((c) => S.lotes[c].n >= 3)) ? 150 : 0);
  // Lo que gana i con un trato: lo que recibe menos lo que da, y el riesgo de completarle un color al otro. A medida que
  // pasan las rondas todos se ponen más negociadores (si no, una partida sin colores completos no terminaría nunca).
  function cuentaTrato(S, i, t) {
    const soyDe = t.de === i, da = soyDe ? t.da : t.pide, recibe = soyDe ? t.pide : t.da, k = soyDe ? t.para : t.de;
    const T = clonar(S), apuro = Math.max(0.2, 1 - S.ronda / 45);
    da.c.concat(recibe.c).forEach((c) => { delete T.lotes[c]; });
    const suma = (quien, l) => l.c.reduce((s, c) => {
      const v = valorPara(T, quien, c); T.lotes[c] = { d: quien, n: 0, h: 0 };
      return s + v - (S.lotes[c].h ? deQuitar(c) : 0);
    }, l.m + l.s * 45);
    const completa = (quien, cs) => cs.filter((c) => TABLERO[c].g && grupoDe(c).every((x) => dueno(T, x) === quien));
    const gana = suma(i, recibe), pierde = da.c.reduce((s, c) => s + Math.max(TABLERO[c].p, valorPara(S, i, c) * (0.6 + 0.4 * apuro)), da.m + da.s * 45);
    da.c.forEach((c) => { T.lotes[c] = { d: k, n: 0, h: 0 }; });
    const mios = completa(i, recibe.c), suyos = completa(k, da.c);
    // con mucha plata guardada, un color completo vale más: es donde se puede usar
    const ganas = mios.length ? Math.max(0, S.js[i].plata - 600) * 0.35 : 0;
    const riesgo = suyos.length ? (mios.length ? 40 : 90 + TABLERO[suyos[0]].p * 0.5 + S.js[k].plata * 0.08) * apuro : 0;
    return gana + ganas - pierde - riesgo;
  }
  // Cuánto rinde la siguiente casa en c por cada peso
  const rinde = (S, c) => { const n = S.lotes[c].n, q = TABLERO[c].r; return (q[n + 1] - (n ? q[n] : q[0] * 2)) / precioCasa(c) + (n < 3 ? 1 : 0); };
  function mejora(S, i) {
    const plata = S.js[i].plata, col = colchon(S, i);
    let mejor = null, nota = 0;
    Object.keys(GRUPOS).forEach((g) => {
      const G = GRUPOS[g];
      if (!G.lotes.every((c) => dueno(S, c) === i) || plata - G.casa < col) return;
      G.lotes.forEach((c) => {
        if (problemaObra(S, i, c) || enBanco(S, queObra(S, c)) < 1) return;
        const v = rinde(S, c);
        if (v > nota) { nota = v; mejor = { t: "construir", c }; }
      });
    });
    if (mejor) return mejor;
    // con plata de sobra, levanta hipotecas (primero las de un color completo)
    const h = lotesDe(S, i).filter((c) => S.lotes[c].h && plata - costoLevantar(S, c) > col + (completo(S, c) ? 60 : 320));
    h.sort((a, b) => Number(completo(S, b)) - Number(completo(S, a)) || costoLevantar(S, a) - costoLevantar(S, b));
    return h.length ? { t: "levantar", c: h[0] } : null;
  }
  // Para juntar plata: hipoteca lo que menos le sirve; si no alcanza, vende casas
  function juntar1(S, i) {
    const l = lotesDe(S, i);
    const libres = l.filter((c) => !S.lotes[c].h && !conEdificios(S, c)).sort((a, b) => Number(completo(S, a)) - Number(completo(S, b)) || valorPara(S, i, a) - valorPara(S, i, b));
    if (libres.length && !completo(S, libres[0])) return { t: "hipotecar", c: libres[0] };
    const casas = l.filter((c) => S.lotes[c].n > 0).sort((a, b) => precioCasa(a) - precioCasa(b) || S.lotes[b].n - S.lotes[a].n);
    for (let k = 0; k < casas.length; k++) if (!motivo(S, i, { t: "vender", c: casas[k] })) return { t: "vender", c: casas[k] };
    if (casas.length) return { t: "demoler", g: TABLERO[casas[0]].g };
    return libres.length ? { t: "hipotecar", c: libres[0] } : null;
  }
  // De vez en cuando propone un trato para completar un color: lo mínimo que cree que el otro aceptaría (plata, o una
  // propiedad que le sirva más la diferencia), si le sigue conviniendo
  function idea(S, i, azar) {
    const j = S.js[i], no = j.no || {};
    if (S.ronda < 3 || (j.of && S.ronda - j.of < 3) || S.tratos.some((t) => t.de === i)) return null;
    const tope = j.plata - 100;
    let mejor = null;
    Object.keys(GRUPOS).forEach((g) => {
      const faltan = GRUPOS[g].lotes.filter((c) => dueno(S, c) !== i);
      if (faltan.length !== 1) return;
      const c = faltan[0], k = dueno(S, c);
      if (k < 0 || conEdificios(S, c) || (no[c] && S.ronda - no[c] < 10)) return;
      const cambios = lotesDe(S, i).filter((x) => !completo(S, x) && !conEdificios(S, x) && TABLERO[x].g !== g && !S.lotes[x].h && valorPara(S, k, x) > TABLERO[x].p * 1.1)
        .sort((a, b) => TABLERO[a].p - TABLERO[b].p).slice(0, 3);
      [null].concat(cambios).forEach((x) => {
        const t = { de: i, para: k, da: { m: 0, c: x == null ? [] : [x], s: 0 }, pide: { m: 0, c: [c], s: 0 } };
        const falta = 25 - cuentaTrato(S, k, t);
        t.da.m = Math.max(x == null ? 10 : 0, Math.ceil((falta + azar() * 30) / 10) * 10);
        if (t.da.m > tope) return;
        const n = cuentaTrato(S, i, t);
        if (n > 0 && (!mejor || n > mejor.n)) mejor = { n, t };
      });
    });
    return mejor ? { t: "ofrecer", para: mejor.t.para, da: mejor.t.da, pide: mejor.t.pide } : null;
  }
  // La próxima jugada de la compu: { i, a, si no vale: b } (null: le toca a una persona)
  function pensar(S, azar) {
    if (!S.js || S.fase === "terminada") return null;
    if (S.fase !== "subasta") {
      const t = S.tratos.find((x) => S.js[x.para].bot);
      if (t) {
        const cuenta = problemaTrato(S, t) ? -1 : cuentaTrato(S, t.para, t);
        return { i: t.para, a: { t: cuenta > 15 ? "aceptar" : "rechazar", id: t.id }, b: { t: "rechazar", id: t.id } };
      }
    }
    const i = esperan(S).find((k) => S.js[k].bot);
    if (i == null) return null;
    const j = S.js[i];
    if (S.fase === "comprar") {
      const c = S.cola[0].c, p = TABLERO[c].p, completa = grupoDe(c).length > 1 && grupoDe(c).every((x) => x === c || dueno(S, x) === i);
      if (j.plata >= p && (completa || j.plata - p >= Math.min(colchon(S, i), 40 + S.ronda * 12))) return { i, a: { t: "comprar" } };
      if (completa && liquidez(S, i) > p + 60) { const m = juntar1(S, i); if (m && m.t === "hipotecar") return { i, a: m, b: { t: "subastar" } }; }
      return { i, a: { t: "subastar" } };
    }
    if (S.fase === "subasta" && S.sub.que) { // una de las últimas casas: paga de más si le rinde
      const l = sitiosObra(S, i, S.sub.que).sort((a, b) => rinde(S, b) - rinde(S, a)), c = l[0];
      const m = Math.max(precioCasa(c), S.sub.m + 10), tope = Math.min(j.plata - colchon(S, i) / 2, precioCasa(c) * (1.15 + Math.min(1, rinde(S, c) / 4) * (0.5 + azar() * 0.6)));
      return m <= tope ? { i, a: { t: "pujar", m, c }, b: { t: "pasar" } } : { i, a: { t: "pasar" } };
    }
    if (S.fase === "subasta") {
      const tope = Math.min(j.plata - 30, Math.round(valorPara(S, i, S.sub.c) * (0.72 + azar() * 0.22)));
      // sube de a más mientras está lejos de lo que pagaría, y de a $10 al final
      const sube = S.sub.m < 50 ? 10 + 10 * Math.floor(azar() * 3) : 10 * Math.max(1, Math.min(4, Math.floor((tope - S.sub.m) / 60)));
      return S.sub.m + sube <= tope ? { i, a: { t: "pujar", m: S.sub.m + sube }, b: { t: "pasar" } } : { i, a: { t: "pasar" } };
    }
    if (S.fase === "deuda") {
      if (j.plata >= S.cola[0].m) return { i, a: { t: "pagar" } };
      const m = liquidez(S, i) >= S.cola[0].m ? juntar1(S, i) : null;
      return { i, a: m || { t: "quebrar" }, b: { t: "quebrar" } };
    }
    const m = mejora(S, i);
    if (m) return { i, a: m, b: { t: S.fase === "fin" ? "terminar" : "tirar" } };
    if (S.fase === "tirar") {
      if (j.preso) {
        const quedan = TABLERO.filter((q, c) => q.p && dueno(S, c) < 0).length; // al principio conviene salir a comprar
        if (quedan > 8 || S.js.every((x, k) => k === i || !lotesDe(S, k).some((c) => S.lotes[c].n))) {
          if (j.salvos.length) return { i, a: { t: "salvo" }, b: { t: "tirar" } };
          if (j.plata > FIANZA + 150) return { i, a: { t: "fianza" }, b: { t: "tirar" } };
        }
      }
      return { i, a: { t: "tirar" } };
    }
    const o = idea(S, i, azar);
    return o ? { i, a: o, b: { t: "terminar" }, oferta: true } : { i, a: { t: "terminar" } };
  }
  // Juegan todas las compus que tengan algo que hacer, hasta que le toque a una persona. tope: cuántas jugadas (es solo
  // un seguro: si una quiebra y las otras se subastan todo, pueden ser cientos)
  function jugarCompus(S, azar, ahora, tope) {
    for (let k = 0; k < (tope || 3000); k++) {
      const p = pensar(S, azar);
      if (!p) break;
      if (p.oferta) S.js[p.i].of = S.ronda;
      let r = aplicar(S, S.js[p.i].id, p.a, azar, ahora);
      if (!r.ok && p.b) r = aplicar(S, S.js[p.i].id, p.b, azar, ahora);
      if (!r.ok) break;
      S = r.S;
      if (S.log.length > LARGO_LOG * 3) S.log = S.log.slice(-LARGO_LOG);
    }
    return S;
  }
  // ¿Puede anular la partida para todos? Si en la mesa juegan una o dos personas, cualquiera de ellas; si son más, solo quien
  // la armó (creo): las demás se retiran y el resto sigue. Antes de empezar, quien invitó.
  function puedeCancelar(S, quien, creo) {
    if (S.sillas) return S.fase === "espera" && S.sillas[0].id === quien;
    const j = S.js.find((x) => x.id === quien);
    return S.fase !== "terminada" && S.fase !== "cancelada" && !!j && j.vivo && (S.js.filter((x) => !x.bot).length <= 2 || quien === creo);
  }
  // La jugada de una persona y, después, las de la compu. Es lo que hacen el servidor y la práctica.
  // op: { azar, ahora, creo: el id de quien armó la mesa (para «cancelar») }
  function jugar(S, quien, a, op) {
    const azar = (op && op.azar) || Math.random, ahora = (op && op.ahora) || Date.now();
    if (a && a.t === "cancelar") { // nadie gana y no cuenta
      if (S.fase === "terminada" || S.fase === "cancelada") return { ok: false, por: "La partida ya terminó" };
      if (!puedeCancelar(S, quien, op && op.creo)) return { ok: false, por: "Solo quien armó la mesa puede cancelarla para todos" };
      return { ok: true, S: copia(S, { fase: "cancelada", cancelo: quien, tratos: [], votos: [], desde: {} }) };
    }
    const r = aplicar(S, quien, a, azar, ahora);
    if (!r.ok) return r;
    let N = r.S;
    if (N.js) {
      const antes = N.desde, yo = N.js.findIndex((j) => j.id === quien);
      N = jugarCompus(N, azar, ahora);
      N.desde = {};
      esperan(N).forEach((i) => { if (!N.js[i].bot) N.desde[i] = (i !== yo && antes[i]) || ahora; });
    }
    N.log = recortar(N.log);
    return { ok: true, S: N };
  }

  // ---------- lo secreto y lo que se ve ----------
  function separar(S) { const p = copia(S), m = S.mazos || null; delete p.mazos; return { partida: p, mazos: m }; }
  const juntar = (partida, mazos) => (mazos ? copia(partida, { mazos }) : copia(partida));
  // A quiénes espera (ids de personas) y quién ganó, para las columnas de la base
  function resumen(S) {
    if (S.fase === "espera") return { estado: "espera", esperan: S.sillas.filter((x) => !x.ficha).map((x) => x.id), jugadores: S.sillas.map((x) => x.id), ganador: null };
    if (S.fase === "cancelada") return { estado: "cancelada", esperan: [], jugadores: (S.sillas || S.js.filter((j) => !j.bot)).map((x) => x.id), ganador: null };
    return {
      estado: S.fase === "terminada" ? "terminada" : "jugando",
      esperan: esperan(S).filter((i) => !S.js[i].bot).map((i) => S.js[i].id),
      jugadores: S.js.filter((j) => !j.bot).map((j) => j.id),
      ganador: S.fase === "terminada" ? S.js[S.ganador].id : null,
    };
  }
  // Lo que la pantalla muestra (V) y cómo lo cambia cada anotación: aplicándolas todas se llega a la partida
  function vista(S) {
    return { turno: S.turno, js: S.js.map((j) => ({ plata: j.plata, pos: j.pos, preso: j.preso, vivo: j.vivo, salvos: j.salvos.length })), lotes: clonar(S.lotes) };
  }
  const vistaInicial = (S) => ({ turno: S.inicio, js: S.js.map(() => ({ plata: PLATA_INICIAL, pos: 0, preso: 0, vivo: true, salvos: 0 })), lotes: {} });
  function mostrar(V, e) {
    const js = V.js, L = V.lotes;
    if (e.t === "turno") V.turno = e.j;
    else if (e.t === "plata") { if (e.de >= 0) js[e.de].plata -= e.m; if (e.a >= 0) js[e.a].plata += e.m; }
    else if (e.t === "mueve") js[e.j].pos = e.a;
    else if (e.t === "preso") { js[e.j].pos = CARCEL; js[e.j].preso = 1; }
    else if (e.t === "sigue") js[e.j].preso = e.k;
    else if (e.t === "libre") { js[e.j].preso = 0; if (e.por === "salvo") js[e.j].salvos--; }
    else if (e.t === "carta") { if (CARTAS[e.z][e.k].f === "salvo") js[e.j].salvos++; }
    else if (e.t === "compra" || (e.t === "subfin" && e.j >= 0)) { js[e.j].plata -= e.m; L[e.c] = { d: e.j, n: 0, h: 0 }; }
    else if (e.t === "casa") { js[e.j].plata -= e.m; L[e.c].n = e.k; }
    else if (e.t === "vende") { js[e.j].plata += e.m; L[e.c].n = e.k; }
    else if (e.t === "demuele") { js[e.j].plata += e.m; GRUPOS[e.g].lotes.forEach((c) => { if (L[c]) L[c].n = 0; }); }
    else if (e.t === "hipo") { js[e.j].plata += e.m; L[e.c].h = 1; }
    else if (e.t === "levanta") { js[e.j].plata -= e.m; L[e.c].h = 0; }
    else if (e.t === "trato") {
      [[e.de, e.para, e.da], [e.para, e.de, e.pide]].forEach(([de, a, l]) => {
        js[de].plata -= l.m; js[a].plata += l.m; js[de].salvos -= l.s; js[a].salvos += l.s;
        l.c.forEach((c) => { L[c].d = a; });
      });
    } else if (e.t === "quiebra") {
      const s = js[e.j].salvos;
      Object.assign(js[e.j], { plata: 0, vivo: false, preso: 0, salvos: 0 });
      Object.keys(L).forEach((c) => {
        if (L[c].d !== e.j) return;
        if (e.a >= 0) { L[c].d = e.a; L[c].n = 0; } else delete L[c];
      });
      if (e.a >= 0) { js[e.a].plata += e.m; js[e.a].salvos += s; }
    }
    return V;
  }

  const api = {
    TABLERO, GRUPOS, TRENES, SERVICIOS, RENTA_TREN, SUERTE, ARCA, CARTAS, FICHAS, COMPUS, CARCEL, FIANZA, POR_SALIDA, PLATA_INICIAL, CASAS, HOTELES, MAX, ESPERA_MAX,
    ficha, hipoteca, interes, costoLevantar, puedeSacar, comprable, lote, dueno, vivos, lotesDe, grupoDe, completo, conEdificios, cuantos, precioCasa, edificios, renta,
    patrimonio, liquidez, esperan, problemaTrato, sitiosObra, seDisputa, enBanco, abrir, nueva, aplicar, motivo, pensar, jugarCompus, puedeCancelar, jugar, separar, juntar, resumen, vista, vistaInicial, mostrar,
  };
  raiz.MonopolioMotor = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
