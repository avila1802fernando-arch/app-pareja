// Seguimiento 🌿🌡️ · lo que se usa entre una sesión y otra
// 1. Tus herramientas, dentro de «Tu espacio» (psicologo.js las llama cuando arma su cuaderno): ¿cómo estás hoy?,
//    la revisión de cada dos semanas (PHQ-9, GAD-7 y WHO-5), tu avance en gráficos, tu plan de seguridad y un
//    recordatorio diario si lo quieres. Solo existen en la cuenta que tiene su espacio, y las lee solo esa persona
//    (y su psicólogo, la función `psicologo`). Base: supabase/psicologo.sql.
// 2. El termómetro de la relación, en la tarjeta de las sesiones de pareja (sesion.js): cuatro preguntas cada dos
//    semanas (CSI-4). Lo ven los dos y Claude, el moderador. Base: supabase/termometro.sql.
// Los cuestionarios son de uso libre y se usan en todo el mundo para ver el avance: no son un diagnóstico.
(() => {
  "use strict";
  const CADA_DIAS = 14; // la revisión y el termómetro: cada dos semanas

  // ---------- piezas comunes ----------
  const nodo = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const boton = (txt, cls) => { const b = nodo("button", cls, txt); b.type = "button"; return b; };
  const poner = (e, txt) => { if (e.textContent !== txt) e.textContent = txt; };
  const SVG = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs = {}) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const DIA_MS = 86400000;
  const utcDe = (k) => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const claveDe = (ms) => new Date(ms).toISOString().slice(0, 10);
  const diasDesde = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / DIA_MS);
  const enDias = (n) => (n <= 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`);
  const haceDias = (n) => (n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`);
  const num = (n) => String(n).replace(".", ",");
  const fechaDia = (k, opts = { weekday: "short", day: "numeric", month: "short" }) =>
    new Date(utcDe(k)).toLocaleDateString("es", { ...opts, timeZone: "UTC" });

  // Líneas de ayuda según dónde vive (las mismas que tiene el psicólogo en sus instrucciones)
  const LINEAS = {
    ec: { pais: "Ecuador", lineas: [["Emergencias (ECU 911)", "911", "911"], ["Apoyo en crisis de salud mental (MSP)", "171, opción 6", "171"]] },
    cl: { pais: "Chile", lineas: [["Prevención del suicidio, gratis y las 24 horas", "*4141", null], ["Salud Responde", "600 360 7777", "6003607777"], ["Urgencias médicas (SAMU)", "131", "131"]] },
  };
  const ZONA_PAIS = { "America/Guayaquil": "ec", "Pacific/Galapagos": "ec", "America/Santiago": "cl", "America/Punta_Arenas": "cl" };
  function cajaLineas(tz, titulo) {
    const d = nodo("div", "sg-lineas");
    if (titulo) d.append(nodo("p", "sg-lineas-t", titulo));
    const mio = ZONA_PAIS[tz];
    const paises = mio ? [mio] : ["ec", "cl"];
    for (const k of paises) {
      const { pais, lineas } = LINEAS[k];
      if (!mio) d.append(nodo("p", "sg-pais", pais));
      const ul = nodo("ul");
      for (const [que, numero, tel] of lineas) {
        const li = nodo("li");
        const n = tel ? nodo("a", "sg-tel", numero) : nodo("b", "sg-tel", numero);
        if (tel) n.href = `tel:${tel}`;
        li.append(n, nodo("span", null, que)); ul.append(li);
      }
      d.append(ul);
    }
    if (!mio) d.append(nodo("p", "small-note", "Si estás en otro país: el número de emergencias de ahí."));
    return d;
  }

  // Un gráfico de líneas sobrio: 2px, puntos con su anillo, la grilla apenas visible, el último valor al final y, al
  // tocar o pasar el dedo, el dato más cercano. Debajo, «Ver los números» (lo mismo en una tabla).
  //   series: [{ nombre, clase, puntos: [{ t, y, nota? }] }]   min/max/marcas: el eje   umbrales: [{ y, texto }]
  function grafico({ titulo, series, min, max, marcas, umbrales = [], area = false, desde = null, hasta = null, fechaDe, valorDe = (p) => num(p.y) }) {
    const W = 340, H = 172, iz = 28, de = 30, ar = 12, ab = 24;
    const fig = nodo("figure", "gf");
    const todos = series.flatMap((s) => s.puntos.map((p) => ({ ...p, serie: s })));
    if (!todos.length) return fig;
    let t0 = desde ?? Math.min(...todos.map((p) => p.t)), t1 = hasta ?? Math.max(...todos.map((p) => p.t));
    if (t1 - t0 < DIA_MS) { t0 -= 3 * DIA_MS; t1 += 3 * DIA_MS; } // un solo punto: queda al medio
    const X = (t) => iz + ((t - t0) / (t1 - t0)) * (W - iz - de);
    const Y = (y) => ar + (1 - (y - min) / (max - min)) * (H - ar - ab);
    const s = svg("svg", { class: "gf-lienzo", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": titulo, tabindex: "0", focusable: "true" });

    for (const m of marcas) {
      s.append(svg("line", { class: "gf-grilla", x1: iz, x2: W - de, y1: Y(m), y2: Y(m) }));
      const t = svg("text", { class: "gf-eje", x: iz - 6, y: Y(m) + 3.5, "text-anchor": "end" }); t.textContent = num(m); s.append(t);
    }
    // la etiqueta de cada umbral va junto a su línea donde no la cruce ningún punto ni ninguna línea de datos:
    // arriba a la izquierda, arriba a la derecha, abajo a la izquierda o abajo a la derecha (la primera que esté libre)
    const alturaEn = (ps, x) => { // dónde pasa la línea de una serie en x (null si ahí no hay línea)
      for (let i = 1; i < ps.length; i++) {
        const xa = X(ps[i - 1].t), xb = X(ps[i].t);
        if (x >= xa && x <= xb) return xb === xa ? Y(ps[i].y) : Y(ps[i - 1].y) + ((x - xa) / (xb - xa)) * (Y(ps[i].y) - Y(ps[i - 1].y));
      }
      return null;
    };
    const ordenadas = series.map((se) => [...se.puntos].sort((a, b) => a.t - b.t));
    const libre = (yc, x0, x1) => !todos.some((p) => X(p.t) > x0 - 8 && X(p.t) < x1 + 8 && Math.abs(Y(p.y) - yc) < 10)
      && !ordenadas.some((ps) => { for (let x = x0; x <= x1; x += 4) { const h = alturaEn(ps, x); if (h != null && Math.abs(h - yc) < 7) return true; } return false; });
    for (const u of umbrales) {
      s.append(svg("line", { class: "gf-umbral", x1: iz, x2: W - de, y1: Y(u.y), y2: Y(u.y) }));
      const largo = u.texto.length * 5.2 + 8, y = Y(u.y);
      const lugares = [[false, -4], [true, -4], [false, 12], [true, 12]]; // [a la derecha, desplazamiento vertical]
      const [derecha, dy] = lugares.find(([d, v]) => libre(y + v - 3.5, d ? W - de - largo : iz, d ? W - de : iz + largo)) || lugares[0];
      const t = svg("text", { class: "gf-umbral-t", x: derecha ? W - de - 4 : iz + 4, y: y + dy, "text-anchor": derecha ? "end" : "start" });
      t.textContent = u.texto; s.append(t);
    }
    // las fechas de las puntas, abajo
    for (const [t, ancla] of [[t0, "start"], [t1, "end"]]) {
      const e = svg("text", { class: "gf-eje", x: ancla === "start" ? iz : W - de, y: H - 6, "text-anchor": ancla }); e.textContent = fechaDe(t); s.append(e);
    }
    const capa = svg("g");
    s.append(capa);
    for (const se of series) {
      const ps = [...se.puntos].sort((a, b) => a.t - b.t);
      if (!ps.length) continue;
      const g = svg("g", { class: `gf-serie ${se.clase || ""}` });
      const d = ps.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join("");
      if (area && ps.length > 1) g.append(svg("path", { class: "gf-area", d: `${d}L${X(ps.at(-1).t).toFixed(1)},${Y(min)}L${X(ps[0].t).toFixed(1)},${Y(min)}Z` }));
      if (ps.length > 1) g.append(svg("path", { class: "gf-linea", d }));
      for (const p of ps) g.append(svg("circle", { class: "gf-punto", cx: X(p.t), cy: Y(p.y), r: 4 }));
      capa.append(g);
    }
    // el último valor de cada serie, al lado de su punto (si dos quedan muy juntos, mejor ninguno: lo dicen la leyenda y el toque)
    const finales = series.filter((se) => se.puntos.length).map((se) => { const p = [...se.puntos].sort((a, b) => a.t - b.t).at(-1); return { p, y: Y(p.y), x: X(p.t) }; });
    const juntos = finales.length > 1 && finales.some((a, i) => finales.some((b, j) => i < j && Math.abs(a.y - b.y) < 13 && Math.abs(a.x - b.x) < 30));
    if (!juntos) for (const f of finales) {
      const t = svg("text", { class: "gf-final", x: f.x + 8, y: f.y + 4 }); t.textContent = valorDe(f.p); s.append(t);
    }
    // el toque: una línea vertical que busca el punto más cercano y una notita con el dato
    const cruz = svg("line", { class: "gf-cruz", y1: ar, y2: H - ab, visibility: "hidden" });
    const marca = svg("circle", { class: "gf-marca", r: 6, visibility: "hidden" });
    s.append(cruz, marca);
    const tip = nodo("div", "gf-tip"); tip.hidden = true; tip.setAttribute("aria-hidden", "true");
    const orden = [...todos].sort((a, b) => a.t - b.t || a.y - b.y);
    let actual = -1;
    const mostrar = (i) => {
      actual = i;
      if (i < 0) { cruz.setAttribute("visibility", "hidden"); marca.setAttribute("visibility", "hidden"); tip.hidden = true; return; }
      const p = orden[i], x = X(p.t), y = Y(p.y);
      cruz.setAttribute("x1", x); cruz.setAttribute("x2", x); cruz.setAttribute("visibility", "visible");
      marca.setAttribute("cx", x); marca.setAttribute("cy", y); marca.setAttribute("class", `gf-marca ${p.serie.clase || ""}`); marca.setAttribute("visibility", "visible");
      tip.textContent = "";
      const v = nodo("strong", null, valorDe(p));
      tip.append(v, nodo("span", null, `${series.length > 1 ? `${p.serie.nombre} · ` : ""}${fechaDe(p.t)}${p.nota ? ` · ${p.nota}` : ""}`));
      tip.hidden = false;
      tip.style.left = `${Math.min(80, Math.max(20, (x / W) * 100))}%`;
      tip.style.top = `${(y / H) * 100}%`;
    };
    const cercano = (sx, sy) => {
      let mejor = -1, dist = Infinity;
      orden.forEach((p, i) => { const d = Math.abs(X(p.t) - sx) * 3 + Math.abs(Y(p.y) - sy) * 0.4; if (d < dist) { dist = d; mejor = i; } });
      return mejor;
    };
    const desdeEvento = (e) => { const r = s.getBoundingClientRect(); mostrar(cercano(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H)); };
    s.addEventListener("pointermove", desdeEvento);
    s.addEventListener("pointerdown", desdeEvento);
    s.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") mostrar(-1); });
    s.addEventListener("blur", () => mostrar(-1));
    s.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        mostrar(actual < 0 ? orden.length - 1 : Math.max(0, Math.min(orden.length - 1, actual + (e.key === "ArrowRight" ? 1 : -1))));
      } else if (e.key === "Escape") mostrar(-1);
    });
    fig.append(s, tip);

    // la tabla: todo lo que dice el gráfico, sin tener que tocarlo
    const det = nodo("details", "gf-tabla");
    det.append(nodo("summary", null, "Ver los números"));
    const tabla = nodo("table");
    const cab = nodo("tr");
    cab.append(nodo("th", null, "Fecha"));
    if (series.length > 1) cab.append(nodo("th", null, "Quién"));
    cab.append(nodo("th", null, "Valor"));
    tabla.append(cab);
    for (const p of [...orden].reverse()) {
      const tr = nodo("tr");
      tr.append(nodo("td", null, fechaDe(p.t)));
      if (series.length > 1) tr.append(nodo("td", null, p.serie.nombre));
      tr.append(nodo("td", null, `${valorDe(p)}${p.nota ? ` · ${p.nota}` : ""}`));
      tabla.append(tr);
    }
    det.append(tabla);
    fig.append(det);
    return fig;
  }

  // Leyenda para dos o más series: una rayita del color de cada una (el texto, con la tinta de siempre)
  function leyenda(series) {
    const ul = nodo("ul", "gf-leyenda");
    for (const s of series) { const li = nodo("li", s.clase); li.append(nodo("i"), nodo("span", null, s.nombre)); ul.append(li); }
    return ul;
  }

  // =====================================================================
  // 1. TUS HERRAMIENTAS (Tu espacio)
  // =====================================================================
  const Herr = (() => {
    let X = null, card = null, el = null, trato = "el", listo = false;
    let diario = [], revisiones = [], plan = null, recordatorio = null;
    const g = (el_, ella) => (trato === "ella" ? ella : el_);

    const EMOCIONES = ["alegría", "calma", "gratitud", "ilusión", "cariño", "orgullo", "esperanza", "cansancio",
      "estrés", "ansiedad", "tristeza", "soledad", "rabia", "frustración", "miedo", "culpa"];
    const FRECUENCIA = ["Ningún día", "Varios días", "Más de la mitad de los días", "Casi todos los días"];
    const TIEMPO = ["Nunca", "De vez en cuando", "Menos de la mitad del tiempo", "Más de la mitad del tiempo", "La mayor parte del tiempo", "Todo el tiempo"];
    // Los tres cuestionarios (adaptados a «tú»). Los puntajes y sus tramos son los de siempre.
    const CUESTIONARIOS = () => [
      {
        tipo: "phq9", nombre: "Ánimo", sigla: "PHQ-9", max: 27, opciones: FRECUENCIA,
        tallo: "En las últimas dos semanas, ¿con qué frecuencia te ha pasado esto?",
        tramos: [[4, "Mínimo"], [9, "Leve"], [14, "Moderado"], [19, "Moderadamente alto"], [27, "Alto"]],
        umbrales: [{ y: 5, texto: "leve · 5" }, { y: 10, texto: "moderado · 10" }, { y: 20, texto: "alto · 20" }], marcas: [0, 27], mejor: "abajo",
        preguntas: [
          "Tener poco interés o placer en hacer las cosas",
          g("Sentirte decaído, deprimido o sin esperanza", "Sentirte decaída, deprimida o sin esperanza"),
          g("Tener dificultad para dormirte o para mantenerte dormido, o dormir demasiado", "Tener dificultad para dormirte o para mantenerte dormida, o dormir demasiado"),
          g("Sentirte cansado o con poca energía", "Sentirte cansada o con poca energía"),
          "Tener poco apetito o comer en exceso",
          g("Sentirte mal contigo mismo: que eres un fracaso o que te has fallado a ti mismo o a tu familia", "Sentirte mal contigo misma: que eres un fracaso o que te has fallado a ti misma o a tu familia"),
          "Tener dificultad para concentrarte en cosas como leer o ver televisión",
          g("Moverte o hablar tan lento que otros lo podrían haber notado, o lo contrario: estar tan inquieto que te has movido mucho más de lo normal",
            "Moverte o hablar tan lento que otros lo podrían haber notado, o lo contrario: estar tan inquieta que te has movido mucho más de lo normal"),
          g("Pensar que estarías mejor muerto, o pensar en hacerte daño de alguna manera", "Pensar que estarías mejor muerta, o pensar en hacerte daño de alguna manera"),
        ],
      },
      {
        tipo: "gad7", nombre: "Ansiedad", sigla: "GAD-7", max: 21, opciones: FRECUENCIA,
        tallo: "En las últimas dos semanas, ¿con qué frecuencia te ha pasado esto?",
        tramos: [[4, "Mínima"], [9, "Leve"], [14, "Moderada"], [21, "Alta"]],
        umbrales: [{ y: 5, texto: "leve · 5" }, { y: 10, texto: "moderada · 10" }, { y: 15, texto: "alta · 15" }], marcas: [0, 21], mejor: "abajo",
        preguntas: [
          g("Sentirte nervioso, ansioso o con los nervios de punta", "Sentirte nerviosa, ansiosa o con los nervios de punta"),
          "No poder dejar de preocuparte, o no poder controlar la preocupación",
          "Preocuparte demasiado por distintas cosas",
          "Tener dificultad para relajarte",
          g("Estar tan inquieto que te cuesta quedarte quieto", "Estar tan inquieta que te cuesta quedarte quieta"),
          "Molestarte o irritarte con facilidad",
          "Sentir miedo, como si algo terrible fuera a pasar",
        ],
      },
      {
        tipo: "who5", nombre: "Bienestar", sigla: "WHO-5", max: 100, opciones: TIEMPO,
        tallo: "En las últimas dos semanas…",
        tramos: [[28, "Muy bajo"], [50, "Bajo"], [100, "Bueno"]],
        umbrales: [{ y: 28, texto: "muy bajo · 28" }, { y: 50, texto: "bajo · 50" }], marcas: [0, 100], mejor: "arriba",
        preguntas: [
          "Me he sentido alegre y de buen humor",
          g("Me he sentido tranquilo y relajado", "Me he sentido tranquila y relajada"),
          g("Me he sentido activo y con energía", "Me he sentido activa y con energía"),
          g("Me he despertado fresco y descansado", "Me he despertado fresca y descansada"),
          "Mi vida diaria ha estado llena de cosas que me interesan",
        ],
      },
    ];
    const tramo = (c, n) => (c.tramos.find(([hasta]) => n <= hasta) || ["", ""])[1];
    const PLAN = () => [
      ["senales", "Mis señales de alerta", "Pensamientos, sensaciones o situaciones que me avisan que se viene un momento difícil."],
      ["calmarme", "Lo que me calma por mi cuenta", g("Cosas que puedo hacer solo para sentirme un poco mejor: una ducha, caminar, música, respirar lento…", "Cosas que puedo hacer sola para sentirme un poco mejor: una ducha, caminar, música, respirar lento…")],
      ["distraerme", "Personas y lugares que me distraen", g("Con quién puedo estar o adónde puedo ir para no quedarme solo con lo que siento.", "Con quién puedo estar o adónde puedo ir para no quedarme sola con lo que siento.")],
      ["pedir_ayuda", "A quién le pido ayuda", "Personas de confianza a las que puedo contarles que estoy mal, con su teléfono."],
      ["profesionales", "Profesionales y líneas de ayuda", "Mi psicólogo o mi médico, y las líneas de ayuda de donde estoy (están arriba)."],
      ["entorno", "Cómo hago mi entorno más seguro", "Alejar lo que podría usar para hacerme daño, o pedirle a alguien que lo guarde."],
      ["razones", "Mis razones para vivir", "Lo que más me importa y por qué quiero seguir."],
    ];
    const ICONOS = {
      hoy: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.6 14.2c1.8 2 5 2 6.8 0M9.2 9.8h.01M14.8 9.8h.01"/></svg>',
      revision: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 3.5h6v2.5H9zM8.5 11l1.5 1.5 3-3M8.5 16h7"/></svg>',
      avance: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5h16"/><path d="m5.5 15 4-4.5 3.5 2.5 5.5-6.5"/><circle cx="18.5" cy="6.5" r="1"/></svg>',
      plan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 5 6.2v5.3c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6.2z"/><path d="M12 15.5s-3-1.8-3-3.9a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 2.1-3 3.9-3 3.9z"/></svg>',
    };

    const hoyK = () => X.diaHoy();
    const deHoy = () => diario.find((d) => d.dia === hoyK()) || null;
    const ultimaRevision = () => revisiones.reduce((m, r) => (!m || r.creado_en > m ? r.creado_en : m), null);
    const ultimas = (tipo, n = 2) => revisiones.filter((r) => r.tipo === tipo).slice(-n);

    // ---------- armar ----------
    function montar() {
      el = {};
      const nav = nodo("nav", "pc-herr"); nav.setAttribute("aria-label", "Tus herramientas");
      const ficha = (clave, titulo) => {
        const b = boton(null, `ph-ficha ph-${clave}`);
        b.innerHTML = ICONOS[clave];
        const t = nodo("span", "ph-txt"); t.append(nodo("b", null, titulo), nodo("small"));
        b.append(t); nav.append(b);
        return b;
      };
      Object.assign(el, {
        nav, fHoy: ficha("hoy", "¿Cómo estás hoy?"), fRev: ficha("revision", "Tu revisión"),
        fAvance: ficha("avance", "Tu avance"), fPlan: ficha("plan", "Plan de seguridad"),
      });
      const antes = card.querySelector(".pc-botones");
      if (antes) antes.before(nav); else card.querySelector(".pc-tapa").append(nav);
      el.fHoy.addEventListener("click", abrirHoy);
      el.fRev.addEventListener("click", abrirRevision);
      el.fAvance.addEventListener("click", abrirAvance);
      el.fPlan.addEventListener("click", abrirPlan);
      montarHoy(); montarRevision(); montarAvance(); montarPlan();
    }
    const dlg = (id, html) => {
      const d = nodo("dialog", `dlg psico sg ${id}`); d.id = id; d.setAttribute("aria-labelledby", `${id}-t`);
      d.innerHTML = `<div class="stack">${html}</div>`; document.body.append(d);
      d.querySelectorAll(".sg-cerrar").forEach((b) => b.addEventListener("click", () => d.close()));
      return d;
    };

    function pintar() {
      if (!el) return;
      const h = deHoy();
      poner(el.fHoy.querySelector("small"), h ? `Hoy: ${h.animo} de 10` : "Anotarlo toma un minuto");
      el.fHoy.classList.toggle("hecho", !!h);
      const ult = ultimaRevision();
      const falta = ult ? CADA_DIAS - diasDesde(ult) : 0;
      poner(el.fRev.querySelector("small"), !ult ? "Cada dos semanas" : falta <= 0 ? "Te toca hoy" : `La próxima, ${enDias(falta)}`);
      el.fRev.classList.toggle("toca", !ult || falta <= 0);
      const dias30 = diario.filter((d) => utcDe(d.dia) > utcDe(hoyK()) - 30 * DIA_MS).length;
      poner(el.fAvance.querySelector("small"), dias30 || revisiones.length ? `${dias30} ${dias30 === 1 ? "día anotado" : "días anotados"} este mes` : "Tus gráficos");
      poner(el.fPlan.querySelector("small"), plan ? "Lo tienes a mano" : "Para un momento difícil");
    }

    // ---------- ¿cómo estás hoy? ----------
    function montarHoy() {
      const d = dlg("dlg-psico-hoy", `
        <h2 id="dlg-psico-hoy-t">¿Cómo estás hoy?</h2>
        <p class="small-note">Un minuto para ti. Lo lees solo tú, y tu psicólogo lo tiene en cuenta en tu próxima sesión.</p>
        <label class="sg-campo"><span>Día</span><select class="hd-dia"></select></label>
        <fieldset class="hd-animo"><legend>Tu ánimo, del 0 al 10</legend><div class="hd-escala"></div>
          <div class="hd-extremos" aria-hidden="true"><span>Muy mal</span><span>Muy bien</span></div></fieldset>
        <fieldset class="hd-emos"><legend>¿Qué sientes? <small>(hasta 6)</small></legend><div class="sg-chips"></div></fieldset>
        <label class="sg-campo"><span>Algo que quieras anotar <small>(si quieres)</small></span><textarea class="hd-nota" rows="3" maxlength="600" placeholder="Lo que pasó, lo que pensaste…"></textarea></label>
        <button type="button" class="hd-guardar" disabled>Guardar</button>
        <div class="hd-rec">
          <label class="sg-campo"><span>Recordármelo cada día</span><select class="hd-hora"><option value="">No, gracias</option></select></label>
          <p class="small-note">Te llega un aviso solo a ti, que dice «Un momento para ti» sin contar de qué se trata (si tienes activadas las notificaciones de la app).</p>
        </div>
        <button type="button" class="link sg-cerrar">Cerrar</button>`);
      el.hoy = d;
      const escala = d.querySelector(".hd-escala");
      for (let i = 0; i <= 10; i++) {
        const l = nodo("label", "hd-n");
        const r = nodo("input"); r.type = "radio"; r.name = "hd-animo"; r.value = String(i);
        l.append(r, nodo("span", null, String(i))); escala.append(l);
      }
      const chips = d.querySelector(".sg-chips");
      for (const e of EMOCIONES) {
        const l = nodo("label", "sg-chip");
        const c = nodo("input"); c.type = "checkbox"; c.value = e;
        l.append(c, nodo("span", null, e)); chips.append(l);
      }
      const hora = d.querySelector(".hd-hora");
      for (let h = 6; h <= 23; h++) { const o = nodo("option", null, `A las ${h}:00`); o.value = String(h); hora.append(o); }
      escala.addEventListener("change", () => { d.querySelector(".hd-guardar").disabled = false; });
      chips.addEventListener("change", (ev) => {
        const marcadas = chips.querySelectorAll("input:checked");
        if (marcadas.length > 6) { ev.target.checked = false; X.toast("Hasta 6: elige las que más pesan hoy"); }
      });
      d.querySelector(".hd-dia").addEventListener("change", (ev) => llenarHoy(ev.target.value));
      d.querySelector(".hd-guardar").addEventListener("click", guardarHoy);
      hora.addEventListener("change", ponerRecordatorio);
    }
    function abrirHoy() {
      const sel = el.hoy.querySelector(".hd-dia");
      sel.textContent = "";
      const hoy = utcDe(hoyK());
      for (let i = 0; i < 7; i++) {
        const k = claveDe(hoy - i * DIA_MS);
        const ya = diario.find((x) => x.dia === k);
        const o = nodo("option", null, `${i === 0 ? "Hoy" : i === 1 ? "Ayer" : fechaDia(k, { weekday: "long", day: "numeric" })}${ya ? ` · ${ya.animo} de 10` : ""}`);
        o.value = k; sel.append(o);
      }
      llenarHoy(hoyK());
      el.hoy.querySelector(".hd-hora").value = recordatorio ? String(recordatorio.hora) : "";
      el.hoy.showModal();
    }
    function llenarHoy(k) {
      const d = el.hoy, x = diario.find((y) => y.dia === k);
      d.querySelector(".hd-dia").value = k;
      d.querySelectorAll(".hd-escala input").forEach((r) => { r.checked = !!x && Number(r.value) === x.animo; });
      d.querySelectorAll(".sg-chips input").forEach((c) => { c.checked = !!x && (x.emociones || []).includes(c.value); });
      d.querySelector(".hd-nota").value = (x && x.nota) || "";
      d.querySelector(".hd-guardar").disabled = !x;
      poner(d.querySelector(".hd-guardar"), x ? "Guardar los cambios" : "Guardar");
    }
    async function guardarHoy() {
      const d = el.hoy, b = d.querySelector(".hd-guardar");
      const r = d.querySelector(".hd-escala input:checked");
      if (!r) return;
      b.disabled = true;
      const { data, error } = await X.sb.rpc("psico_anotar_dia", {
        p_dia: d.querySelector(".hd-dia").value, p_animo: Number(r.value),
        p_emociones: [...d.querySelectorAll(".sg-chips input:checked")].map((c) => c.value),
        p_nota: d.querySelector(".hd-nota").value,
      });
      b.disabled = false;
      if (error || !data || !data.dia) { X.toast("No se pudo guardar. Revisa tu conexión e intenta otra vez."); return; }
      diario = diario.filter((x) => x.dia !== data.dia).concat(data).sort((a, b2) => a.dia.localeCompare(b2.dia));
      d.close(); pintar();
      X.toast(data.animo <= 3 ? "Anotado. Si hoy pesa mucho, cuéntaselo a tu psicólogo 🌿" : "Anotado 🌿");
    }
    async function ponerRecordatorio(ev) {
      const v = ev.target.value;
      const { error } = await X.sb.rpc("psico_poner_recordatorio", { p_hora: v === "" ? null : Number(v) });
      if (error) { X.toast("No se pudo cambiar el recordatorio. Intenta otra vez."); ev.target.value = recordatorio ? String(recordatorio.hora) : ""; return; }
      recordatorio = v === "" ? null : { hora: Number(v) };
      X.toast(v === "" ? "Listo, sin recordatorio" : `Listo: cada día a las ${v}:00 te llega «Un momento para ti» 🌿`);
    }

    // ---------- la revisión de cada dos semanas ----------
    let rv = null; // { lista, i, resp: {phq9:[],...}, guardados: Set, antes: [...] }
    function montarRevision() {
      const d = dlg("dlg-psico-revision", `
        <div class="rv-intro">
          <h2 id="dlg-psico-revision-t">Tu revisión</h2>
          <p>Tres cuestionarios breves sobre tu ánimo, tu ansiedad y tu bienestar en las últimas dos semanas: 21 preguntas, unos tres minutos.</p>
          <p class="small-note">Son los que usan los psicólogos en todo el mundo para ver cómo va alguien con el tiempo: no son un diagnóstico. Lo lees solo tú y tu psicólogo. Si haces uno y cierras, ese queda guardado.</p>
          <button type="button" class="rv-empezar">Empezar</button>
        </div>
        <div class="rv-preg" hidden>
          <div class="rv-barra" aria-hidden="true"><span></span></div>
          <p class="rv-cuenta"></p>
          <p class="rv-tallo"></p>
          <h3 class="rv-texto" tabindex="-1"></h3>
          <div class="rv-opciones" role="group"></div>
          <button type="button" class="link rv-atras">Pregunta anterior</button>
        </div>
        <div class="rv-alerta" hidden>
          <h3>Gracias por contarlo</h3>
          <p class="rv-alerta-txt"></p>
          <div class="rv-alerta-lineas"></div>
          <p class="small-note">Cuéntaselo también a tu psicólogo en tu próxima sesión y, si puedes, hoy a alguien de confianza. Tu plan de seguridad te puede servir para un momento así.</p>
          <button type="button" class="rv-seguir">Seguir con la revisión</button>
          <button type="button" class="link rv-al-plan">Ver mi plan de seguridad</button>
        </div>
        <div class="rv-fin" hidden>
          <h3 tabindex="-1">Listo, gracias</h3>
          <ul class="rv-resultados"></ul>
          <p class="small-note rv-consejo"></p>
          <button type="button" class="rv-ver">Ver tu avance</button>
        </div>
        <button type="button" class="link sg-cerrar">Cerrar</button>`);
      el.rev = d;
      d.querySelector(".rv-empezar").addEventListener("click", () => { mostrarParte("preg"); pintarPregunta(); });
      d.querySelector(".rv-atras").addEventListener("click", () => { if (rv && rv.i > 0) { rv.i--; pintarPregunta(); } });
      d.querySelector(".rv-seguir").addEventListener("click", () => { mostrarParte("preg"); siguiente(); });
      d.querySelector(".rv-al-plan").addEventListener("click", () => { d.close(); abrirPlan(); });
      d.querySelector(".rv-ver").addEventListener("click", () => { d.close(); abrirAvance(); });
      d.querySelector(".rv-opciones").addEventListener("click", (ev) => {
        const b = ev.target.closest("button[data-v]");
        if (b) responder(Number(b.dataset.v));
      });
      d.querySelector(".rv-alerta-lineas").append(cajaLineas(X.miTz(), "Si estás en peligro ahora, llama:"));
    }
    function mostrarParte(p) {
      for (const k of ["intro", "preg", "alerta", "fin"]) el.rev.querySelector(`.rv-${k}`).hidden = k !== p;
    }
    function abrirRevision() {
      const cs = CUESTIONARIOS();
      rv = { cs, lista: cs.flatMap((c) => c.preguntas.map((texto, j) => ({ c, j, texto }))), i: 0, resp: {}, guardados: new Set(), antes: [...revisiones] };
      for (const c of cs) rv.resp[c.tipo] = [];
      mostrarParte("intro");
      el.rev.showModal();
    }
    function pintarPregunta() {
      const d = el.rev, q = rv.lista[rv.i], total = rv.lista.length;
      d.querySelector(".rv-barra span").style.width = `${(rv.i / total) * 100}%`;
      poner(d.querySelector(".rv-cuenta"), `${q.c.nombre} · pregunta ${rv.i + 1} de ${total}`);
      poner(d.querySelector(".rv-tallo"), q.c.tallo);
      const h = d.querySelector(".rv-texto"); poner(h, q.texto);
      const ops = d.querySelector(".rv-opciones"); ops.textContent = "";
      ops.setAttribute("aria-label", q.texto);
      const marcada = rv.resp[q.c.tipo][q.j];
      q.c.opciones.forEach((o, v) => {
        const b = boton(o, "rv-op"); b.dataset.v = String(v);
        b.setAttribute("aria-pressed", String(marcada === v));
        ops.append(b);
      });
      d.querySelector(".rv-atras").hidden = rv.i === 0;
      h.focus({ preventScroll: true });
    }
    async function responder(v) {
      const q = rv.lista[rv.i], c = q.c;
      rv.resp[c.tipo][q.j] = v;
      // al terminar cada cuestionario, se guarda (si cierras a la mitad, lo terminado queda)
      if (q.j === c.preguntas.length - 1) guardarCuestionario(c);
      // la pregunta 9 del PHQ-9: si marcó algo, primero los teléfonos de ayuda
      if (c.tipo === "phq9" && q.j === 8 && v > 0) {
        poner(el.rev.querySelector(".rv-alerta-txt"), `Marcaste que has tenido pensamientos de estar mejor ${g("muerto", "muerta")} o de hacerte daño. Es importante, y no tienes que cargarlo ${g("solo", "sola")}.`);
        mostrarParte("alerta");
        el.rev.querySelector(".rv-alerta h3").setAttribute("tabindex", "-1");
        el.rev.querySelector(".rv-alerta h3").focus();
        return;
      }
      siguiente();
    }
    function siguiente() {
      if (rv.i < rv.lista.length - 1) { rv.i++; pintarPregunta(); return; }
      terminarRevision();
    }
    async function guardarCuestionario(c) {
      const resp = rv.resp[c.tipo];
      const { data, error } = await X.sb.rpc("psico_responder_cuestionario", { p_tipo: c.tipo, p_respuestas: resp });
      if (error || !data || !data.id) { X.toast("No se pudo guardar una parte de la revisión. Revisa tu conexión."); return null; }
      revisiones = revisiones.filter((r) => r.id !== data.id).concat(data).sort((a, b) => a.creado_en.localeCompare(b.creado_en));
      rv && rv.guardados.add(c.tipo);
      pintar();
      return data;
    }
    async function terminarRevision() {
      mostrarParte("fin");
      const d = el.rev, ul = d.querySelector(".rv-resultados"); ul.textContent = "";
      // (espera un momento a que terminen de guardarse)
      for (let k = 0; k < 20 && rv.guardados.size < rv.cs.length; k++) await new Promise((r) => setTimeout(r, 150));
      let preocupa = false;
      for (const c of rv.cs) {
        const resp = rv.resp[c.tipo];
        if (resp.length !== c.preguntas.length) continue;
        const n = resp.reduce((a, b) => a + b, 0) * (c.tipo === "who5" ? 4 : 1);
        const previa = rv.antes.filter((r) => r.tipo === c.tipo).at(-1);
        const li = nodo("li");
        const cab = nodo("p", "rv-r-cab");
        cab.append(nodo("b", null, c.nombre), nodo("span", "rv-r-n", `${n}`), nodo("small", null, ` de ${c.max} · ${tramo(c, n)}`));
        li.append(cab);
        if (previa) {
          const dif = n - previa.puntaje, mejor = c.mejor === "abajo" ? dif < 0 : dif > 0;
          const umbral = c.tipo === "who5" ? 10 : 5;
          li.append(nodo("p", "small-note", dif === 0 ? "Igual que la vez anterior." :
            `${Math.abs(dif)} ${Math.abs(dif) === 1 ? "punto" : "puntos"} ${dif > 0 ? "más" : "menos"} que la vez anterior${Math.abs(dif) >= umbral ? (mejor ? ": un cambio que se nota, para bien 🌿" : ": un cambio que se nota") : ""}.`));
        }
        if ((c.tipo !== "who5" && n >= 10) || (c.tipo === "who5" && n <= 50)) preocupa = true;
        ul.append(li);
      }
      d.querySelector(".rv-barra span").style.width = "100%";
      const p9 = (rv.resp.phq9 || [])[8] > 0;
      poner(d.querySelector(".rv-consejo"), p9
        ? "Marcaste que has tenido pensamientos de hacerte daño: háblalo con tu psicólogo en tu próxima sesión y con un profesional en persona. Si en algún momento estás en peligro, llama a los teléfonos de ayuda (están en tu plan de seguridad)."
        : preocupa
        ? "Algunas cosas vienen pesadas. Vale la pena conversarlo con tu psicólogo en tu próxima sesión, y si se mantiene, verlo con un profesional en persona: muchos atienden por videollamada."
        : "Tu psicólogo lo va a tener en cuenta en tu próxima sesión. La próxima revisión, en dos semanas.");
      d.querySelector(".rv-fin h3").focus();
    }

    // ---------- tu avance ----------
    function montarAvance() {
      const d = dlg("dlg-psico-avance", `
        <h2 id="dlg-psico-avance-t">Tu avance</h2>
        <p class="small-note">Lo que has anotado, con el tiempo. Toca un punto para ver el dato.</p>
        <div class="av-lista"></div>
        <button type="button" class="link sg-cerrar">Cerrar</button>`);
      el.avance = d; el.avLista = d.querySelector(".av-lista");
    }
    function abrirAvance() {
      const l = el.avLista; l.textContent = "";
      const fDia = (t) => new Date(t).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: "UTC" });
      // el ánimo de cada día, los últimos 30
      const sec = (titulo, sub) => { const s = nodo("section", "av-sec"); s.append(nodo("h3", null, titulo)); if (sub) s.append(nodo("p", "small-note", sub)); l.append(s); return s; };
      const hoy = utcDe(hoyK());
      const ult30 = diario.filter((x) => utcDe(x.dia) > hoy - 30 * DIA_MS);
      const s1 = sec("Tu ánimo, cada día", "Los últimos 30 días, del 0 al 10.");
      if (!ult30.length) {
        const p = nodo("p", "av-vacio", "Todavía no anotas cómo estás. ");
        const b = boton("Anotar hoy", "link"); b.addEventListener("click", () => { el.avance.close(); abrirHoy(); });
        p.append(b); s1.append(p);
      } else {
        const prom = ult30.reduce((a, x) => a + x.animo, 0) / ult30.length;
        s1.append(grafico({
          titulo: `Tu ánimo en los últimos 30 días: ${ult30.length} días anotados, promedio ${num(prom.toFixed(1))} de 10`,
          series: [{ nombre: "Ánimo", puntos: ult30.map((x) => ({ t: utcDe(x.dia), y: x.animo, nota: (x.emociones || []).join(", ") })) }],
          min: 0, max: 10, marcas: [0, 5, 10], area: true, desde: hoy - 29 * DIA_MS, hasta: hoy, fechaDe: fDia,
        }));
        s1.append(nodo("p", "av-dato", `Promedio: ${num(prom.toFixed(1))} de 10 · ${ult30.length} ${ult30.length === 1 ? "día anotado" : "días anotados"}`));
      }
      // las revisiones
      for (const c of CUESTIONARIOS()) {
        const de = revisiones.filter((r) => r.tipo === c.tipo);
        const s = sec(`${c.nombre} (${c.sigla})`, `De 0 a ${c.max}: ${c.mejor === "abajo" ? "más abajo es mejor" : "más arriba es mejor"}.`);
        if (!de.length) {
          const p = nodo("p", "av-vacio", "Todavía no hay revisiones. ");
          const b = boton("Hacer la primera", "link"); b.addEventListener("click", () => { el.avance.close(); abrirRevision(); });
          p.append(b); s.append(p);
          continue;
        }
        s.append(grafico({
          titulo: `${c.nombre}, ${c.sigla}: ${de.map((r) => `${r.puntaje}`).join(", ")}`,
          series: [{ nombre: c.nombre, puntos: de.map((r) => ({ t: new Date(r.creado_en).getTime(), y: r.puntaje, nota: tramo(c, r.puntaje).toLowerCase() })) }],
          min: 0, max: c.max, marcas: c.marcas, umbrales: c.umbrales,
          fechaDe: (t) => new Date(t).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: X.miTz() }),
        }));
        const ult = de.at(-1);
        s.append(nodo("p", "av-dato", `La última: ${ult.puntaje} de ${c.max} (${tramo(c, ult.puntaje).toLowerCase()})${de.length === 1 ? " · con la próxima revisión vas a ver la línea" : ""}`));
      }
      el.avance.showModal();
    }

    // ---------- plan de seguridad ----------
    function montarPlan() {
      const d = dlg("dlg-psico-plan", `
        <h2 id="dlg-psico-plan-t">Tu plan de seguridad</h2>
        <p class="small-note">Para un momento muy difícil: lo escribes ahora, con calma, para tenerlo a mano cuando cueste pensar. Lo lees solo tú, y tu psicólogo, para ayudarte con él. Si quieres, ármenlo juntos en una sesión.</p>
        <div class="pl-crisis"></div>
        <form class="pl-form"></form>
        <button type="button" class="pl-guardar">Guardar mi plan</button>
        <p class="small-note pl-fecha"></p>
        <button type="button" class="link sg-cerrar">Cerrar</button>`);
      el.plan = d;
      d.querySelector(".pl-crisis").append(cajaLineas(X.miTz(), "Si estás en peligro ahora, llama:"));
      const f = d.querySelector(".pl-form");
      PLAN().forEach(([k, titulo, ayuda], i) => {
        const l = nodo("label", "pl-paso");
        const t = nodo("span", "pl-t"); t.append(nodo("b", "pl-num", String(i + 1)), titulo);
        const ta = nodo("textarea"); ta.name = k; ta.rows = 3; ta.maxLength = 1500; ta.placeholder = ayuda;
        l.append(t, ta); f.append(l);
      });
      f.addEventListener("submit", (e) => e.preventDefault());
      d.querySelector(".pl-guardar").addEventListener("click", guardarPlan);
    }
    function abrirPlan() {
      const d = el.plan, p = (plan && plan.plan) || {};
      d.querySelectorAll(".pl-form textarea").forEach((t) => { t.value = p[t.name] || ""; });
      poner(d.querySelector(".pl-fecha"), plan && plan.actualizado_en ? `Lo escribiste o cambiaste por última vez el ${X.fechaCorta(plan.actualizado_en, X.miTz())}.` : "");
      d.showModal();
    }
    async function guardarPlan() {
      const d = el.plan, b = d.querySelector(".pl-guardar"), cuerpo = {};
      d.querySelectorAll(".pl-form textarea").forEach((t) => { cuerpo[t.name] = t.value; });
      b.disabled = true;
      const { data, error } = await X.sb.rpc("psico_guardar_plan", { p_plan: cuerpo });
      b.disabled = false;
      if (error) { X.toast("No se pudo guardar. Revisa tu conexión e intenta otra vez."); return; }
      plan = data && data.usuario_id ? data : null;
      d.close(); pintar();
      X.toast(plan ? "Tu plan quedó guardado 🌿" : "Tu plan quedó vacío");
    }

    // ---------- datos ----------
    async function cargar() {
      const yo = X.user.id;
      const desde = claveDe(utcDe(hoyK()) - 120 * DIA_MS);
      const [d, r, p, rec, t] = await Promise.all([
        X.sb.from("psico_diario").select("dia, animo, emociones, nota").eq("usuario_id", yo).gte("dia", desde).order("dia").limit(200),
        X.sb.from("psico_cuestionarios").select("id, tipo, respuestas, puntaje, creado_en").eq("usuario_id", yo).order("creado_en").limit(200),
        X.sb.from("psico_plan").select("usuario_id, plan, actualizado_en").eq("usuario_id", yo).maybeSingle(),
        X.sb.from("psico_recordatorio").select("hora").eq("usuario_id", yo).maybeSingle(),
        X.sb.from("psico_permitidos").select("trato").eq("usuario_id", yo).maybeSingle(),
      ]);
      if (!d.error) diario = d.data || [];
      if (!r.error) revisiones = r.data || [];
      if (!p.error) plan = p.data || null;
      if (!rec.error) recordatorio = rec.data || null;
      if (!t.error && t.data) trato = t.data.trato === "ella" ? "ella" : "el";
      pintar();
    }

    return {
      async iniciar(c) {
        if (listo || !c) return;
        X = window.nosotros;
        if (!X || !X.user) return;
        listo = true; card = c;
        montar();
        await cargar();
      },
      recargar() { if (listo) cargar(); },
      vaciar() { diario = []; revisiones = []; plan = null; recordatorio = null; pintar(); },
    };
  })();

  window.addEventListener("psico:montado", (e) => Herr.iniciar(e.detail && e.detail.card));
  window.addEventListener("psico:borrado", () => Herr.vaciar());
  if (window.tuEspacio && window.tuEspacio.card) Herr.iniciar(window.tuEspacio.card);

  // =====================================================================
  // 2. EL TERMÓMETRO DE LA RELACIÓN (sesiones de pareja)
  // =====================================================================
  const Termo = (() => {
    let X = null, el = null, filas = [], listo = false;
    // El CSI-4 (Funk y Rogge, 2007): de 0 a 21; menos de 13,5 es que la relación está costando
    const PREGUNTAS = [
      { texto: "Considerando todo, ¿qué tan feliz eres en tu relación?",
        opciones: ["Extremadamente infeliz", "Bastante infeliz", "Un poco infeliz", "Feliz", "Muy feliz", "Extremadamente feliz", "Perfecta"] },
      { texto: "«Tengo una relación cálida y cómoda con mi pareja.»",
        opciones: ["Nada cierto", "Un poco cierto", "Algo cierto", "Bastante cierto", "Casi totalmente cierto", "Totalmente cierto"] },
      { texto: "¿Qué tan gratificante es tu relación con tu pareja?",
        opciones: ["Nada", "Un poco", "Algo", "Bastante", "Mucho", "Completamente"] },
      { texto: "En general, ¿qué tan satisfecho o satisfecha te sientes con tu relación?",
        opciones: ["Nada", "Un poco", "Algo", "Bastante", "Mucho", "Completamente"] },
    ];
    const ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13.8V5a2 2 0 0 1 4 0v8.8a4 4 0 1 1-4 0z"/><path d="M12 9v6.5"/><circle cx="12" cy="17" r="1.4"/></svg>';
    const yo = () => X.user.id;
    const suNombre = () => (X.otro && X.otro.nombre) || "tu pareja";
    const mias = () => filas.filter((f) => f.usuario_id === yo());
    const suyas = () => filas.filter((f) => f.usuario_id !== yo());

    function montar() {
      const sobre = document.querySelector("#sesion-card .sc-sobre");
      if (!sobre) return false;
      el = {};
      const b = nodo("div", "tm");
      b.innerHTML = `<span class="tm-ico">${ICONO}</span>
        <div class="tm-txt"><p class="tm-titulo">Termómetro de la relación</p><p class="tm-sub"></p></div>
        <div class="tm-botones"><button type="button" class="ghost tm-responder">Responder</button><button type="button" class="link tm-ver">Ver cómo vamos</button></div>`;
      sobre.append(b);
      Object.assign(el, { b, sub: b.querySelector(".tm-sub"), responder: b.querySelector(".tm-responder"), ver: b.querySelector(".tm-ver") });
      el.responder.addEventListener("click", abrirResponder);
      el.ver.addEventListener("click", abrirVer);

      const d = nodo("dialog", "dlg tm-dlg"); d.id = "dlg-termometro"; d.setAttribute("aria-labelledby", "dlg-termometro-t");
      d.innerHTML = `<div class="stack">
        <div class="tm-intro">
          <h2 id="dlg-termometro-t">Termómetro de la relación</h2>
          <p>Cuatro preguntas sobre cómo sientes la relación hoy. Menos de un minuto.</p>
          <p class="small-note tm-quien"></p>
          <button type="button" class="tm-empezar">Empezar</button>
        </div>
        <div class="tm-preg" hidden>
          <div class="rv-barra" aria-hidden="true"><span></span></div>
          <p class="rv-cuenta"></p>
          <h3 class="rv-texto" tabindex="-1"></h3>
          <div class="rv-opciones" role="group"></div>
          <button type="button" class="link tm-atras">Pregunta anterior</button>
        </div>
        <div class="tm-fin" hidden>
          <h3 tabindex="-1">Gracias</h3>
          <p class="tm-res"></p>
          <p class="small-note tm-res-otro"></p>
          <button type="button" class="tm-a-ver">Ver cómo vamos</button>
        </div>
        <button type="button" class="link tm-cerrar">Cerrar</button></div>`;
      document.body.append(d);
      el.d = d;
      d.querySelector(".tm-cerrar").addEventListener("click", () => d.close());
      d.querySelector(".tm-empezar").addEventListener("click", () => { parte("preg"); pintarPregunta(); });
      d.querySelector(".tm-atras").addEventListener("click", () => { if (el.i > 0) { el.i--; pintarPregunta(); } });
      d.querySelector(".tm-a-ver").addEventListener("click", () => { d.close(); abrirVer(); });
      d.querySelector(".rv-opciones").addEventListener("click", (ev) => {
        const bt = ev.target.closest("button[data-v]");
        if (!bt) return;
        el.resp[el.i] = Number(bt.dataset.v);
        if (el.i < PREGUNTAS.length - 1) { el.i++; pintarPregunta(); } else guardar();
      });

      const v = nodo("dialog", "dlg tm-dlg"); v.id = "dlg-termometro-ver"; v.setAttribute("aria-labelledby", "dlg-termometro-ver-t");
      v.innerHTML = `<div class="stack">
        <h2 id="dlg-termometro-ver-t">Cómo vamos</h2>
        <p class="small-note">El termómetro de cada uno, de 0 a 21: más arriba, más a gusto en la relación. Bajo 13,5 es que está costando, y eso vale la pena conversarlo en una sesión. Dos números distintos no dicen quién tiene la razón: cuentan cómo lo vive cada uno.</p>
        <div class="tm-graf"></div>
        <button type="button" class="link tm-cerrar">Cerrar</button></div>`;
      document.body.append(v);
      el.v = v;
      v.querySelector(".tm-cerrar").addEventListener("click", () => v.close());
      return true;
    }
    function parte(p) { for (const k of ["intro", "preg", "fin"]) el.d.querySelector(`.tm-${k}`).hidden = k !== p; }

    function pintar() {
      if (!el) return;
      const m = mias().at(-1), s = suyas().at(-1);
      const falta = m ? CADA_DIAS - diasDesde(m.creado_en) : 0;
      let sub;
      if (!m) sub = `Cuatro preguntas cada dos semanas para ver cómo van. Lo ven los dos y Claude. Cuando respondas, verás también lo de ${suNombre()}.`;
      else {
        sub = `Tú: ${m.puntaje} de 21 (${haceDias(diasDesde(m.creado_en))})`;
        sub += s ? ` · ${suNombre()}: ${s.puntaje} (${haceDias(diasDesde(s.creado_en))})` : ` · ${suNombre()} todavía no responde`;
        sub += falta <= 0 ? ". Les toca de nuevo." : `. El próximo, ${enDias(falta)}.`;
      }
      poner(el.sub, sub);
      el.responder.hidden = !!m && falta > 0;
      poner(el.responder, m ? "Responder de nuevo" : "Responder");
      el.ver.hidden = !m;
    }

    function abrirResponder() {
      el.i = 0; el.resp = [];
      poner(el.d.querySelector(".tm-quien"), `Tu respuesta la verán ${suNombre()} y Claude, el moderador de sus sesiones.${mias().length ? "" : ` Tú verás la de ${suNombre()} cuando respondas: así ninguno influye en el otro.`}`);
      parte("intro");
      el.d.showModal();
    }
    function pintarPregunta() {
      const d = el.d, q = PREGUNTAS[el.i];
      d.querySelector(".rv-barra span").style.width = `${(el.i / PREGUNTAS.length) * 100}%`;
      poner(d.querySelector(".rv-cuenta"), `Pregunta ${el.i + 1} de ${PREGUNTAS.length}`);
      const h = d.querySelector(".rv-texto"); poner(h, q.texto);
      const ops = d.querySelector(".rv-opciones"); ops.textContent = ""; ops.setAttribute("aria-label", q.texto);
      q.opciones.forEach((o, v) => {
        const b = boton(o, "rv-op"); b.dataset.v = String(v); b.setAttribute("aria-pressed", String(el.resp[el.i] === v)); ops.append(b);
      });
      d.querySelector(".tm-atras").hidden = el.i === 0;
      h.focus({ preventScroll: true });
    }
    async function guardar() {
      const { data, error } = await X.sb.rpc("termometro_responder", { p_respuestas: el.resp });
      if (error || !data || !data.id) { X.toast("No se pudo guardar. Revisa tu conexión e intenta otra vez."); return; }
      await cargar(); // ahora sí se ve lo de la pareja (si ya respondió)
      const s = suyas().at(-1);
      parte("fin");
      el.d.querySelector(".rv-barra span").style.width = "100%";
      poner(el.d.querySelector(".tm-res"), `Tu termómetro: ${data.puntaje} de 21.`);
      poner(el.d.querySelector(".tm-res-otro"), s ? `El de ${suNombre()}: ${s.puntaje} (${haceDias(diasDesde(s.creado_en))}). Si quieren, conversen lo que ven en su próxima sesión.` : `${suNombre()} todavía no responde: lo verás cuando lo haga.`);
      el.d.querySelector(".tm-fin h3").focus();
    }

    function abrirVer() {
      const cont = el.v.querySelector(".tm-graf"); cont.textContent = "";
      const series = [
        { nombre: "Tú", clase: "gf-yo", puntos: mias().map((f) => ({ t: new Date(f.creado_en).getTime(), y: f.puntaje })) },
        { nombre: suNombre(), clase: "gf-otro", puntos: suyas().map((f) => ({ t: new Date(f.creado_en).getTime(), y: f.puntaje })) },
      ].filter((s) => s.puntos.length);
      if (series.length > 1) cont.append(leyenda(series));
      cont.append(grafico({
        titulo: `Termómetro de la relación. ${series.map((s) => `${s.nombre}: ${s.puntos.map((p) => p.y).join(", ")}`).join(". ")}`,
        series, min: 0, max: 21, marcas: [0, 21], umbrales: [{ y: 13.5, texto: "13,5" }],
        fechaDe: (t) => new Date(t).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: X.miTz() }),
      }));
      if (!suyas().length) cont.append(nodo("p", "small-note", `${suNombre()} todavía no responde.`));
      el.v.showModal();
    }

    async function cargar() {
      const { data, error } = await X.sb.from("termometro").select("usuario_id, puntaje, creado_en")
        .eq("pareja_id", X.pareja.id).order("creado_en").limit(120);
      if (error) return;
      filas = data || [];
      pintar();
    }

    return {
      iniciar() {
        if (listo) return;
        X = window.nosotros;
        if (!X || !X.user || !X.pareja || !X.pareja.usuario_b) return;
        if (!montar()) return;
        listo = true;
        cargar();
      },
      recargar() { if (listo) cargar(); },
    };
  })();

  // (sesion.js arma la tarjeta con el mismo aviso; este archivo se carga después, así que ya está)
  window.addEventListener("nosotros:dentro", () => Termo.iniciar());
  if (window.nosotros) Termo.iniciar();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { Termo.recargar(); Herr.recargar(); } });
})();
