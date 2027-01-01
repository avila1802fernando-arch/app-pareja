// Monopolio 🎲 · la pantalla
// El juego de siempre, de 2 a 6 en la mesa y cada uno en su teléfono. Las reglas están en monopolio-motor.js, el
// tablero en 3D en monopolio-tablero.js, y las jugadas las revisa el servidor (supabase/functions/monopolio), que tira
// los dados, baraja y mueve a la compu; la partida completa vuelve en cada jugada (tabla monopolios).
// La usan las dos apps y el archivo es el mismo en las dos (lo revisa familia/herramientas/paridad.mjs). La app dice
// con quién se puede jugar (ctx.rivales), igual que en el UNO; las personas del grupo "otros" salen aparte. Si alguien
// trae adaptador (la otra persona de la cuenta, en la app principal), la mesa de los dos solos lleva avisos push; si
// además hay gente de la familia, es una mesa de familia como cualquier otra. El tablero es el mismo en todas.
// Cómo se anima: cada cosa que pasa viene anotada con su número (partida.log). Lo nuevo entra a una cola y se muestra
// en orden (animar); recién cuando la cola se vacía aparecen los botones. Si algo se perdió, se salta directo a cómo
// está la partida. La práctica contra la compu corre entera en el teléfono, con las mismas reglas.
(() => {
  "use strict";
  const M = window.MonopolioMotor, TB = window.MonopolioTablero;
  if (!M || !TB) return;
  const TABLERO = M.TABLERO;
  const IDEAS = [
    "Quien pierde lava los platos 🍽️",
    "Quien gana elige la próxima película 🎬",
    "Quien pierde invita un helado 🍦",
    "Quien gana elige qué se cena 🍕",
    "Quien pierde ordena la sala 🧹",
  ];
  // Las reacciones. Por el canal solo viaja cuál es: lo que no esté en estas listas no se muestra.
  const GESTOS = ["😂", "😱", "👏", "😏", "😭", "🤝", "🎉", "🐢", "🤑", "😎", "🤬", "🤯", "🥶", "😴", "🙏", "💪", "🔥", "💀", "🤡", "👀", "😇", "🥳", "🤔", "😈"];
  const FRASES = ["¡Págame! 💰", "¡Qué suerte! 🍀", "¡Nooo! 😫", "Jajaja 😂", "¿Hacemos un trato? 🤝", "¡Apúrate! ⏳", "¡Bien jugado! 👏", "¡Esa era mía! 😤", "Me quedé sin plata 🥲", "No fue personal 😇", "Me las vas a pagar 😈", "¡Última oferta! 🔨"];
  const LANZAR = [["🍅", "un tomate"], ["💐", "flores"], ["💸", "billetes"], ["🎂", "una torta"], ["🧊", "un hielo"], ["🥇", "una medalla"]];
  const COLOR_AV = { azul: "#3B82F6", coral: "#E8603F", menta: "#0E9C82", uva: "#7A5AF0", sol: "#E8A400", hoja: "#3A9A3F" };
  const LARGOS = [[0, "Hasta el final", "La de siempre: gana quien no quiebra"], [40, "40 rondas", "Un par de horas; gana quien tiene más"], [20, "20 rondas", "Cerca de una hora; gana quien tiene más"]];
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONO = svg('<path d="M3.500 11 12 4l8.500 7"/><path d="M5.500 9.800V20h13V9.800"/><rect x="9" y="12.500" width="6" height="6" rx="1.500"/><path d="M11 14.500h.01M13 16.500h.01"/>');
  const I = {
    x: svg('<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>'),
    sonido: svg('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'),
    mudo: svg('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
    titulos: svg('<rect x="4" y="3.500" width="16" height="17" rx="2"/><path d="M4 9h16M8 13h8M8 16.500h5"/>'),
    trato: svg('<path d="M3 8.500l4-2 5 2 5-2 4 2v7l-3 1M3 8.500v7l3 1 5 4c1.500 1 3 0 3-1M12 8.500l-3 4c1.500 1.500 3.500 1 4.500-.5l5 4.500c.5 1.500-1 2.500-2.500 1.500"/>'),
    historia: svg('<path d="M5 6h.01M5 12h.01M5 18h.01M9 6h10M9 12h10M9 18h7"/>'),
    mas: svg('<path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/>'),
    ver: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    seguir: svg('<circle cx="12" cy="12" r="7.500"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>'),
    micro: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6"/>'),
    sinMicro: svg('<path d="M9 6a3 3 0 0 1 6 0v5M15 14a3 3 0 0 1-6-2V9"/><path d="M5.500 11.500a6.500 6.500 0 0 0 10 5.500M18.500 11.500a6.500 6.500 0 0 1-.6 2.700M12 18v3M9 21h6M4 4l16 16"/>'),
    colgar: svg('<path d="M3.500 14.500c0-6 17-6 17 0 0 1.500-.5 2.500-1.500 2.300l-3-.7c-.7-.2-1-.7-1-1.400v-1.500c-2-.7-4-.7-6 0v1.500c0 .7-.3 1.200-1 1.400l-3 .7c-1 .2-1.500-.8-1.500-2.300z"/>'),
    gesto: svg('<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.500q3.500 3 7 0M9 9.500h.01M15 9.500h.01"/>'),
  };
  const JUGAR_SVG = '<svg class="ico" aria-hidden="true"><use href="#i-jugar"/></svg>'; // (solo en el Recreo: el ícono es de su página)

  let ctx = null;              // lo que pasa la app: app, sb, prueba, yo, rivales, enlace, toast, lluvia, vibrar, renderAvatares, alCambiar
  let fuente = null;           // de dónde vienen las mesas: el servidor o, en modo prueba, las otras pestañas
  let R = { mesas: [], historial: [], falta: true }; // falta: todavía no se sabe, o la base no tiene la tabla
  let V = null, E = null, T = null; // la vista abierta, su estado y el tablero 3D

  // ---------- utilidades ----------
  function nodo(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function html(tag, cls, h) { const e = nodo(tag, cls); e.innerHTML = h; return e; }
  function boton(cls, txt, fn, foco) {
    const b = nodo("button", cls, txt); b.type = "button";
    if (fn) b.addEventListener("click", fn);
    if (foco) b.dataset.foco = foco; // para devolverle el foco después de volver a dibujar
    return b;
  }
  const yo = () => ctx.yo.id;
  const CL = () => (ctx && ctx.app === "recreo"
    ? { principal: "btn btn-sol btn-ancho bn-principal", secundario: "btn btn-sec btn-ancho bn-secundario", chico: "btn btn-sec btn-chico bn-chico", enlace: "enlace bn-enlace" }
    : { principal: "jv-jugar bn-principal", secundario: "ghost bn-secundario", chico: "ghost bn-chico", enlace: "link bn-enlace" });
  const principal = (t, fn, foco) => boton(CL().principal, t, fn, foco);
  const $ = (n) => `$${n}`;
  const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // Jugando, los avisos salen arriba del tablero: el de la app taparía los botones
  let quitarNota = 0;
  function toast(m) {
    if (!abierta() || E.pantalla !== "mesa") { if (ctx && ctx.toast) ctx.toast(m); return; }
    V.nota.textContent = m; V.nota.classList.add("ve");
    clearTimeout(quitarNota); quitarNota = setTimeout(() => V.nota.classList.remove("ve"), 2600 + m.length * 25);
  }
  const vibrar = (p) => { try { if (ctx && ctx.vibrar) ctx.vibrar(p); else if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const poco = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const anotar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const borrar = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
  const hora = (iso) => new Date(iso).getTime() || 0;
  const abierta = () => !!V && !V.raiz.hidden && !!E;
  const cambio = () => { if (ctx && ctx.alCambiar) ctx.alCambiar(); };
  const listaNombres = (n, y) => (n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} ${y || "y"} ${n[n.length - 1]}`);
  const rivales = () => ctx.rivales || [];
  const rival = (id) => rivales().find((r) => r.id === id) || null;
  const propio = () => rivales().find((r) => r.adaptador) || null; // la otra persona de la cuenta (solo en la app principal)
  function deLosDos() { const r = propio(); if (!r) return null; if (!r._mono) r._mono = r.adaptador(yo()) || {}; return r._mono; }
  function avatarDe(p) {
    let a;
    if (p && p.av) { a = nodo("span", "avatar mini"); a.dataset.av = p.av; }
    else if (p && p.avatar) { a = nodo("span", `bn-av c-${p.color || "azul"}`, p.avatar); a.style.setProperty("--av", COLOR_AV[p.color] || COLOR_AV.azul); }
    else a = nodo("span", "bn-robot", "🤖");
    a.setAttribute("aria-hidden", "true");
    return a;
  }

  // ---------- sonido (Web Audio, sin archivos; el mismo "silencio" que los demás juegos) ----------
  let AC = null;
  const CLAVE_MUDO = () => (ctx && ctx.app === "recreo" ? "recreo-mudo" : "juegos-mudo");
  const mudo = () => leer(CLAVE_MUDO()) === "1";
  function activarAudio() {
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== "running") AC.resume(); } catch (e) { AC = null; }
  }
  function tono(f, dur, tipo, vol, hacia, retraso) {
    if (mudo() || !AC || document.hidden) return;
    try {
      const t0 = AC.currentTime + (retraso || 0), o = AC.createOscillator(), g = AC.createGain();
      o.type = tipo || "sine"; o.frequency.setValueAtTime(f, t0);
      if (hacia) o.frequency.exponentialRampToValueAtTime(hacia, t0 + dur);
      g.gain.setValueAtTime(vol || 0.05, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  const ESCALA = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568];
  const SON = {
    golpe: () => { tono(110, 0.3, "sawtooth", 0.05, 45); tono(70, 0.45, "square", 0.04, 35, 0.06); },
    color: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tono(f, i === 6 ? 0.4 : 0.11, "triangle", 0.055, 0, i * 0.09)),
    dados: () => [0, 0.3, 0.52, 0.66, 0.76].forEach((t, i) => { tono(190 + i * 26, 0.06, "square", 0.03, 90, t); tono(1400 - i * 120, 0.03, "triangle", 0.025, 600, t); }),
    paso: (i) => tono(ESCALA[(i - 1) % ESCALA.length], 0.09, "triangle", 0.035),
    salida: () => [784, 988, 1175].forEach((f, i) => tono(f, 0.14, "triangle", 0.05, 0, i * 0.08)),
    plata: () => [0, 0.06, 0.12].forEach((t, i) => tono(1250 + i * 210, 0.07, "sine", 0.03, 0, t)),
    paga: () => { tono(420, 0.12, "triangle", 0.045, 300); tono(330, 0.18, "triangle", 0.04, 220, 0.1); },
    compra: () => { tono(160, 0.12, "square", 0.05, 80); [659, 880].forEach((f, i) => tono(f, 0.16, "triangle", 0.05, 0, 0.12 + i * 0.1)); },
    martillo: () => { tono(210, 0.09, "square", 0.06, 80); tono(210, 0.12, "square", 0.06, 70, 0.2); },
    puja: () => tono(740, 0.09, "triangle", 0.04, 930),
    carta: () => { tono(520, 0.12, "sine", 0.03, 1100); tono(900, 0.1, "triangle", 0.035, 0, 0.32); },
    casa: () => [330, 440, 554].forEach((f, i) => { tono(f, 0.1, "triangle", 0.05, 0, i * 0.09); tono(120, 0.05, "square", 0.03, 70, i * 0.09); }),
    quita: () => [440, 330].forEach((f, i) => tono(f, 0.1, "triangle", 0.04, 0, i * 0.09)),
    reja: () => { tono(520, 0.1, "square", 0.045, 200); tono(140, 0.4, "sawtooth", 0.05, 60, 0.09); tono(1800, 0.25, "triangle", 0.018, 900, 0.09); },
    libre: () => [440, 587, 880].forEach((f, i) => tono(f, 0.12, "triangle", 0.045, 0, i * 0.08)),
    // La campana de «te toca»: dos golpes de bronce (un golpe son varios tonos que no calzan entre sí y se apagan a distinto ritmo)
    campana: () => [0, 0.34].forEach((t, i) => [[1, 1.500, 0.1], [2, 1.100, 0.055], [2.760, 0.700, 0.045], [4.070, 0.400, 0.025], [5.430, 0.22, 0.018]].forEach(([k, dur, vol]) => tono(880 * k, dur, "sine", i ? vol * 0.85 : vol, 0, t))),
    lanza: () => tono(300, 0.34, "sine", 0.04, 900),
    cae: () => { tono(150, 0.16, "square", 0.05, 60); tono(900, 0.07, "triangle", 0.03, 300); },
    burbuja: () => tono(620, 0.09, "sine", 0.035, 980),
    sirena: () => [0, 0.3, 0.6].forEach((t) => { tono(620, 0.15, "triangle", 0.035, 830, t); tono(830, 0.15, "triangle", 0.035, 620, t + 0.15); }),
    cohete: () => [0, 0.22, 0.48].forEach((t, i) => { tono(260, 0.2, "sine", 0.03, 1100, t); tono(90 + i * 20, 0.3, "sawtooth", 0.035, 40, t + 0.2); }),
    oferta: () => [659, 784, 659].forEach((f, i) => tono(f, 0.11, "sine", 0.05, 0, i * 0.1)),
    trato: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.13, "triangle", 0.05, 0, i * 0.07)),
    mal: () => { tono(260, 0.2, "square", 0.035, 180); tono(196, 0.3, "square", 0.035, 130, 0.18); },
    gana: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tono(f, i === 4 ? 0.5 : 0.15, "triangle", 0.07, 0, 0.2 + i * 0.13)),
    pierde: () => [392, 330, 262].forEach((f, i) => tono(f, i === 2 ? 0.4 : 0.2, "triangle", 0.05, 0, 0.3 + i * 0.2)),
  };

  // ---------- el servidor de bolsillo ----------
  // Lo mismo que hace la Edge Function, aquí en el teléfono: para la práctica contra la compu y el modo prueba.
  // almacen: { cargar() → [mesas], guardar([mesas]) }; cada mesa guarda además sus mazos
  function servidorLocal(almacen, avisar) {
    const sinMazos = (m) => { const r = Object.assign({}, m); delete r.mazos; return JSON.parse(JSON.stringify(r)); };
    const ponerse = (m, S) => {
      const s = M.separar(S), x = M.resumen(S);
      Object.assign(m, { partida: s.partida, mazos: s.mazos, estado: x.estado, esperan: x.esperan, jugadores: x.jugadores, ganador: x.ganador, version: (m.version || 0) + 1, actualizado_en: new Date().toISOString() });
    };
    return {
      todas: () => almacen.cargar().map(sinMazos),
      crear(quien, d) {
        const S = M.abrir({ quien, invitados: d.invitados, compus: d.compus, ficha: d.ficha, largo: d.largo });
        if (!S) return { error: "Falta alguien más en la mesa" };
        const l = almacen.cargar(), clave = M.resumen(S).jugadores.slice().sort().join();
        const hay = l.find((m) => (m.estado === "espera" || m.estado === "jugando") && m.jugadores.slice().sort().join() === clave && !d.practica);
        if (hay) return { mesa: sinMazos(hay), ya: true };
        const m = { id: d.practica ? "practica" : `prueba-${Date.now()}`, familia: !d.dos, creado_por: quien, apuesta: d.apuesta || null, creado_en: new Date().toISOString() };
        ponerse(m, S);
        almacen.guardar(l.filter((x) => x.id !== m.id).concat(m).slice(-12));
        if (avisar) avisar(sinMazos(m));
        return { mesa: sinMazos(m) };
      },
      jugar(quien, id, jugada) {
        const l = almacen.cargar(), m = l.find((x) => x.id === id);
        if (!m) return { error: "Esta mesa ya no existe" };
        const r = M.jugar(M.juntar(m.partida, m.mazos), quien, jugada, { creo: m.creado_por });
        if (!r.ok) return { mesa: sinMazos(m), error: r.por };
        ponerse(m, r.S);
        almacen.guardar(l);
        if (avisar) avisar(sinMazos(m));
        return { mesa: sinMazos(m) };
      },
    };
  }
  const ESPERA_PRUEBA = 260; // (en modo prueba, como si contestara el servidor)
  const enUnRato = (fn, ms) => new Promise((ok, mal) => setTimeout(() => { try { ok(fn()); } catch (e) { mal(e); } }, ms));
  function fuentePractica() {
    const CLAVE = `monopolio-practica-${yo()}`;
    const s = servidorLocal({ cargar: () => { try { return JSON.parse(leer(CLAVE) || "[]"); } catch (e) { return []; } }, guardar: (l) => anotar(CLAVE, JSON.stringify(l)) });
    return {
      hay: () => s.todas().find((m) => m.estado === "jugando") || null,
      async crear(d) {
        const r = s.crear(yo(), Object.assign({ practica: true, invitados: [] }, d));
        return r.error ? r : s.jugar(yo(), "practica", { t: "empezar" });
      },
      jugar: (id, j) => enUnRato(() => s.jugar(yo(), id, j), j.t === "tirar" ? 420 : 60),
      async leer() { return s.todas()[0] || null; },
      olvidar: () => borrar(CLAVE),
    };
  }

  // ---------- de dónde vienen las mesas ----------
  // mesas(), historial(), leer(id, desdeVersion), crear(datos), jugar(id, jugada); escuchar(fn): ("mesa", fila) y
  // ("conectado"); sala(id, fn): quién está mirando esa mesa y los gestos → { ver(si), gesto(t), cerrar() }
  const conError = (r) => { if (r.error) throw r.error; return r.data; };
  function fuenteVivo() {
    const sb = ctx.sb, yoId = yo();
    let oyente = () => {};
    const canal = window.VivoCanal(sb, `monopolio-${yoId}`, {}, (c) => c.on("postgres_changes", { event: "*", schema: "public", table: "monopolios" },
      (p) => { if (p.new && p.new.id && p.new.partida) oyente("mesa", p.new); }), null, () => oyente("conectado"));
    const llamar = async (cuerpo) => conError(await sb.functions.invoke("monopolio", { body: cuerpo }));
    return {
      async mesas() {
        const l = conError(await sb.from("monopolios").select("*").in("estado", ["espera", "jugando"]).order("actualizado_en", { ascending: false }).limit(12)) || [];
        canal.abrir(); // (recién cuando se sabe que la tabla existe)
        return l;
      },
      async historial() {
        return conError(await sb.from("monopolios").select("id, estado, familia, creado_por, jugadores, ganador, apuesta, creado_en, actualizado_en")
          .eq("estado", "terminada").order("actualizado_en", { ascending: false }).limit(200)) || [];
      },
      async leer(id, version) {
        let q = sb.from("monopolios").select("*").eq("id", id);
        if (version) q = q.gt("version", version);
        return conError(await q.maybeSingle());
      },
      crear: (d) => llamar({ accion: "crear", invitados: d.invitados, compus: d.compus, ficha: d.ficha, largo: d.largo, apuesta: d.apuesta || null }),
      jugar: (id, jugada, mirando) => llamar({ accion: "jugar", id, jugada, mirando }), // (a quien no esté mirando y haga falta, le llega una notificación)
      escuchar(fn) { oyente = fn; },
      // un canal por mesa, para que nadie más se entere de quién la está mirando
      sala(id, fn) {
        const c = window.VivoCanal(sb, `monopolio-mesa-${id}`, { config: { presence: { key: yoId } } }, (k) => {
          k.on("presence", { event: "sync" }, () => fn("presentes", Object.keys(k.presenceState())))
            .on("broadcast", { event: "gesto" }, (p) => { if (p.payload) fn("gesto", p.payload); })
            .on("broadcast", { event: "voz" }, (p) => { if (p.payload) fn("voz", p.payload); });
        });
        c.abrir();
        return {
          ver(si) { c.presencia(si ? { viendo: true } : null); },
          gesto(g, a) { if (c.unido()) c.canal.send({ type: "broadcast", event: "gesto", payload: { quien: yoId, g, a } }); },
          voz(m) { if (c.unido()) c.canal.send({ type: "broadcast", event: "voz", payload: m }); },
          revisar() { c.revisar(); },
          cerrar() { c.apagar(); },
        };
      },
      reabrir() { canal.revisar(); },
      apagar() { canal.apagar(); oyente = () => {}; },
    };
  }
  // Modo prueba: las mesas viven en localStorage y las pestañas se avisan con BroadcastChannel
  function fuentePrueba() {
    const CLAVE = "vivo-monopolio", yoId = yo();
    let bc = null, oyente = () => {}, sala = null;
    try { bc = new BroadcastChannel(CLAVE); } catch (e) {}
    const enviar = (m) => { try { if (bc) bc.postMessage(m); } catch (e) {} };
    const s = servidorLocal({ cargar: () => { try { return JSON.parse(leer(CLAVE) || "[]"); } catch (e) { return []; } }, guardar: (l) => anotar(CLAVE, JSON.stringify(l)) },
      (m) => enviar({ tipo: "mesa", mesa: m }));
    const mias = (m) => m.jugadores.indexOf(yoId) >= 0;
    if (bc) bc.onmessage = (e) => {
      const m = e.data || {};
      if (m.tipo === "mesa") { if (mias(m.mesa)) oyente("mesa", m.mesa); return; }
      if (!sala || m.id !== sala.id) return;
      if (m.tipo === "quien") { if (sala.viendo) enviar({ tipo: "presente", id: m.id, quien: yoId, si: true }); }
      else if (m.tipo === "presente") { if (m.si) sala.p.add(m.quien); else sala.p.delete(m.quien); sala.fn("presentes", Array.from(sala.p)); }
      else if (m.tipo === "gesto") sala.fn("gesto", m);
      else if (m.tipo === "voz") sala.fn("voz", m.m);
    };
    return {
      mesas: async () => s.todas().filter((m) => mias(m) && (m.estado === "espera" || m.estado === "jugando")).reverse(),
      historial: async () => s.todas().filter((m) => mias(m) && m.estado === "terminada").reverse(),
      leer: async (id, version) => s.todas().find((m) => m.id === id && mias(m) && (!version || m.version > version)) || null,
      crear: (d) => enUnRato(() => s.crear(yoId, d), ESPERA_PRUEBA),
      jugar: (id, j) => enUnRato(() => s.jugar(yoId, id, j), ESPERA_PRUEBA),
      escuchar(fn) { oyente = fn; },
      sala(id, fn) {
        const mia = (sala = { id, fn, p: new Set(), viendo: false });
        enviar({ tipo: "quien", id });
        return {
          ver(si) { mia.viendo = si; enviar({ tipo: "presente", id, quien: yoId, si }); },
          gesto(g, a) { enviar({ tipo: "gesto", id, quien: yoId, g, a }); },
          voz(m) { enviar({ tipo: "voz", id, m }); },
          revisar() {},
          cerrar() { if (mia.viendo) enviar({ tipo: "presente", id, quien: yoId, si: false }); mia.viendo = false; if (sala === mia) sala = null; },
        };
      },
      reabrir() {},
      apagar() { if (bc) bc.close(); bc = null; oyente = () => {}; },
    };
  }

  // ---------- lo que se sabe de cada mesa ----------
  const deDos = (m) => !m.familia;
  const otrosDe = (m) => m.jugadores.filter((id) => id !== yo());
  const nombreId = (id) => { const r = rival(id); return r ? r.nombre : "Alguien"; };
  function nombrePuesto(j) { return j.id === yo() ? "Tú" : j.bot ? j.nombre : nombreId(j.id); }
  const nombresMesa = (m) => {
    const compus = m.partida.js ? m.partida.js.filter((j) => j.bot).length : m.partida.compus || 0;
    return listaNombres(otrosDe(m).map(nombreId).concat(compus ? [compus === 1 ? "la compu" : `${compus} compus`] : []));
  };
  const miSilla = (m) => (m.partida.sillas ? m.partida.sillas.find((x) => x.id === yo()) : null);
  const meOfrecen = (m) => !!m.partida.tratos && m.partida.tratos.some((t) => m.partida.js[t.para].id === yo());
  // nivel 3: te esperan a ti; 2: hay una mesa abierta; 1: terminó hace poco; 0: nada
  function estadoMesa(m) {
    const o = nombresMesa(m);
    if (m.estado === "espera") {
      const s = miSilla(m);
      if (s && !s.ficha) return { nivel: 3, corto: "¡Te invitaron!", t1: `🎲 ${nombreId(m.creado_por)} te invitó a un Monopolio`, t2: m.apuesta ? `Se juegan: «${m.apuesta}»` : "Elige tu ficha y a jugar" };
      return { nivel: 2, corto: "Esperando…", t1: `Esperando a ${listaNombres(m.esperan.map(nombreId))}`, t2: "La mesa está puesta" };
    }
    const S = m.partida, yoI = S.js.findIndex((j) => j.id === yo()), r = `Ronda ${S.ronda} · tienes ${$(S.js[yoI] ? S.js[yoI].plata : 0)}`;
    if (S.js[yoI] && !S.js[yoI].vivo) return { nivel: 2, corto: "Mirar", t1: `La partida con ${o} sigue`, t2: "Quedaste fuera, pero puedes mirar" };
    if (m.esperan.indexOf(yo()) >= 0) return { nivel: 3, corto: "¡Te toca!", t1: S.fase === "subasta" ? "🔨 Hay una subasta" : S.fase === "deuda" ? "💸 Tienes una deuda que pagar" : "🎲 ¡Te toca!", t2: r };
    if (meOfrecen(m)) return { nivel: 3, corto: "Te ofrecen un trato", t1: "🤝 Te ofrecen un trato", t2: r };
    return { nivel: 2, corto: `Le toca a ${nombreId(m.esperan[0])}`, t1: `Le toca a ${nombreId(m.esperan[0])}`, t2: r };
  }
  function marcador(m) { // cuántas se han ganado (con esas mismas personas, si se dice)
    const h = R.historial.filter((x) => !m || x.jugadores.slice().sort().join() === m.jugadores.slice().sort().join());
    if (!h.length) return null;
    const n = {};
    h.forEach((x) => { n[x.ganador] = (n[x.ganador] || 0) + 1; });
    const quienes = Object.keys(n).sort((a, b) => (b === yo()) - (a === yo()) || n[b] - n[a]).map((id) => `${id === yo() ? "Tú" : /^compu/.test(id) ? "la compu" : nombreId(id)} ${n[id]}`);
    return `Partidas ganadas · ${(n[yo()] ? quienes : ["Tú 0"].concat(quienes)).slice(0, 4).join(" · ")}`;
  }
  function mesaPrincipal() {
    let mejor = null, nivel = -1;
    R.mesas.forEach((m) => { const n = estadoMesa(m).nivel; if (n > nivel) { mejor = m; nivel = n; } });
    return mejor;
  }
  function tarjeta() {
    if (!ctx || R.falta || !rivales().length) return null;
    const m = mesaPrincipal(), ultimo = R.historial[0];
    let e;
    if (m) e = estadoMesa(m);
    else if (ultimo && Date.now() - hora(ultimo.actualizado_en) < 36 * 3600000) {
      const gane = ultimo.ganador === yo();
      e = { nivel: 1, t1: gane ? "Ganaste la última partida 🏆" : `${/^compu/.test(ultimo.ganador) ? "La compu" : nombreId(ultimo.ganador)} ganó la última 😏`, t2: "¿Revancha?" };
    } else {
      const p = propio(), n = rivales().map((r) => r.nombre);
      e = { nivel: 0, t1: p ? `Invita a ${p.nombre} a la mesa` : `Invita a ${listaNombres(n.slice(0, 3), "o")}`, t2: p && n.length > 1 ? `También caben ${listaNombres(n.slice(1, 4))}` : "De 2 a 6 en la mesa, con la compu si faltan" };
    }
    const toca = e.nivel === 3, marca = marcador(null);
    const lema = "Compra, construye, negocia y no caigas en la cárcel. El tablero de siempre, en vivo y en 3D.";
    const vivo = nodo("span", `bn-vivo${m ? " encendido" : ""}`, "En vivo"), textoBoton = toca ? "¡Vamos!" : m ? "Volver" : "Jugar";
    let b;
    if (ctx.app === "recreo") {
      b = boton(`j-carta tarjeta bn-carta mo-tarjeta${toca ? " toca" : ""}`);
      const arte = html("span", "arte arte-vivo arte-monopolio sticker", ICONO); arte.setAttribute("aria-hidden", "true");
      const info = nodo("span", "j-info"), nombre = nodo("strong", "j-nombre", "Monopolio ");
      nombre.append(vivo); info.append(nombre, nodo("small", "j-lema", lema));
      const marcas = nodo("span", "j-marcas"), lider = nodo("span", "j-lider"), txt = nodo("span");
      txt.append(nodo("b", null, e.t1), nodo("small", null, marca ? `${e.t2} · ${marca}` : e.t2)); lider.append(txt);
      const jugar = html("span", "btn btn-sol btn-chico", JUGAR_SVG); jugar.append(textoBoton);
      marcas.append(lider, jugar); b.append(arte, info, marcas);
    } else {
      b = boton(`j-carta bn-carta mo-tarjeta${toca ? " toca" : ""}`);
      const info = nodo("span", "j-info"), nombre = nodo("strong", "j-nombre", "Monopolio ");
      nombre.append(vivo); info.append(nombre, nodo("small", "j-lema", lema));
      const est = nodo("span", "bn-estado-carta"); est.append(nodo("b", null, e.t1), nodo("small", null, e.t2)); info.append(est);
      if (marca) info.append(nodo("span", "j-hoy", marca));
      b.append(html("span", "j-icono", ICONO), info, nodo("span", "j-jugar", textoBoton));
    }
    b.setAttribute("aria-label", `Monopolio, en vivo. ${e.t1}. ${e.t2}.${marca ? ` ${marca}.` : ""}`);
    b.addEventListener("click", () => abrir("vivo", toca && m ? m.id : null)); // (si no me toca, a la lista: ahí está «Otra partida»)
    return b;
  }

  // ---------- lo que llega ----------
  async function refrescar() {
    const f = fuente;
    if (!f) return;
    try {
      const [mesas, historial] = await Promise.all([f.mesas(), f.historial()]);
      if (f !== fuente) return;
      R = { mesas: mesas.filter((m) => !quitada(m)), historial, falta: false };
    } catch (e) { return; } // sin red, o la base todavía no tiene la tabla: se queda como estaba
    cambio();
    if (abierta() && E.pantalla === "salon") pintar();
    abrirPendiente();
  }
  function alLlegar(tipo, m) {
    if (tipo === "conectado") { refrescar(); revisar(); return; }
    if (tipo !== "mesa" || !m) return;
    const antes = R.mesas.find((x) => x.id === m.id) || null;
    if (antes && m.version <= antes.version) { if (abierta() && E.mesa && E.mesa.id === m.id) recibir(m); return; }
    const mirando = abierta() && E.mesa && E.mesa.id === m.id && !E.practica;
    if (quitada(m)) return;
    if (m.estado === "espera" || m.estado === "jugando") R.mesas = [m].concat(R.mesas.filter((x) => x.id !== m.id));
    else {
      R.mesas = R.mesas.filter((x) => x.id !== m.id);
      if (m.estado === "terminada" && !R.historial.some((h) => h.id === m.id)) R.historial = [m].concat(R.historial);
    }
    if (mirando) recibir(m); else avisoFuera(antes, m);
    cambio();
    if (abierta() && E.pantalla === "salon") pintar();
  }
  // «¡Te toca!»: suena la campana y vibra el teléfono, una sola vez por turno. (Con la app escondida no suena: ahí
  // llega la notificación, que la manda el servidor.)
  let llamado = "";
  const turnoDe = (m) => { const P = m.partida; return `${m.id}-${P.turno}-${P.ronda}`; };
  function llamarme(m) {
    const k = turnoDe(m);
    if (k === llamado || document.hidden) return;
    llamado = k; SON.campana(); vibrar([220, 90, 220, 90, 420]);
  }
  // «Avísame cuando me toque»: la notificación en el teléfono (la pide la app: ctx.avisos)
  let puedeAvisar = "no";
  async function verAvisos() { if (!ctx || !ctx.avisos) { puedeAvisar = "no"; return; } try { puedeAvisar = await ctx.avisos.estado(); } catch (e) { puedeAvisar = "no"; } }
  const TEXTO_AVISOS = { si: "Te avisamos en el teléfono cuando te toque 🔔 ✓", instalar: "En el iPhone, para recibir avisos hay que poner la app en la pantalla de inicio y abrirla desde ahí.", bloqueadas: "Las notificaciones están bloqueadas: permítelas en los ajustes del teléfono.", no: "Este navegador no puede recibir notificaciones." };
  async function pedirAvisos(b) {
    if (b) b.disabled = true;
    try { puedeAvisar = await ctx.avisos.pedir(); } catch (e) { puedeAvisar = "pedir"; }
    toast(puedeAvisar === "si" ? "Listo: te avisamos cuando te toque 🔔" : puedeAvisar === "pedir" ? "No se pudieron activar. Intenta de nuevo." : TEXTO_AVISOS[puedeAvisar]);
    if (!abierta()) return;
    if (E.hoja) pintarHoja();
    if (E.pantalla === "mesa") pintarPanel(); else pintar();
  }
  function ofrecerAvisos(c) { // (en las esperas; quien dijo «ahora no» lo encuentra en «Más»)
    if (!ctx.avisos || (E && E.practica) || puedeAvisar !== "pedir" || leer("monopolio-sin-avisos") === "1") return;
    const d = nodo("div", "mo-avisame"), b = boton("mo-avisame-si", null, () => pedirAvisos(b), "avisame"), x = boton("mo-avisame-no", null, () => { anotar("monopolio-sin-avisos", "1"); d.remove(); });
    b.append(nodo("span", "campana", "🔔"), nodo("span", null, "Avísame cuando me toque")); x.innerHTML = I.x; x.setAttribute("aria-label", "Ahora no");
    d.append(b, x); c.append(d);
  }
  // Se tocó la notificación: derecho a la mesa que espera
  let pendiente = /[?&]juego=monopolio\b/.test(location.search);
  function abrirPendiente() {
    if (!pendiente || R.falta) return;
    pendiente = false;
    if (/[?&]juego=monopolio\b/.test(location.search)) history.replaceState(history.state, "", location.pathname + location.hash);
    const m = mesaPrincipal();
    if (abierta() && E.mesa && (!m || E.mesa.id === m.id)) return;
    abrir("vivo", m && estadoMesa(m).nivel === 3 ? m.id : null);
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && /[?&]juego=monopolio\b/.test(e.data.url || "") && ctx) { pendiente = true; refrescar(); } });

  // Con la mesa cerrada, lo importante llega como aviso en la app
  function avisoFuera(antes, m) {
    if (!antes && m.estado === "espera" && m.creado_por !== yo()) { toast(`🎲 ${nombreId(m.creado_por)} te invitó a un Monopolio`); vibrar([80, 60, 80]); return; }
    if (!antes) return;
    if (m.estado === "cancelada") { if (m.partida.cancelo !== yo()) toast(antes.estado === "jugando" ? `${m.partida.cancelo ? nombreId(m.partida.cancelo) : "Alguien"} canceló el Monopolio: no ganó nadie` : "La invitación al Monopolio quedó cancelada"); }
    else if (m.estado === "terminada") toast(m.ganador === yo() ? "🏆 ¡Ganaste el Monopolio!" : `${/^compu/.test(m.ganador) ? "La compu" : nombreId(m.ganador)} ganó el Monopolio 😏`);
    else if (antes.estado === "espera" && m.estado === "jugando") toast("🎲 ¡Empezó el Monopolio!");
    else if (m.esperan.indexOf(yo()) >= 0 && antes.esperan.indexOf(yo()) < 0) { toast(m.partida.fase === "subasta" ? "🔨 Hay una subasta en el Monopolio" : "🔔 ¡Te toca en el Monopolio!"); llamarme(m); }
    else if (meOfrecen(m) && !meOfrecen(antes)) { toast("🤝 Te ofrecen un trato en el Monopolio"); vibrar(60); }
  }

  // ---------- la vista (pantalla completa, con el marco de los demás juegos) ----------
  function montarVista() {
    if (V) return;
    V = {};
    const raiz = nodo("div", "jv bn mo"); raiz.hidden = true;
    raiz.setAttribute("role", "dialog"); raiz.setAttribute("aria-modal", "true"); raiz.setAttribute("aria-labelledby", "mo-titulo-barra");
    const marco = nodo("div", "jv-marco bn-marco"), barra = nodo("header", "jv-barra");
    V.cerrar = boton("jv-boton", null, () => salir()); V.cerrar.innerHTML = I.x; V.cerrar.setAttribute("aria-label", "Volver a los juegos");
    V.titulo = nodo("h2", "jv-titulo", "Monopolio"); V.titulo.id = "mo-titulo-barra";
    V.sonido = boton("jv-boton", null, () => { anotar(CLAVE_MUDO(), mudo() ? "0" : "1"); pintarSonido(); activarAudio(); });
    barra.append(V.cerrar, V.titulo, V.sonido);
    V.cuerpo = nodo("div", "bn-cuerpo");
    V.mesa = nodo("div", "mo-mesa"); V.mesa.hidden = true;
    V.jugadores = nodo("div", "mo-jugadores");
    V.escena = nodo("div", "mo-escena");
    V.cartel = nodo("p", "mo-cartel");
    V.nota = nodo("p", "mo-nota"); V.nota.setAttribute("role", "status");
    V.sobre = nodo("div", "mo-sobre");
    V.ver = boton("mo-boton ver", null, () => { if (!T) return; const si = !T.viendoTodo; if (si) T.verTodo(true); else seguirTurno(); pintarVer(); });
    V.gesto = boton("mo-boton gesto", null, () => abrirGestos(V.gestos.hidden)); V.gesto.innerHTML = I.gesto; V.gesto.setAttribute("aria-label", "Reaccionar");
    V.gestos = nodo("div", "mo-gestos"); V.gestos.hidden = true;
    V.micro = boton("mo-boton micro", null, () => tocarMicro());
    V.colgar = boton("mo-boton colgar", null, () => { if (E && E.voz) { E.voz.salir(); toast("Saliste de la voz"); } }); V.colgar.innerHTML = I.colgar; V.colgar.setAttribute("aria-label", "Salir de la voz");
    V.encima = [V.sobre, V.cartel, V.nota, V.ver, V.gesto, V.micro, V.colgar]; // (en orden: lo último queda más arriba)
    V.encima.forEach((x) => V.escena.append(x));
    V.panel = nodo("div", "mo-panel");
    V.menu = nodo("nav", "mo-menu"); V.menu.setAttribute("aria-label", "La mesa");
    V.items = {};
    [["titulos", "Lo mío", I.titulos], ["trato", "Negociar", I.trato], ["historia", "Historia", I.historia], ["mas", "Más", I.mas], ["salir", "Salir", window.VivoSalir.PUERTA]].forEach(([id, t, ic]) => {
      const b = boton(`mo-item ${id}`, null, () => (id === "salir" ? abrirSalir(E.mesa) : abrirHoja(id)), `menu-${id}`);
      b.innerHTML = ic; b.append(nodo("span", null, t)); V.items[id] = b; V.menu.append(b);
    });
    V.mesa.append(V.jugadores, V.escena, V.panel, V.menu);
    V.velo = nodo("div", "mo-velo"); V.velo.hidden = true; V.velo.addEventListener("click", () => cerrarHoja());
    V.hoja = nodo("div", "mo-hoja"); V.hoja.hidden = true;
    V.voz = nodo("p", "sr"); V.voz.setAttribute("aria-live", "polite");
    marco.append(barra, V.cuerpo, V.mesa, V.gestos, V.velo, V.hoja, V.voz);
    raiz.append(marco); document.body.append(raiz);
    V.raiz = raiz; V.marco = marco;
    raiz.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (!V.gestos.hidden) { abrirGestos(false); V.gesto.focus(); } else if (E && E.hoja) cerrarHoja(); else salir();
    });
    // tocar la mesa mientras algo se mueve: se apura
    raiz.addEventListener("click", (e) => { if (!V.gestos.hidden && !V.gestos.contains(e.target) && !V.gesto.contains(e.target)) abrirGestos(false); }, true);
    V.escena.addEventListener("click", (e) => { if (e.target.closest(".mo-boton")) return; if (E && E.animando && T) { E.apurado = true; T.rapidez = 4; } });
    pintarSonido();
  }
  function pintarSonido() {
    V.sonido.innerHTML = mudo() ? I.mudo : I.sonido;
    V.sonido.setAttribute("aria-label", mudo() ? "Activar el sonido" : "Silenciar el sonido");
    V.sonido.setAttribute("aria-pressed", String(mudo()));
  }
  function pintarVer() { const t = T && T.viendoTodo; V.ver.innerHTML = t ? I.seguir : I.ver; V.ver.setAttribute("aria-label", t ? "Volver a la ficha" : "Ver todo el tablero"); }
  const decir = (t) => { if (V) V.voz.textContent = t; };
  function fondoInerte(si) { ["app", "tabs"].forEach((id) => { const e = document.getElementById(id); if (e) e.inert = si; }); }

  // pantalla: "salon" (las mesas abiertas), "nueva" (invitar), "espera" (elegir ficha), "mesa" (jugando) o "fin"
  function nuevoEstado(pantalla) {
    return { pantalla, mesa: null, practica: null, V: null, encolado: 0, cola: [], animando: false, ocupado: false, hoja: null, trato: null, sala: null, presentes: [],
      puja: 0, error: null, avisado: {}, form: null, revancha: false, manual: false, resumen: null, apurado: false };
  }
  // modo "vivo" (con el id de una mesa, directo a ella) o "compu" (la práctica)
  async function abrir(modo, id) {
    if (!ctx) return;
    montarVista(); activarAudio();
    soltarMesa();
    E = nuevoEstado("salon");
    if (V.raiz.hidden) {
      V.foco = document.activeElement;
      V.raiz.hidden = false;
      document.body.classList.add("con-juego");
      fondoInerte(true);
      history.pushState({ monopolio: true }, ""); // "atrás" en Android cierra la mesa
    }
    if (modo === "compu") { abrirPractica(); return; }
    const m = id ? R.mesas.find((x) => x.id === id) : null;
    if (m) { entrar(m); return; }
    E.pantalla = R.mesas.length ? "salon" : "nueva";
    pintar(); enfocar();
  }
  function salir() {
    const e = E;
    if (E && E.pantalla !== "salon" && (R.mesas.length > 1 || (E.practica && R.mesas.length)) && E.pantalla !== "fin") { // de vuelta a las mesas abiertas
      soltarMesa(); E = nuevoEstado("salon"); pintar(); enfocar(); return;
    }
    if (!(history.state && history.state.monopolio)) { cerrar(); return; }
    history.back(); // → popstate → cerrar
    setTimeout(() => { if (E === e && abierta() && history.state && history.state.monopolio) cerrar(); }, 500); // por si el navegador no vuelve
  }
  function soltarMesa() {
    if (!E) return;
    if (E.voz) { E.voz.apagar(); E.voz = null; }
    if (E.sala) { E.sala.ver(false); E.sala.cerrar(); E.sala = null; }
    if (T) { T.apagar(); T = null; }
    if (V) { V.hoja.hidden = V.velo.hidden = true; limpiarSobre(); }
  }
  function limpiarSobre() { V.sobre.innerHTML = ""; V.sobre.classList.remove("tocable"); }
  function cerrar() {
    if (!V || V.raiz.hidden) return;
    window.VivoSalir.cerrar();
    soltarMesa();
    V.raiz.hidden = true; V.mesa.hidden = true;
    document.body.classList.remove("con-juego");
    fondoInerte(false);
    E = null;
    refrescar(); cambio();
    if (V.foco && V.foco.focus && document.contains(V.foco)) V.foco.focus({ preventScroll: true });
  }
  function enfocar() { const p = V.raiz.querySelector(".bn-principal:not([disabled]), .bn-persona") || V.cerrar; p.focus({ preventScroll: true }); }

  // Abre una mesa (de verdad o la práctica) tal como está; lo que pasó mientras no se miraba sale en un resumen
  function entrar(m, practica) {
    soltarMesa();
    const e = (E = Object.assign(nuevoEstado("mesa"), { mesa: m, practica: practica || null }));
    if (!practica) {
      E.sala = fuente.sala(m.id, (tipo, d) => {
        if (E !== e) return;
        if (tipo === "presentes") { E.presentes = d; if (E.pantalla === "mesa") { pintarJugadores(); pintarPanel(); } else pintar(); }
        else if (tipo === "voz") { if (E.voz) E.voz.recibe(d); }
        else if (d.quien !== yo()) verGesto(d.quien, d.g, false, d.a);
      });
      if (window.VivoVoz && m.jugadores.length > 1) E.voz = window.VivoVoz({ yo: yo(), mandar: (x) => { if (E === e && E.sala) E.sala.voz(x); }, permitido: (id) => E === e && E.mesa.jugadores.indexOf(id) >= 0, alCambiar: () => { if (E === e) pintarVoz(); } });
      E.sala.ver(!document.hidden);
    }
    V.titulo.textContent = practica ? "Monopolio · práctica" : "Monopolio";
    const S = m.partida;
    if (m.estado === "espera") { E.pantalla = "espera"; pintar(); enfocar(); return; }
    if (S.fase === "terminada") { E.pantalla = "fin"; pintar(); enfocar(); return; }
    const visto = Number(leer(vistoDe(m.id)) || 0);
    ponerMesa(m, visto > 0 && !practica ? visto : S.n);
    enfocar();
  }
  // Arma la mesa en pantalla. desde: hasta qué anotación ya se había visto
  function ponerMesa(m, desde) {
    const S = m.partida;
    E.pantalla = "mesa"; E.mesa = m; E.V = M.vista(S); E.encolado = S.n; E.cola = [];
    V.cuerpo.hidden = true; V.mesa.hidden = false; V.raiz.dataset.fase = "mesa"; limpiarSobre(); V.cartel.textContent = ""; V.cartel.className = "mo-cartel"; V.nota.classList.remove("ve");
    if (T) T.apagar();
    armarJugadores(S);
    T = TB.crear(V.escena, { nombre, alTocar: (c) => { if (E && !E.animando) abrirHoja("titulo", c); }, alPaso: (i, n, c) => { SON.paso(i); if (c === 0 && i !== n) SON.salida(); }, alArrastrar: () => { E.manual = true; pintarVer(); }, fichas: S.js.map((j) => j.ficha) });
    V.encima.forEach((x) => V.escena.append(x)); // (los botones, por encima del tablero)
    V.gestos.hidden = true; pintarVoz();
    llamado = turnoDe(m); // (quien abre la mesa ya ve que le toca: la campana es para los turnos que vienen)
    T.rapidez = velocidad();
    T.sincronizar(E.V); T.turno(S.turno); T.mirar(S.js[S.turno].pos, true); T.hora(horaDe(S.ronda));
    pintarVer();
    const nuevas = S.log.filter((x) => x.n > desde);
    if (nuevas.length > 1) E.resumen = nuevas;
    guardarVisto();
    pintarPanel();
    if (E.resumen) mientrasNoEstabas();
  }
  // El cielo avanza cada tres rondas; con el teléfono en modo oscuro, del atardecer a la noche
  const oscuro = window.matchMedia("(prefers-color-scheme: dark)");
  const horaDe = (ronda) => (oscuro.matches ? ["tarde", "noche", "noche", "tarde"] : ["dia", "tarde", "noche", "manana"])[Math.floor(((ronda || 1) - 1) / 3) % 4];
  const guardarVisto = () => { if (E && E.mesa && !E.practica) anotar(vistoDe(E.mesa.id), String(E.encolado)); };
  const vistoDe = (id) => `monopolio-visto-${yo()}-${id}`; // hasta qué anotación se vio (por persona: el teléfono puede ser compartido)
  const velocidad = () => (leer("monopolio-rapido") === "1" ? 1.9 : 1);

  // Llegó la mesa (del tiempo real, de la respuesta a una jugada o al revisar)
  function recibir(m) {
    if (!E || !E.mesa || m.id !== E.mesa.id || (m.version <= E.mesa.version && m !== E.mesa)) return;
    const antes = E.mesa, S = m.partida;
    E.mesa = m;
    if (!E.practica) {
      const i = R.mesas.findIndex((x) => x.id === m.id);
      if (i >= 0 && R.mesas[i].version < m.version) { if (m.estado === "espera" || m.estado === "jugando") R.mesas[i] = m; else R.mesas.splice(i, 1); }
      cambio();
    }
    if (m.estado === "cancelada") { window.VivoSalir.cerrar(); E.pantalla = "cancelada"; E.cola = []; E.hoja = null; V.hoja.hidden = V.velo.hidden = true; borrar(vistoDe(m.id)); if (T) { T.apagar(); T = null; } pintar(); enfocar(); return; }
    if (m.estado === "espera") { pintar(); return; }
    if (antes.estado === "espera" || !T) { // recién empieza: se ve desde el primer tiro
      const inicio = S.log.length && S.log[0].n === 1;
      ponerMesa(m, S.n);
      if (!inicio) return;
      llamado = ""; // (si parto yo, que suene la campana)
      E.V = M.vistaInicial(S); E.encolado = 0;
      T.sincronizar(E.V); T.mirar(0, true); pintarJugadores();
    }
    const nuevas = S.log.filter((x) => x.n > E.encolado);
    if (!nuevas.length) { if (!E.animando) { pintarPanel(); if (E.hoja) pintarHoja(); } return; }
    if (nuevas[0].n !== E.encolado + 1 || document.hidden) { saltarA(m); return; } // se perdió algo, o nadie está mirando
    E.encolado = S.n;
    E.cola = E.cola.concat(nuevas);
    guardarVisto();
    correr();
  }
  // Directo a como está la partida, sin animar
  function saltarA(m) {
    const S = m.partida;
    E.cola = []; E.encolado = S.n; E.V = M.vista(S);
    guardarVisto();
    if (!E.animando) alDescansar();
  }

  // ---------- la cola: se muestra todo en orden ----------
  async function correr() {
    if (!E || E.animando) return;
    const e = E;
    E.animando = true; E.manual = false;
    pintarPanel();
    if (E.hoja) pintarHoja(); // (se puede seguir mirando lo propio mientras juegan los demás; los botones esperan)
    while (E === e && E.cola.length) {
      const x = E.cola.shift();
      const compu = x.j != null && x.j >= 0 && E.mesa.partida.js[x.j].bot;
      T.rapidez = E.apurado ? 4 : velocidad() * (compu ? 1.45 : 1);
      try { await animar(x); } catch (er) { if (window.console) console.error("monopolio", x.t, er); }
      if (E !== e) return;
      if (E.V !== e.V || !E.cola) break;
    }
    if (E !== e) return;
    E.animando = false; E.apurado = false;
    alDescansar();
  }
  function alDescansar() {
    if (!T || !E) return;
    const S = E.mesa.partida;
    T.rapidez = velocidad();
    if (S.fase === "terminada") { mostrarFin(); return; }
    E.V = M.vista(S);
    T.sincronizar(E.V); T.turno(S.turno); T.hora(horaDe(S.ronda));
    V.cartel.classList.remove("ve");
    if (S.js[S.turno].id === yo() && S.fase !== "subasta" && !E.practica) llamarme(E.mesa); // (si no se alcanzó a ver el cambio de turno)
    pintarJugadores(); pintarPanel();
    if (E.hoja) pintarHoja();
    if (!E.manual && !T.viendoTodo && S.fase !== "comprar" && S.fase !== "subasta") T.mirar(S.js[S.turno].pos);
  }
  function seguirTurno() { if (T && E) { E.manual = false; T.mirar(E.V.js[E.V.turno].pos); } }

  // ---------- cómo se cuenta cada cosa ----------
  const S_ = () => E.mesa.partida;
  const soy = (i) => i >= 0 && S_().js[i].id === yo();
  const nom = (i) => (i < 0 ? "el banco" : nombrePuesto(S_().js[i]));
  const nombre = (c) => TABLERO[c].n;
  const q = (i, tu, el) => (soy(i) ? tu : `${nom(i)} ${el}`); // "Compraste" / "Eli compró"
  const colorDe = (g) => M.GRUPOS[g].nombre.toLowerCase();
  const textoCarta = (z, k) => M.CARTAS[z][k].x.replace(/\{(\d+)\}/g, (_, c) => nombre(Number(c)));
  function ladoTexto(l) {
    const p = l.c.map(nombre);
    if (l.m) p.unshift($(l.m));
    if (l.s) p.push(l.s > 1 ? `${l.s} cartas de la cárcel` : "la carta de la cárcel");
    return listaNombres(p) || "nada";
  }
  function textoPlata(e) {
    const { de, a, m, por } = e, d = $(m);
    if (de < 0) return por === "salida" ? q(a, `Pasas por la Salida: +${d}`, `pasa por la Salida: +${d}`) : q(a, `Cobras ${d}`, `cobra ${d}`);
    if (a < 0) {
      const que = por === "impuesto" ? `: ${nombre(e.c)}` : por === "fianza" ? " de fianza" : por === "interes" ? ` del 10 % por ${nombre(e.c)}` : por === "arreglos" ? " en arreglos" : "";
      return q(de, `Pagas ${d}${que}`, `paga ${d}${que}`);
    }
    const por2 = por === "renta" ? ` por ${nombre(e.c)}` : "";
    if (soy(de)) return por === "regalo" ? `Le regalas ${d} a ${nom(a)}` : `Le pagas ${d} a ${nom(a)}${por2}`;
    if (soy(a)) return por === "regalo" ? `${nom(de)} te regala ${d}` : `${nom(de)} te paga ${d}${por2}`;
    return `${nom(de)} le ${por === "regalo" ? "regala" : "paga"} ${d} a ${nom(a)}${por2}`;
  }
  function texto(e) {
    switch (e.t) {
      case "orden": return q(e.j, "Partes tú: sacaste el número más alto", "parte: sacó el número más alto");
      case "turno": return q(e.j, "Te toca", "tiene los dados");
      case "dados": return e.para ? q(e.j, `Tiras para saber cuánto pagas: ${e.a + e.b}`, `tira para saber cuánto paga: ${e.a + e.b}`) : `${q(e.j, "Sacaste", "sacó")} ${e.a} y ${e.b}${e.a === e.b ? ": ¡dobles!" : ""}`;
      case "mueve": return `${q(e.j, e.modo === "atras" ? "Retrocedes" : "Llegas", e.modo === "atras" ? "retrocede" : "llega")} a ${nombre(e.a)}`;
      case "plata": return textoPlata(e);
      case "compra": return `${q(e.j, "Compraste", "compró")} ${nombre(e.c)} por ${$(e.m)}`;
      case "sub": return e.que ? `${q(e.j, "Pediste", "pidió")} ${e.que === "hotel" ? "un hotel" : "una casa"} y casi no quedan: ¡a subasta!` : `Se subasta ${nombre(e.c)}`;
      case "puja": return q(e.j, `Ofreces ${$(e.m)}`, `ofrece ${$(e.m)}`);
      case "fuera": return q(e.j, "Te retiras de la subasta", "se retira de la subasta");
      case "color": return q(e.j, `¡Completaste el color ${colorDe(e.g)}!`, `completó el color ${colorDe(e.g)}`);
      case "subfin": return e.que ? `Nadie se llevó ${e.que === "hotel" ? "el hotel" : "la casa"}: queda en el banco` : e.j < 0 ? `Nadie quiso ${nombre(e.c)}: queda en el banco` : `${q(e.j, "Te llevas", "se lleva")} ${nombre(e.c)} por ${$(e.m)}`;
      case "carta": return `${q(e.j, "Sacaste", "sacó")} ${e.z === "s" ? "Suerte" : "Arca comunal"}: ${textoCarta(e.z, e.k)}`;
      case "casa": return e.sub ? `${q(e.j, "Te llevas", "se lleva")} ${e.k === 5 ? "el hotel" : "la casa"} por ${$(e.m)}: va a ${nombre(e.c)}` : `${q(e.j, "Construiste", "construyó")} ${e.k === 5 ? "un hotel" : `la casa ${e.k}`} en ${nombre(e.c)}`;
      case "vende": return `${q(e.j, "Vendiste", "vendió")} ${e.k === 4 ? "el hotel" : "una casa"} de ${nombre(e.c)}: +${$(e.m)}`;
      case "demuele": return `${q(e.j, "Vendiste", "vendió")} todas las casas del ${M.GRUPOS[e.g].nombre.toLowerCase()}: +${$(e.m)}`;
      case "hipo": return `${q(e.j, "Hipotecaste", "hipotecó")} ${nombre(e.c)}: +${$(e.m)}`;
      case "levanta": return `${q(e.j, "Levantaste", "levantó")} la hipoteca de ${nombre(e.c)}: −${$(e.m)}`;
      case "preso": return q(e.j, e.por === "dobles" ? "Tres dobles seguidos: ¡a la cárcel!" : "¡A la cárcel!", e.por === "dobles" ? "sacó tres dobles: ¡a la cárcel!" : "se va a la cárcel");
      case "sigue": return q(e.j, "Sin dobles: sigues en la cárcel", "sigue en la cárcel");
      case "libre": return `${q(e.j, "Sales", "sale")} de la cárcel${e.por === "salvo" ? " con su carta" : e.por === "dobles" ? " con dobles" : ""}`.replace("Sales de la cárcel con su", "Sales de la cárcel con tu");
      case "oferta": return soy(e.para) ? `${nom(e.de)} te ofrece ${ladoTexto(e.da)} por ${ladoTexto(e.pide)}` : `${q(e.de, "Le ofreces", "le ofrece")} a ${nom(e.para)}: ${ladoTexto(e.da)} por ${ladoTexto(e.pide)}`;
      case "trato": return `¡Trato! ${q(e.de, "Diste", "dio")} ${ladoTexto(e.da)} y ${soy(e.para) ? "diste" : `${nom(e.para)} dio`} ${ladoTexto(e.pide)}`.replace("y Tú dio", "y diste");
      case "rechaza": return soy(e.para) ? `Rechazaste la oferta de ${nom(e.de)}` : `${nom(e.para)} no aceptó ${soy(e.de) ? "tu oferta" : `la oferta de ${nom(e.de)}`}`;
      case "retira": return q(e.de, "Retiraste tu oferta", "retiró su oferta");
      case "deuda": return `${q(e.j, "Debes", "debe")} ${$(e.m)} ${e.a < 0 ? "al banco" : soy(e.a) ? "y te los debe a ti" : `a ${nom(e.a)}`}: hay que juntar plata`;
      case "quiebra": return (e.por === "retiro" ? q(e.j, "Te retiraste de la partida", "se retiró de la partida") : e.por === "ausente" ? `La mesa sigue sin ${soy(e.j) ? "ti" : nom(e.j)}` : `${q(e.j, "Quedaste", "quedó")} en bancarrota`) + (e.a >= 0 ? `: todo pasa a ${soy(e.a) ? "ti" : nom(e.a)}` : "");
      case "voto": return e.si ? q(e.j, "Propones terminar y contar", "propone terminar y contar quién va ganando") : q(e.j, "Prefieres seguir", "prefiere seguir");
      case "fin": return q(e.j, "¡Ganaste la partida! 🏆", "ganó la partida 🏆");
      default: return "";
    }
  }
  function cartel(t, clase, i) {
    V.cartel.innerHTML = "";
    if (i != null && i >= 0) { const f = S_().js[i].ficha; V.cartel.append(html("span", "mo-pz", TB.pieza(f, true))); V.cartel.style.setProperty("--c", M.ficha(f).color); clase = `${clase || ""} con-ficha`; }
    V.cartel.append(nodo("span", null, t)); V.cartel.className = `mo-cartel ve${clase ? ` ${clase}` : ""}`; decir(t);
  }
  // Un texto que sube y se va, encima de una ficha (o de donde se diga): +$200, −$50…
  function flota(p, t, clase) {
    if (!p || document.hidden) return;
    const s = nodo("span", `mo-flota ${clase || ""}`, t), w = V.escena.clientWidth;
    s.style.left = `${Math.max(42, Math.min(w - 42, p.x))}px`; s.style.top = `${Math.max(70, p.y)}px`;
    V.escena.append(s); setTimeout(() => s.remove(), seg(1500));
  }
  // Chispas que saltan desde un punto (un hotel, un color completo): varias tandas, como fuegos artificiales
  function chispas(p, tandas, colores, donde) {
    if (!p || poco() || document.hidden || !document.body.animate) return;
    const caja = donde || V.escena, w = caja.clientWidth, c = colores || ["#ffc54d", "#f2604b", "#5cc7e8", "#fff", "#7bd389"];
    for (let k = 0; k < tandas; k++) {
      const x0 = Math.max(40, Math.min(w - 40, p.x + (k ? (k % 2 ? 1 : -1) * (34 + k * 14) : 0))), y0 = Math.max(50, p.y - 30 - (k % 3) * 26);
      for (let i = 0; i < 14; i++) {
        const s = nodo("i", "mo-chispa"), a = (i / 14) * Math.PI * 2 + k, r = 44 + ((i * 37 + k * 11) % 34);
        s.style.left = `${x0}px`; s.style.top = `${y0}px`; s.style.background = c[(i + k) % c.length]; caja.append(s);
        const an = s.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 0 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r * 0.8}px),calc(-50% + ${Math.sin(a) * r * 0.8}px)) scale(1.15)`, opacity: 1, offset: 0.4 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r + 34}px)) scale(.3)`, opacity: 0 }], { duration: 900, delay: k * 230, easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" });
        an.onfinish = an.oncancel = () => s.remove();
      }
    }
  }

  // ---------- las animaciones de cada cosa ----------
  const pausa = (ms) => T.espera(ms);
  const seg = (ms) => ms / (T ? T.rapidez : 1);
  async function animar(e) {
    const S = S_(), VV = E.V, yoMismo = e.j != null && soy(e.j);
    const aplicar = () => { M.mostrar(VV, e); };
    const quien = e.j != null ? e.j : e.t === "plata" && e.de < 0 ? e.a : e.de;
    if (e.t === "carta") cartel(q(e.j, "Sacas una carta…", "saca una carta…"), "", e.j); else if (e.t !== "turno" && e.t !== "puja") cartel(texto(e), "", quien);
    switch (e.t) {
      case "orden": await sorteo(e); break;
      case "turno":
        aplicar(); T.turno(e.j); pintarJugadores(); T.guardarDados();
        T.mirar(VV.js[e.j].pos);
        if (e.u) { cartel("¡Última ronda! 🏁", "mio"); SON.salida(); vibrar([50, 40, 50]); await pausa(1300); }
        if (yoMismo) { cartel("¡Te toca!", "mio campana", e.j); if (E.practica) { SON.campana(); vibrar([220, 90, 220]); } else llamarme(E.mesa.partida.turno === e.j ? E.mesa : { id: E.mesa.id, partida: { turno: e.j, ronda: `n${e.n}` } }); await pausa(760); } else { cartel(`Le toca a ${nom(e.j)}`, "", e.j); await pausa(380); }
        break;
      case "dados": {
        if (!T.agitando) { T.mirar(VV.js[e.j].pos); await pausa(160); }
        SON.dados(); vibrar(25);
        cartel(yoMismo ? "Tiras los dados…" : `${nom(e.j)} tira los dados…`, "", e.j);
        await T.tirar(e.a, e.b);
        cartel(texto(e), e.a === e.b && !e.para ? "dobles" : "", e.j);
        flota(T.dondeDados(), String(e.a + e.b), e.a === e.b ? "suma dobles" : "suma");
        if (e.a === e.b) vibrar([30, 40, 30]);
        await pausa(520);
        break;
      }
      case "mueve": aplicar(); await T.caminar(e.j, e.a, e.modo); await pausa(180); break;
      case "preso": SON.sirena(); V.escena.classList.add("sirena"); setTimeout(() => V.escena.classList.remove("sirena"), 1700); vibrar([90, 50, 90]); aplicar(); setTimeout(() => SON.reja(), seg(1150)); await T.encerrar(e.j); pintarJugadores(); reaccion(e.j, "😭"); await pausa(420); break;
      case "libre": aplicar(); SON.libre(); await T.liberar(e.j); pintarJugadores(); break;
      case "sigue": aplicar(); T.saltar(e.j); await pausa(700); break;
      case "plata": {
        const antes = VV.js.map((j) => j.plata);
        aplicar();
        if (e.por === "salida") SON.salida(); else if (e.de >= 0 && soy(e.de)) SON.paga(); else SON.plata();
        if (e.de >= 0 && soy(e.de) && e.m >= 100) vibrar(60);
        if (e.de >= 0) flota(T.donde(e.de), `−${$(e.m)}`, "baja");
        if (e.a >= 0) setTimeout(() => { if (T && E && E.V === VV) flota(T.donde(e.a), `+${$(e.m)}`, "sube"); }, e.de >= 0 ? seg(420) : 0);
        await Promise.all([billetes(e.de, e.a, e.m), rodarPlata(antes, 260)]);
        if (e.por === "renta" && e.m >= 300) { SON.golpe(); temblar(e.de); }
        if (e.por === "renta" && e.m >= 60) { if (S.js[e.de].bot && (e.m >= 300 || e.n % 2)) reaccion(e.de, e.m >= 300 ? "😱" : "😭"); else reaccion(e.a, "😏"); }
        await pausa(e.m >= 100 || soy(e.de) || soy(e.a) ? 420 : 160);
        break;
      }
      case "compra": {
        const antes = VV.js.map((j) => j.plata);
        aplicar();
        await Promise.all([venta(e.c, e.j, yoMismo ? "¡Es tuya!" : `De ${nom(e.j)}`), rodarPlata(antes, 420)]);
        break;
      }
      case "sub": SON.martillo(); T.mirar(e.c); T.brillar(e.c); vibrar(40); await pausa(800); break;
      case "puja": aplicar(); cartel(texto(e)); SON.puja(); golpecito(e.j, $(e.m)); await pausa(420); break;
      case "fuera": golpecito(e.j, "✋"); await pausa(320); break;
      case "subfin": {
        const antes = VV.js.map((j) => j.plata);
        aplicar(); SON.martillo(); vibrar([40, 60, 40]);
        if (e.j < 0) { await pausa(900); break; }
        await Promise.all([venta(e.c, e.j, `¡Vendida por ${$(e.m)}!`), rodarPlata(antes, 420)]);
        break;
      }
      case "carta": aplicar(); await naipe(e, yoMismo); pintarJugadores(); break;
      case "casa": case "vende": {
        const antes = VV.js.map((j) => j.plata);
        aplicar(); T.mirar(e.c); await pausa(560);
        if (e.t === "casa") { if (e.sub) SON.martillo(); SON.casa(); if (e.k === 5) { reaccion(e.j, "🎉"); SON.cohete(); chispas(T.dondeCasilla(e.c), 4); } } else SON.quita();
        T.brillar(e.c);
        await Promise.all([T.edificar(e.c, e.k, true), rodarPlata(antes, 100)]);
        await pausa(e.k === 5 ? 520 : 200);
        break;
      }
      case "demuele": {
        const antes = VV.js.map((j) => j.plata), g = M.GRUPOS[e.g].lotes;
        aplicar(); T.mirar(g[1] || g[0]); await pausa(500); SON.quita();
        await Promise.all(g.map((c) => T.edificar(c, 0, true)).concat(rodarPlata(antes, 100)));
        break;
      }
      case "hipo": case "levanta": {
        const antes = VV.js.map((j) => j.plata);
        aplicar(); T.mirar(e.c); await pausa(440);
        T.dueno(e.c, S.js[e.j].ficha, e.t === "hipo", true); if (e.t === "hipo") SON.quita(); else SON.libre();
        await rodarPlata(antes, 0); await pausa(260);
        break;
      }
      case "oferta": if (soy(e.para)) { SON.oferta(); vibrar([50, 40, 50]); } await pausa(soy(e.para) ? 900 : 700); break;
      case "trato": {
        const antes = VV.js.map((j) => j.plata);
        aplicar(); SON.trato(); vibrar([40, 30, 40]);
        await Promise.all([apreton(e), rodarPlata(antes, 700)]);
        e.da.c.forEach((c) => T.dueno(c, S.js[e.para].ficha, VV.lotes[c] && VV.lotes[c].h, true));
        e.pide.c.forEach((c) => T.dueno(c, S.js[e.de].ficha, VV.lotes[c] && VV.lotes[c].h, true));
        reaccion(S.js[e.de].bot ? e.de : e.para, "🤝");
        await pausa(300);
        break;
      }
      case "color": await festejo(e, yoMismo); break;
      case "rechaza": case "retira": await pausa(700); break;
      case "deuda": SON.mal(); if (yoMismo) vibrar([120, 60, 120]); await pausa(900); break;
      case "quiebra": {
        const antes = VV.js.map((j) => j.plata), suyas = Object.keys(VV.lotes).map(Number).filter((c) => VV.lotes[c].d === e.j);
        aplicar(); SON.mal(); vibrar([120, 60, 200]);
        T.mirarFicha(e.j); await pausa(500);
        await Promise.all([T.caer(e.j), rodarPlata(antes, 200)].concat(suyas.map((c) => T.edificar(c, 0, true))));
        suyas.forEach((c) => { const l = VV.lotes[c]; T.dueno(c, l ? S.js[l.d].ficha : null, l && l.h, true); });
        pintarJugadores(); await pausa(700);
        break;
      }
      case "voto": pintarJugadores(); await pausa(800); break;
      case "fin": await pausa(900); break;
      default: aplicar();
    }
  }
  const centroDe = (el) => { const r = el.getBoundingClientRect(), m = V.marco.getBoundingClientRect(); return [r.left + r.width / 2 - m.left, r.top + r.height / 2 - m.top]; };
  // Los billetes vuelan de quien paga a quien cobra (el banco está en el centro del tablero)
  function billetes(de, a, m) {
    if (poco() || document.hidden || !document.body.animate) return pausa(200);
    const ida = de < 0 ? centroDe(V.escena) : centroDe(V.jug[de].b), vuelta = a < 0 ? centroDe(V.escena) : centroDe(V.jug[a].b);
    const n = m >= 400 ? 9 : m >= 150 ? 7 : m >= 50 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const b = nodo("span", `mo-billete b${i % 4}`), g = (i * 47) % 60 - 30, alto = 46 + ((i * 29) % 40);
      b.style.left = `${ida[0]}px`; b.style.top = `${ida[1]}px`;
      V.marco.append(b);
      const x = vuelta[0] - ida[0], y = vuelta[1] - ida[1];
      const an = b.animate([
        { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 0 },
        { transform: `translate(calc(-50% + ${x * 0.12 + g}px),calc(-50% + ${y * 0.12 - alto * 0.5}px)) scale(1) rotate(${g * 2}deg)`, opacity: 1, offset: 0.22 },
        { transform: `translate(calc(-50% + ${x * 0.6 + g * 0.6}px),calc(-50% + ${y * 0.6 - alto}px)) scale(1) rotate(${-g * 3}deg)`, opacity: 1, offset: 0.66 },
        { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(.4) rotate(${g}deg)`, opacity: 0.2 },
      ], { duration: seg(760), delay: seg(i * 55), easing: "cubic-bezier(.45,.05,.4,1)", fill: "both" });
      const quitar = () => b.remove();
      an.onfinish = quitar; an.oncancel = quitar; setTimeout(quitar, seg(760 + i * 55) + 900);
    }
    return pausa(620);
  }
  // Las cuentas ruedan hasta el número nuevo, y al lado sale cuánto cambió
  function rodarPlata(antes, retraso) {
    const VV = E.V, cambian = VV.js.map((j, i) => i).filter((i) => antes[i] !== VV.js[i].plata);
    if (!cambian.length) return Promise.resolve();
    cambian.forEach((i) => { V.jug[i].plata.textContent = $(antes[i]); });
    return pausa(retraso || 1).then(() => {
      cambian.forEach((i) => golpecito(i, `${VV.js[i].plata > antes[i] ? "+" : "−"}${$(Math.abs(VV.js[i].plata - antes[i]))}`, VV.js[i].plata > antes[i] ? "sube" : "baja"));
      return T.anima(480, (k) => { const s = 1 - Math.pow(1 - k, 3); cambian.forEach((i) => { V.jug[i].plata.textContent = $(Math.round(antes[i] + (VV.js[i].plata - antes[i]) * s)); }); });
    }).then(() => { if (E && V.jug) pintarJugadores(); });
  }
  function golpecito(i, t, clase) {
    const j = V.jug[i];
    if (!j) return;
    const s = nodo("span", `mo-delta${clase ? ` ${clase}` : ""}`, t);
    j.b.append(s);
    setTimeout(() => s.remove(), seg(1300));
    if (j.b.animate && !poco()) j.b.animate([{ transform: "scale(1)" }, { transform: "scale(1.09)" }, { transform: "scale(1)" }], { duration: seg(320), easing: "ease-out" });
  }
  // Algo que aparece por encima del tablero un momento. Con tocable, espera a que la toquen (o ms).
  function encima(el, ms, tocable) {
    V.sobre.innerHTML = ""; V.sobre.append(el); V.sobre.classList.toggle("tocable", !!tocable);
    return new Promise((listo) => {
      let hecho = false;
      const fin = () => { if (hecho) return; hecho = true; clearTimeout(reloj); V.sobre.removeEventListener("click", fin); el.classList.add("sale"); setTimeout(() => { if (el.parentNode === V.sobre) el.remove(); V.sobre.classList.remove("tocable"); }, poco() ? 0 : 240); setTimeout(listo, poco() ? 0 : seg(180)); };
      const reloj = setTimeout(fin, document.hidden ? 0 : ms);
      if (tocable) V.sobre.addEventListener("click", fin);
    });
  }
  // Se compra: aparece el título con su sello y se planta la pestaña de quien la compró
  async function venta(c, i, t) {
    const f = M.ficha(S_().js[i].ficha), d = nodo("div", "mo-venta");
    T.mirar(c);
    const sello = nodo("span", "mo-sello", t); sello.style.setProperty("--c", f.color);
    d.append(dibujoTitulo(c), sello);
    setTimeout(() => SON.compra(), seg(420));
    const ver = encima(d, seg(1500));
    await pausa(700);
    T.dueno(c, S_().js[i].ficha, false, true); T.brillar(c);
    await ver;
  }
  // Alguien completó un color: sus títulos se abren en abanico
  function festejo(e, mio) {
    const l = M.GRUPOS[e.g].lotes, d = nodo("div", "mo-color"), sello = nodo("span", "mo-sello", mio ? "¡Color completo!" : `Para ${nom(e.j)}`);
    sello.style.setProperty("--c", M.ficha(S_().js[e.j].ficha).color);
    l.forEach((c, i) => { const t = dibujoTitulo(c); t.style.setProperty("--k", String(i)); t.style.setProperty("--g1", `${(i - (l.length - 1) / 2) * 15}deg`); t.style.setProperty("--x1", `${(i - (l.length - 1) / 2) * 62}px`); d.append(t); });
    d.append(sello, nodo("small", null, mio ? "La renta se duplica y ya puedes construir" : "Cobra el doble y ya puede construir"));
    T.mirar(l[1]); SON.color(); chispas({ x: V.escena.clientWidth / 2, y: V.escena.clientHeight * 0.34 }, mio ? 5 : 3); vibrar(mio ? [40, 40, 40, 40, 120] : 30);
    if (mio && ctx.lluvia) ctx.lluvia("🎉", 12);
    reaccion(e.j, "🎉");
    return encima(d, seg(mio ? 2600 : 1900), true);
  }
  // La compu también reacciona; y a quien le toca pagar mucho, le tiembla la cuenta
  function reaccion(i, g) { if (i >= 0 && S_().js[i].bot) verGesto(S_().js[i].id, g, true); }
  function temblar(i) {
    const j = V.jug[i];
    if (j && j.b.animate && !poco()) j.b.animate([0, -7, 6, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: seg(520), easing: "ease-out" });
  }
  // La carta sale del mazo, se da vuelta y se queda hasta que la leas (si es tuya; las de los demás pasan solas)
  function naipe(e, mia) {
    SON.carta(); vibrar(20);
    const s = e.z === "s", d = nodo("div", `mo-naipe ${s ? "suerte" : "arca"}`), dentro = nodo("div", "mo-naipe-in"), atras = html("div", "mo-naipe-atras", s ? TB.ICONO.suerte : TB.ICONO.arca), frente = nodo("div", "mo-naipe-frente");
    frente.append(nodo("small", null, s ? "Suerte" : "Arca comunal"), nodo("p", null, textoCarta(e.z, e.k)), nodo("em", null, mia ? "Toca para seguir" : `Para ${nom(e.j)}`));
    dentro.append(atras, frente); d.append(dentro);
    const p = T.dondeMazo(e.z), caja = V.escena.getBoundingClientRect(); // vuela desde su mazo
    d.style.setProperty("--x", `${Math.round(p.x - caja.width / 2)}px`); d.style.setProperty("--y", `${Math.round(p.y - caja.height / 2)}px`);
    const largo = textoCarta(e.z, e.k).length;
    return encima(d, mia ? 9000 : seg(1500 + largo * 34), true);
  }
  // Al empezar: todos tiran y parte el más alto
  async function sorteo(e) {
    const S = S_(), d = nodo("div", "mo-sorteo"), t = e.tiros[0];
    d.append(nodo("b", null, "¿Quién parte?"));
    t.forEach(([i, a, b], k) => {
      const f = nodo("div", `mo-tiro${i === e.j ? " gana" : ""}`); f.style.setProperty("--k", k);
      f.append(html("span", "mo-pz", TB.pieza(S.js[i].ficha)), nodo("span", null, nom(i)), nodo("b", null, `${a} + ${b} = ${a + b}`));
      d.append(f);
    });
    if (e.tiros.length > 1) d.append(nodo("small", null, "Hubo empate y tiraron de nuevo"));
    d.append(nodo("strong", null, q(e.j, "¡Partes tú!", "parte")));
    SON.dados();
    await encima(d, seg(2600 + t.length * 260), true);
  }
  // Un trato: lo que da cada uno cruza al otro lado
  function apreton(e) {
    const S = S_(), d = nodo("div", "mo-apreton");
    [[e.de, e.da, "a"], [e.para, e.pide, "b"]].forEach(([i, l, k]) => {
      const x = nodo("div", `lado ${k}`);
      x.append(html("span", "mo-pz", TB.pieza(S.js[i].ficha)), nodo("b", null, nom(i)), fichasTrato(l));
      d.append(x);
    });
    d.append(nodo("span", "manos", "🤝"));
    return encima(d, seg(2100), true);
  }
  function fichasTrato(l) {
    const d = nodo("span", "mo-cosas");
    if (l.m) d.append(nodo("i", "plata", $(l.m)));
    l.c.forEach((c) => d.append(nodo("i", TABLERO[c].g ? `g-${TABLERO[c].g}` : "gris", nombre(c))));
    if (l.s) d.append(nodo("i", "gris", l.s > 1 ? `Cárcel ×${l.s}` : "Carta de la cárcel"));
    return d;
  }
  // ---------- reaccionar: emojis, frases y cosas que se lanzan ----------
  let tipoGesto = "emojis", blanco = null, ultimoGesto = 0;
  const llegaron = {}; // (a quien manda demasiado seguido no se le muestra todo)
  function abrirGestos(si) {
    V.gestos.hidden = !si; V.gesto.setAttribute("aria-expanded", String(!!si));
    if (!si) return;
    // sobre el botón; en pantallas bajitas sube hasta tapar a los jugadores
    const a = V.marco.getBoundingClientRect(), b = V.escena.getBoundingClientRect();
    V.gestos.style.left = `${b.left - a.left + 10}px`; V.gestos.style.bottom = `${a.bottom - b.bottom + 62}px`; V.gestos.style.maxHeight = `${b.bottom - a.top - 72}px`;
    pintarGestos();
  }
  function pintarGestos() {
    const g = V.gestos, S = S_(), otros = S.js.map((j, i) => i).filter((i) => S.js[i].id !== yo() && S.js[i].vivo);
    g.innerHTML = ""; g.className = `mo-gestos ${tipoGesto}`;
    const t = nodo("div", "mo-gestos-tipos");
    [["emojis", "Emojis"], ["frases", "Frases"]].concat(otros.length ? [["lanzar", "Lanzar"]] : []).forEach(([k, x]) => { const b = boton(k === tipoGesto ? "on" : "", x, () => { tipoGesto = k; pintarGestos(); }); b.setAttribute("aria-pressed", String(k === tipoGesto)); t.append(b); });
    const c = nodo("div", "mo-gestos-in");
    if (tipoGesto === "frases") FRASES.forEach((x, k) => c.append(boton("mo-frase", x, () => mandarGesto(`f${k}`))));
    else if (tipoGesto === "lanzar") {
      if (otros.indexOf(blanco) < 0) blanco = otros.indexOf(S.turno) >= 0 ? S.turno : otros[0];
      const q_ = nodo("div", "mo-blancos");
      otros.forEach((i) => { const b = boton(i === blanco ? "on" : "", null, () => { blanco = i; pintarGestos(); }); b.append(html("span", "mo-pz", TB.pieza(S.js[i].ficha)), nodo("span", null, nom(i))); b.setAttribute("aria-pressed", String(i === blanco)); b.style.setProperty("--c", M.ficha(S.js[i].ficha).color); q_.append(b); });
      c.append(q_);
      LANZAR.forEach(([x, n]) => { const b = boton("mo-emoji", x, () => mandarGesto(x, S.js[blanco].id)); b.setAttribute("aria-label", `Lanzarle ${n} a ${nom(blanco)}`); c.append(b); });
    } else GESTOS.forEach((x) => { const b = boton("mo-emoji", x, () => mandarGesto(x)); b.setAttribute("aria-label", `Reaccionar con ${x}`); c.append(b); });
    g.append(t, c);
  }
  function mandarGesto(g, a) {
    if (!E || E.pantalla !== "mesa" || Date.now() - ultimoGesto < 350) return;
    ultimoGesto = Date.now();
    if (tipoGesto !== "emojis") abrirGestos(false); // (los emojis se pueden mandar varios seguidos)
    if (E.sala) E.sala.gesto(g, a);
    verGesto(yo(), g, false, a);
    // en la práctica, la compu contesta
    const S = S_(), e = E, bots = S.js.map((j, i) => i).filter((i) => S.js[i].bot && S.js[i].vivo);
    if (E.practica && bots.length) { const i = a ? S.js.findIndex((j) => j.id === a) : bots[Math.floor(Math.random() * bots.length)], r = a ? ["😤", "🤬", "😂", "😱", "🙏"] : ["😂", "😎", "👀", "😏", "🤔", "💪"]; setTimeout(() => { if (E === e) { if (a && Math.random() < 0.5) verGesto(S.js[i].id, a === S.js[i].id ? "🍅" : g, true, yo()); else verGesto(S.js[i].id, r[Math.floor(Math.random() * r.length)], true); } }, 1100); }
  }
  function verGesto(id, g, callado, a) {
    if (typeof g !== "string" || !E || !E.mesa || !E.mesa.partida.js || !T || !V.jug || E.pantalla !== "mesa") return;
    const js = E.mesa.partida.js, i = js.findIndex((j) => j.id === id), frase = /^f\d+$/.test(g) ? FRASES[Number(g.slice(1))] : null, tira = a != null && LANZAR.some((x) => x[0] === g), k = tira ? js.findIndex((j) => j.id === a) : -1;
    if (i < 0 || (!frase && !tira && GESTOS.indexOf(g) < 0) || (tira && (k < 0 || k === i))) return;
    if (id !== yo() && !callado) { if (Date.now() - (llegaron[id] || 0) < 250) return; llegaron[id] = Date.now(); }
    const p = centroDe(V.jug[i].b), ancho = V.marco.clientWidth;
    if (tira) { lanzar(p, k, g); return; }
    const s = nodo("span", frase ? "mo-dice" : "mo-gesto", frase || g);
    s.style.top = `${p[1]}px`;
    if (frase) { SON.burbuja(); s.style.setProperty("--c", M.ficha(js[i].ficha).color); s.style.left = `${p[0]}px`; V.marco.append(s); const w = s.offsetWidth / 2 + 8, x = Math.max(w, Math.min(ancho - w, p[0])); s.style.left = `${x}px`; s.style.setProperty("--p", `${p[0] - x}px`); }
    else { s.style.left = `${Math.max(34, Math.min(ancho - 34, p[0] + (Math.random() * 24 - 12)))}px`; V.marco.append(s); }
    setTimeout(() => s.remove(), frase ? 3200 : 2400);
    if (!callado && id !== yo()) vibrar(20);
  }
  // Vuela en arco desde quien lo lanza y se estrella en la otra persona
  function lanzar(de, k, g) {
    const a = centroDe(V.jug[k].b), s = nodo("span", "mo-vuela", g), x = a[0] - de[0], y = a[1] - de[1], mio = soy(k);
    const llega = () => {
      s.remove(); if (!E || !V.jug || !V.jug[k]) return;
      SON.cae(); if (mio) vibrar([40, 30, 60]);
      temblar(k);
      for (let n = 0; n < 7; n++) { const t = nodo("span", "mo-trozo", g), r = (n / 7) * Math.PI * 2; t.style.left = `${a[0]}px`; t.style.top = `${a[1]}px`; t.style.setProperty("--tx", `${Math.cos(r) * 46}px`); t.style.setProperty("--ty", `${Math.sin(r) * 34 + 18}px`); V.marco.append(t); setTimeout(() => t.remove(), 800); }
      const q_ = nodo("span", "mo-plaf", g); q_.style.left = `${a[0]}px`; q_.style.top = `${a[1]}px`; V.marco.append(q_); setTimeout(() => q_.remove(), 1500);
    };
    SON.lanza();
    s.style.left = `${de[0]}px`; s.style.top = `${de[1]}px`; V.marco.append(s);
    if (poco() || document.hidden || !s.animate) { llega(); return; }
    const alto = 120, an = s.animate([0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: `translate(calc(-50% + ${x * t}px),calc(-50% + ${y * t + alto * Math.sin(Math.PI * t)}px)) rotate(${t * 540}deg) scale(${1 + Math.sin(Math.PI * t) * 0.9})` })), { duration: 680, easing: "linear" });
    an.onfinish = llega; an.oncancel = () => s.remove();
  }

  // ---------- hablar en la mesa (vivo-voz.js) ----------
  async function tocarMicro() {
    const v = E && E.voz, e = E;
    if (!v) return;
    if (v.estado === "entrando") return;
    const primera = v.estado === "fuera", otros = v.quienes().length;
    if (primera) await v.entrar(); else await v.alternar();
    if (E !== e || v.estado !== "dentro") return;
    if (v.problema) toast(v.problema === "permiso" ? "Sin permiso para el micrófono: puedes escuchar. Para hablar, permítelo en los ajustes del navegador." : "No encontramos un micrófono: puedes escuchar.");
    else if (primera) toast(otros ? "Ya te oyen 🎙️" : "Micrófono prendido 🎙️ Te oyen quienes toquen el micrófono en esta mesa. No se graba.");
  }
  let invito = "";
  function pintarVoz() {
    if (!V || !V.micro) return;
    const v = E && E.voz, S = E && E.mesa && E.mesa.partida.js ? E.mesa.partida : null;
    V.micro.hidden = !v || E.pantalla !== "mesa"; V.colgar.hidden = V.micro.hidden || v.estado === "fuera";
    if (!v || !S || !V.jug) return;
    const g = v.quienes(), dentro = v.estado === "dentro", mudo_ = dentro && !v.mic;
    V.micro.className = `mo-boton micro${dentro ? (v.mic ? " on" : " mudo") : g.length ? " llaman" : ""}${v.estado === "entrando" ? " entrando" : ""}${v.hablo ? " habla" : ""}`;
    const ic = mudo_ ? "sinMicro" : "micro"; if (V.micro.dataset.ic !== ic) { V.micro.dataset.ic = ic; V.micro.innerHTML = I[ic]; }
    V.micro.dataset.n = !dentro && g.length ? String(g.length) : "";
    V.micro.setAttribute("aria-label", dentro ? (v.mic ? "Silenciar mi micrófono" : "Prender mi micrófono") : g.length ? `Hablar con ${listaNombres(g.map((x) => nombreId(x.id)))}` : "Hablar con la mesa");
    S.js.forEach((j, i) => {
      const x = j.id === yo() ? (dentro ? { mic: v.mic, habla: v.hablo } : null) : g.find((y) => y.id === j.id), c = V.jug[i];
      if (!c) return;
      c.voz.hidden = !x; c.b.classList.toggle("habla", !!x && x.habla);
      const n = x ? (x.mic ? "micro" : "sinMicro") : ""; if (n && c.voz.dataset.ic !== n) { c.voz.dataset.ic = n; c.voz.innerHTML = I[n]; c.voz.classList.toggle("mudo", n === "sinMicro"); }
    });
    if (!dentro && g.length) { const k = g.map((x) => x.id).join(); if (k !== invito) { invito = k; if (v.estado === "fuera") toast(`🎙️ ${listaNombres(g.map((x) => nombreId(x.id)))} ${g.length > 1 ? "están" : "está"} en la voz: toca el micrófono para hablar`); } }
    else if (!g.length) invito = "";
  }

  // ---------- quiénes están en la mesa ----------
  function armarJugadores(S) {
    V.jugadores.innerHTML = ""; V.jugadores.dataset.n = S.js.length;
    V.jug = S.js.map((j, i) => {
      const b = boton("mo-jug", null, () => abrirHoja("titulos", i), `jug-${i}`);
      b.style.setProperty("--c", M.ficha(j.ficha).color);
      const plata = nodo("b"), n = nodo("small", null, nom(i)), t = nodo("span", "txt"), colores = nodo("span", "mo-colores"), voz = nodo("span", "mo-voz");
      voz.hidden = true; voz.setAttribute("aria-hidden", "true"); colores.setAttribute("aria-hidden", "true");
      t.append(n, plata, colores); b.append(html("span", "mo-pz", TB.pieza(j.ficha)), t, voz);
      V.jugadores.append(b);
      return { b, plata, n, colores, voz };
    });
    pintarJugadores();
  }
  function pintarJugadores() {
    if (!V.jug || !E || !E.V || !E.mesa.partida.js) return;
    const S = S_();
    E.V.js.forEach((v, i) => {
      const j = V.jug[i], p = S.js[i], enLinea = !p.bot && p.id !== yo() && E.presentes.indexOf(p.id) >= 0;
      j.b.className = `mo-jug${i === E.V.turno && v.vivo ? " turno" : ""}${v.vivo ? "" : " fuera"}${v.preso ? " preso" : ""}${enLinea ? " en-linea" : ""}${p.id === yo() ? " yo" : ""}`;
      j.plata.textContent = v.vivo ? $(v.plata) : "Fuera";
      // un palito por cada color que tiene; lleno cuando lo completó
      const g = {}; Object.keys(E.V.lotes).forEach((c) => { if (E.V.lotes[c].d === i) { const k = TABLERO[c].g || "gris"; g[k] = (g[k] || 0) + 1; } });
      const d = Object.keys(M.GRUPOS).concat("gris").filter((k) => g[k]).map((k) => `${k}${M.GRUPOS[k] && g[k] === M.GRUPOS[k].lotes.length ? "+" : ""}`).join();
      if (j.colores.dataset.d !== d) { j.colores.dataset.d = d; j.colores.innerHTML = ""; d.split(",").filter(Boolean).forEach((k) => j.colores.append(nodo("i", `g-${k.replace("+", "")}${/\+/.test(k) ? " todo" : ""}`))); }
      j.b.setAttribute("aria-label", `${nom(i)}: ${v.vivo ? `${$(v.plata)}${v.preso ? ", en la cárcel" : ""}` : "fuera de la partida"}${enLinea ? ", mirando la mesa" : ""}. Ver sus propiedades`);
    });
    V.escena.classList.toggle("mi-turno", S.js[E.V.turno].id === yo() && E.V.js[E.V.turno].vivo);
    pintarVoz();
    // que se vea a quien le toca, si no caben todos
    const t = V.jug[E.V.turno].b, c = V.jugadores;
    if (c.scrollWidth > c.clientWidth + 4) { const x = t.offsetLeft - c.clientWidth / 2 + t.offsetWidth / 2; if (c.scrollTo) c.scrollTo({ left: x, behavior: poco() ? "auto" : "smooth" }); else c.scrollLeft = x; }
  }

  // ---------- el panel: qué puedo hacer ahora ----------
  const libre = () => !!E && !E.animando && !E.ocupado && !!E.mesa && E.mesa.estado === "jugando";
  const miI = () => S_().js.findIndex((j) => j.id === yo());
  function pintarPanel() {
    if (!E || E.pantalla !== "mesa" || !E.mesa.partida.js) return;
    const a = document.activeElement, foco = a && V.panel.contains(a) ? a.dataset.foco : null;
    const p = V.panel, S = S_(), i = miI(), yoJ = S.js[i];
    p.innerHTML = ""; p.className = "mo-panel";
    const di = (t, cls) => { const m = nodo("p", `mo-mensaje${cls ? ` ${cls}` : ""}`, t); p.append(m); return m; };
    if (E.animando || E.ocupado) {
      p.classList.add("moviendo");
      di(E.ocupado && !E.animando ? "Un momento…" : i >= 0 && yoJ.vivo ? "Toca el tablero para apurar" : "Estás mirando la partida", "suave");
      menuActivo(); return;
    }
    // las ofertas para mí van siempre arriba
    const oferta = S.tratos.find((t) => t.para === i);
    if (oferta && yoJ.vivo) {
      const b = boton("mo-aviso", null, () => abrirHoja("oferta", oferta.id), "oferta");
      b.append(html("span", "mo-pz", TB.pieza(S.js[oferta.de].ficha)), nodo("span", null, `${nom(oferta.de)} te ofrece un trato`), nodo("b", null, "Ver"));
      p.append(b);
    }
    if (i < 0 || !yoJ.vivo) { di("Quedaste fuera, pero puedes seguir mirando 👀"); menuActivo(); return; }
    const mio = S.turno === i;
    if (S.fase === "deuda") panelDeuda(p, S, i, di);
    else if (S.fase === "subasta") panelSubasta(p, S, i, di);
    else if (S.fase === "comprar" && mio) panelCompra(p, S, i, di);
    else if (mio) panelTurno(p, S, i, di);
    else {
      const k = M.esperan(S)[0];
      di(S.fase === "comprar" ? `${nom(k)} decide si compra ${nombre(S.cola[0].c)}…` : S.fase === "fin" ? `${nom(k)} todavía tiene los dados…` : `Le toca tirar a ${nom(k)}…`);
      ausente(p, S, [k]);
      rapidas(p, S, i);
      ofrecerAvisos(p);
    }
    menuActivo();
    if (foco) { const n = p.querySelector(`[data-foco="${foco}"]`); if (n) n.focus({ preventScroll: true }); }
  }
  function menuActivo() {
    const S = S_(), i = miI(), vivo = i >= 0 && S.js[i].vivo;
    V.items.trato.disabled = !vivo || S.fase === "subasta" || E.animando;
    V.items.titulos.dataset.n = vivo ? String(M.lotesDe(S, i).length) : "";
    V.items.trato.dataset.n = S.tratos && S.tratos.some((t) => t.para === i) ? "!" : "";
  }
  const fila = (...b) => { const d = nodo("div", "mo-acciones"); b.filter(Boolean).forEach((x) => d.append(x)); return d; };
  function panelTurno(p, S, i, di) {
    const j = S.js[i];
    if (S.fase === "tirar" && j.preso) {
      di(j.preso >= 3 ? "Último intento: si no sacas dobles, pagas $50 y sales" : `Estás en la cárcel. Con dobles sales gratis (intento ${j.preso} de 3)`);
      const f = boton(CL().secundario, `Pagar ${$(M.FIANZA)}`, () => hacer({ t: "fianza" }), "fianza"); f.disabled = j.plata < M.FIANZA;
      p.append(principal("Tirar por dobles 🎲", () => hacer({ t: "tirar" }), "tirar"), fila(f, j.salvos.length ? boton(CL().secundario, "Usar mi carta", () => hacer({ t: "salvo" }), "salvo") : null));
    } else if (S.fase === "tirar") {
      di(S.dobles ? `¡Sacaste dobles! Tira otra vez${S.dobles === 2 ? " (con otros dobles, a la cárcel)" : ""}` : "¡Te toca!", "mio");
      p.append(principal("Tirar los dados 🎲", () => hacer({ t: "tirar" }), "tirar"));
      rapidas(p, S, i);
    } else {
      let k = i; do { k = (k + 1) % S.js.length; } while (!S.js[k].vivo);
      di(j.preso ? "Te quedas en la cárcel por ahora" : "¿Algo más antes de pasar los dados?");
      p.append(principal(`Pasar los dados a ${nom(k)}`, () => hacer({ t: "terminar" }), "tirar"));
      rapidas(p, S, i);
    }
  }
  const queIria = (S, c) => (S.lotes[c].n === 4 ? "hotel" : "casa");
  // Construir sin abrir nada: un botón por cada calle donde se puede
  function rapidas(p, S, i) {
    if (S.fase !== "tirar" && S.fase !== "fin") return;
    const l = M.lotesDe(S, i).filter((c) => TABLERO[c].g && M.completo(S, c) && !M.motivo(S, i, { t: "construir", c }));
    if (!l.length) return;
    const d = nodo("div", "mo-rapidas");
    d.append(nodo("small", null, "Construir:"));
    l.forEach((c) => {
      const b = boton(`mo-rapida g-${TABLERO[c].g}`, null, () => hacer({ t: "construir", c }), `casa-${c}`);
      b.append(nodo("i"), nodo("span", null, nombre(c)), nodo("b", null, `${queIria(S, c)} ${$(M.precioCasa(c))}${M.seDisputa(S, i, queIria(S, c)) ? " 🔨" : ""}`));
      d.append(b);
    });
    p.append(d);
  }
  function panelCompra(p, S, i, di) {
    const c = S.cola[0].c, precio = TABLERO[c].p, falta = precio - S.js[i].plata;
    p.classList.add("con-titulo");
    const d = nodo("div", "mo-oferta"), t = nodo("div", "mo-oferta-txt");
    const tit = boton("mo-mini-titulo", null, () => abrirHoja("titulo", c), "ver-titulo"); tit.append(dibujoTitulo(c)); tit.setAttribute("aria-label", `Ver el título de ${nombre(c)}`);
    t.append(nodo("b", null, nombre(c)), nodo("span", null, `Está libre y cuesta ${$(precio)}`));
    const g = M.grupoDe(c), mias = M.cuantos(S, i, g);
    if (mias && g.length > 1) t.append(nodo("small", null, mias === g.length - 1 ? "¡Con esta completas el grupo!" : `Ya tienes ${mias} de ${g.length} de este grupo`));
    d.append(tit, t); p.append(d);
    if (falta > 0) di(`Te faltan ${$(falta)}. Puedes hipotecar algo en «Lo mío» o mandarla a subasta.`, "alerta");
    const b = principal(`Comprar por ${$(precio)}`, () => hacer({ t: "comprar" }), "comprar"); b.disabled = falta > 0;
    p.append(b, fila(boton(CL().secundario, "Mandarla a subasta 🔨", () => hacer({ t: "subastar" }), "subastar")));
  }
  const OBRA_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 24 24 8l18 16v18H6z" fill="currentColor" stroke="#16304a" stroke-width="3" stroke-linejoin="round"/><path d="M19 42V30h10v12" fill="#fff" stroke="#16304a" stroke-width="3" stroke-linejoin="round"/></svg>';
  function panelSubasta(p, S, i, di) {
    const s = S.sub, plata = S.js[i].plata, fuera = s.fuera.indexOf(i) >= 0, voy = s.j === i;
    p.classList.add("con-titulo");
    const d = nodo("div", "mo-oferta"), t = nodo("div", "mo-oferta-txt"), van = s.j < 0 ? "Nadie ha ofrecido" : `${$(s.m)} · ${soy(s.j) ? "tuya" : nom(s.j)}`;
    if (s.que) { // una de las últimas casas del banco
      const hay = M.enBanco(S, s.que), hotel = s.que === "hotel";
      t.append(nodo("small", null, hay === 1 ? `Subasta · es ${hotel ? "el último" : "la última"} del banco` : `Subasta · quedan ${hay} en el banco`), nodo("b", null, hotel ? "Un hotel" : "Una casa"), nodo("span", "puja", van));
      d.append(html("span", `mo-obra${hotel ? " hotel" : ""}`, OBRA_SVG), t);
    } else {
      const tit = boton("mo-mini-titulo", null, () => abrirHoja("titulo", s.c), "ver-titulo"); tit.append(dibujoTitulo(s.c)); tit.setAttribute("aria-label", `Ver el título de ${nombre(s.c)}`);
      t.append(nodo("small", null, `Subasta · precio normal ${$(TABLERO[s.c].p)}`), nodo("b", null, nombre(s.c)), nodo("span", "puja", van));
      d.append(tit, t);
    }
    p.append(d);
    const quedan = M.esperan(S);
    if (voy || fuera) {
      di(voy ? `Vas ganando. Falta que ${listaNombres(quedan.map(nom))} ${quedan.length > 1 ? "respondan" : "responda"}` : s.que && !M.sitiosObra(S, i, s.que).length ? "No tienes dónde ponerla: mira quién se la lleva." : "Te retiraste. Mira cómo termina.");
      ausente(p, S, quedan);
      return;
    }
    // la casa: ¿en cuál de mis calles iría? (cada una con su precio, que es lo menos que se puede ofrecer)
    const sitios = s.que ? M.sitiosObra(S, i, s.que).sort((a, b) => TABLERO[b].r[1] - TABLERO[a].r[1]) : [];
    if (s.que && sitios.indexOf(E.pujaEn) < 0) E.pujaEn = sitios[0];
    if (sitios.length > 1) {
      const l = nodo("div", "mo-rapidas"); l.append(nodo("small", null, "Iría en:"));
      sitios.forEach((c) => {
        const b = boton(`mo-rapida g-${TABLERO[c].g}${c === E.pujaEn ? " on" : ""}`, null, () => { E.pujaEn = c; E.pujaDe = null; pintarPanel(); }, `en-${c}`);
        b.setAttribute("aria-pressed", String(c === E.pujaEn)); b.append(nodo("i"), nodo("span", null, nombre(c)), nodo("b", null, $(M.precioCasa(c)))); l.append(b);
      });
      p.append(l);
      const on = l.querySelector(".on"); l.scrollLeft = on.offsetLeft - l.offsetLeft - 70; // que se vea cuál está elegida
    } else if (sitios.length) di(`Iría en ${nombre(sitios[0])}`, "suave");
    const min = Math.max(s.m + 1, s.que ? M.precioCasa(E.pujaEn) : 0);
    if (E.pujaDe !== `${s.c}-${S.n}`) { E.pujaDe = `${s.c}-${S.n}`; E.puja = Math.min(plata, Math.max(min, s.m + 10)); }
    const num = nodo("output", "mo-cifra", $(E.puja));
    const ofrecer = () => `Ofrecer ${$(E.puja)}${s.que ? ` para ${nombre(E.pujaEn)}` : ""}`;
    const b = principal(ofrecer(), () => hacer(s.que ? { t: "pujar", m: E.puja, c: E.pujaEn } : { t: "pujar", m: E.puja }), "pujar");
    const mover = (x) => { E.puja = Math.max(min, Math.min(plata, E.puja + x)); num.textContent = $(E.puja); b.textContent = ofrecer(); b.disabled = E.puja > plata || E.puja < min; };
    const paso = (x) => { const k = boton("mo-paso", x > 0 ? `+${x}` : `−${-x}`, () => mover(x), `paso${x}`); k.setAttribute("aria-label", `${x > 0 ? "Subir" : "Bajar"} ${Math.abs(x)}`); return k; };
    const c = nodo("div", "mo-pasos"); c.append(paso(-10), num, paso(10), paso(50), paso(100)); p.append(c);
    mover(0);
    p.append(b, fila(boton(CL().secundario, "Me retiro ✋", () => hacer({ t: "pasar" }), "pasar")));
    if (plata < min) di("No te alcanza para subir. Puedes hipotecar algo en «Lo mío».", "alerta");
  }
  function panelDeuda(p, S, i, di) {
    const t = S.cola[0];
    if (t.de !== i) { di(`${nom(t.de)} está juntando ${$(t.m)} para pagar${t.a === i ? "te" : ""}…`); ausente(p, S, [t.de]); return; }
    const plata = S.js[i].plata, puede = M.liquidez(S, i) >= t.m;
    di(`Debes ${$(t.m)} ${t.a < 0 ? "al banco" : `a ${nom(t.a)}`} y tienes ${$(plata)}`, "alerta");
    const barra = nodo("div", "mo-junta"); barra.append(nodo("i")); barra.firstChild.style.width = `${Math.min(100, Math.round((plata / t.m) * 100))}%`; p.append(barra);
    if (plata >= t.m) p.append(principal(`Pagar ${$(t.m)}`, () => hacer({ t: "pagar" }), "pagar"));
    else if (puede) p.append(principal(`Juntar ${$(t.m - plata)} más`, () => abrirHoja("titulos", i), "juntar"));
    else di("No alcanza ni vendiendo todo. Un trato te puede salvar.", "suave");
    p.append(fila(boton(CL().secundario, "Pedir un trato 🤝", () => abrirHoja("trato"), "trato-deuda"),
      puede ? null : boton(CL().secundario, "Declararme en bancarrota", () => { if (confirm(t.a < 0 ? "¿Te declaras en bancarrota? Quedas fuera y tus propiedades se subastan." : `¿Te declaras en bancarrota? Quedas fuera y todo lo tuyo pasa a ${nom(t.a)}.`)) hacer({ t: "quebrar" }); }, "quebrar")));
  }
  // Si a quien se espera no tiene la mesa abierta, se le puede avisar; tras un día, la mesa puede seguir sin esa persona
  function ausente(p, S, quienes) {
    if (E.practica) return;
    quienes.map((k) => S.js[k]).filter((j) => !j.bot && j.id !== yo() && E.presentes.indexOf(j.id) < 0).slice(0, 2).forEach((j) => {
      const d = nodo("div", "bn-fuera");
      d.append(nodo("span", null, `${nombreId(j.id)} no tiene la mesa abierta.`), botonAvisar(j.id));
      p.append(d);
      if (M.puedeSacar(S, S.js.indexOf(j), Date.now())) p.append(boton(CL().enlace, `Seguir sin ${nombreId(j.id)}`, () => { if (confirm(`Hace más de un día que ${nombreId(j.id)} no juega. ¿Siguen sin esa persona? Lo suyo ${S.fase === "deuda" && S.cola[0].a >= 0 ? `pasa a ${nom(S.cola[0].a)}` : "se subasta"}.`)) hacer({ t: "sacar", j: S.js.indexOf(j) }); }, "sacar"));
    });
  }
  // Con push si esta mesa lo tiene (una por minuto); si no, por WhatsApp (o lo que el teléfono ofrezca)
  function botonAvisar(id) {
    const dos = deDos(E.mesa) ? deLosDos() : null, o = nombreId(id);
    if (!dos || !dos.avisar) return boton(`${CL().chico} bn-avisar`, "💬 Avisarle por WhatsApp", () => porMensaje(id), `avisar-${id}`);
    const hace = Date.now() - (E.avisado[id] || 0) < 60000;
    const b = boton(`${CL().chico} bn-avisar`, hace ? "Le avisamos 🔔 ✓" : "🔔 Avisarle", async () => {
      const e = E;
      b.disabled = true;
      let ok = false;
      try { ok = ctx.prueba ? true : await dos.avisar(E.mesa.id); } catch (er) { if (E === e) { toast("No se pudo avisar. Revisa tu conexión."); b.disabled = false; } return; }
      if (E !== e) return;
      toast(!ok ? "Ya le avisamos hace un ratito 😉" : ctx.prueba ? `(prueba) Le avisaríamos a ${o} 🔔` : `Le avisamos a ${o} 🔔`);
      E.avisado[id] = Date.now();
      if (E.pantalla === "mesa") pintarPanel(); else pintar();
    }, `avisar-${id}`);
    b.disabled = hace;
    return b;
  }
  async function porMensaje(id) {
    const r = rival(id), t = `${nombreId(id)}: ${E.mesa.estado === "espera" ? "¡Te invité a un Monopolio! Elige tu ficha" : "¡La mesa del Monopolio te espera!"} 🎲 Entra a jugar: ${(r && r.enlace) || ctx.enlace || location.origin}`;
    if (ctx.prueba) { toast(`(prueba) Le mandaríamos: «${t}»`); return; }
    if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener");
  }

  // ---------- jugar ----------
  async function hacer(jugada) {
    const e = E;
    if (!E || E.ocupado) return false;
    if (E.animando) { toast("Espera a que termine la jugada"); return false; }
    E.ocupado = true;
    const tira = jugada.t === "tirar";
    if (T) { if (T.viendoTodo && tira) T.verTodo(false); if (tira) { V.cartel.className = "mo-cartel"; T.mirar(E.V.js[E.V.turno].pos); T.agitar(); vibrar(20); } }
    if (E.pantalla === "mesa") pintarPanel();
    let r = null;
    try { r = await (E.practica || fuente).jugar(E.mesa.id, jugada, E.presentes); }
    catch (er) { r = { error: "No se pudo jugar. Revisa tu conexión." }; }
    if (E !== e) return false;
    E.ocupado = false;
    if (!r || r.error) {
      if (tira && T) { T.soltarDados(); T.guardarDados(); }
      toast((r && r.error) || "No se pudo jugar. Intenta de nuevo.");
      // (si dice que no, lo que vale es lo que tiene el servidor, aunque aquí parezca igual de nuevo)
      if (r && r.mesa) { if (r.mesa.version === E.mesa.version && r.mesa.partida.js && T) { E.mesa = r.mesa; saltarA(r.mesa); } else recibir(r.mesa); }
      if (E.pantalla === "mesa") pintarPanel(); else pintar();
      if (E.hoja) pintarHoja();
      return false;
    }
    recibir(r.mesa);
    if (E === e && E.pantalla === "mesa" && !E.animando) pintarPanel();
    return true;
  }

  // ---------- el título de una propiedad ----------
  function dibujoTitulo(c) {
    const t = TABLERO[c], d = nodo("div", `mo-titulo ${t.g ? `g-${t.g}` : "gris"}`), cab = nodo("header");
    if (!t.g) cab.append(html("span", "mo-ico", TB.ICONO[t.t === "tren" ? "tren" : c === 12 ? "luz" : "agua"]));
    cab.append(nodo("b", null, nombre(c)));
    const l = nodo("dl"), par = (a, b) => { l.append(nodo("dt", null, a), nodo("dd", null, b)); };
    if (t.g) {
      par("Renta", $(t.r[0])); par("Con el color completo", $(t.r[0] * 2));
      [1, 2, 3, 4].forEach((k) => par(k === 1 ? "Con 1 casa" : `Con ${k} casas`, $(t.r[k]))); par("Con hotel", $(t.r[5]));
      par("Cada casa cuesta", $(M.precioCasa(c)));
    } else if (t.t === "tren") [1, 2, 3, 4].forEach((k) => par(k === 1 ? "Con 1 ferrocarril" : `Con ${k} ferrocarriles`, $(M.RENTA_TREN[k])));
    else { par("Con un servicio", "4 × los dados"); par("Con los dos", "10 × los dados"); }
    par("Hipoteca", $(M.hipoteca(c)));
    d.append(cab, l);
    return d;
  }

  // ---------- las hojas que suben desde abajo ----------
  // que: titulos (de alguien), titulo (una casilla), trato, oferta, historia, mas, reglas
  function abrirHoja(que, x) {
    if (!E || !E.mesa) return;
    if (que === "trato") {
      const S = S_(), i = miI(), otros = M.vivos(S).filter((k) => k !== i);
      if (!E.trato || typeof x === "number" || !S.js[E.trato.para].vivo) E.trato = { para: typeof x === "number" ? x : otros[0], da: { m: 0, c: [], s: 0 }, pide: { m: 0, c: [], s: 0 }, contra: null };
    }
    E.hoja = { que, x: x == null && que === "titulos" ? miI() : x };
    V.hoja.hidden = V.velo.hidden = false; V.hoja.scrollTop = 0;
    V.hoja.classList.remove("sube"); void V.hoja.offsetWidth; V.hoja.classList.add("sube");
    pintarHoja();
    const f = V.hoja.querySelector(".mo-hoja-x"); if (f) f.focus({ preventScroll: true });
  }
  function cerrarHoja() { if (!E) return; E.hoja = null; V.hoja.hidden = V.velo.hidden = true; V.hoja.innerHTML = ""; if (E.pantalla === "mesa") pintarPanel(); }
  const HOJAS = {};
  function pintarHoja() {
    if (!E || !E.hoja) return;
    const h = V.hoja, y = h.lastChild ? h.lastChild.scrollTop : 0, a = document.activeElement, foco = a && h.contains(a) ? a.dataset.foco : null;
    h.innerHTML = "";
    const cab = nodo("header", "mo-hoja-cab"), t = nodo("h3", "jv-h"), x = boton("jv-boton mo-hoja-x", null, () => cerrarHoja()); x.innerHTML = I.x; x.setAttribute("aria-label", "Cerrar");
    cab.append(t, x);
    const c = nodo("div", "mo-hoja-in");
    h.append(cab, c);
    HOJAS[E.hoja.que](c, t);
    c.scrollTop = y;
    if (foco) { const n = h.querySelector(`[data-foco="${foco}"]`); if (n) n.focus({ preventScroll: true }); }
  }
  // Una propiedad en chiquito: su color, el nombre y cómo está
  function chipLote(S, c, fn, foco) {
    const l = S.lotes[c], b = boton(`mo-lote ${TABLERO[c].g ? `g-${TABLERO[c].g}` : "gris"}${l && l.h ? " hipo" : ""}`, null, fn, foco);
    b.append(nodo("i"), nodo("b", null, nombre(c)));
    b.append(nodo("small", null, l && l.h ? "Hipotecada" : l && l.n ? (l.n === 5 ? "Hotel" : `${l.n} ${l.n > 1 ? "casas" : "casa"}`) : l ? `Renta ${TABLERO[c].t === "servicio" ? `${M.cuantos(S, l.d, M.SERVICIOS) === 2 ? 10 : 4}×` : $(M.renta(S, c, 7))}` : $(TABLERO[c].p)));
    return b;
  }
  const porGrupo = (l) => { const g = []; l.forEach((c) => { const k = TABLERO[c].g || TABLERO[c].t; let x = g.find((y) => y.k === k); if (!x) g.push((x = { k, l: [] })); x.l.push(c); }); return g; };
  HOJAS.titulos = (c, t) => {
    const S = S_(), i = E.hoja.x, j = S.js[i], l = M.lotesDe(S, i), mio = soy(i);
    t.textContent = mio ? "Lo mío" : `Lo de ${nom(i)}`;
    const r = nodo("div", "mo-resumen");
    [["En efectivo", $(j.plata)], ["En total", $(M.patrimonio(S, i))]].concat(j.salvos.length ? [["Carta de la cárcel", j.salvos.length > 1 ? `×${j.salvos.length}` : "1"]] : []).forEach(([a, b]) => { const d = nodo("div"); d.append(nodo("small", null, a), nodo("b", null, b)); r.append(d); });
    c.append(r);
    if (!j.vivo) c.append(nodo("p", "bn-texto", "Quedó fuera de la partida."));
    else if (!l.length) c.append(nodo("p", "bn-texto", mio ? "Todavía no tienes propiedades. Cae en una que esté libre y cómprala." : "Todavía no tiene propiedades."));
    porGrupo(l).forEach((g) => {
      const d = nodo("section", "mo-grupo"), todos = M.grupoDe(g.l[0]).length;
      d.append(nodo("h4", null, `${M.GRUPOS[g.k] ? M.GRUPOS[g.k].nombre : g.k === "tren" ? "Ferrocarriles" : "Servicios"} · ${g.l.length} de ${todos}${g.l.length === todos ? " ✓" : ""}`));
      const f = nodo("div", "mo-lotes"); g.l.forEach((x) => f.append(chipLote(S, x, () => abrirHoja("titulo", x), `lote-${x}`))); d.append(f); c.append(d);
    });
    if (!mio && j.vivo && miI() >= 0 && S.js[miI()].vivo && S.fase !== "subasta") c.append(principal(`Proponerle un trato a ${nom(i)} 🤝`, () => { E.trato = null; abrirHoja("trato", i); }, "proponer"));
  };
  HOJAS.titulo = (c, t) => {
    const S = S_(), k = E.hoja.x, casilla = TABLERO[k], l = S.lotes[k], i = miI();
    t.textContent = nombre(k);
    if (!casilla.p) {
      const que = { salida: "Cada vez que pasas por aquí, o llegas, el banco te da $200.", carcel: "Si caes aquí andando, estás de visita: no pasa nada. Quien está preso sale con dobles, pagando $50 o con una carta; al tercer intento paga y avanza.", libre: "Un descanso: aquí no pasa nada.", policia: "Quien cae aquí se va directo a la cárcel, sin pasar por la Salida.", suerte: "Se saca una carta de Suerte.", arca: "Se saca una carta del Arca comunal.", impuesto: `Quien cae aquí le paga ${$(casilla.m)} al banco.` }[casilla.t];
      c.append(nodo("p", "bn-texto", que)); return;
    }
    c.append(dibujoTitulo(k));
    const est = nodo("p", "mo-dueno");
    if (!l) est.textContent = `Está libre: cuesta ${$(casilla.p)}`;
    else {
      est.append(html("span", "mo-pz", TB.pieza(S.js[l.d].ficha)), nodo("span", null, `${soy(l.d) ? "Es tuya" : `Es de ${nom(l.d)}`}${l.h ? ", hipotecada: no cobra renta" : casilla.t === "servicio" ? "" : `: cobra ${$(M.renta(S, k, 7))}`}`));
    }
    c.append(est);
    if (!l || l.d !== i || !S.js[i].vivo) {
      if (l && l.d !== i && i >= 0 && S.js[i].vivo && S.fase !== "subasta" && !M.conEdificios(S, k)) c.append(principal("Proponer un trato por ella 🤝", () => { E.trato = null; abrirHoja("trato", l.d); E.trato.pide.c = [k]; pintarHoja(); }, "proponer"));
      return;
    }
    const accion = (texto_, jugada, cls) => {
      const mal = libre() ? M.motivo(S, i, jugada) : "Espera a que termine la jugada", d = nodo("div", "mo-accion");
      const b = boton(cls || CL().secundario, texto_, async () => { cerrarHoja(); await hacer(jugada); }, `acc-${jugada.t}`); b.disabled = !!mal;
      d.append(b); if (mal) d.append(nodo("small", null, mal)); c.append(d);
    };
    if (casilla.g) {
      if (l.n < 5) accion(`${l.n === 4 ? "Construir el hotel" : "Construir una casa"} (−${$(M.precioCasa(k))})`, { t: "construir", c: k }, CL().principal);
      if (l.n < 5 && M.completo(S, k) && M.seDisputa(S, i, queIria(S, k))) c.append(nodo("small", "bn-nota", `Casi no quedan ${queIria(S, k) === "hotel" ? "hoteles" : "casas"} y alguien más podría querer: irá a subasta, y tu oferta parte en ${$(M.precioCasa(k))}.`));
      if (l.n) accion(`${l.n === 5 ? "Vender el hotel" : "Vender una casa"} (+${$(M.precioCasa(k) / 2)})`, { t: "vender", c: k });
      if (M.conEdificios(S, k)) accion("Vender todo lo construido en este color", { t: "demoler", g: casilla.g }, CL().enlace);
    }
    if (l.h) {
      accion(`Levantar la hipoteca (−${$(M.costoLevantar(S, k))})`, { t: "levantar", c: k }, CL().principal);
      if (S.pagado.indexOf(k) >= 0) c.append(nodo("small", "bn-nota", "Ya pagaste el 10 %: si la levantas antes de terminar tu turno, no se cobra otra vez."));
    }
    else if (!M.conEdificios(S, k)) accion(`Hipotecar (+${$(M.hipoteca(k))})`, { t: "hipotecar", c: k });
  };
  // Armar una oferta: qué doy y qué pido
  HOJAS.trato = (c, t) => {
    const S = S_(), i = miI(), x = E.trato, otros = M.vivos(S).filter((k) => k !== i);
    t.textContent = x.contra != null ? "Tu contraoferta" : "Proponer un trato";
    if (otros.length > 1 && x.contra == null) {
      const d = nodo("div", "mo-elige");
      otros.forEach((k) => { const b = boton(`mo-lote${k === x.para ? " on" : ""}`, null, () => { E.trato = { para: k, da: x.da, pide: { m: 0, c: [], s: 0 }, contra: null }; pintarHoja(); }, `para-${k}`); b.setAttribute("aria-pressed", String(k === x.para)); b.append(html("span", "mo-pz", TB.pieza(S.js[k].ficha)), nodo("b", null, nom(k))); d.append(b); });
      c.append(d);
    }
    const parte = (titulo, quien, l, foco) => {
      l.c = l.c.filter((v) => M.dueno(S, v) === quien); l.m = Math.min(l.m, S.js[quien].plata); l.s = Math.min(l.s, S.js[quien].salvos.length);
      const d = nodo("section", "mo-parte"); d.append(nodo("h4", null, titulo));
      const num = nodo("output", "mo-cifra", $(l.m)), pasos = nodo("div", "mo-pasos");
      const p = (v) => { const b = boton("mo-paso", v > 0 ? `+${v}` : `−${-v}`, () => { l.m = Math.max(0, Math.min(S.js[quien].plata, l.m + v)); num.textContent = $(l.m); resumir(); }, `${foco}${v}`); b.setAttribute("aria-label", `${v > 0 ? "Sumar" : "Quitar"} ${Math.abs(v)}`); return b; };
      pasos.append(p(-10), num, p(10), p(50), p(100)); d.append(pasos);
      const todas = M.lotesDe(S, quien), libres = todas.filter((v) => !M.conEdificios(S, v)), f = nodo("div", "mo-lotes");
      libres.forEach((v) => { const b = chipLote(S, v, () => { const k = l.c.indexOf(v); if (k >= 0) l.c.splice(k, 1); else l.c.push(v); b.classList.toggle("on", k < 0); b.setAttribute("aria-pressed", String(k < 0)); resumir(); }, `${foco}l${v}`); const on = l.c.indexOf(v) >= 0; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); f.append(b); });
      if (S.js[quien].salvos.length) { const b = boton(`mo-lote gris${l.s ? " on" : ""}`, null, () => { l.s = l.s ? 0 : 1; b.classList.toggle("on", !!l.s); b.setAttribute("aria-pressed", String(!!l.s)); resumir(); }, `${foco}s`); b.setAttribute("aria-pressed", String(!!l.s)); b.append(nodo("i"), nodo("b", null, "Carta de la cárcel")); f.append(b); }
      if (f.childNodes.length) d.append(f); else d.append(nodo("small", "bn-nota", quien === i ? "No tienes propiedades para dar" : `${nom(quien)} no tiene propiedades para dar`));
      if (todas.length > libres.length) d.append(nodo("small", "bn-nota", "Las calles de un color con casas no se cambian: primero hay que venderlas."));
      c.append(d);
    };
    const res = nodo("p", "mo-resumen-trato"), b = principal("Ofrecer el trato 🤝", async () => {
      const jug = { t: "ofrecer", para: x.para, da: x.da, pide: x.pide }; if (x.contra != null) jug.contra = x.contra;
      b.disabled = true;
      if (await hacer(jug)) { E.trato = null; cerrarHoja(); }
    }, "ofrecer");
    function resumir() {
      const nada = (l) => !l.m && !l.c.length && !l.s, falta = nada(x.da) || nada(x.pide);
      res.textContent = falta ? "Pon algo de cada lado para poder ofrecerlo." : `Das ${ladoTexto(x.da)} y recibes ${ladoTexto(x.pide)}.`;
      const mal = falta ? "x" : M.problemaTrato(S, { de: i, para: x.para, da: x.da, pide: x.pide });
      if (!falta && mal) res.textContent = mal;
      b.disabled = !!mal || !libre();
    }
    parte("Tú das", i, x.da, "da"); parte(`Pides a ${nom(x.para)}`, x.para, x.pide, "pide");
    const pie = nodo("div", "mo-pie"); pie.append(res, b); c.append(pie);
    const mia = S.tratos.find((o) => o.de === i && o.para === x.para);
    if (mia) c.append(boton(CL().enlace, `Retirar mi oferta anterior (${ladoTexto(mia.da)} por ${ladoTexto(mia.pide)})`, () => hacer({ t: "rechazar", id: mia.id }).then(() => { if (E && E.hoja) pintarHoja(); }), "retirar"));
    resumir();
  };
  HOJAS.oferta = (c, t) => {
    const S = S_(), o = S.tratos.find((x) => x.id === E.hoja.x);
    if (!o) { t.textContent = "Un trato"; c.append(nodo("p", "bn-texto", "Esta oferta ya no está: la retiraron o cambió algo de lo que incluía.")); return; }
    t.textContent = `${nom(o.de)} te ofrece`;
    const lado = (titulo, l, cls) => { const d = nodo("section", `mo-recibe ${cls}`); d.append(nodo("h4", null, titulo), fichasTrato(l)); c.append(d); };
    lado("Recibes", o.da, "mas"); lado("Das", o.pide, "menos");
    // lo que cambia: colores que se completan
    const despues = JSON.parse(JSON.stringify(S)), avisos = [];
    o.da.c.forEach((x) => { despues.lotes[x].d = o.para; }); o.pide.c.forEach((x) => { despues.lotes[x].d = o.de; });
    const completa = (l, k) => l.filter((x, n, a) => TABLERO[x].g && a.findIndex((y) => TABLERO[y].g === TABLERO[x].g) === n && M.completo(despues, x) && !(M.completo(S, x) && M.dueno(S, x) === k)).map((x) => M.GRUPOS[TABLERO[x].g].nombre.toLowerCase());
    const mios = completa(o.da.c, o.para), suyos = completa(o.pide.c, o.de);
    if (mios.length) avisos.push(`Completarías el ${listaNombres(mios)} 🎉`);
    if (suyos.length) avisos.push(`Ojo: ${nom(o.de)} completaría el ${listaNombres(suyos)}`);
    const hipo = o.da.c.filter((x) => S.lotes[x].h); if (hipo.length) avisos.push(`Pagas el 10 % por ${listaNombres(hipo.map(nombre))}, porque está hipotecada`);
    avisos.forEach((a) => c.append(nodo("p", "bn-nota", a)));
    const mal = M.problemaTrato(S, o), b = principal("Aceptar el trato 🤝", async () => { b.disabled = true; cerrarHoja(); await hacer({ t: "aceptar", id: o.id }); }, "aceptar");
    b.disabled = !!mal || !libre(); if (mal) c.append(nodo("p", "bn-nota", mal));
    c.append(b, fila(boton(CL().secundario, "Contraoferta", () => { E.trato = { para: o.de, da: JSON.parse(JSON.stringify(o.pide)), pide: JSON.parse(JSON.stringify(o.da)), contra: o.id }; abrirHoja("trato"); }, "contra"),
      boton(CL().secundario, "No, gracias", async () => { cerrarHoja(); await hacer({ t: "rechazar", id: o.id }); }, "rechazar")));
  };
  HOJAS.historia = (c, t) => {
    t.textContent = "Lo que ha pasado";
    c.append(listaCosas(S_().log.slice(0, S_().log.length - E.cola.length)));
  };
  function listaCosas(log) {
    const l = nodo("ol", "mo-historia"), S = S_();
    log.filter((e) => e.t !== "mueve" && e.t !== "fuera" && e.t !== "puja").slice().reverse().slice(0, 70).forEach((e) => {
      const i = e.j != null ? e.j : e.t === "plata" ? (e.de >= 0 ? e.de : e.a) : e.de, li = nodo("li", e.t === "turno" ? "turno" : null);
      if (i != null && i >= 0) li.append(html("span", "mo-pz", TB.pieza(S.js[i].ficha)));
      li.append(nodo("span", null, texto(e))); l.append(li);
    });
    return l;
  }
  HOJAS.mas = (c, t) => {
    const S = S_(), i = miI(), vivo = i >= 0 && S.js[i].vivo;
    t.textContent = `Ronda ${S.ronda}${S.largo ? ` de ${S.largo}` : ""}`;
    const tabla = nodo("ol", "mo-tabla");
    M.vivos(S).map((k) => [k, M.patrimonio(S, k)]).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => { const li = nodo("li"); li.append(html("span", "mo-pz", TB.pieza(S.js[k].ficha)), nodo("span", null, nom(k)), nodo("b", null, $(v))); tabla.append(li); });
    c.append(nodo("h4", "mo-h4", "Cuánto tiene cada uno, con sus propiedades"), tabla, nodo("p", "bn-nota", `En el banco quedan ${S.casas} casas y ${S.hoteles} hoteles.`));
    if (E.mesa.apuesta) c.append(nodo("p", "bn-apuesta-ver", `Se juegan: «${E.mesa.apuesta}»`));
    c.append(boton(CL().secundario, "Cómo se juega", () => abrirHoja("reglas"), "reglas"));
    if (ctx.avisos && !E.practica) { if (puedeAvisar === "pedir") c.append(boton(CL().secundario, "🔔 Avísame cuando me toque", (e) => pedirAvisos(e.currentTarget), "avisos")); else c.append(nodo("p", "bn-nota", TEXTO_AVISOS[puedeAvisar])); }
    const rapido = leer("monopolio-rapido") === "1";
    const v = boton(CL().secundario, rapido ? "Animaciones: rápidas" : "Animaciones: normales", () => { anotar("monopolio-rapido", rapido ? "0" : "1"); pintarHoja(); }, "rapido"); c.append(v);
    if (vivo) {
      const personas = M.vivos(S).filter((k) => !S.js[k].bot), voto = S.votos.indexOf(i) >= 0;
      const b = boton(CL().secundario, voto ? "Mejor sigamos jugando" : "Terminar ya y contar quién gana", async () => { if (voto || personas.length > 1 || confirm("¿Terminar la partida y contar quién tiene más?")) { cerrarHoja(); await hacer({ t: "cerrar", si: !voto }); } }, "votar");
      b.disabled = !libre(); c.append(b);
      if (personas.length > 1) c.append(nodo("p", "bn-nota", S.votos.length ? `De acuerdo en terminar: ${listaNombres(S.votos.map(nom))}. Falta el resto.` : "Se termina cuando todos están de acuerdo."));
    }
  };
  const REGLAS = [
    ["El objetivo", ["Comprar propiedades, cobrar rentas y ser la última persona en pie. Cada uno parte con $1500. En la partida por rondas gana quien tenga más: su plata, sus propiedades y lo que costaron sus casas."]],
    ["Tu turno", ["Tiras los dos dados y avanzas. Con dobles tiras otra vez; con tres dobles seguidos, a la cárcel.", "Al pasar por la Salida cobras $200.", "Cuando termines, pasas los dados."]],
    ["Comprar o subastar", ["Si caes en una propiedad libre, la compras a su precio o la mandas a subasta. En la subasta puede ofrecer cualquiera, también tú; se la lleva la oferta más alta.", "Si es de alguien, le pagas la renta que dice su título. Hipotecada no cobra."]],
    ["Casas y hoteles", ["Con todas las calles de un color, la renta se duplica y puedes construir.", "Se construye parejo: no puede haber dos casas de diferencia. Después de cuatro casas viene el hotel.", "El banco tiene 32 casas y 12 hoteles. Si quedan menos que las personas que podrían querer una, se subasta entre ellas. Si se acaban, hay que esperar a que alguien venda.", "Al vender una casa te devuelven la mitad."]],
    ["Ferrocarriles y servicios", ["Los ferrocarriles cobran $25, $50, $100 o $200, según cuántos tenga su dueño.", "La luz y el agua cobran 4 veces lo que salió en los dados, o 10 veces si alguien tiene las dos."]],
    ["Hipotecas", ["Hipotecar te da la mitad del precio. Para levantarla pagas eso más un 10 %.", "Quien recibe una hipotecada paga ese 10 % al tiro. Si la levanta antes de terminar su turno, no lo paga otra vez."]],
    ["La cárcel", ["Sales con dobles, pagando $50 o con la carta. Al tercer intento sin dobles, pagas y avanzas.", "Desde ahí sigues cobrando, construyendo y negociando."]],
    ["Los tratos", ["En cualquier momento, salvo en una subasta, puedes proponer cambios de plata, propiedades y cartas de la cárcel.", "Las calles de un color con casas no se cambian: primero se venden las casas."]],
    ["Si no te alcanza", ["Vendes casas, hipotecas o haces un trato. Si ni así, quedas en bancarrota: todo pasa a quien le debías, o se subasta si era al banco."]],
  ];
  function dibujarReglas(c) { REGLAS.forEach(([h, l]) => { const s = nodo("section", "mo-regla"); s.append(nodo("h4", null, h)); l.forEach((x) => s.append(nodo("p", null, x))); c.append(s); }); }
  HOJAS.reglas = (c, t) => { t.textContent = "Cómo se juega"; dibujarReglas(c); };

  // Al volver a una partida: qué pasó mientras no se miraba
  function mientrasNoEstabas() {
    const d = nodo("div", "mo-mientras"), l = E.resumen;
    E.resumen = null;
    d.append(nodo("b", null, "Mientras no estabas"), listaCosas(l.filter((e) => ["dados", "turno", "libre", "sigue"].indexOf(e.t) < 0).slice(-14)), nodo("em", null, "Toca para seguir"));
    encima(d, 60000, true);
  }

  // ---------- las pantallas de antes y después ----------
  const PINTAR = {};
  function pintar() {
    if (!abierta() || E.pantalla === "mesa") return;
    const a = document.activeElement, foco = a && V.cuerpo.contains(a) ? a.dataset.foco : null, y = V.cuerpo.scrollTop, otra = V.raiz.dataset.fase !== E.pantalla;
    V.raiz.dataset.fase = E.pantalla;
    V.mesa.hidden = true; V.cuerpo.hidden = false; V.cuerpo.innerHTML = "";
    if (E.pantalla !== "espera" && E.pantalla !== "fin") V.titulo.textContent = "Monopolio";
    PINTAR[E.pantalla](V.cuerpo);
    V.cuerpo.scrollTop = otra ? 0 : y;
    if (ctx.renderAvatares) ctx.renderAvatares();
    if (foco) { const n = V.cuerpo.querySelector(`[data-foco="${foco}"]`); if (n) n.focus({ preventScroll: true }); }
  }
  PINTAR.salon = (c) => {
    c.append(nodo("h3", "jv-h", R.mesas.length ? "Tus mesas" : "Monopolio"));
    const l = nodo("div", "bn-personas");
    R.mesas.forEach((m) => {
      const e = estadoMesa(m), b = boton(`bn-persona mo-fila${e.nivel === 3 ? " toca" : ""}`, null, () => entrar(m), `mesa-${m.id}`), t = nodo("span", "bn-persona-txt");
      const fichas = (m.partida.js || m.partida.sillas.filter((s) => s.ficha)).slice(0, 4), f = nodo("span", "mo-fichas"); fichas.forEach((j) => f.append(html("span", "mo-pz", TB.pieza(j.ficha))));
      t.append(nodo("b", null, mayus(nombresMesa(m))), nodo("small", null, m.estado === "espera" ? e.t2 : `Ronda ${m.partida.ronda}`)); b.append(f, t, nodo("span", `bn-chip-estado n${e.nivel}`, e.corto));
      const d = nodo("div", "bn-con-salir"); d.append(b, botonSalir(m)); l.append(d);
    });
    c.append(l, principal("Otra partida 🎲", () => { E.pantalla = "nueva"; pintar(); }, "nueva"));
    if (R.mesas.length) c.append(nodo("p", "bn-nota", "Puedes tener varias mesas a la vez, con distintas personas."));
    c.append(boton(CL().secundario, "Practicar contra la compu 🤖", () => abrirPractica(), "practicar"));
    const m = marcador(null); if (m) c.append(nodo("p", "bn-nota", m));
  };
  // Lo que se elige al armar una partida (se recuerda la última ficha)
  const form = (practica) => E.form || (E.form = { con: [], compus: practica ? 2 : 0, ficha: leer("monopolio-ficha") || "tortuga", largo: 0, apuesta: "" });
  function elegirFicha(c, F, ocupadas) {
    const caja = nodo("div", "mo-elegir-ficha"); caja.setAttribute("role", "group"); caja.setAttribute("aria-label", "Tu ficha");
    if (ocupadas.indexOf(F.ficha) >= 0) F.ficha = M.FICHAS.find((f) => ocupadas.indexOf(f.id) < 0).id;
    M.FICHAS.forEach((f) => {
      const b = boton(`mo-ficha-op${F.ficha === f.id ? " on" : ""}`, null, () => { F.ficha = f.id; anotar("monopolio-ficha", f.id); Array.from(caja.children).forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); }); SON.paso(3); }, `ficha-${f.id}`);
      b.innerHTML = TB.pieza(f.id); b.style.setProperty("--c", f.color); b.setAttribute("aria-label", mayus(f.nombre)); b.setAttribute("aria-pressed", String(F.ficha === f.id)); b.disabled = ocupadas.indexOf(f.id) >= 0;
      caja.append(b);
    });
    c.append(caja);
  }
  function opciones(c, F, min) {
    const d = nodo("div", "mo-opcion"), n = nodo("output", "mo-cifra", String(F.compus)), max = Math.min(M.COMPUS.length, M.MAX - 1 - F.con.length);
    F.compus = Math.max(min, Math.min(max, F.compus)); n.textContent = String(F.compus);
    const paso = (x) => { const b = boton("mo-paso", x > 0 ? "+" : "−", () => { F.compus = Math.max(min, Math.min(max, F.compus + x)); n.textContent = String(F.compus); }, `compus${x}`); b.setAttribute("aria-label", x > 0 ? "Una compu más" : "Una compu menos"); return b; };
    const p = nodo("div", "mo-pasos"); p.append(paso(-1), n, paso(1)); d.append(nodo("span", null, min ? "Compus en la mesa" : "Sumar compus a la mesa"), p); c.append(d);
    const l = nodo("div", "mo-largos"); l.setAttribute("role", "group"); l.setAttribute("aria-label", "Cuánto dura");
    LARGOS.forEach(([v, a, b]) => { const x = boton(`mo-largo${F.largo === v ? " on" : ""}`, null, () => { F.largo = v; Array.from(l.children).forEach((y) => { y.classList.toggle("on", y === x); y.setAttribute("aria-pressed", String(y === x)); }); }, `largo-${v}`); x.setAttribute("aria-pressed", String(F.largo === v)); x.append(nodo("b", null, a), nodo("small", null, b)); l.append(x); });
    c.append(l);
  }
  PINTAR.nueva = (c) => {
    const F = form(false), propias = rivales().filter((r) => r.grupo !== "otros"), otros = rivales().filter((r) => r.grupo === "otros");
    if (!F.con.length && rivales().length === 1) F.con = [rivales()[0].id];
    c.append(nodo("h3", "jv-h", E.revancha ? "La revancha" : "¿Quiénes juegan?"));
    const grupo = (l) => {
      const d = nodo("div", "bn-personas");
      l.forEach((r) => {
        const on = F.con.indexOf(r.id) >= 0, b = boton(`bn-persona mo-elegible${on ? " on" : ""}`, null, () => {
          F.con = on ? F.con.filter((x) => x !== r.id) : F.con.concat(r.id).slice(-(M.MAX - 1));
          pintar();
        }, `con-${r.id}`), t = nodo("span", "bn-persona-txt");
        b.setAttribute("aria-pressed", String(on));
        t.append(nodo("b", null, r.nombre), nodo("small", null, r.adaptador ? (otros.length ? "Los dos solos, o también con la familia" : "Una mesa para los dos") : ctx.app === "recreo" ? "Toca para invitar" : "Del Recreo")); b.append(avatarDe(r), t, nodo("span", "mo-visto", on ? "✓" : "")); d.append(b);
      });
      c.append(d);
    };
    if (propias.length) grupo(propias);
    if (otros.length) { c.append(nodo("p", "bn-grupo", "Otros · del Recreo")); grupo(otros); }
    const todos = rivales().map((r) => r.id), estan = todos.every((id) => F.con.indexOf(id) >= 0);
    if (todos.length > 1 && todos.length < M.MAX) c.append(boton(CL().secundario, estan ? "Elegir de nuevo" : `Todos a la mesa: los ${todos.length + 1}`, () => { F.con = estan ? [] : todos; pintar(); }, "todos"));
    if (otros.length && propio() && F.con.length > 1 && F.con.indexOf(propio().id) >= 0) c.append(nodo("p", "bn-nota", "Con la familia, los avisos van por WhatsApp."));
    c.append(nodo("h4", "mo-h4", "Tu ficha")); elegirFicha(c, F, []);
    opciones(c, F, 0);
    const caja = nodo("div", "bn-caja"), lab = nodo("label", null, "¿Qué se apuestan? (si quieren)"), t = nodo("textarea", "papel bn-apuesta"), ideas = nodo("div", "bn-ideas");
    lab.htmlFor = "mo-apuesta"; t.id = "mo-apuesta"; t.maxLength = 120; t.rows = 2; t.placeholder = "Quien pierde…"; t.value = F.apuesta; t.dataset.foco = "apuesta";
    t.addEventListener("input", () => { F.apuesta = t.value; });
    const con = F.con.map(rival).filter(Boolean);
    ((con.length === 1 && con[0].ideas) || IDEAS).slice(0, 5).forEach((i, k) => ideas.append(boton("bn-idea", i, () => { t.value = F.apuesta = i; t.focus(); }, `idea-${k}`)));
    caja.append(lab, t, ideas);
    const b = principal(con.length ? `Invitar a ${listaNombres(con.map((r) => r.nombre))} 🎲` : "Elige con quién jugar", () => invitar(b, F), "invitar"); b.disabled = !con.length;
    c.append(caja, b, boton(CL().secundario, "Practicar contra la compu 🤖", () => abrirPractica(), "practicar"));
    const reglas = nodo("details", "mo-detalle"); reglas.append(nodo("summary", null, "Cómo se juega")); dibujarReglas(reglas); c.append(reglas);
    if (R.mesas.length) c.append(boton(CL().enlace, "← Ver mis mesas", () => { E.pantalla = "salon"; pintar(); }, "salon"));
  };
  async function invitar(b, F) {
    const e = E, solos = () => { const x = F.con.length === 1 ? rival(F.con[0]) : null; return !!(x && x.adaptador); }; // la mesa de los dos
    b.disabled = true;
    let r = null;
    try { r = await fuente.crear({ invitados: F.con, compus: F.compus, ficha: F.ficha, largo: F.largo, apuesta: F.apuesta.trim(), dos: solos() }); }
    catch (er) { r = { error: "No se pudo invitar. Revisa tu conexión." }; }
    if (E !== e) return;
    if (!r || r.error) { toast((r && r.error) || "No se pudo invitar."); b.disabled = false; return; }
    if (r.ya) toast("Ya tenían una mesa abierta: ¡sigan en ella!");
    else toast(ctx.prueba ? "(prueba) Invitación enviada" : solos() ? `Le avisamos a ${rival(F.con[0]).nombre} 🎲` : "¡La mesa está lista! 🎲 Avísales para que entren");
    if (!R.mesas.some((m) => m.id === r.mesa.id)) R.mesas = [r.mesa].concat(R.mesas);
    cambio(); entrar(r.mesa);
  }
  PINTAR.espera = (c) => {
    const m = E.mesa, P = m.partida, mia = miSilla(m), creo = m.creado_por === yo();
    if (!mia) { E.pantalla = "cancelada"; PINTAR.cancelada(c); return; }
    c.append(nodo("h3", "jv-h", mia.ficha ? "La mesa está puesta" : `${nombreId(m.creado_por)} te invitó 🎲`));
    if (m.apuesta) c.append(nodo("p", "bn-apuesta-ver", `Se juegan: «${m.apuesta}»`));
    const l = nodo("div", "mo-sillas");
    P.sillas.forEach((s) => { const d = nodo("div", `mo-silla${s.ficha ? " lista" : ""}`), pz = html("span", "mo-pz", s.ficha ? TB.pieza(s.ficha) : ""); if (s.ficha) d.style.setProperty("--c", M.ficha(s.ficha).color); d.append(pz, nodo("b", null, s.id === yo() ? "Tú" : nombreId(s.id)), nodo("small", null, s.ficha ? "Aquí" : s.id === yo() ? "Elige tu ficha" : E.presentes.indexOf(s.id) >= 0 ? "Eligiendo…" : "Por llegar")); l.append(d); });
    for (let k = 0; k < P.compus; k++) { const d = nodo("div", "mo-silla lista"); d.append(nodo("span", "mo-pz", "🤖"), nodo("b", null, M.COMPUS[k]), nodo("small", null, "Compu")); l.append(d); }
    c.append(l);
    const largo = LARGOS.find((x) => x[0] === P.largo) || LARGOS[0];
    c.append(nodo("p", "bn-nota", `${largo[1]}, ${largo[2].toLowerCase()}.`));
    if (!mia.ficha) {
      const F = form(false);
      c.append(nodo("h4", "mo-h4", "Elige tu ficha")); elegirFicha(c, F, P.sillas.filter((s) => s.ficha).map((s) => s.ficha));
      const b = principal("Sentarme a jugar 🎲", () => { b.disabled = true; hacer({ t: "sentarse", ficha: F.ficha }); }, "sentarse");
      c.append(b, boton(CL().enlace, "Ahora no puedo", () => abrirSalir(m, "cancelar"), "novoy"));
      return;
    }
    const faltan = P.sillas.filter((s) => !s.ficha);
    ofrecerAvisos(c);
    faltan.forEach((s) => { const d = nodo("div", "bn-fuera"); d.append(nodo("span", null, `Falta ${nombreId(s.id)}.`), botonAvisar(s.id)); c.append(d); });
    if (creo && P.sillas.length - faltan.length + P.compus >= 2 && faltan.length) c.append(boton(CL().secundario, `Empezar sin ${listaNombres(faltan.map((s) => nombreId(s.id)))}`, () => hacer({ t: "empezar" }), "empezar"));
    c.append(nodo("p", "bn-nota", deDos(m) ? "Empieza solo cuando estén los dos. Puedes salir: te avisamos." : puedeAvisar === "si" ? "Empieza solo cuando estén todos. Puedes salir: te avisamos cuando te toque 🔔" : "Empieza solo cuando estén todos. Puedes salir y volver cuando quieras."));
    c.append(boton(CL().enlace, creo ? "Cancelar la invitación" : "Salir de la mesa", () => abrirSalir(m, "cancelar"), "cancelar"));
  };
  PINTAR.cancelada = (c) => {
    const P = E.mesa && E.mesa.partida, quien = P && P.cancelo;
    c.append(nodo("h3", "jv-h", P && P.js ? "La partida quedó cancelada" : "La mesa quedó cancelada"));
    if (quien) c.append(nodo("p", "bn-texto", `${quien === yo() ? "La cancelaste" : `La canceló ${nombreId(quien)}`}${P.js ? ": no ganó nadie y no cuenta." : "."}`));
    c.append(principal("Otra partida 🎲", () => irASalon(null, "nueva"), "nueva"), boton(CL().enlace, "Volver a los juegos", () => salir(), "salir"));
  };
  function irASalon(quitar, pantalla) {
    if (quitar) R.mesas = R.mesas.filter((m) => m.id !== quitar);
    soltarMesa(); E = nuevoEstado(pantalla || (R.mesas.length ? "salon" : "nueva")); pintar(); cambio();
  }

  // ---------- salir de una mesa ----------
  // «Salir» está en el menú de la mesa y al lado de cada una en «Tus mesas»: se puede dejar guardada, jugar otra sin
  // perderla, retirarse (los demás siguen) o cancelarla para todos (vivo-salir.js muestra la hoja). Quién puede
  // cancelarla lo dice el motor: si son más de dos personas, solo quien la armó.
  const CLAVE_QUITADAS = () => `monopolio-quitadas-${yo()}`; // las que ya no quiero ver (quedé fuera y los demás siguen)
  const quitadas = () => { try { return JSON.parse(leer(CLAVE_QUITADAS()) || "[]"); } catch (e) { return []; } };
  const quitada = (m) => !!m.partida && !!m.partida.js && quitadas().indexOf(m.id) >= 0;
  function botonSalir(m) {
    const b = boton("bn-salir", null, () => abrirSalir(m), `salir-${m.id}`);
    b.innerHTML = window.VivoSalir.PUERTA; b.setAttribute("aria-label", `Salir de la mesa con ${nombresMesa(m)}`);
    return b;
  }
  function abrirSalir(m, directo) {
    if (!E || !m) return;
    if (E.mesa && E.mesa.id === m.id) m = E.mesa; // (la más nueva)
    const aqui = !!E.mesa && E.mesa.id === m.id, S = m.partida, op = [];
    if (E.hoja) cerrarHoja();
    op.push(aqui ? { id: "seguir", t: "Seguir después", d: E.practica ? "La práctica queda guardada en este teléfono." : "La mesa queda guardada, tal como está.", fn: () => salir() }
      : { id: "seguir", t: m.estado === "espera" ? "Entrar a la mesa" : "Entrar a jugar", d: estadoMesa(m).t1, fn: () => entrar(m) });
    if (aqui && !E.practica && directo == null) op.push({ id: "otra", t: "Mis mesas y otra partida", d: "Esta queda guardada: puedes tener varias a la vez.", fn: () => irASalon(null, "salon") });
    let nota = "";
    if (E.practica) {
      op.push({ id: "cancelar", t: "Terminar la práctica", d: "Se borra y puedes empezar otra.", fn: () => { const f = E.practica; f.olvidar(); borrar(vistoDe(m.id)); abrirPractica(); return true; },
        seguro: { t: "¿Terminar la práctica?", d: "Esta partida contra la compu se borra.", si: "Sí, terminarla" } });
    } else if (m.estado === "espera") {
      const creo = m.creado_por === yo(), mia = miSilla(m), sienta = mia && mia.ficha;
      op.push({ id: "cancelar", t: creo ? "Cancelar la invitación" : sienta ? "Salir de la mesa" : "Ahora no puedo", d: creo ? "La mesa se cierra para todos." : "Los demás pueden jugar sin ti.", fn: () => dejar(m, "novoy"),
        seguro: creo ? { t: "¿Cancelar la invitación?", d: "La mesa se cierra para todos. Después puedes armar otra.", si: "Sí, cancelarla" }
          : { t: sienta ? "¿Salir de la mesa?" : "¿Hoy no juegas?", d: S.sillas.length - 1 + S.compus < 2 ? "Como no queda nadie más, la mesa se cierra." : "Dejas tu puesto y los demás pueden jugar sin ti.", si: sienta ? "Sí, salir" : "Sí, otro día" } });
    } else {
      const i = S.js.findIndex((j) => j.id === yo()), quedan = M.vivos(S).filter((k) => k !== i), compus = quedan.every((k) => S.js[k].bot);
      const nombreJ = (k) => (S.js[k].bot ? S.js[k].nombre : nombreId(S.js[k].id));
      if (i < 0 || !S.js[i].vivo) {
        op.push({ id: "quitar", t: "Quitarla de mis mesas", d: "Ya quedaste fuera: los demás siguen y tú no la ves más.", fn: () => { anotar(CLAVE_QUITADAS(), JSON.stringify([m.id].concat(quitadas()).slice(0, 40))); irASalon(m.id); return true; },
          seguro: { t: "¿Quitarla de tus mesas?", d: "Los demás siguen jugando. No vas a poder volver a mirarla.", si: "Sí, quitarla" } });
      } else {
        const pasa = S.fase === "deuda" && S.cola[0].de === i && S.cola[0].a >= 0 ? `Todo lo tuyo pasa a ${nombreJ(S.cola[0].a)}.` : "Tus propiedades se subastan.";
        op.push({ id: "rendirse", t: "Retirarme", d: quedan.length === 1 ? `Gana ${nombreJ(quedan[0])}.` : compus ? "Se termina la partida." : "Los demás siguen sin ti.", fn: () => dejar(m, "rendirse"),
          seguro: { t: "¿Te retiras?", d: quedan.length === 1 ? `${mayus(nombreJ(quedan[0]))} gana la partida y cuenta en el marcador.` : compus ? "Solo queda la compu: la partida se termina y gana quien tenga más." : `Quedas fuera y los demás siguen. ${pasa}`, si: "Sí, me retiro" } });
        if (M.puedeCancelar(S, yo(), m.creado_por)) {
          op.push({ id: "cancelar", t: "Cancelar la partida", d: "Se acaba para todos y no gana nadie.", fn: () => dejar(m, "cancelar"),
            seguro: { t: "¿Cancelar la partida?", d: `No gana nadie y no cuenta en el marcador. ${otrosDe(m).length > 1 ? "A los demás les" : `A ${nombreId(otrosDe(m)[0])} le`} va a salir que la cancelaste.`, si: "Sí, cancelarla" } });
        } else nota = `Cancelarla para todos solo puede hacerlo ${nombreId(m.creado_por)}, que armó la mesa.`;
      }
    }
    window.VivoSalir({ raiz: V.raiz, clases: CL(), titulo: E.practica ? "Tu práctica" : `Tu mesa con ${nombresMesa(m)}`, opciones: op, nota, directo, volver: aqui ? "Volver a la mesa" : "Volver" });
  }
  // t: "rendirse", "cancelar" o "novoy" (la jugada). false: no se pudo, la hoja se queda
  async function dejar(m, t) {
    const e = E, aqui = !!E.mesa && E.mesa.id === m.id;
    if (aqui) {
      // si algo se está moviendo, se apura y se espera
      for (let k = 0; k < 120 && E === e && (E.animando || E.ocupado); k++) { E.apurado = true; if (T) T.rapidez = 4; await new Promise((ok) => setTimeout(ok, 100)); }
      if (E !== e) return true;
      if (!(await hacer({ t }))) return E !== e || (E.mesa.estado !== "espera" && E.mesa.estado !== "jugando");
      if (E !== e) return true;
    } else {
      let r = null;
      try { r = await fuente.jugar(m.id, { t }); } catch (er) { r = { error: "No se pudo. Revisa tu conexión." }; }
      if (!r || r.error) toast((r && r.error) || "No se pudo. Intenta de nuevo.");
      if (r && r.mesa) alLlegar("mesa", r.mesa);
      if (!r || r.error) return !!(r && r.mesa && r.mesa.estado !== "espera" && r.mesa.estado !== "jugando");
      if (E !== e) return true;
    }
    if (t === "rendirse") return true; // (en la mesa se ve cómo sigue)
    toast(t === "cancelar" ? "Partida cancelada: no ganó nadie" : m.creado_por === yo() ? "Listo, la invitación quedó cancelada" : "Listo, dejaste tu puesto");
    irASalon(m.id);
    return true;
  }

  // ---------- la práctica ----------
  function abrirPractica() {
    const f = fuentePractica(), hay = f.hay();
    soltarMesa();
    if (hay) { entrar(hay, f); return; }
    E = nuevoEstado("practica"); pintar(); enfocar();
  }
  PINTAR.practica = (c) => {
    const F = form(true);
    c.append(nodo("h3", "jv-h", "Práctica contra la compu 🤖"), nodo("p", "bn-texto", "Con todas las reglas. Se guarda en este teléfono: puedes salir y seguir después."));
    c.append(nodo("h4", "mo-h4", "Tu ficha")); elegirFicha(c, F, []); opciones(c, F, 1);
    const b = principal("Empezar 🎲", async () => {
      b.disabled = true;
      const f = fuentePractica(), r = await f.crear({ compus: F.compus, ficha: F.ficha, largo: F.largo });
      if (r.error) { toast(r.error); b.disabled = false; return; }
      const m = r.mesa; soltarMesa();
      E = Object.assign(nuevoEstado("mesa"), { mesa: Object.assign({}, m, { version: 0, estado: "espera" }), practica: f });
      V.titulo.textContent = "Monopolio · práctica";
      recibir(m);
    }, "empezar");
    c.append(b);
    if (rivales().length && !R.falta) c.append(boton(CL().secundario, "Jugar con alguien de verdad", () => irASalon(null), "de-verdad"));
    const reglas = nodo("details", "mo-detalle"); reglas.append(nodo("summary", null, "Cómo se juega")); dibujarReglas(reglas); c.append(reglas);
  };

  // ---------- el final ----------
  function mostrarFin() {
    const S = S_(), gane = S.js[S.ganador].id === yo();
    if (E.practica) E.practica.olvidar();
    borrar(vistoDe(E.mesa.id));
    if (E.sala) E.sala.ver(false);
    if (T) { T.apagar(); T = null; }
    window.VivoSalir.cerrar();
    E.hoja = null; V.hoja.hidden = V.velo.hidden = true; E.pantalla = "fin";
    if (gane) { SON.gana(); vibrar([60, 40, 60, 40, 220]); if (ctx.lluvia) setTimeout(() => ctx.lluvia("🏆", 18), 500); } else SON.pierde();
    decir(gane ? "¡Ganaste la partida!" : `Ganó ${nom(S.ganador)}`);
    pintar(); enfocar();
    // fuegos artificiales sobre la ciudad que quedó, con el color de quien ganó
    const e = E, color = M.ficha(S.js[S.ganador].ficha).color;
    [900, 2100, 3500].concat(gane ? [4900, 6300] : []).forEach((t, i) => setTimeout(() => {
      const f = E === e && V.cuerpo.querySelector(".mo-foto");
      if (f) { if (i < 3) SON.cohete(); chispas({ x: f.clientWidth * [0.3, 0.68, 0.5, 0.22, 0.8][i], y: f.clientHeight * 0.34 }, 3, [color, "#ffc54d", "#fff", "#ff7b62", "#7ce0c3"], f); }
    }, t));
    if (!E.practica) refrescar();
  }
  // Lo que dejó la partida: quién fue el mejor (o el peor) en cada cosa. Con más de dos empatados, no sale.
  function premios(S) {
    const e = S.est, l = [];
    if (!e) return l;
    const de = (v, titulo, cuanto) => {
      const m = Math.max.apply(null, v), k = v.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
      if (m > 0 && k.length < 3) l.push({ k, titulo, cuanto: cuanto(m) });
    };
    const veces = (m) => (m === 1 ? "1 vez" : `${m} veces`);
    de(e.r, "Quien más rentas cobró", $);
    const c = Object.keys(e.c).map(Number).sort((a, b) => e.c[b] - e.c[a])[0];
    if (c != null) l.push({ c, titulo: "La casilla más cara para todos", cuanto: $(e.c[c]) });
    de(e.k, "Quien más conoció la cárcel", veces);
    de(e.d, "Quien más dobles sacó", veces);
    de(e.t, "Quien mejor negoció", (m) => (m === 1 ? "1 trato" : `${m} tratos`));
    de(e.v, "Quien más vueltas dio", (m) => (m === 1 ? "1 vuelta" : `${m} vueltas`));
    return l;
  }
  function verPremios(c, S) {
    const l = premios(S);
    if (!l.length) return;
    const u = nodo("ul", "mo-premios");
    l.forEach((x) => {
      const li = nodo("li"), t = nodo("span", "txt");
      if (x.k) x.k.forEach((k) => li.append(html("span", "mo-pz", TB.pieza(S.js[k].ficha)))); else li.append(nodo("i", TABLERO[x.c].g ? `g-${TABLERO[x.c].g}` : "gris"));
      t.append(nodo("small", null, x.titulo), nodo("b", null, x.k ? listaNombres(x.k.map(nom)) : nombre(x.c)));
      li.append(t, nodo("em", null, x.cuanto)); u.append(li);
    });
    c.append(nodo("h4", "mo-h4", "Lo que dejó esta partida"), u);
  }
  PINTAR.fin = (c) => {
    const m = E.mesa, S = m.partida, g = S.js[S.ganador], gane = g.id === yo(), t = S.fin.tabla;
    c.append(nodo("h3", "jv-rango", gane ? "¡Ganaste! 🏆" : `Ganó ${nom(S.ganador)}`));
    c.append(nodo("p", "bn-texto", { quiebra: "Los demás quedaron en bancarrota.", rondas: `Se cumplieron las ${S.largo} rondas: gana quien tiene más.`, acuerdo: "Decidieron terminar y contar: gana quien tiene más.", compus: "Ya no quedaban personas en la mesa." }[S.fin.por] || ""));
    const pod = nodo("div", "mo-podio");
    [1, 0, 2].filter((k) => t[k]).forEach((k) => { const d = nodo("div", `p${k + 1}`), j = S.js[t[k].j]; d.style.setProperty("--c", M.ficha(j.ficha).color); d.append(html("span", "mo-pz", TB.pieza(j.ficha)), nodo("b", null, nom(t[k].j)), nodo("i", null, String(k + 1))); pod.append(d); });
    const foto = html("div", "mo-foto", TB.postal(S)); foto.append(pod); c.append(foto);
    const l = nodo("ol", "mo-tabla"); t.forEach((x) => { const li = nodo("li", x.vivo ? null : "fuera"); li.append(html("span", "mo-pz", TB.pieza(S.js[x.j].ficha)), nodo("span", null, nom(x.j)), nodo("b", null, x.vivo ? $(x.total) : "Bancarrota")); l.append(li); }); c.append(l);
    if (m.apuesta && !E.practica) c.append(nodo("p", "bn-apuesta-ver deuda", gane ? `Ganaste la apuesta: «${m.apuesta}»` : `${nom(S.ganador)} ganó la apuesta: «${m.apuesta}»`));
    const marca = E.practica ? null : marcador(m); if (marca) c.append(nodo("p", "bn-nota", marca));
    verPremios(c, S);
    c.append(principal(E.practica ? "Otra práctica 🤖" : "Revancha 🎲", () => {
      if (E.practica) { abrirPractica(); return; }
      const con = m.jugadores.filter((id) => id !== yo() && rival(id));
      irASalon(null, "nueva"); E.revancha = true; Object.assign(form(false), { con, compus: S.js.filter((j) => j.bot).length, largo: S.largo, apuesta: m.apuesta || "", ficha: S.js[miDe(S)] ? S.js[miDe(S)].ficha : "tortuga" }); pintar();
    }, "otra"));
    c.append(boton(CL().enlace, "Volver a los juegos", () => salir(), "salir"));
  };
  const miDe = (S) => S.js.findIndex((j) => j.id === yo());

  // ---------- al día aunque se corte el tiempo real ----------
  // El canal puede quedar sordo sin que se note (el teléfono durmió, cambió la red, venció la sesión). Con la mesa
  // abierta se le pregunta a la base cada 5 s si hay algo nuevo; entra por el mismo camino que el tiempo real.
  let revisando = false;
  async function revisar() {
    if (revisando || document.hidden || !abierta() || !E.mesa || E.practica || E.ocupado || (E.mesa.estado !== "espera" && E.mesa.estado !== "jugando")) return;
    const e = E;
    revisando = true;
    try { const m = await fuente.leer(E.mesa.id, E.mesa.version); if (E === e && m) alLlegar("mesa", m); }
    catch (er) { /* sin red: se intenta en la próxima vuelta */ }
    finally { revisando = false; }
  }
  const ponerAlDia = () => { if (!ctx || !fuente || document.hidden) return; if (!R.falta) fuente.reabrir(); if (E && E.sala) E.sala.revisar(); revisar(); };
  setInterval(ponerAlDia, 5000);

  // ---------- arranque ----------
  // op: lo mismo que reciben los demás juegos en vivo (ver uno.js)
  function iniciar(op) {
    if (abierta()) cerrar();
    if (fuente) fuente.apagar();
    ctx = op; R = { mesas: [], historial: [], falta: true };
    fuente = ctx.prueba ? fuentePrueba() : fuenteVivo();
    fuente.escuchar(alLlegar);
    verAvisos();
    refrescar();
  }
  function ponerRivales(lista) { if (!ctx) return; ctx.rivales = lista; cambio(); if (abierta() && E.pantalla !== "mesa") pintar(); }
  async function alDia() { if (!ctx) return; ponerAlDia(); await refrescar(); }
  // (los navegadores solo dejan sonar después de un toque: así la campana suena aunque la mesa esté cerrada)
  document.addEventListener("pointerdown", () => { if (ctx && R.mesas.length && (!AC || AC.state !== "running")) activarAudio(); }, { passive: true });
  window.addEventListener("popstate", () => { if (abierta() && !(history.state && history.state.monopolio)) cerrar(); });
  document.addEventListener("visibilitychange", () => { if (E && E.sala) E.sala.ver(!document.hidden); ponerAlDia(); });

  window.Monopolio = { iniciar, rivales: ponerRivales, tarjeta, abrir, alDia };
})();
