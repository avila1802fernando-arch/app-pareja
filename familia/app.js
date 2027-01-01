/* Recreo · juegos en familia — la app
   Arranque, entrada (crearse la cuenta, o entrar con ella), personaje, pestañas, «Yo» y el modo prueba.
   Los datos van por datos.js (RecreoDatos), los juegos por juegos/sala.js (RecreoJuegos) y el ranking por ranking.js.
   Modo prueba: #prueba (se entra por la portada), #prueba=maritza (directo como ella),
   #prueba=eli-nuevo (para ver «Elige tu personaje»). En modo prueba no se crea el cliente de Supabase. */
(function () {
  "use strict";
  const C = window.RECREO_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const D = window.RecreoDatos;
  const PRUEBA = /^#prueba/.test(location.hash);
  const pruebaQuien = (location.hash.match(/^#prueba=([a-z]+)/) || [])[1] || null;
  const pruebaNuevo = /-nuevo$/.test(location.hash);

  // Colores de cada persona (para pintar en los juegos) y los personajes para elegir
  const COLORES = { azul: "#3B82F6", coral: "#E8603F", menta: "#0E9C82", uva: "#7A5AF0", sol: "#E8A400", hoja: "#3A9A3F" };
  const PERSONAJES = ["🦋", "🌺", "🦊", "🐧", "🐢", "🦜", "🦙", "🐼", "🐱", "🐶", "🦉", "🐝", "🐸", "🐬", "🦁", "🐨", "🐙", "🦄", "🌵", "🍍", "🌈", "⚽", "🎸", "🚀"];

  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const anotar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const pocoMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (n) => Number(n || 0).toLocaleString("es");

  // ---------- letra grande (por teléfono) ----------
  const letraGrande = () => leer("recreo-letra") === "1";
  function ponerLetra(si) {
    anotar("recreo-letra", si ? "1" : "0");
    document.documentElement.style.setProperty("--escala", si ? "1.15" : "1");
    ["pj-letra", "aj-letra"].forEach((id) => $(id) && $(id).setAttribute("aria-checked", String(si)));
  }
  ponerLetra(letraGrande());

  // ---------- fechas en la zona del teléfono (copiadas de la otra app) ----------
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const pad = (n) => String(n).padStart(2, "0");
  function offsetMin(zona, date) {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(date).forEach((x) => (p[x.type] = x.value));
    const comoUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return Math.round((comoUtc - date.getTime()) / 60000);
  }
  function partes(iso, zona) {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(new Date(iso)).forEach((x) => (p[x.type] = x.value));
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute };
  }
  const aWall = (iso, zona) => { const p = partes(iso, zona); return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`; };
  const claveDia = (iso, zona) => aWall(iso, zona).slice(0, 10);
  function aIso(wall, zona) {
    const [y, m, d, h, mi] = wall.split(/[-T:]/).map(Number);
    const comoUtc = Date.UTC(y, m - 1, d, h, mi);
    let utc = comoUtc - offsetMin(zona, new Date(comoUtc)) * 60000;
    utc = comoUtc - offsetMin(zona, new Date(utc)) * 60000; // segunda pasada por si cae en cambio de hora
    return new Date(utc).toISOString();
  }
  const diaHoy = () => claveDia(new Date().toISOString(), tz);
  function ago(iso) {
    const d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 60) return "hace un momento";
    if (d < 3600) return `hace ${Math.floor(d / 60)} min`;
    if (d < 86400) return `hace ${Math.floor(d / 3600)} h`;
    if (d < 172800) return "ayer";
    return `el ${new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: tz })}`;
  }

  // ---------- avisos, lluvia de emojis y vibración ----------
  let toastTimer = null;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4000);
  }
  function lluvia(emoji, n = 16) {
    if (pocoMovimiento()) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span"); s.className = "lluvia"; s.textContent = emoji;
      s.style.left = Math.random() * 92 + "vw";
      s.style.fontSize = 20 + Math.random() * 24 + "px";
      s.style.animationDelay = Math.random() * 0.7 + "s";
      s.style.setProperty("--x", Math.round(Math.random() * 90 - 45) + "px");
      s.style.setProperty("--r", Math.round(Math.random() * 50 - 25) + "deg");
      document.body.append(s); setTimeout(() => s.remove(), 3500);
    }
  }
  const puedeVibrar = () => leer("recreo-vibrar") !== "0";
  const vibrar = (p) => { if (!puedeVibrar()) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const mudo = () => leer("recreo-mudo") === "1";
  function ponerMudo(si) {
    anotar("recreo-mudo", si ? "1" : "0");
    window.dispatchEvent(new Event("recreo:sonido"));
    pintarSonido();
  }
  function pintarSonido() {
    const b = $("btn-sonido");
    b.innerHTML = `<svg class="ico"><use href="#i-${mudo() ? "mudo" : "sonido"}"/></svg>`;
    b.setAttribute("aria-label", mudo() ? "Activar el sonido" : "Silenciar el sonido");
    b.setAttribute("aria-pressed", String(mudo()));
    $("aj-sonido").setAttribute("aria-checked", String(!mudo()));
  }
  $("btn-sonido").addEventListener("click", () => ponerMudo(!mudo()));
  window.addEventListener("recreo:sonido", pintarSonido);

  // ---------- pantallas ----------
  const PANTALLAS = ["entrada", "clave", "personaje", "aviso", "app"];
  function mostrar(nombre) {
    PANTALLAS.forEach((p) => ($("s-" + p).hidden = p !== nombre));
    $("tabs").hidden = nombre !== "app";
    document.body.classList.toggle("con-barra", nombre === "app");
    window.scrollTo(0, 0);
    quitarCarga();
  }
  // La carga se va con un fundido, pero no antes de que las fichas alcancen a armarse
  function quitarCarga() {
    const c = $("carga");
    if (!c || c.classList.contains("fuera")) return;
    setTimeout(() => { c.classList.add("fuera"); setTimeout(() => c.remove(), 500); }, Math.max(0, 1200 - performance.now()));
  }
  // El aviso lleva abajo el detalle técnico (errores anotados desde index.html y el navegador del teléfono):
  // así una captura de pantalla alcanza para saber qué pasó
  function aviso(msg, error) {
    $("aviso-msg").textContent = msg;
    const errores = (window.__errores || []).slice(-3);
    if (error) errores.push(String((error && error.message) || error));
    const det = $("aviso-detalle");
    det.hidden = !errores.length;
    det.textContent = errores.length ? `Detalle para Fernando: ${errores.join(" · ")} · ${navigator.userAgent}` : "";
    mostrar("aviso");
  }
  const SIN_CONEXION = "Revisa tu conexión a internet e intenta de nuevo.";
  // Si a los 10 s no apareció ninguna pantalla, se ofrece reintentar en vez de dejar la carga pegada
  setTimeout(() => {
    if (PANTALLAS.some((p) => !$("s-" + p).hidden)) return;
    aviso(SIN_CONEXION);
    $("aviso-reintentar").onclick = () => location.reload();
  }, 10000);

  // ---------- conexión ----------
  const sb = PRUEBA || !window.supabase ? null : window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "recreo-sesion" },
  });
  if ("serviceWorker" in navigator && !PRUEBA) navigator.serviceWorker.register("/sw.js").catch(() => {});
  let user = null;
  const YA_TIENEN = (C.YA_TIENEN_CUENTA || []).map((u) => u.toLowerCase());
  const correoDe = (u) => `${u}@${YA_TIENEN.includes(u) ? "nosotros.invalid" : "familia.invalid"}`;
  const esDeLaFamilia = () => PRUEBA ? !YA_TIENEN.includes(pruebaQuien || clave.usuario || "") : !!(user && /@familia\.invalid$/.test(user.email || ""));

  // ---------- ¿quién va a jugar? ----------
  function tarjetaPersona(p, conocida) {
    const b = document.createElement("button");
    b.type = "button"; b.className = `quien tarjeta c-${p.color}`;
    b.innerHTML = '<span class="av g" aria-hidden="true"></span><span><strong></strong><small>Toca para entrar</small></span><svg class="ico" aria-hidden="true"><use href="#i-flecha"/></svg>';
    b.querySelector(".av").textContent = p.avatar;
    b.querySelector("strong").textContent = p.nombre;
    b.addEventListener("click", () => { if (conocida) { abrirClave(p); ponerModo("entrar"); } else elegirPersona(p, b); });
    return b;
  }
  // Quienes ya entraron en este teléfono salen primero: tocan su nombre y solo ponen la contraseña
  const CONOCIDOS = "recreo-conocidos", USUARIO = /^[a-z0-9._-]{3,24}$/;
  function conocidos() {
    try { const l = JSON.parse(leer(CONOCIDOS) || "[]"); return Array.isArray(l) ? l.filter((p) => p && USUARIO.test(p.usuario || "")) : []; } catch (e) { return []; }
  }
  function recordarme() {
    if (PRUEBA || !user) return;
    const yo = window.recreo.yo, usuario = (user.email || "").split("@")[0];
    anotar(CONOCIDOS, JSON.stringify([{ usuario, nombre: yo.nombre, avatar: yo.avatar, color: yo.color }].concat(conocidos().filter((p) => p.usuario !== usuario)).slice(0, 4)));
  }
  function pintarEntrada() {
    const ya = conocidos(), familia = (C.FAMILIA || []).filter((p) => !ya.some((x) => x.usuario === p.usuario));
    $("conocidos").innerHTML = $("personas").innerHTML = "";
    ya.forEach((p) => $("conocidos").append(tarjetaPersona(p, true)));
    familia.forEach((p) => $("personas").append(tarjetaPersona(p)));
    $("conocidos-caja").hidden = !ya.length;
    $("btn-familia").hidden = !familia.length;
    $("btn-crear-cuenta").textContent = ya.length ? "Crear otra cuenta" : "Crear mi cuenta";
  }
  pintarEntrada();
  $("btn-familia").addEventListener("click", () => {
    const abrir = $("personas").hidden;
    $("personas").hidden = !abrir; $("btn-familia").setAttribute("aria-expanded", String(abrir));
    if (abrir) $("personas").scrollIntoView({ block: "nearest", behavior: pocoMovimiento() ? "auto" : "smooth" });
  });
  $("btn-crear-cuenta").addEventListener("click", () => { abrirClave(null); ponerModo("crear"); });
  $("btn-otra-cuenta").addEventListener("click", otraCuenta);

  // ---------- contraseña ----------
  const clave = { usuario: "", nombre: "", modo: "entrar", otra: false };
  function ponerModo(modo) {
    clave.modo = modo;
    const crear = modo === "crear", elegir = modo === "elegir";
    $("clave-elegir").hidden = !elegir;
    $("f-clave").hidden = elegir;
    $("clave2-caja").hidden = !crear;
    $("clave").autocomplete = crear ? "new-password" : "current-password";
    $("btn-clave").textContent = crear ? "Crear y entrar" : "Entrar";
    $("clave-titulo").textContent = clave.otra ? (crear ? "Crea tu cuenta" : "Entra con tu usuario") : crear || elegir ? `Hola, ${clave.nombre} 👋` : `¡Qué bueno verte, ${clave.nombre}!`;
    $("clave-texto").textContent = clave.otra ? (crear ? "Inventa un usuario y una contraseña, y anótalos. En el paso siguiente eliges tu nombre y tu personaje, que es lo que ven las demás personas, junto con tus puntajes." : "El usuario y la contraseña que elegiste al crear tu cuenta.")
      : crear ? "Elige una contraseña (mínimo 8 letras o números). Anótala: te la pedimos una sola vez en este teléfono."
      : elegir ? "¿Es tu primera vez en el Recreo?" : "Escribe tu contraseña.";
    $("clave-olvido").hidden = crear || elegir;
    $("clave-error").textContent = $("clave-usuario-nota").textContent = "";
    $("clave-otro-modo").hidden = !clave.otra;
    $("clave-otro-modo").textContent = crear ? "Ya tengo cuenta" : "Todavía no tengo cuenta";
    if (!elegir) setTimeout(() => (clave.otra ? $("clave-usuario") : $("clave")).focus({ preventScroll: true }), 50);
  }
  function abrirClave(p) {
    clave.usuario = p ? p.usuario : ""; clave.nombre = p ? p.nombre : ""; clave.otra = !p;
    const av = $("clave-av");
    av.className = `av xg c-${p ? p.color : "azul"}`; av.textContent = p ? p.avatar : "👋";
    $("clave-usuario-caja").hidden = !!p;
    $("clave-usuario-oculto").hidden = !p;
    $("clave-usuario-oculto").value = clave.usuario;
    $("clave").value = $("clave2").value = $("clave-usuario").value = "";
    mostrar("clave");
  }
  // ¿Ya tiene cuenta? Lo pregunta la función familia-cuenta, así Maritza no tiene que saberlo
  async function elegirPersona(p, boton) {
    boton.classList.add("cargando"); boton.disabled = true;
    let existe = null;
    if (PRUEBA) existe = p.usuario !== "maritza";
    else {
      try {
        const espera = new Promise((_, no) => setTimeout(() => no(new Error("tarde")), 8000));
        const { data, error } = await Promise.race([sb.functions.invoke("familia-cuenta", { body: { accion: "estado", usuario: p.usuario } }), espera]);
        if (!error && data && typeof data.existe === "boolean") existe = data.existe;
      } catch (e) {}
    }
    boton.classList.remove("cargando"); boton.disabled = false;
    abrirClave(p);
    ponerModo(existe == null ? "elegir" : existe ? "entrar" : "crear");
  }
  function otraCuenta() { abrirClave(null); ponerModo("entrar"); }
  $("clave-otro-modo").addEventListener("click", () => ponerModo(clave.modo === "crear" ? "entrar" : "crear"));
  // «María José» → mariajose: se arregla solo, en vez de retar a quien lo escribe con espacios o tildes
  const comoUsuario = (t) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9._-]/g, "").slice(0, 24);
  $("clave-usuario").addEventListener("input", () => {
    const t = $("clave-usuario").value, u = comoUsuario(t);
    $("clave-usuario-nota").textContent = u && u !== t ? `Tu usuario: ${u}` : "";
  });
  // Al crear la cuenta, al salir del campo se dice si ese usuario está libre
  $("clave-usuario").addEventListener("change", async () => {
    const u = ($("clave-usuario").value = comoUsuario($("clave-usuario").value)), nota = $("clave-usuario-nota");
    nota.textContent = "";
    if (clave.modo !== "crear" || !u) return;
    if (!USUARIO.test(u)) { nota.textContent = "Lleva al menos 3 letras o números."; return; }
    let existe = null;
    if (PRUEBA) existe = pruebaOcupado(u);
    else try { const { data } = await sb.functions.invoke("familia-cuenta", { body: { accion: "estado", usuario: u } }); if (data) existe = data.existe; } catch (e) {}
    if (clave.modo !== "crear" || $("clave-usuario").value !== u) return;
    nota.textContent = existe === true ? `«${u}» ya está ocupado: prueba con otro.` : existe === false ? `«${u}» está libre ✓` : "";
  });
  const pruebaOcupado = (u) => YA_TIENEN.concat((C.FAMILIA || []).map((p) => p.usuario)).includes(u);
  $("clave-volver").addEventListener("click", () => mostrar("entrada"));
  document.querySelectorAll("#clave-elegir [data-modo]").forEach((b) => b.addEventListener("click", () => ponerModo(b.dataset.modo)));

  // Botón de ojo: ver u ocultar la contraseña mientras se escribe
  const OJO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const OJO_TACHADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';
  document.querySelectorAll(".ver-clave").forEach((b) => {
    const campo = b.previousElementSibling;
    b.innerHTML = OJO;
    b.addEventListener("click", () => {
      const ver = campo.type === "password";
      campo.type = ver ? "text" : "password";
      b.innerHTML = ver ? OJO_TACHADO : OJO;
      b.setAttribute("aria-pressed", String(ver));
      b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
      campo.focus();
    });
  });
  async function errorDeFuncion(error, data) {
    try { const j = await error.context.json(); if (j && j.error) return j.error; } catch (e) {}
    return (data && data.error) || "No se pudo crear la cuenta. Revisa tu conexión e intenta de nuevo.";
  }
  $("f-clave").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("clave-error"), btn = $("btn-clave");
    const usuario = clave.otra ? comoUsuario($("clave-usuario").value) : clave.usuario;
    const pass = $("clave").value;
    if (!USUARIO.test(usuario)) { err.textContent = clave.modo === "crear" ? "Inventa un usuario de al menos 3 letras o números." : "Escribe tu usuario."; return; }
    if (pass.length < 8) { err.textContent = "La contraseña tiene al menos 8 letras o números."; return; }
    if (clave.modo === "crear" && pass !== $("clave2").value) { err.textContent = "Las dos contraseñas no son iguales."; return; }
    err.textContent = ""; btn.disabled = true;
    if (PRUEBA) {
      btn.disabled = false;
      if (clave.otra && clave.modo === "crear" && pruebaOcupado(usuario)) { err.textContent = "Ese usuario ya está ocupado. Prueba con otro."; return; }
      entrarComoPrueba(usuario, clave.modo === "crear"); return;
    }
    if (clave.modo === "crear") {
      btn.textContent = "Creando tu cuenta…";
      const { data, error } = await sb.functions.invoke("familia-cuenta", { body: { accion: "crear", usuario, clave: pass } });
      if (error || !data || !data.ok) { btn.disabled = false; btn.textContent = "Crear y entrar"; err.textContent = await errorDeFuncion(error, data); return; }
    }
    btn.textContent = "Entrando…";
    const { error } = await sb.auth.signInWithPassword({ email: correoDe(usuario), password: pass });
    btn.disabled = false; btn.textContent = clave.modo === "crear" ? "Crear y entrar" : "Entrar";
    // solo un 400 de Supabase es "contraseña incorrecta"; lo demás (sin red, demasiados intentos) no
    const malos = error && (error.status === 400 || /invalid login credentials/i.test(error.message || ""));
    if (error) err.textContent = malos ? (clave.otra ? "El usuario o la contraseña no son correctos." : "Esa no es la contraseña. Prueba otra vez.") : SIN_CONEXION;
  });

  // ---------- entrar ----------
  let cargadoPara = null;
  function escucharSesion() {
    if (!sb) return;
    sb.auth.onAuthStateChange((ev, session) => {
      user = session ? session.user : null;
      if (!user) { cargadoPara = null; pintarEntrada(); mostrar("entrada"); return; }
      if (cargadoPara === user.id) return;
      cargadoPara = user.id;
      cargarSesion();
    });
  }
  async function cargarSesion() {
    let fila;
    try { fila = await D.entrar({ sb, user }); } catch (e) { aviso(SIN_CONEXION, e); return; }
    if (!fila) { aviso("Esta cuenta no puede entrar al Recreo. Cierra sesión y entra con otra."); return; }
    try {
      prepararCompartido();
      await D.iniciar();
      if (fila.actualizado_en === fila.creado_en) abrirPersonaje(); else entrarApp();
    } catch (e) { aviso("Algo falló al abrir los juegos. Intenta de nuevo.", e); }
  }
  function entrarComoPrueba(quien, nuevo) {
    clave.usuario = quien;
    prepararCompartido(); // antes de los datos de prueba: con esto saben qué día es hoy
    D.entrar({ prueba: true, quien, nuevo }).then(() => {
      user = { id: D.usuarioId(), email: `${quien}@prueba` };
      D.iniciar();
      const yo = D.yo();
      if (yo.actualizado_en === yo.creado_en) abrirPersonaje(); else entrarApp();
    });
  }
  $("aviso-reintentar").addEventListener("click", () => (user ? cargarSesion() : location.reload()));
  $("aviso-salir").addEventListener("click", cerrarSesion);

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const instalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  // ---------- notificaciones: «¡Te toca!» ----------
  // estado(): "si" (activadas), "pedir" (se pueden activar), "instalar" (iPhone: primero hay que ponerla en la pantalla
  // de inicio), "bloqueadas" o "no" (este navegador no puede). pedir() tiene que llamarse desde un toque.
  const avisos = (() => {
    const puede = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const clavePush = () => { const t = C.VAPID_PUBLIC_KEY, r = atob((t + "=".repeat((4 - (t.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
    const sub = async () => { const r = puede() ? await navigator.serviceWorker.getRegistration() : null; return r && r.pushManager ? r.pushManager.getSubscription() : null; };
    async function guardar(s) { const j = s.toJSON(), { error } = await sb.rpc("guardar_push_familia", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); return !error; }
    let prueba = "pedir";
    return {
      async estado() {
        if (PRUEBA) return prueba;
        if (!puede()) return isIOS && !instalada ? "instalar" : "no";
        if (Notification.permission === "denied") return "bloqueadas";
        try { return Notification.permission === "granted" && (await sub()) ? "si" : "pedir"; } catch (e) { return "no"; }
      },
      async pedir() {
        if (PRUEBA) { prueba = "si"; return "si"; }
        if (!puede()) return isIOS && !instalada ? "instalar" : "no";
        const permiso = await Notification.requestPermission();
        if (permiso !== "granted") return permiso === "denied" ? "bloqueadas" : "pedir";
        const r = await navigator.serviceWorker.ready, s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clavePush() }));
        return (await guardar(s)) ? "si" : "pedir";
      },
      // Al entrar: el teléfono queda a nombre de quien lo usa ahora
      async renovar() { if (PRUEBA || !puede() || Notification.permission !== "granted") return; try { const s = await sub(); if (s) await guardar(s); } catch (e) {} },
      async quitar() { if (PRUEBA) { prueba = "pedir"; return; } try { const s = await sub(); if (s) { await sb.from("familia_push").delete().eq("endpoint", s.endpoint); await s.unsubscribe(); } } catch (e) {} },
    };
  })();
  const AVISOS = { si: "Te llega una notificación cuando te toca, aunque tengas la app cerrada", pedir: "Una notificación en el teléfono cuando te toque en el Monopolio", instalar: "En el iPhone, primero pon el Recreo en tu pantalla de inicio y ábrelo desde ahí", bloqueadas: "Están bloqueadas: permítelas en los ajustes del teléfono", no: "Este navegador no puede recibir notificaciones" };
  async function pintarAvisos() {
    const e = await avisos.estado();
    $("aj-avisos").setAttribute("aria-checked", String(e === "si")); $("aj-avisos").disabled = e === "no";
    $("aj-avisos-nota").textContent = AVISOS[e];
  }
  $("aj-avisos").addEventListener("click", async () => {
    const e = await avisos.estado();
    if (e === "si") await avisos.quitar();
    else if (e === "instalar") { toast("Primero ponlo en tu pantalla de inicio 📲"); $("btn-instalar").scrollIntoView({ block: "center" }); return; }
    else { let r = "pedir"; try { r = await avisos.pedir(); } catch (x) {} toast(r === "si" ? "Listo: te avisamos cuando te toque 🔔" : r === "bloqueadas" ? "El teléfono no dio permiso para notificar" : "No se pudieron activar. Revisa tu conexión."); }
    pintarAvisos();
  });

  // Lo que la sala, los juegos y el ranking necesitan de aquí
  function prepararCompartido() {
    window.recreo = {
      sb, toast, lluvia, vibrar, pocoMovimiento, ago, diaHoy, aIso, claveDia, tz, fmt, prueba: PRUEBA, COLORES,
      irA, mudo, avisos,
      get yo() {
        const m = D.yo() || {};
        return { id: m.usuario_id, nombre: m.nombre || "Tú", avatar: m.avatar || "🙂", color: m.color || "azul", colorHex: COLORES[m.color] || COLORES.azul };
      },
    };
  }

  // ---------- elegir personaje y color ----------
  function selector(contPj, contCol, estado, alCambiar) {
    contPj.innerHTML = ""; contCol.innerHTML = "";
    contPj.className = `personajes c-${estado.color}`;
    PERSONAJES.forEach((e) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = e; b.setAttribute("aria-label", `Personaje ${e}`);
      b.setAttribute("aria-pressed", String(e === estado.avatar));
      b.addEventListener("click", () => { estado.avatar = e; alCambiar("avatar"); });
      contPj.append(b);
    });
    Object.keys(COLORES).forEach((c) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `c-${c}`; b.setAttribute("aria-label", `Color ${c}`);
      b.setAttribute("aria-pressed", String(c === estado.color));
      b.addEventListener("click", () => { estado.color = c; alCambiar("color"); });
      contCol.append(b);
    });
  }
  // La base no deja que dos personas se llamen igual
  const repetido = () => (/nombre_ocupado/.test(D.ultimoError() || "") ? "Ya hay alguien con ese nombre. Prueba con otro, o agrégale tu apellido." : "");
  function abrirPersonaje() {
    const yo = D.yo(), dato = (C.FAMILIA || []).find((p) => p.nombre === yo.nombre) || {};
    // (a quien recién llega se le propone un personaje y un color al azar: los cambia si quiere)
    const azar = (l) => l[Math.floor(Math.random() * l.length)], nuevo = !dato.avatar && PERSONAJES.indexOf(yo.avatar) < 0;
    const estado = { avatar: dato.avatar || (nuevo ? azar(PERSONAJES) : yo.avatar), color: dato.color || (nuevo ? azar(Object.keys(COLORES)) : yo.color || "azul"), nombre: yo.nombre };
    $("pj-nombre").value = estado.nombre;
    const pintar = () => {
      const v = $("pj-vista"); v.className = `av xg c-${estado.color}`; v.textContent = estado.avatar;
      $("pj-vista-nombre").textContent = $("pj-nombre").value.trim() || estado.nombre;
      selector($("pj-personajes"), $("pj-colores"), estado, pintar);
    };
    $("pj-nombre").oninput = () => ($("pj-vista-nombre").textContent = $("pj-nombre").value.trim() || estado.nombre);
    $("pj-listo").onclick = async () => {
      const nombre = $("pj-nombre").value.trim();
      if (!nombre) { $("pj-error").textContent = "Escribe tu nombre (como quieres que te vean)."; return; }
      $("pj-listo").disabled = true;
      const fila = await D.editarMiembro({ nombre, avatar: estado.avatar, color: estado.color });
      $("pj-listo").disabled = false;
      if (!fila) { $("pj-error").textContent = repetido() || SIN_CONEXION + (D.ultimoError() ? ` (${D.ultimoError()})` : ""); return; }
      entrarApp(); lluvia("🎉", 18);
    };
    pintar();
    mostrar("personaje");
  }
  $("pj-letra").addEventListener("click", () => ponerLetra(!letraGrande()));

  // ---------- la app ----------
  const TABS = ["juegos", "ranking", "yo"];
  function irA(tab) {
    if (!TABS.includes(tab)) tab = "juegos";
    TABS.forEach((t) => ($("tab-" + t).hidden = t !== tab));
    document.querySelectorAll("#tabs button").forEach((b) => {
      b.classList.toggle("on", b.dataset.tab === tab);
      if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    if (tab === "yo") pintarYo();
    window.dispatchEvent(new CustomEvent("recreo:tab", { detail: tab }));
  }
  document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => irA(b.dataset.tab)));

  let dentro = false;
  function entrarApp() {
    mostrar("app");
    pintarHola(); pintarSonido();
    irA("juegos");
    if (!dentro) { dentro = true; avisos.renovar(); window.dispatchEvent(new Event("recreo:dentro")); }
    else window.dispatchEvent(new Event("recreo:datos"));
  }
  function pintarHola() {
    const yo = window.recreo.yo, av = $("hola-av");
    av.className = `av g c-${yo.color}`; av.textContent = yo.avatar;
    $("hola-titulo").textContent = `¡Hola, ${yo.nombre}!`;
    $("sin-red").hidden = !D.sinRed();
    recordarme();
  }
  // Mandar el link: por el menú de compartir del teléfono o, si no tiene, por WhatsApp
  $("btn-invitar").addEventListener("click", async () => {
    const url = location.origin, texto = `¡Juguemos en el Recreo! 🎲 UNO, Monopolio, batalla naval y más. Crea tu cuenta y búscame: soy «${window.recreo.yo.nombre}».`;
    if (navigator.share) { try { await navigator.share({ title: "Recreo", text: texto, url }); } catch (e) {} return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, "_blank", "noopener");
  });
  window.addEventListener("recreo:datos", () => { if (dentro) { pintarHola(); if (!$("tab-yo").hidden) pintarYo(); } });

  // ---------- Yo ----------
  function pintarYo() {
    const yo = window.recreo.yo;
    $("yo-cab").className = `yo-cab tarjeta c-${yo.color}`;
    $("yo-nombre").textContent = yo.nombre;
    const av = $("yo-av"); av.className = `av xg c-${yo.color}`; av.textContent = yo.avatar;
    if (document.activeElement !== $("yo-nombre-input")) $("yo-nombre-input").value = yo.nombre;
    const estado = { avatar: yo.avatar, color: yo.color };
    selector($("yo-personajes"), $("yo-colores"), estado, async (que) => {
      const fila = await D.editarMiembro(que === "avatar" ? { avatar: estado.avatar } : { color: estado.color });
      if (!fila) { toast("No se pudo guardar. " + SIN_CONEXION); return; }
      pintarYo(); pintarHola();
    });
    ponerLetra(letraGrande()); pintarSonido();
    $("aj-vibrar").setAttribute("aria-checked", String(puedeVibrar()));
    $("f-nueva-clave").hidden = !esDeLaFamilia();
    $("yo-usuario").textContent = PRUEBA ? "Modo prueba" : user ? `Tu usuario: ${(user.email || "").split("@")[0]}` : "";
    renderInstalar(); pintarAvisos();
  }
  $("f-nombre").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = $("yo-nombre-input").value.trim();
    if (!nombre) { toast("Escribe tu nombre"); return; }
    const fila = await D.editarMiembro({ nombre });
    if (!fila) { toast(repetido() || "No se pudo guardar. " + SIN_CONEXION); return; }
    $("yo-nombre-input").blur(); pintarYo(); pintarHola(); toast("Nombre guardado ✓");
  });
  $("aj-letra").addEventListener("click", () => ponerLetra(!letraGrande()));
  $("aj-sonido").addEventListener("click", () => ponerMudo(!mudo()));
  $("aj-vibrar").addEventListener("click", () => {
    anotar("recreo-vibrar", puedeVibrar() ? "0" : "1");
    $("aj-vibrar").setAttribute("aria-checked", String(puedeVibrar()));
    vibrar(40);
  });
  $("f-nueva-clave").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nueva = $("nueva-clave").value;
    if (nueva.length < 8) { toast("La contraseña necesita al menos 8 letras o números"); return; }
    if (PRUEBA) { toast("(prueba) Contraseña cambiada"); $("nueva-clave").value = ""; return; }
    const { error } = await sb.auth.updateUser({ password: nueva });
    if (error) { toast("No se pudo cambiar. " + SIN_CONEXION); return; }
    $("nueva-clave").value = ""; toast("Contraseña cambiada 🔐");
  });
  // Cerrar sesión solo en este teléfono: con el alcance por defecto se cerraría en todos (y Fernando
  // también usan su cuenta en la otra app)
  async function cerrarSesion() {
    if (PRUEBA) { location.replace(location.pathname); return; }
    await avisos.quitar(); // (este teléfono ya no recibe los turnos de quien se va)
    const { error } = await sb.auth.signOut({ scope: "local" });
    if (error) { toast("No se pudo cerrar la sesión. " + SIN_CONEXION); return; }
    try { sessionStorage.clear(); } catch (e) {}
    location.reload();
  }
  $("btn-salir").addEventListener("click", cerrarSesion);

  // ---------- instalar ----------
  let promptInstalar = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); promptInstalar = e; renderInstalar(); });
  window.addEventListener("appinstalled", () => { promptInstalar = null; toast("¡Listo! El Recreo ya está en tu pantalla 🎉"); renderInstalar(); });
  function renderInstalar() {
    $("btn-instalar").hidden = !promptInstalar;
    $("btn-instalar-entrada").hidden = !promptInstalar;
    $("instalar-estado").textContent = instalada ? "Ya lo estás usando desde tu pantalla de inicio ✓"
      : promptInstalar ? "Así lo abres con su propio ícono, como una app."
      : isIOS ? "En Safari, toca Compartir y luego «Agregar a pantalla de inicio»."
      : "En el menú del navegador (⋮), elige «Instalar app» o «Agregar a pantalla de inicio».";
  }
  const instalar = async () => { if (!promptInstalar) return; promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; renderInstalar(); };
  $("btn-instalar").addEventListener("click", instalar);
  $("btn-instalar-entrada").addEventListener("click", instalar);
  renderInstalar();

  // ---------- al volver a la app ----------
  let ocultaDesde = 0;
  async function ponerseAlDia() {
    if (!dentro) return;
    await D.alDia();
    window.dispatchEvent(new Event("recreo:aldia"));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { ocultaDesde = Date.now(); return; }
    if (ocultaDesde && Date.now() - ocultaDesde > 30000) ponerseAlDia();
  });
  window.addEventListener("online", ponerseAlDia);

  // ---------- arranque ----------
  // Se espera a que corran todos los scripts (la sala, los juegos y el ranking escuchan "recreo:dentro")
  function arrancar() {
    // si un archivo no cargó (navegador muy viejo o sin red), se dice claro en vez de quedarse a medias
    if (!window.RecreoDatos || !window.RecreoJuegos || (!PRUEBA && !window.supabase)) {
      aviso("Este navegador no pudo abrir el Recreo. Prueba abrirlo en Google Chrome, o revisa tu conexión.");
      return;
    }
    if (PRUEBA) {
      $("franja-prueba").hidden = false;
      $("salir-prueba").addEventListener("click", () => location.replace(location.pathname));
      if (pruebaQuien) entrarComoPrueba(pruebaQuien, pruebaNuevo); else mostrar("entrada");
    } else if (!sb) aviso(SIN_CONEXION);
    else escucharSesion();
  }
  // (mientras corren los scripts con defer el documento ya está "interactive": DOMContentLoaded llega después de todos)
  if (document.readyState === "complete") arrancar(); else document.addEventListener("DOMContentLoaded", arrancar);
})();
