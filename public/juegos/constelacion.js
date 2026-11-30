// Constelaciones ✦ · una carta celeste, por turnos (juego para dos, ver duo.js)
// En el cielo hay 12 estrellas. Por turnos, cada uno une dos con un trazo de su tinta (rosa tú, turquesa el otro),
// sin cruzar ningún trazo y sin pasar por otra estrella. Quien cierra un triángulo vacío se lo queda (se raya con su
// tinta) y vuelve a jugar. Cuando ya no se puede trazar nada, gana quien tiene más triángulos.
// Todo está a la vista: las estrellas las sortea quien empieza la partida (duos.datos.estrellas) y los trazos son
// jugadas públicas. Las reglas se calculan aquí, igual en los dos teléfonos; la base cuida los turnos y lo repetido.
(() => {
  "use strict";
  const D = window.Duo;
  if (!D) return;
  const N = 12;
  const NS = "http://www.w3.org/2000/svg";
  const ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18 9.5 6.5 19 10.5 5 18Z"/><path d="M9.5 6.5 13.5 19"/><circle cx="5" cy="18" r="1.4"/><circle cx="9.5" cy="6.5" r="1.4"/><circle cx="19" cy="10.5" r="1.4"/><circle cx="13.5" cy="19" r="1.4"/></svg>';
  const DESTELLO = "M0-4.2 1 -1 4.2 0 1 1 0 4.2 -1 1 -4.2 0 -1 -1Z";

  // ---------- geometría ----------
  const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  function seCruzan(a, b, c, d) {
    const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
    return o1 * o2 < 0 && o3 * o4 < 0;
  }
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function adentro(p, a, b, c) {
    const d1 = orient(a, b, p), d2 = orient(b, c, p), d3 = orient(c, a, p);
    return (d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0);
  }
  const clave = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

  // El estado del cielo a partir de los trazos (en orden): quién trazó qué, qué triángulos cerró cada uno
  function cielo(S, jugadas) {
    const lineas = [], hay = new Set(), adj = S.map(() => new Set()), tris = [];
    jugadas.filter((j) => j.dato && j.dato.a != null).sort((x, y) => x.ronda - y.ronda).forEach((j) => {
      const { a, b } = j.dato;
      if (hay.has(clave(a, b))) return;
      const nuevos = cierra(S, adj, a, b);
      nuevos.forEach((t) => tris.push({ v: t, de: j.usuario_id, ronda: j.ronda }));
      lineas.push({ a, b, de: j.usuario_id, ronda: j.ronda, id: j.id });
      hay.add(clave(a, b)); adj[a].add(b); adj[b].add(a);
    });
    return { lineas, hay, adj, tris };
  }
  // Los triángulos vacíos que cerraría el trazo a–b (0, 1 o 2)
  function cierra(S, adj, a, b) {
    const r = [];
    adj[a].forEach((k) => {
      if (k === b || !adj[b].has(k)) return;
      if (S.some((p, m) => m !== a && m !== b && m !== k && adentro(p, S[a], S[b], S[k]))) return;
      r.push([a, b, k]);
    });
    return r;
  }
  function vale(S, est, a, b) {
    if (a === b || est.hay.has(clave(a, b))) return false;
    if (S.some((p, m) => m !== a && m !== b && distSeg(p, S[a], S[b]) < 1.2)) return false;
    return !est.lineas.some((l) => l.a !== a && l.a !== b && l.b !== a && l.b !== b && seCruzan(S[a], S[b], S[l.a], S[l.b]));
  }
  function posibles(S, est, desde) {
    const r = [];
    const de = desde == null ? S.map((_, i) => i) : [desde];
    de.forEach((a) => S.forEach((_, b) => { if ((desde != null || a < b) && vale(S, est, a, b)) r.push([a, b]); }));
    return r;
  }
  // 12 estrellas dentro del círculo, separadas y sin tres casi en línea (así cada triángulo se puede tocar)
  function sortearEstrellas() {
    for (let intento = 0; intento < 400; intento++) {
      const S = [];
      let vueltas = 0;
      while (S.length < N && vueltas++ < 3000) {
        const ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * 0.42;
        const p = [0.5 + Math.cos(ang) * rad, 0.5 + Math.sin(ang) * rad];
        if (S.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.17)) S.push(p);
      }
      if (S.length < N) continue;
      let bien = true;
      for (let i = 0; i < N && bien; i++) for (let j = i + 1; j < N && bien; j++) {
        for (let k = 0; k < N; k++) if (k !== i && k !== j && distSeg(S[k], S[i], S[j]) < 0.04) { bien = false; break; }
      }
      if (bien) return S.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
    }
    return Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; const r = i % 2 ? 0.4 : 0.22; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
  }
  const estrellas = (P) => (P.datos.estrellas || []).map(([x, y]) => [x * 100, y * 100]);
  function puntos(est, A) {
    let yo = 0, el = 0;
    est.tris.forEach((t) => { if (t.de === A.yo.id) yo++; else el++; });
    return { yo, el };
  }
  // La constelación más grande de cada uno: triángulos suyos que comparten un lado
  function mayor(est, quien) {
    const mios = est.tris.filter((t) => t.de === quien);
    const lado = (t) => [clave(t.v[0], t.v[1]), clave(t.v[1], t.v[2]), clave(t.v[0], t.v[2])];
    const visto = new Set();
    let max = 0;
    mios.forEach((t, i) => {
      if (visto.has(i)) return;
      let n = 0;
      const pila = [i];
      visto.add(i);
      while (pila.length) {
        const x = pila.pop(); n++;
        const lx = lado(mios[x]);
        mios.forEach((u, j) => { if (!visto.has(j) && lado(u).some((l) => lx.includes(l))) { visto.add(j); pila.push(j); } });
      }
      max = Math.max(max, n);
    });
    return max;
  }

  // ---------- el dibujo ----------
  function el(tag, attrs, cls) {
    const e = document.createElementNS(NS, tag);
    if (cls) e.setAttribute("class", cls);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    return e;
  }
  function dibujarCielo(A, P, est, op) {
    const S = estrellas(P), sel = op.sel, ultima = op.ultima;
    const svg = el("svg", { viewBox: "0 0 100 100", role: "group", "aria-label": op.etiqueta }, "co-cielo");
    const defs = el("defs");
    ["yo", "otro"].forEach((k) => {
      const pat = el("pattern", { id: `co-rayas-${k}`, width: "2.6", height: "2.6", patternUnits: "userSpaceOnUse", patternTransform: `rotate(${k === "yo" ? 45 : -45})` });
      pat.append(el("rect", { width: "2.6", height: "2.6" }, `co-raya-fondo ${k}`), el("line", { x1: "0", y1: "0", x2: "0", y2: "2.6" }, `co-raya ${k}`));
      defs.append(pat);
    });
    svg.append(defs);
    // la carta: el borde con sus marcas de grados, dos círculos y los meridianos
    svg.append(el("circle", { cx: 50, cy: 50, r: 49 }, "co-fondo"));
    const marcas = el("g", {}, "co-marcas");
    for (let g = 0; g < 360; g += 5) {
      const r1 = g % 30 === 0 ? 45.6 : 47.2, a = (g * Math.PI) / 180;
      marcas.append(el("line", { x1: 50 + Math.cos(a) * r1, y1: 50 + Math.sin(a) * r1, x2: 50 + Math.cos(a) * 48.6, y2: 50 + Math.sin(a) * 48.6 }));
    }
    svg.append(marcas, el("circle", { cx: 50, cy: 50, r: 48.6 }, "co-borde"), el("circle", { cx: 50, cy: 50, r: 32 }, "co-guia"), el("circle", { cx: 50, cy: 50, r: 16 }, "co-guia"));
    const mer = el("g", {}, "co-guia");
    [0, 60, 120].forEach((g) => { const a = (g * Math.PI) / 180; mer.append(el("line", { x1: 50 - Math.cos(a) * 45, y1: 50 - Math.sin(a) * 45, x2: 50 + Math.cos(a) * 45, y2: 50 + Math.sin(a) * 45 })); });
    svg.append(mer);
    // los triángulos de cada uno, rayados con su tinta
    const gt = el("g", {}, "co-tris");
    est.tris.forEach((t, n) => {
      const k = t.de === A.yo.id ? "yo" : "otro";
      const pts = t.v.map((i) => S[i].join(",")).join(" ");
      const e = op.anim ? op.anim.get(n) : null;
      const pol = el("polygon", { points: pts, fill: `url(#co-rayas-${k})` }, `co-tri ${k}${e != null ? " nuevo" : ""}`);
      if (e != null) pol.setAttribute("style", `--d:${-e}ms`);
      gt.append(pol);
    });
    svg.append(gt);
    // los trazos
    const gl = el("g", {}, "co-lineas");
    est.lineas.forEach((l) => {
      const k = l.de === A.yo.id ? "yo" : "otro";
      gl.append(el("line", { x1: S[l.a][0], y1: S[l.a][1], x2: S[l.b][0], y2: S[l.b][1] }, `co-linea ${k}${ultima && ultima.id === l.id ? " ultima" : ""}`));
    });
    if (op.enCamino) {
      const [a, b] = op.enCamino;
      gl.append(el("line", { x1: S[a][0], y1: S[a][1], x2: S[b][0], y2: S[b][1] }, "co-linea yo en-camino"));
    }
    svg.append(gl);
    // desde la estrella elegida: a cuáles se puede llegar
    if (sel != null) {
      const gg = el("g", {}, "co-posibles");
      op.destinos.forEach(([, b]) => gg.append(el("line", { x1: S[sel][0], y1: S[sel][1], x2: S[b][0], y2: S[b][1] })));
      svg.append(gg);
    }
    // las estrellas (cada una se puede tocar o elegir con el teclado)
    const ge = el("g", {}, "co-estrellas");
    const destinos = new Set((op.destinos || []).map(([, b]) => b));
    S.forEach(([x, y], i) => {
      const g = el("g", { transform: `translate(${x} ${y})`, "data-i": i }, `co-estrella${sel === i ? " elegida" : ""}${destinos.has(i) ? " destino" : ""}${op.activas && op.activas.has(i) ? " activa" : ""}`);
      if (op.jugable) {
        g.setAttribute("tabindex", op.activas && op.activas.has(i) || destinos.has(i) || sel === i ? "0" : "-1");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", sel === i ? `Estrella ${i + 1}, elegida` : destinos.has(i) ? `Unir con la estrella ${i + 1}` : `Estrella ${i + 1}`);
        g.dataset.foco = `estrella-${i}`;
      }
      g.append(el("circle", { r: 7.5 }, "co-toque"), el("circle", { r: 3.6 }, "co-halo"), el("path", { d: DESTELLO }, "co-punto"));
      ge.append(g);
    });
    svg.append(ge);
    return svg;
  }
  // Un brillito donde se cerró un triángulo (solo la primera vez que se ve, y sin "reducir movimiento")
  function chispas(A, caja, P, lista) {
    if (A.poco()) return;
    const S = estrellas(P);
    lista.forEach((t, n) => {
      const cx = (S[t.v[0]][0] + S[t.v[1]][0] + S[t.v[2]][0]) / 3, cy = (S[t.v[0]][1] + S[t.v[1]][1] + S[t.v[2]][1]) / 3;
      const s = A.nodo("span", `co-chispa ${t.de === A.yo.id ? "yo" : "otro"}`, "✦");
      s.style.left = `${cx}%`; s.style.top = `${cy}%`; s.style.animationDelay = `${n * 120}ms`;
      caja.append(s);
      setTimeout(() => s.remove(), 1400 + n * 120);
    });
  }

  function pintarJuego(A, terminado) {
    const P = A.P, S = estrellas(P), est = cielo(S, A.J), pts = puntos(est, A), m = A.mem;
    const k = `co-${P.id}`, st = m[k] || (m[k] = { sel: null, base: null });
    const meToca = !terminado && A.meToca() && !A.ocupado() && !st.enCamino;
    if (!meToca) st.sel = null;
    if (st.sel != null && !posibles(S, est, st.sel).length) st.sel = null;
    const destinos = st.sel != null ? posibles(S, est, st.sel) : [];
    const todas = meToca ? posibles(S, est, null) : [];
    const activas = new Set(); todas.forEach(([a, b]) => { activas.add(a); activas.add(b); });
    const ultimaJ = est.lineas[est.lineas.length - 1];
    // lo que ya estaba al abrir no se anima; los triángulos nuevos se rayan una vez (aunque se vuelva a dibujar)
    if (st.base == null) st.base = ultimaJ ? ultimaJ.ronda : 0;
    const anim = new Map(), recien = [];
    let deOtro = false;
    est.tris.forEach((t, n) => {
      if (t.ronda <= st.base) return;
      const e = A.reciente(`t-${P.id}-${t.v.join("-")}`, 1500);
      if (e == null) return;
      anim.set(n, e);
      if (e < 80) { recien.push(t); if (t.de !== A.yo.id) deOtro = true; }
    });
    const caja = A.nodo("div", "co-carta");
    const svg = dibujarCielo(A, P, est, {
      sel: st.sel, destinos, activas, jugable: meToca, ultima: terminado ? null : ultimaJ, enCamino: st.enCamino, anim,
      etiqueta: `Carta celeste: ${est.lineas.length} trazos, tú ${pts.yo} triángulos, ${A.otro.nombre} ${pts.el}`,
    });
    caja.append(svg);
    A.cuerpo.append(caja);
    if (recien.length) chispas(A, caja, P, recien);
    if (deOtro) A.SON.llega();
    if (terminado) return { est, pts };

    // tocar una estrella
    const tocar = (i) => {
      if (!meToca || i == null) return;
      if (st.sel === i) { st.sel = null; A.repintar(); return; }
      if (st.sel != null && destinos.some(([, b]) => b === i)) { trazar(st.sel, i); return; }
      if (activas.has(i)) { st.sel = i; A.SON.toque(); A.repintar(); }
    };
    const trazar = async (a, b) => {
      const x = Math.min(a, b), y = Math.max(a, b);
      // ¿cierra triángulos? ¿queda algo por trazar después?
      const nuevos = cierra(S, est.adj, x, y);
      const des = { lineas: est.lineas.concat([{ a: x, b: y }]), hay: new Set(est.hay).add(clave(x, y)) };
      const fin = !posibles(S, des, null).length;
      st.sel = null; st.enCamino = [x, y];
      A.SON.enviar(); A.vibrar(nuevos.length ? [30, 40, 60] : 15);
      A.repintar();
      await A.jugar({ a: x, b: y }, { triangulos: nuevos.length, fin });
      st.enCamino = null;
      if (nuevos.length && !fin) { A.toast(nuevos.length > 1 ? "¡Dos triángulos! Juegas otra vez ✦" : "¡Triángulo tuyo! Juegas otra vez ✦"); }
      A.repintar();
    };
    svg.addEventListener("click", (e) => {
      if (!meToca) return;
      const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
      let mejor = null, dist = 11;
      S.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < dist) { dist = d; mejor = i; } });
      tocar(mejor);
    });
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const g = e.target.closest && e.target.closest(".co-estrella");
      if (!g) return;
      e.preventDefault();
      tocar(+g.dataset.i);
    });

    // lo que pasa, debajo del cielo
    const otro = A.otro.nombre;
    if (st.enCamino) A.cuerpo.append(A.nodo("p", "co-dice", "Trazando…"));
    else if (A.meToca()) {
      const t = A.nodo("p", "co-dice yo");
      t.textContent = st.sel != null ? "Ahora toca otra estrella para unirlas (o la misma para soltarla)" : est.lineas.length ? "Te toca: une dos estrellas" : "Empiezas tú: une dos estrellas";
      A.cuerpo.append(t);
      if (st.sel == null) A.cuerpo.append(A.nodo("p", "co-ayuda", "Sin cruzar trazos. Si cierras un triángulo, es tuyo y juegas otra vez."));
      A.decir(t.textContent);
    } else {
      A.cuerpo.append(A.esperando(`Turno de ${otro}.`, ultimaJ && ultimaJ.de === A.yo.id ? `Tu trazo ya está en el cielo. Te avisamos cuando ${otro} juegue.` : null));
    }
    return { est, pts };
  }

  D.registrar({
    id: "constelacion",
    nombre: "Constelaciones",
    emoji: "✦",
    ritmo: "Por turnos",
    tono: ["#6f7fe8", "#f6b545", "#2f3a8f"],
    icono: ICONO,
    lema: "Unan estrellas por turnos sin cruzar trazos. Quien cierra un triángulo se lo queda.",
    cargando: "Encendiendo las estrellas…",
    alPresencia: true,
    invitacion: (a) => `Reta a ${a.otro.nombre} bajo el mismo cielo`,
    titulo: "Bajo el mismo cielo",
    descripcion: "Doce estrellas en una carta celeste. Por turnos, cada uno une dos con su tinta. Quien cierra un triángulo vacío se lo queda y vuelve a jugar.",
    reglas: [["✦", "une dos estrellas"], ["🚫", "sin cruzar trazos"], ["🔺", "triángulo cerrado: tuyo"], ["🔁", "y juegas otra vez"]],
    botonEmpezar: "Encender el cielo ✦",
    botonOtra: "Otro cielo ✦",
    avisoFin: (o) => `✦ Terminó la carta celeste con ${o}: mira quién ganó`,
    nuevo: () => ({ estrellas: sortearEstrellas() }),
    portada() {
      // un cielo de muestra, quieto: cuatro estrellas y un triángulo de cada tinta
      const d = document.createElement("div");
      d.className = "co-muestra";
      d.innerHTML = `<svg viewBox="0 0 120 70" aria-hidden="true"><polygon class="co-tri yo" points="16,52 40,14 58,46" fill="url(#co-m-yo)"/><polygon class="co-tri otro" points="58,46 40,14 86,20" fill="url(#co-m-otro)"/><defs><pattern id="co-m-yo" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="2.6" class="co-raya-fondo yo"/><line y2="2.6" class="co-raya yo"/></pattern><pattern id="co-m-otro" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="2.6" height="2.6" class="co-raya-fondo otro"/><line y2="2.6" class="co-raya otro"/></pattern></defs><g class="co-lineas"><line class="co-linea yo" x1="16" y1="52" x2="40" y2="14"/><line class="co-linea yo" x1="16" y1="52" x2="58" y2="46"/><line class="co-linea otro" x1="40" y1="14" x2="58" y2="46"/><line class="co-linea otro" x1="40" y1="14" x2="86" y2="20"/><line class="co-linea otro" x1="58" y1="46" x2="86" y2="20"/><line class="co-linea yo" x1="86" y1="20" x2="104" y2="50"/></g><g class="co-estrellas">${[[16, 52], [40, 14], [58, 46], [86, 20], [104, 50]].map(([x, y]) => `<g class="co-estrella" transform="translate(${x} ${y})"><circle r="3.6" class="co-halo"/><path class="co-punto" d="${DESTELLO}"/></g>`).join("")}</g></svg>`;
      return d;
    },
    estado(P, a) {
      const o = a.otro.nombre;
      if (!P) {
        const h = a.historial;
        return { t1: `Reta a ${o} bajo el mismo cielo`, t2: h.length ? "Otra carta celeste los espera" : "Doce estrellas, dos tintas y muchos triángulos", toca: false };
      }
      if (P.turno === a.yo.id) return { t1: "Te toca trazar ✦", t2: P.ronda > 1 ? `Van ${P.ronda - 1} trazos en el cielo` : "Empiezas tú", toca: true };
      return { t1: `Turno de ${o}`, t2: `Van ${P.ronda - 1} trazos en el cielo`, toca: false };
    },
    marcador(hist, a) {
      if (!hist.length) return null;
      let yo = 0, el = 0;
      hist.forEach((h) => { const g = h.resultado && h.resultado.ganador; if (g === a.yo.id) yo++; else if (g) el++; });
      return `Cielos ganados: tú ${yo}, ${a.otro.nombre} ${el}`;
    },
    cabecera(A) {
      const P = A.P, est = cielo(estrellas(P), A.J), p = puntos(est, A);
      return { texto: `${p.yo} ✦ ${p.el}`, toca: P.turno === A.yo.id ? "yo" : "otro" };
    },
    pintar(A) { pintarJuego(A, false); },
    pintarFin(A) {
      const P = A.P, { est, pts } = pintarJuego(A, true), o = A.otro.nombre;
      const titulo = pts.yo > pts.el ? `¡El cielo es tuyo!` : pts.el > pts.yo ? `El cielo es de ${o}` : "Empate estelar";
      const res = A.nodo("div", "co-final");
      res.append(A.nodo("p", "jv-rango", titulo));
      const marcador = A.nodo("p", "co-marcador");
      marcador.append(A.nodo("span", "yo", String(pts.yo)), A.nodo("small", null, "triángulos"), A.nodo("span", "otro", String(pts.el)));
      marcador.setAttribute("aria-label", `Tú ${pts.yo} triángulos, ${o} ${pts.el}`);
      res.append(marcador);
      const st = A.nodo("div", "jv-stats");
      [[String(est.lineas.length), "trazos"], [String(mayor(est, A.yo.id)), "tu constelación"], [String(mayor(est, A.otro.id)), `la de ${o}`]]
        .forEach(([v, t]) => { const d = A.nodo("div"); d.append(A.nodo("b", null, v), A.nodo("span", null, t)); st.append(d); });
      res.append(st);
      A.cuerpo.append(res);
      const k = `fin-${P.id}`;
      if (!A.mem[k]) { A.mem[k] = true; if (pts.yo > pts.el) { A.SON.bien(); A.lluvia("✨", 14); } else A.SON.llega(); }
    },
    historial(A, cont) {
      cont.append(A.nodo("h4", "du-historial-titulo", "Cielos anteriores"));
      const ul = A.nodo("ul", "du-lista");
      A.historial.slice(0, 6).forEach((h) => {
        const p = (h.resultado && h.resultado.puntos) || {}, g = h.resultado && h.resultado.ganador;
        const li = A.nodo("li"), b = A.boton("du-fila", null, () => A.verPartida(h.id), `h-${h.id}`);
        b.append(A.nodo("b", null, `${p[A.yo.id] || 0} ✦ ${p[A.otro.id] || 0}`), A.nodo("span", null, g === A.yo.id ? "Ganaste" : g ? `Ganó ${A.otro.nombre}` : "Empate"), A.nodo("small", null, A.ago(h.actualizado_en)));
        li.append(b); ul.append(li);
      });
      cont.append(ul);
    },
  });
})();
