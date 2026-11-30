// Juegos para dos 💞 · el marco común (solo en Nosotros)
// Sintonía (sintonia.js), Carta a ciegas (carta.js) y Constelaciones (constelacion.js) son juegos de la pareja que se
// juegan cada uno en su teléfono, en vivo o cuando cada uno pueda. Este archivo hace lo que tienen en común: las
// partidas (supabase/duos.sql: una tabla para los tres), el tiempo real, quién está mirando, la tarjeta de cada uno en
// la sala y la pantalla completa con su barra, las dos personas arriba y el cuerpo, que dibuja cada juego.
// Cada juego se anota con Duo.registrar({ id, nombre, … }) y sala.js arranca todo con Duo.iniciar(ctx).
// El canal se vuelve a abrir solo si se cae (vivo-canal.js) y, con la pantalla abierta, se le pregunta a la base cada
// 5 s: lo que pasó mientras el teléfono dormía no llega por el tiempo real. La presencia (quién tiene qué juego
// abierto) pasa por VivoCanal.presencia, que nunca supera el límite de Supabase (5 cambios cada 30 s por canal).
(() => {
  "use strict";
  const JUEGOS = [];
  const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  const SONIDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
  const MUDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

  let ctx = null;             // { sb, yo: {id, nombre}, otro: {id, nombre}, pareja, toast, vibrar, lluvia, renderAvatares, ago, alCambiar }
  let resumen = {};           // juego → { activa, historial (las terminadas, de la más nueva a la más vieja) }
  let cargado = false, sinBase = false;
  let presenteEn = null;      // el juego que el otro tiene abierto ahora (o null)
  let canal = null;
  let V = null, E = null;     // la pantalla y su estado
  const memorias = {};        // lo que cada juego quiere recordar mientras la app está abierta (selecciones, borradores)

  // ---------- utilidades ----------
  function nodo(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function boton(cls, txt, fn, foco) {
    const b = nodo("button", cls, txt); b.type = "button";
    if (fn) b.addEventListener("click", fn);
    if (foco) b.dataset.foco = foco; // para devolverle el foco al volver a dibujar
    return b;
  }
  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const anotar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const poco = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toast = (m) => { if (ctx && ctx.toast) ctx.toast(m); };
  // (Chrome solo deja vibrar si se tocó la página desde que se abrió: si no, ni se intenta y no deja quejas en la consola)
  const vibrar = (p) => {
    try {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      if (ctx && ctx.vibrar) ctx.vibrar(p); else if (navigator.vibrate) navigator.vibrate(p);
    } catch (e) {}
  };
  const hora = (iso) => new Date(iso).getTime() || 0;
  const fila = (d) => (d && d.id ? d : null); // una función que no devuelve nada trae una fila vacía
  const vistaAbierta = () => !!V && !V.raiz.hidden && !!E;
  const defDe = (id) => JUEGOS.find((j) => j.id === id) || null;
  const cambio = () => { if (ctx && ctx.alCambiar) ctx.alCambiar(); };
  const resumenDe = (id) => resumen[id] || (resumen[id] = { activa: null, historial: [] });
  // la base todavía no tiene las tablas (falta correr duos.sql)
  const faltaTabla = (er) => !!er && (er.code === "42P01" || er.code === "PGRST205" || er.code === "PGRST202" || /does not exist|could not find/i.test(er.message || ""));

  // ---------- sonido (tonos cortos con Web Audio; el mismo "silencio" que los demás juegos) ----------
  let AC = null;
  const mudo = () => leer("juegos-mudo") === "1";
  function activarAudio() {
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; }
  }
  function tono(f, dur, tipo, vol, hacia, retraso) {
    if (mudo() || !AC) return;
    try {
      const t0 = AC.currentTime + (retraso || 0), o = AC.createOscillator(), g = AC.createGain();
      o.type = tipo || "sine"; o.frequency.setValueAtTime(f, t0);
      if (hacia) o.frequency.exponentialRampToValueAtTime(hacia, t0 + dur);
      g.gain.setValueAtTime(vol || 0.06, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  const SON = {
    toque: () => tono(660, 0.08, "triangle", 0.05),
    enviar: () => { tono(520, 0.12, "triangle", 0.05, 780); tono(980, 0.18, "sine", 0.04, 0, 0.1); },
    llega: () => { tono(784, 0.12, "sine", 0.05); tono(1046, 0.2, "sine", 0.045, 0, 0.11); },
    bien: () => [523, 659, 784, 1046].forEach((f, i) => tono(f, i === 3 ? 0.35 : 0.13, "triangle", 0.06, 0, i * 0.11)),
    suave: () => [392, 330].forEach((f, i) => tono(f, 0.22, "triangle", 0.045, 0, i * 0.16)),
  };

  // ---------- la base ----------
  async function cargarResumen() {
    if (!ctx) return;
    let r;
    try {
      r = await ctx.sb.from("duos").select("*").eq("pareja_id", ctx.pareja.id).order("actualizado_en", { ascending: false }).limit(120);
    } catch (e) { return; }
    if (!ctx) return;
    if (r.error) { if (faltaTabla(r.error)) { sinBase = true; cargado = true; cambio(); } return; } // sin red: queda lo que había
    sinBase = false;
    const nuevo = {};
    JUEGOS.forEach((j) => (nuevo[j.id] = { activa: null, historial: [] }));
    (r.data || []).forEach((f) => {
      const z = nuevo[f.juego];
      if (!z) return;
      if (f.estado === "jugando") { if (!z.activa) z.activa = f; } else if (f.estado === "terminada") z.historial.push(f);
    });
    resumen = nuevo; cargado = true;
    cambio();
  }
  // Una partida que llegó (de la base, del tiempo real o de una jugada propia) entra al resumen
  function ponerEnResumen(f) {
    const z = resumenDe(f.juego);
    if (f.estado === "jugando") { if (!z.activa || z.activa.id === f.id || hora(f.creado_en) >= hora(z.activa.creado_en)) z.activa = f; }
    else {
      if (z.activa && z.activa.id === f.id) z.activa = null;
      if (f.estado === "terminada") z.historial = [f].concat(z.historial.filter((h) => h.id !== f.id));
    }
  }
  async function rpc(nombre, args) {
    const r = await ctx.sb.rpc(nombre, args);
    if (r.error) throw r.error;
    return r.data;
  }
  async function traerJugadas(id) {
    const r = await ctx.sb.from("duo_jugadas").select("*").eq("duo_id", id).order("id", { ascending: true });
    if (r.error) throw r.error;
    return r.data || [];
  }
  async function traerPartida(def, id) {
    let q = ctx.sb.from("duos").select("*").eq("pareja_id", ctx.pareja.id);
    q = id ? q.eq("id", id) : q.eq("juego", def.id).eq("estado", "jugando").order("creado_en", { ascending: false });
    const r = await q.limit(1);
    if (r.error) throw r.error;
    return (r.data || [])[0] || null;
  }

  // ---------- tiempo real y presencia ----------
  function abrirCanal() {
    if (canal) canal.apagar();
    const pj = ctx.pareja.id, yoId = ctx.yo.id;
    canal = window.VivoCanal(ctx.sb, `duos-${pj}`, { config: { presence: { key: yoId } } }, (c) => {
      c.on("postgres_changes", { event: "*", schema: "public", table: "duos", filter: `pareja_id=eq.${pj}` },
        (p) => { if (p.new && p.new.id) llegaPartida(p.new); })
        // sin filtro: RLS solo deja pasar lo de nuestras partidas (y en Sintonía, lo que ya se puede ver)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "duo_jugadas" },
          (p) => { if (p.new && p.new.id) llegaJugada(p.new); })
        .on("presence", { event: "sync" }, () => {
          const st = c.presenceState();
          let en = null;
          Object.keys(st).forEach((k) => { if (k !== yoId) (st[k] || []).forEach((m) => { if (m && m.juego) en = m.juego; }); });
          if (en === presenteEn) return;
          presenteEn = en;
          cambio();
          if (vistaAbierta()) { pintarGente(); if (E.def.alPresencia) pintar(); }
        });
    }, null, () => { cargarResumen(); if (vistaAbierta()) revisar(true); }); // volvió el canal: a ponerse al día
    canal.abrir();
  }
  function verPresencia() { if (canal) canal.presencia(vistaAbierta() && !document.hidden ? { juego: E.def.id } : null); }

  function llegaPartida(f) {
    const def = defDe(f.juego);
    if (!def) return;
    const z = resumenDe(f.juego), antes = (z.activa && z.activa.id === f.id) ? z.activa : null;
    const vieja = antes || z.historial.find((h) => h.id === f.id);
    if (vieja && hora(vieja.actualizado_en) > hora(f.actualizado_en)) return; // llegó tarde: ya tenemos algo más nuevo
    ponerEnResumen(f);
    const mirando = vistaAbierta() && E.def === def && (!E.partida || E.partida.id === f.id);
    if (!mirando) avisoFuera(def, antes, f);
    cambio();
    if (mirando) {
      if (E.ocupado || E.cola) { E.pendiente = true; return; }
      if (!E.partida && f.estado !== "jugando") return; // una vieja que alguien terminó: no es la que se mira
      const cambia = !E.partida || E.partida.ronda !== f.ronda || E.partida.estado !== f.estado || (f.listos || []).length !== (E.partida.listos || []).length;
      E.partida = f;
      if (cambia) recargarJugadas(); else pintar();
    }
  }
  function llegaJugada(j) {
    if (!vistaAbierta() || !E.partida || j.duo_id !== E.partida.id) return;
    if (E.cola) { E.pendiente = true; return; }
    if (E.jugadas.some((x) => x.id === j.id)) return;
    E.jugadas = E.jugadas.concat([j]).sort((a, b) => a.id - b.id);
    if (j.usuario_id !== ctx.yo.id) { SON.llega(); vibrar(30); }
    if (!E.ocupado) pintar();
  }
  // Con la pantalla de ese juego cerrada, lo importante llega como aviso en la app
  function avisoFuera(def, antes, f) {
    const o = ctx.otro.nombre;
    if (!antes && f.estado === "jugando" && f.creado_por !== ctx.yo.id && hora(f.creado_en) > Date.now() - 120000 && f.ronda === 1 && !(f.listos || []).length) {
      toast(`${def.emoji} ${o} empezó una partida de ${def.nombre}`); vibrar([60, 40, 60]); return;
    }
    if (!antes) return;
    if (f.estado === "jugando" && f.turno === ctx.yo.id && antes.turno !== ctx.yo.id) { toast(`${def.emoji} Te toca en ${def.nombre}`); vibrar([40, 30, 40]); }
    else if (f.estado === "terminada" && antes.estado === "jugando") toast(def.avisoFin ? def.avisoFin(o) : `${def.emoji} Terminó la partida de ${def.nombre}`);
    else if (f.estado === "cancelada" && antes.estado === "jugando") toast(`La partida de ${def.nombre} quedó cancelada`);
  }

  // ---------- la tarjeta de cada juego en la sala ----------
  function apiTarjeta(def) {
    return { yo: ctx.yo, otro: ctx.otro, presente: presenteEn === def.id, historial: resumenDe(def.id).historial, ago: ctx.ago || (() => "") };
  }
  function tarjeta(def) {
    const z = resumenDe(def.id), P = z.activa, a = apiTarjeta(def);
    let est;
    if (sinBase) est = { t1: "Muy pronto 💌", t2: "Se activa cuando se actualice la base de datos", toca: false };
    else if (!cargado) est = { t1: def.invitacion ? def.invitacion(a) : "Para jugar entre los dos", t2: "Cargando…", toca: false };
    else est = def.estado(P, a);
    if (!sinBase && a.presente) est = Object.assign({}, est, { t2: `🟢 ${ctx.otro.nombre} está en ${def.nombre} ahora` });
    const marcador = sinBase ? null : def.marcador ? def.marcador(z.historial, a) : null;
    const b = boton(`j-carta du-carta${est.toca ? " toca" : ""}`);
    ["--j-a", "--j-b", "--j-c"].forEach((v, i) => b.style.setProperty(v, def.tono[i]));
    b.dataset.duo = def.id;
    const ico = nodo("span", "j-icono"); ico.innerHTML = def.icono;
    const info = nodo("span", "j-info"), nombre = nodo("strong", "j-nombre", def.nombre + " ");
    nombre.append(nodo("span", `du-ritmo${a.presente || (P && def.ritmo === "A la vez") ? " encendido" : ""}`, def.ritmo));
    info.append(nombre, nodo("small", "j-lema", def.lema));
    const caja = nodo("span", "du-estado-carta");
    caja.append(nodo("b", null, est.t1), nodo("small", null, est.t2));
    info.append(caja);
    if (marcador) info.append(nodo("span", "j-hoy", marcador));
    b.append(ico, info, nodo("span", "j-jugar", est.toca ? "¡Vamos!" : P ? "Seguir" : "Jugar"));
    b.setAttribute("aria-label", `${def.nombre}, ${def.ritmo.toLowerCase()}. ${est.t1}. ${est.t2}.${marcador ? ` ${marcador}.` : ""}`);
    b.addEventListener("click", () => abrir(def.id));
    return b;
  }
  function tarjetas() { return ctx ? JUEGOS.map((d) => [d.id, tarjeta(d)]) : []; }

  // ---------- la pantalla ----------
  function montarVista() {
    if (V) return;
    V = {};
    const raiz = nodo("div", "jv du"); raiz.hidden = true;
    raiz.setAttribute("role", "dialog"); raiz.setAttribute("aria-modal", "true"); raiz.setAttribute("aria-labelledby", "du-titulo");
    const marco = nodo("div", "jv-marco du-marco");
    const barra = nodo("header", "jv-barra");
    V.cerrar = boton("jv-boton", null, () => salir()); V.cerrar.innerHTML = X_SVG; V.cerrar.setAttribute("aria-label", "Volver a los juegos");
    V.titulo = nodo("h2", "jv-titulo"); V.titulo.id = "du-titulo";
    V.sonido = boton("jv-boton", null, () => { anotar("juegos-mudo", mudo() ? "0" : "1"); pintarSonido(); activarAudio(); });
    barra.append(V.cerrar, V.titulo, V.sonido);
    V.gente = nodo("div", "du-gente");
    V.cuerpo = nodo("div", "du-cuerpo");
    V.voz = nodo("p", "sr"); V.voz.setAttribute("aria-live", "polite");
    marco.append(barra, V.gente, V.cuerpo, V.voz);
    raiz.append(marco);
    document.body.append(raiz);
    V.raiz = raiz;
    raiz.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); salir(); } });
    pintarSonido();
  }
  function pintarSonido() {
    V.sonido.innerHTML = mudo() ? MUDO : SONIDO;
    V.sonido.setAttribute("aria-label", mudo() ? "Activar el sonido" : "Silenciar el sonido");
    V.sonido.setAttribute("aria-pressed", String(mudo()));
  }
  function decir(t) { if (V) V.voz.textContent = t; }
  function fondoInerte(si) { ["app", "tabs"].forEach((id) => { const e = document.getElementById(id); if (e) e.inert = si; }); }

  async function abrir(id, opciones) {
    const def = defDe(id);
    if (!ctx || !def) return;
    montarVista();
    activarAudio();
    E = { def, partida: null, jugadas: [], error: null, ocupado: false, cola: null, pendiente: false, mem: memorias[id] || (memorias[id] = {}), viendo: null };
    const e = E;
    ["--j-a", "--j-b", "--j-c"].forEach((v, i) => V.raiz.style.setProperty(v, def.tono[i]));
    V.raiz.dataset.juego = def.id;
    V.titulo.textContent = def.nombre;
    if (V.raiz.hidden) {
      V.foco = document.activeElement;
      V.raiz.hidden = false;
      document.body.classList.add("con-juego");
      fondoInerte(true);
      history.pushState({ duo: def.id }, ""); // "atrás" en Android cierra la pantalla
    }
    verPresencia();
    delete V.raiz.dataset.fase;
    V.gente.innerHTML = "";
    V.cuerpo.innerHTML = "";
    V.cuerpo.append(nodo("p", "du-cargando", def.cargando || "Un momento…"));
    if (sinBase) { pintar(); return; }
    await cargarPartida(opciones && opciones.id);
    if (E !== e) return;
    pintar();
    enfocar();
  }
  function enfocar() {
    const p = V.cuerpo.querySelector("[data-primero]:not([disabled]), .jv-jugar:not([disabled])") || V.cerrar;
    p.focus({ preventScroll: true });
  }
  // Trae la partida (la en curso de este juego, o una terminada si se pidió por id) y sus jugadas. Lo que llegue por el
  // tiempo real mientras tanto se nota (E.pendiente) y se vuelve a traer al final: así no se pierde nada en el medio.
  async function cargarPartida(id) {
    const e = E;
    E.cola = true;
    try {
      let P = await traerPartida(E.def, id || null);
      // la que estaba mirando terminó mientras tanto: se muestra cómo terminó
      if (!P && !id && E.partida) P = await traerPartida(E.def, E.partida.id);
      const J = P ? await traerJugadas(P.id) : [];
      if (E !== e) return;
      Object.assign(E, { partida: P, jugadas: J, error: null, viendo: id || null });
      if (P) ponerEnResumen(P);
    } catch (er) {
      if (E !== e) return;
      if (faltaTabla(er)) sinBase = true;
      else E.error = "No se pudo abrir el juego. Revisa tu conexión e intenta de nuevo.";
    }
    E.cola = null;
    if (E.pendiente) { E.pendiente = false; setTimeout(() => { if (E === e) revisar(true); }, 0); }
  }
  async function recargarJugadas() {
    const e = E, P = E.partida;
    if (!P) { pintar(); return; }
    let J;
    try { J = await traerJugadas(P.id); } catch (er) { pintar(); return; }
    if (E !== e || !E.partida || E.partida.id !== P.id) return;
    E.jugadas = J;
    pintar();
  }
  function salir() {
    if (!(history.state && history.state.duo)) { cerrar(); return; }
    const e = E;
    history.back(); // → popstate → cerrar
    // por si el navegador no vuelve (y solo esta misma pantalla: si mientras tanto se abrió otro juego, ese no se toca)
    setTimeout(() => { if (E === e && vistaAbierta() && history.state && history.state.duo) cerrar(); }, 500);
  }
  function cerrar() {
    if (!V || V.raiz.hidden) return;
    if (E && E.def.alCerrar) { try { E.def.alCerrar(api()); } catch (er) {} }
    E = null;
    verPresencia();
    V.raiz.hidden = true;
    document.body.classList.remove("con-juego");
    fondoInerte(false);
    cambio();
    if (V.foco && V.foco.focus && document.contains(V.foco)) V.foco.focus({ preventScroll: true });
  }

  // Lo que cada juego recibe para dibujar y jugar
  function api() {
    const P = E.partida, yoId = ctx.yo.id;
    return {
      P, J: E.jugadas, yo: ctx.yo, otro: ctx.otro, presente: presenteEn === E.def.id, cuerpo: V.cuerpo, raiz: V.raiz,
      mem: E.mem, historial: resumenDe(E.def.id).historial, ago: ctx.ago || (() => ""),
      mias: () => E.jugadas.filter((j) => j.usuario_id === yoId),
      suyas: () => E.jugadas.filter((j) => j.usuario_id !== yoId),
      meToca: () => !!P && P.estado === "jugando" && P.turno === yoId,
      poco, tono, SON, vibrar, toast, decir, nodo, boton, leer, anotar,
      lluvia: (e, n) => { if (ctx && ctx.lluvia && !poco()) ctx.lluvia(e, n); },
      ocupado: () => !!E && E.ocupado,
      // Para animar algo una sola vez aunque la pantalla se vuelva a dibujar (llegan dos avisos seguidos, etc.): la
      // primera vez anota la hora y devuelve 0; después, los ms que pasaron mientras no pasen `ms` (null después). Con
      // eso la animación sigue donde iba (animation-delay negativo) en vez de empezar de nuevo o cortarse.
      reciente(k, ms) {
        const m = E.mem, c = `@${k}`;
        if (m[c] == null) m[c] = Date.now();
        const t = Date.now() - m[c];
        return t < ms ? t : null;
      },
      jugar, avisar, botonAvisar, esperando, repintar: () => pintar(),
      nueva: () => crear(), verPartida: (id) => abrir(E.def.id, { id }),
      volverAlInicio: () => { E.partida = null; E.jugadas = []; E.viendo = null; pintar(); enfocar(); },
    };
  }

  // La fase según lo que se sabe
  function fase() {
    if (sinBase) return "sinbase";
    if (E.error) return "error";
    const P = E.partida;
    if (!P || P.estado === "cancelada") return "inicio";
    if (P.estado === "jugando") return "juego";
    if (!E.viendo && E.def.sigue && E.def.sigue(api())) return "juego"; // (p. ej. falta mostrar la última postal)
    return "fin";
  }
  function pintar() {
    if (!vistaAbierta() || E.cola) return;
    // lo que tenía el foco (y lo escrito a medias) sigue igual después de volver a dibujar
    const a = document.activeElement, foco = a && V.raiz.contains(a) ? a.dataset.foco : null;
    const sel = foco && a && typeof a.selectionStart === "number" ? [a.selectionStart, a.selectionEnd] : null;
    const f = fase(), y = V.cuerpo.scrollTop, otraFase = V.raiz.dataset.fase !== f;
    V.raiz.dataset.fase = f;
    V.cuerpo.innerHTML = "";
    const A = api();
    if (f === "sinbase") V.cuerpo.append(nodo("p", "du-texto", `${E.def.nombre} se activa cuando se actualice la base de datos. ¡Ya casi! 💌`), boton("ghost", "Volver a la sala", salir, "volver"));
    else if (f === "error") V.cuerpo.append(nodo("p", "du-texto", E.error), boton("jv-jugar", "Intentar de nuevo", () => { E.error = null; cargarPartida(E.viendo).then(pintar); }, "reintentar"));
    else if (f === "inicio") pintarInicio(A);
    else if (f === "juego") {
      E.def.pintar(A);
      const pie = nodo("div", "du-pie");
      pie.append(boton("link du-dejar", "Dejar esta partida", dejar, "dejar"));
      V.cuerpo.append(pie);
    } else pintarFin(A);
    pintarGente();
    V.cuerpo.scrollTop = otraFase ? 0 : y;
    if (ctx.renderAvatares) ctx.renderAvatares();
    if (foco) {
      const n = V.raiz.querySelector(`[data-foco="${foco}"]`);
      if (n) { n.focus({ preventScroll: true }); if (sel && typeof n.setSelectionRange === "function") { try { n.setSelectionRange(sel[0], sel[1]); } catch (er) {} } }
    }
  }
  // Arriba, las dos personas: tú a la izquierda (tinta rosa), el otro a la derecha (tinta turquesa); en el medio, cómo va
  function pintarGente() {
    if (!vistaAbierta()) return;
    const f = V.raiz.dataset.fase, A = api();
    const cab = f === "juego" && E.def.cabecera ? E.def.cabecera(A) : { texto: f === "fin" ? "Partida terminada" : E.def.ritmo, toca: null };
    const lado = (k, nombre, toca, extra) => {
      const d = nodo("div", `du-persona ${k}${toca ? " toca" : ""}`);
      const av = nodo("span", "avatar mini"); av.dataset.av = k === "yo" ? "mio" : "suyo"; av.setAttribute("aria-hidden", "true");
      const t = nodo("span", "du-persona-txt");
      t.append(nodo("b", null, nombre));
      if (extra) t.append(nodo("small", null, extra));
      d.append(av, t);
      return d;
    };
    const presente = A.presente;
    V.gente.innerHTML = "";
    V.gente.append(
      lado("yo", "Tú", cab.toca === "yo" || cab.toca === "los dos", cab.toca === "yo" || cab.toca === "los dos" ? "te toca" : ""),
      nodo("p", "du-centro", cab.texto || ""),
      lado("otro", ctx.otro.nombre, cab.toca === "otro" || cab.toca === "los dos", presente ? "🟢 aquí" : cab.toca === "otro" || cab.toca === "los dos" ? "le toca" : ""));
    V.gente.classList.toggle("du-acompanado", presente); // (no "presente": esa clase ya existe en la app)
    if (ctx.renderAvatares) ctx.renderAvatares();
  }

  // ---------- antes de empezar: cómo se juega y las partidas anteriores ----------
  function pintarInicio(A) {
    const c = V.cuerpo, def = E.def;
    const portada = nodo("div", "du-portada");
    if (def.portada) portada.append(def.portada(A));
    portada.append(nodo("h3", "jv-h", typeof def.titulo === "function" ? def.titulo(A) : def.titulo));
    portada.append(nodo("p", "du-texto", typeof def.descripcion === "function" ? def.descripcion(A) : def.descripcion));
    const ul = nodo("ul", "jv-reglas");
    def.reglas.forEach(([ic, t]) => { const li = nodo("li"), s = nodo("span", "ic", ic); s.setAttribute("aria-hidden", "true"); li.append(s, t); ul.append(li); });
    portada.append(ul);
    const b = boton("jv-jugar", def.botonEmpezar || "Empezar", () => crear(), "empezar");
    b.dataset.primero = "";
    b.disabled = E.ocupado;
    portada.append(b, nodo("p", "du-nota", `${ctx.otro.nombre} lo verá en su sala de juegos${def.ritmo === "Por turnos" ? " y jugarán por turnos" : ""}.`));
    c.append(portada);
    if (def.historial && A.historial.length) {
      const h = nodo("section", "du-historial");
      def.historial(A, h);
      c.append(h);
    }
  }
  async function crear() {
    if (!E || E.ocupado) return;
    const e = E, def = E.def;
    E.ocupado = true;
    pintar();
    let P = null, er = null;
    try { P = fila(await rpc("duo_crear", { p_juego: def.id, p_datos: def.nuevo(api()) })); } catch (x) { er = x; }
    if (E !== e) return;
    E.ocupado = false;
    if (!P) {
      if (faltaTabla(er)) sinBase = true;
      else toast(er ? "No se pudo empezar. Revisa tu conexión e intenta de nuevo." : "No se pudo empezar la partida.");
      pintar(); return;
    }
    let J = [];
    try { J = await traerJugadas(P.id); } catch (x) {}
    if (E !== e) return;
    Object.assign(E, { partida: P, jugadas: J, viendo: null });
    ponerEnResumen(P);
    cambio();
    SON.enviar();
    pintar();
    enfocar();
  }

  // ---------- jugar ----------
  async function jugar(dato, extra) {
    if (!E || E.ocupado || !E.partida) return null;
    const e = E, P = E.partida;
    E.ocupado = true;
    let r = null, er = null;
    try { r = fila(await rpc("duo_jugar", { p_id: P.id, p_ronda: P.ronda, p_dato: dato, p_extra: extra || null })); } catch (x) { er = x; }
    if (E !== e) return null;
    if (!r) {
      E.ocupado = false;
      toast(er ? "No se pudo enviar. Revisa tu conexión e intenta de nuevo." : "La partida cambió mientras tanto: aquí está como quedó.");
      await cargarPartida(null);
      pintar();
      return null;
    }
    E.partida = r;
    ponerEnResumen(r);
    let J = null;
    try { J = await traerJugadas(r.id); } catch (x) {}
    if (E !== e) return r;
    if (J) E.jugadas = J;
    E.ocupado = false;
    E.pendiente = false;
    cambio();
    pintar();
    return r;
  }
  async function dejar() {
    if (!E || !E.partida || E.ocupado) return;
    if (!confirm(`¿Dejar esta partida de ${E.def.nombre}? Se cancela para los dos.`)) return;
    const e = E;
    E.ocupado = true;
    let r = null;
    try { r = fila(await rpc("duo_dejar", { p_id: E.partida.id })); } catch (x) {}
    if (E !== e) return;
    E.ocupado = false;
    if (!r) { toast("No se pudo dejar la partida"); return; }
    ponerEnResumen(r);
    cambio();
    E.partida = null; E.jugadas = [];
    pintar();
  }
  // "Avisarle": una push a la otra persona para que vuelva (la base deja una por minuto)
  async function avisar(btn) {
    if (!E || !E.partida) return;
    if (btn) btn.disabled = true;
    let ok = false;
    try { ok = (await rpc("duo_avisar", { p_id: E.partida.id })) === true; } catch (x) {}
    if (btn) setTimeout(() => { btn.disabled = false; }, 4000);
    toast(ok ? `Le avisamos a ${ctx.otro.nombre} 🔔` : "Ya le avisaste hace muy poco. Dale un momento 😊");
  }
  function botonAvisar(texto) {
    const b = boton("ghost du-avisar", texto || `Avisarle a ${ctx.otro.nombre} 🔔`, (ev) => avisar(ev.currentTarget), "avisar");
    return b;
  }
  // El bloque de "esperando a la otra persona", igual en los tres juegos
  function esperando(texto, detalle) {
    const d = nodo("div", "du-espera");
    const puntos = nodo("span", "du-puntos"); puntos.setAttribute("aria-hidden", "true");
    puntos.append(nodo("i"), nodo("i"), nodo("i"));
    d.append(puntos, nodo("p", "du-espera-txt", texto));
    const A = { presente: presenteEn === E.def.id };
    d.append(nodo("small", null, A.presente ? `🟢 ${ctx.otro.nombre} tiene el juego abierto` : detalle || `Te avisamos cuando ${ctx.otro.nombre} juegue.`));
    if (!A.presente) d.append(botonAvisar());
    return d;
  }

  // ---------- el final ----------
  function pintarFin(A) {
    const c = V.cuerpo, def = E.def;
    def.pintarFin(A);
    const acc = nodo("div", "du-acciones");
    if (!resumenDe(def.id).activa) acc.append(boton("jv-jugar", def.botonOtra || "Jugar otra vez", () => crear(), "otra"));
    else acc.append(boton("jv-jugar", "Ir a la partida en curso", () => abrir(def.id), "en-curso"));
    acc.append(boton("ghost", E.viendo ? "Volver" : "Ver partidas anteriores", () => A.volverAlInicio(), "anteriores"));
    c.append(acc);
  }

  // Con la pantalla abierta, se le pregunta a la base cada 5 s (y al volver a la app) si algo cambió
  let revisando = false;
  async function revisar(forzar) {
    if (revisando || document.hidden || !vistaAbierta() || E.cola || E.ocupado || E.error || E.viendo || sinBase) return;
    const e = E, antes = E.partida;
    revisando = true;
    try {
      let P = await traerPartida(E.def, null);
      if (!P && antes && antes.estado === "jugando") P = await traerPartida(E.def, antes.id);
      if (E !== e || E.ocupado || E.cola) return;
      if (!P && !antes) return;
      if (!forzar && P && antes && P.id === antes.id && hora(P.actualizado_en) === hora(antes.actualizado_en) && P.estado === antes.estado) return;
      if (!P) { if (antes.estado === "jugando") { E.partida = null; E.jugadas = []; pintar(); } return; }
      const J = await traerJugadas(P.id);
      if (E !== e || E.ocupado || E.cola) return;
      const nuevas = J.length !== E.jugadas.length;
      E.partida = P; E.jugadas = J;
      ponerEnResumen(P);
      if (nuevas && J.length && J[J.length - 1].usuario_id !== ctx.yo.id) SON.llega();
      cambio();
      pintar();
    } catch (er) { /* sin red: se intenta en la próxima vuelta */ }
    finally { revisando = false; }
  }
  const ponerAlDia = () => { if (!ctx || document.hidden) return; if (canal) canal.revisar(); revisar(false); };
  setInterval(ponerAlDia, 5000);

  // ---------- arranque ----------
  function registrar(def) {
    JUEGOS.push(def);
    resumenDe(def.id);
    cambio();
  }
  // op: { sb, yo: {id, nombre}, otro: {id, nombre}, pareja: {id}, toast, vibrar, lluvia, renderAvatares, ago, alCambiar }
  function iniciar(op) {
    if (vistaAbierta()) cerrar();
    ctx = op;
    resumen = {}; cargado = false; sinBase = false; presenteEn = null;
    JUEGOS.forEach((j) => resumenDe(j.id));
    abrirCanal();
    cargarResumen();
  }
  function alDia() {
    if (!ctx) return;
    if (canal) canal.revisar();
    cargarResumen();
    if (vistaAbierta()) revisar(true);
  }
  // Al abrir la pestaña de juegos: el nombre de la pareja puede haber cambiado y el resumen se pone al día
  function refrescar(op) {
    if (!ctx) return;
    if (op) Object.assign(ctx, op);
    cargarResumen();
  }
  window.addEventListener("popstate", () => { if (vistaAbierta() && !(history.state && history.state.duo)) cerrar(); });
  document.addEventListener("visibilitychange", () => { verPresencia(); ponerAlDia(); });

  window.Duo = { registrar, iniciar, tarjetas, abrir, alDia, refrescar };
})();
