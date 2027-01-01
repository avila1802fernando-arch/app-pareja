// La fiesta de las últimas 24 horas. Cuando falta un día para verse, la pantalla se quiebra desde el corazón, los pedazos
// salen volando y detrás queda otra app: una feria de noche con los colores de las dos banderas juntas (amarillo, azul,
// rojo y blanco). Dura hasta unas horas después de verse y va subiendo con el reloj:
//   el letrero de focos    la cuenta regresiva; en el marco hay 24 focos y cada hora que pasa se prende uno
//   las dos mechas         una sale de cada país y se van quemando hasta el corazón del medio
//   el latido              el corazón va a 62 por minuto al empezar y a 160 al final
//   el cielo               los fuegos artificiales salen cada vez más seguido (y donde se toque)
//   los últimos 10         la cuenta ocupa toda la pantalla, y en cero revienta todo
// Este archivo dibuja; cuándo empieza y cuándo termina lo decide app.js (revisarFiesta), que tiene el único reloj.
(() => {
  const HORA = 3600, DIA = 86400, RAIZ = document.documentElement, TAU = Math.PI * 2;
  const AMARILLO = "#ffd21f", AZUL = "#4f95ff", ROJO = "#ff4650", BLANCO = "#fff7e3", ORO = "#ffc14a";
  const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const azar = (a, b) => a + Math.random() * (b - a), uno = (l) => l[Math.floor(Math.random() * l.length)], lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const crear = (clase, html = "") => { const e = document.createElement("div"); e.className = clase; e.setAttribute("aria-hidden", "true"); e.innerHTML = html; return e; };
  const vibrar = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  // espera n cuadros (o un ratito, si la app quedó de fondo y no se está dibujando)
  const cuadros = (n) => Promise.race([dormir(400), new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); })]);

  // ---------- fuegos artificiales ----------
  // Un lienzo con cohetes, chispas y papelitos. Solo gasta mientras hay algo volando. estela: cada chispa deja su rastro
  // (el cielo de atrás); sin estela se puede poner encima de la app sin ensuciarla.
  const CORAZON = Array.from({ length: 46 }, (_, i) => { const t = (i / 46) * TAU; return [Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; });
  const COLORES = [[AMARILLO, BLANCO], [ROJO, AMARILLO], [AZUL, BLANCO], [BLANCO, ROJO], [AMARILLO, AZUL], [ROJO, BLANCO]];
  function Fuegos(lienzo, { estela = false, tope = 560 } = {}) {
    const g = lienzo.getContext("2d");
    let W = 0, H = 0, E = 1, chispas = [], cohetes = [], papeles = [], raf = 0, pausa = 0, antes = 0;
    function medir() {
      E = Math.min(estela ? 1.25 : 1.75, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
      lienzo.width = Math.round(W * E); lienzo.height = Math.round(H * E);
    }
    const chispa = (x, y, vx, vy, color, vida, mas) => { if (chispas.length < tope) chispas.push({ x, y, vx, vy, color, vida, queda: vida, frena: 1.7, cae: 62, r: 1.7, ...mas }); };
    const FORMAS = {
      // una bola de chispas de dos colores
      peonia(x, y, v, [a, b]) { for (let i = 0; i < 64; i++) { const t = azar(0, TAU), k = Math.sqrt(Math.random()); chispa(x, y, Math.cos(t) * v * k, Math.sin(t) * v * k, k > .55 ? a : b, azar(1, 1.6)); } },
      corazon(x, y, v) { CORAZON.forEach(([a, b]) => { chispa(x, y, a * v, b * v, ROJO, 1.7, { cae: 34, r: 2.1 }); chispa(x, y, a * v * .62, b * v * .62, BLANCO, 1.2, { cae: 34, r: 1.3 }); }); },
      // el girasol de los dos: pétalos amarillos y el centro anaranjado
      girasol(x, y, v) {
        for (let i = 0; i < 60; i++) { const t = (i / 60) * TAU, k = .78 + .3 * Math.cos(t * 12); chispa(x, y, Math.cos(t) * v * k, Math.sin(t) * v * k, AMARILLO, 1.7, { cae: 30, r: 2 }); }
        for (let i = 0; i < 20; i++) { const t = azar(0, TAU), k = azar(.05, .4); chispa(x, y, Math.cos(t) * v * k, Math.sin(t) * v * k, "#ff8a2b", 1.5, { cae: 30 }); }
      },
      // las dos banderas en anillos
      anillos(x, y, v) { [[1, AMARILLO], [.7, AZUL], [.42, ROJO]].forEach(([k, c]) => { for (let i = 0; i < 26; i++) { const t = (i / 26) * TAU; chispa(x, y, Math.cos(t) * v * k, Math.sin(t) * v * k * .92, c, 1.5, { cae: 30 }); } }); },
      // el sauce: dorado, cae lento y dura más
      sauce(x, y, v) { for (let i = 0; i < 54; i++) { const t = azar(0, TAU), k = azar(.35, 1); chispa(x, y, Math.cos(t) * v * k, Math.sin(t) * v * k - 30, ORO, azar(1.7, 2.5), { cae: 85, frena: 1.35, r: 1.4 }); } },
    };
    function estallar(x, y, forma = uno(["peonia", "peonia", "corazon", "girasol", "anillos", "sauce"]), v = azar(150, 215)) {
      FORMAS[forma](x, y, v * lim(W / 420, .9, 1.5), uno(COLORES));
      chispas.push({ x, y, vx: 0, vy: 0, color: BLANCO, vida: .22, queda: .22, frena: 0, cae: 0, r: 46, destello: true });
      andar();
    }
    function cohete(x = azar(W * .12, W * .88), y = azar(H * .09, H * .42), forma) {
      cohetes.push({ x0: lim(x + azar(-70, 70), 0, W), x, y, forma, t: 0, dura: azar(.62, .85) }); andar();
    }
    function confeti(x, y, n = 60, fuerza = 560) {
      for (let i = 0; i < n; i++) {
        const a = azar(0, TAU), v = fuerza * azar(.25, 1);
        papeles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * .35, a: azar(0, TAU), va: azar(-9, 9), b: azar(0, TAU), vb: azar(5, 12), w: azar(5, 9), h: azar(8, 14), c: uno([AMARILLO, AZUL, ROJO, BLANCO, "#ff9ab8"]), queda: azar(1.9, 3.1) });
      }
      andar();
    }
    // (el cielo de fondo va a 30 cuadros por segundo: está encendido todo el día y no se nota la diferencia, la batería sí)
    const seguir = () => { if (!estela) { raf = requestAnimationFrame(cuadro); return; } raf = -1; pausa = setTimeout(() => { raf = requestAnimationFrame(cuadro); }, 22); };
    function andar() { if (!raf) { if (!W) medir(); antes = performance.now(); raf = requestAnimationFrame(cuadro); } }
    function cuadro(t) {
      raf = 0;
      const dt = Math.min(.05, Math.max(.001, (t - antes) / 1000)); antes = t;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (estela) { g.globalCompositeOperation = "destination-out"; g.fillStyle = `rgba(0,0,0,${1 - Math.pow(.0012, dt)})`; g.fillRect(0, 0, lienzo.width, lienzo.height); }
      else g.clearRect(0, 0, lienzo.width, lienzo.height);
      g.setTransform(E, 0, 0, E, 0, 0); g.globalCompositeOperation = estela ? "lighter" : "source-over"; g.lineCap = "round";
      cohetes = cohetes.filter((c) => {
        const k0 = c.t / c.dura; c.t += dt; const k = Math.min(1, c.t / c.dura), en = (q) => { const s = 1 - Math.pow(1 - q, 1.8); return [c.x0 + (c.x - c.x0) * s, H + 8 + (c.y - H - 8) * s]; };
        const [x1, y1] = en(k0), [x2, y2] = en(k);
        g.globalAlpha = 1; g.strokeStyle = ORO; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        if (Math.random() < .7) chispa(x2, y2, azar(-16, 16), azar(10, 50), ORO, .35, { r: 1, cae: 40 });
        if (k < 1) return true;
        estallar(c.x, c.y, c.forma); return false;
      });
      chispas = chispas.filter((c) => {
        c.queda -= dt; if (c.queda <= 0) return false;
        const k = c.queda / c.vida;
        if (c.destello) {
          const r = c.r * (1.7 - k * .7), d = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
          d.addColorStop(0, `rgba(255,246,214,${.2 * k})`); d.addColorStop(.35, `rgba(255,226,150,${.08 * k})`); d.addColorStop(1, "rgba(255,210,90,0)"); // (se suma cuadro a cuadro) g.globalAlpha = 1; g.fillStyle = d; g.fillRect(c.x - r, c.y - r, r * 2, r * 2); return true;
        }
        const f = Math.exp(-c.frena * dt), x0 = c.x, y0 = c.y; c.vx *= f; c.vy = c.vy * f + c.cae * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        const largo = estela ? 1 : 2.6; // sin rastro, la chispa se dibuja más larga
        g.globalAlpha = Math.min(1, k * 2.2) * (k < .4 && Math.random() < .3 ? .25 : 1); // al final titilan
        g.strokeStyle = c.color; g.lineWidth = c.r * 2 * (.45 + .55 * k); g.beginPath(); g.moveTo(c.x - (c.x - x0) * largo, c.y - (c.y - y0) * largo); g.lineTo(c.x, c.y + .01); g.stroke();
        return true;
      });
      papeles = papeles.filter((p) => {
        p.queda -= dt; if (p.queda <= 0 || p.y > H + 30) return false;
        const f = Math.exp(-2.1 * dt); p.vx *= f; p.vy = p.vy * f + 560 * dt; p.b += p.vb * dt; p.a += p.va * dt * .5; p.x += (p.vx + Math.sin(p.b * .7) * 34) * dt; p.y += p.vy * dt;
        g.save(); g.globalAlpha = Math.min(1, p.queda * 2); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(p.b)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
        return true;
      });
      g.globalAlpha = 1;
      if (chispas.length || cohetes.length || papeles.length) seguir();
      else if (estela) setTimeout(() => { if (!raf) g.clearRect(0, 0, W, H); }, 60);
      else g.clearRect(0, 0, W, H);
    }
    medir();
    return { estallar, cohete, confeti, medir, parar() { clearTimeout(pausa); cancelAnimationFrame(raf); raf = 0; chispas = []; cohetes = []; papeles = []; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lienzo.width, lienzo.height); } };
  }

  // ---------- el letrero de focos ----------
  // Cada letra es una matriz de 5 por 7 focos. Al apagarse, el foco se enfría de a poco, como los de verdad.
  const LETRAS = {
    0: "01110 10001 10001 10001 10001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 00110 01000 10000 11111", 3: "01110 10001 00001 00110 00001 10001 01110",
    4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110", 6: "01110 10000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00010 00100 00100 00100",
    8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00001 01110", ":": "0 0 1 0 1 0 0", " ": "0 0 0 0 0 0 0",
    A: "01110 10001 10001 11111 10001 10001 10001", H: "10001 10001 10001 11111 10001 10001 10001", J: "00111 00010 00010 00010 00010 10010 01100", M: "10001 11011 10101 10101 10001 10001 10001",
    N: "10001 11001 10101 10011 10001 10001 10001", O: "01110 10001 10001 10001 10001 10001 01110", S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100",
    U: "10001 10001 10001 10001 10001 10001 01110", Y: "10001 10001 01010 00100 00100 00100 00100", "Ñ": "01101 10110 00000 10001 11001 10101 10011 10001 10001",
  };
  // Los focos prendidos de un texto: { ancho, alto, on: Set de "columna,fila" }
  function matriz(texto) {
    const alto = /Ñ/.test(texto) ? 9 : 7, on = new Set(); let x = 0;
    [...texto].forEach((c) => {
      const filas = (LETRAS[c] || LETRAS[" "]).split(" "), y0 = alto - filas.length;
      filas.forEach((f, y) => [...f].forEach((b, k) => b === "1" && on.add(`${x + k},${y0 + y}`)));
      x += filas[filas.length - 1].length + 1;
    });
    return { ancho: x - 1, alto, on };
  }
  function foco(px, prendido, colores = ["#35479f", "#1b2a72"]) {
    const c = document.createElement("canvas"), t = Math.ceil(px * (prendido ? 2.5 : 1)), g = c.getContext("2d"); c.width = c.height = Math.max(2, t);
    const m = t / 2, r = px * .42, d = g.createRadialGradient(m, m, 0, m, m, prendido ? m : r);
    if (prendido) [[0, "#fffdf0"], [.22, "#fff0a8"], [.34, "#ffcf3d"], [.4, "rgba(255,176,32,.5)"], [1, "rgba(255,150,20,0)"]].forEach(([k, q]) => d.addColorStop(k, q));
    else { d.addColorStop(0, colores[0]); d.addColorStop(1, colores[1]); }
    g.fillStyle = d; if (prendido) g.fillRect(0, 0, t, t); else { g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill(); }
    return c;
  }
  // opciones: marco (24 focos alrededor), tamMax (el foco más grande), alto (si tiene que caber)
  function Letrero(lienzo, { marco = true, tamMax = 15, altoMax = 999 } = {}) {
    const g = lienzo.getContext("2d");
    let W = 0, H = 0, E = 1, tam = 8, x0 = 0, y0 = 0, M = null, texto = "", brillo = new Map(), meta = new Map(), raf = 0, antes = 0, fondo = null, on = null, onMarco = null, lugares = [], estado = null;
    const MARCO = 24;
    function armar() {
      W = lienzo.clientWidth || lienzo.parentElement.clientWidth || 340; E = Math.min(2.5, window.devicePixelRatio || 1);
      // (sin marco, el aire es para que el brillo de los focos de la orilla no se corte)
      tam = marco ? Math.min(tamMax, (W - 54) / M.ancho) : Math.min(tamMax, W / (M.ancho + 1.6), altoMax / (M.alto + 1.6)); const aire = marco ? 27 : tam * .8;
      H = Math.round(M.alto * tam + aire * 2 + (marco ? 6 : 0)); x0 = (W - M.ancho * tam) / 2; y0 = (H - M.alto * tam) / 2;
      lienzo.style.height = H + "px"; lienzo.width = Math.round(W * E); lienzo.height = Math.round(H * E);
      on = foco(tam * E, true); onMarco = foco(9 * E, true); const apagado = foco(tam * E, false), apagadoMarco = foco(10 * E, false, ["#e0a552", "#a5522c"]);
      // el marco: 24 lugares a la misma distancia, desde arriba a la izquierda y como el reloj
      lugares = [];
      if (marco) {
        const b = 9, w = W - b * 2, h = H - b * 2, largo = 2 * (w + h), a = w / 2; // (el primero, arriba al medio)
        for (let i = 0; i < MARCO; i++) {
          let d = ((i + .5) / MARCO * largo + a) % largo;
          lugares.push(d < w ? [b + d, b] : (d -= w) < h ? [b + w, b + d] : (d -= h) < w ? [b + w - d, b + h] : [b, b + h - (d - w)]);
        }
      }
      fondo = document.createElement("canvas"); fondo.width = lienzo.width; fondo.height = lienzo.height;
      const q = fondo.getContext("2d"); q.scale(E, E);
      for (let y = 0; y < M.alto; y++) for (let x = 0; x < M.ancho; x++) q.drawImage(apagado, x0 + x * tam, y0 + y * tam, tam, tam);
      lugares.forEach(([x, y]) => q.drawImage(apagadoMarco, x - 5, y - 5, 10, 10));
      brillo = new Map(); if (api.alMedir) api.alMedir(tam, M, W);
    }
    function pintar() {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, lienzo.width, lienzo.height); g.drawImage(fondo, 0, 0);
      g.setTransform(E, 0, 0, E, 0, 0); g.globalCompositeOperation = "lighter";
      brillo.forEach((b, k) => {
        if (b < .02) return; g.globalAlpha = b;
        if (k[0] === "m") { const [x, y] = lugares[+k.slice(1)], r = 13; g.drawImage(onMarco, x - r, y - r, r * 2, r * 2); return; }
        const [x, y] = k.split(",").map(Number), t = tam * 2.5; g.drawImage(on, x0 + (x + .5) * tam - t / 2, y0 + (y + .5) * tam - t / 2, t, t);
      });
    }
    function cuadro(t) {
      raf = 0; const dt = Math.min(.05, (t - antes) / 1000); antes = t; let mueve = false;
      new Set([...brillo.keys(), ...meta.keys()]).forEach((k) => {
        const a = brillo.get(k) || 0, b = meta.get(k) || 0; if (Math.abs(a - b) < .05) { if (b) brillo.set(k, b); else brillo.delete(k); return; }
        mueve = true; brillo.set(k, a + (b - a) * (1 - Math.exp(-dt * (b > a ? 32 : 13))));
      });
      pintar(); if (mueve) { raf = -1; setTimeout(() => { raf = requestAnimationFrame(cuadro); }, 22); }
    }
    // focos: cuántos del marco quedan prendidos (o "todos": se turnan); paso: cambia cada segundo y corre la luz
    const api = {
      poner(txt, focos = 0, paso = 0) {
        const nueva = matriz(txt), ancho = lienzo.parentElement ? lienzo.parentElement.clientWidth : 0;
        estado = [txt, focos, paso];
        if (!M || nueva.ancho !== M.ancho || nueva.alto !== M.alto || (ancho && Math.abs(ancho - W) > 2 && marco)) { M = nueva; armar(); } else M = nueva;
        texto = txt; meta = new Map(); M.on.forEach((k) => meta.set(k, 1));
        if (marco) for (let i = 0; i < MARCO; i++) meta.set("m" + i, focos === "todos" ? ((i + paso) % 2 ? 1 : .25) : i < focos ? 1 : (i + MARCO * 9 - paso) % 4 === 0 ? .55 : .1);
        if (quieto()) { brillo = new Map(meta); pintar(); } else if (!raf) { antes = performance.now(); raf = requestAnimationFrame(cuadro); }
      },
      rehacer() { if (estado && M) { armar(); api.poner(...estado); } },
      texto: () => texto, alMedir: null,
    };
    return api;
  }

  // ---------- la feria: lo que queda detrás de todo ----------
  const PAPEL = "M0 0H30V34L22.500 28 15 34 7.500 28 0 34ZM15 24C10 20.500 7.500 18 7.500 15A3.900 3.900 0 0 1 15 13.400 3.900 3.900 0 0 1 22.500 15C22.500 18 20 20.500 15 24Z";
  function guirnaldas(W) {
    // dos hilos que cruzan arriba: banderines de papel picado y, más abajo, focos
    const hilo = (y, hondo, n, pieza) => { const q = Math.max(1, Math.round(W / 420)), w = W / q; let t = `<svg class="fi-hilo" width="${W}" height="90" viewBox="0 0 ${W} 90"><path d="${Array.from({ length: q }, (_, i) => `M${i * w} ${y}Q${(i + .5) * w} ${y + hondo * 2} ${(i + 1) * w} ${y}`).join("")}"/></svg>`;
      for (let i = 0; i < q; i++) for (let k = 0; k < n; k++) { const s = (k + .5) / n; t += pieza((i + s) * w, y + hondo * 4 * s * (1 - s), i * n + k); }
      return t; };
    const COL = [AMARILLO, "#2f74ea", "#e92f3d", BLANCO];
    return hilo(4, 17, 11, (x, y, i) => `<i class="fi-papel" style="left:${(x - 13).toFixed(1)}px;top:${y.toFixed(1)}px;--i:${i % 7}"><svg viewBox="0 0 30 34"><path fill="${COL[i % 4]}" fill-rule="evenodd" d="${PAPEL}"/></svg></i>`)
      + hilo(-6, 41, 9, (x, y, i) => `<i class="fi-foco" style="left:${(x - 5).toFixed(1)}px;top:${y.toFixed(1)}px;--i:${i % 5}"></i>`);
  }
  const CERROS = `<svg class="fi-cerros" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice"><path fill="#16328f" d="M0 70 38 44 64 60 104 22 132 48 158 36 196 66 236 40 262 54 306 16 340 50 366 38 400 62V120H0Z"/>
    <path fill="#fff7e3" opacity=".8" d="M104 22 115 32 108 36 101 31 93 33ZM306 16 317 28 309 31 302 26 294 29Z"/><path fill="#0a1a5c" d="M0 92Q50 70 104 86T210 84 312 88 400 80V120H0Z"/>
    <g fill="#ffd875">${Array.from({ length: 46 }, (_, i) => { const a = Math.sin(i * 91.7) * 43758.5, r = a - Math.floor(a), b = Math.sin(i * 47.3) * 24634.6, s = b - Math.floor(b); return `<rect x="${(r * 396).toFixed(1)}" y="${(93 + s * 24).toFixed(1)}" width="1.900" height="2.300" opacity="${(.45 + s * .55).toFixed(2)}"/>`; }).join("")}</g></svg>`;

  // ---------- el pulso y las palabras ----------
  const pulsoDe = (s) => Math.round(62 + 98 * Math.pow(1 - lim(s / DIA, 0, 1), 1.6));
  // Lo que dice arriba del letrero. e: { s, exacta, dias, hora } (hora: la del reloj de quien mira)
  function frase({ s, exacta, dias, hora, juntos }) {
    if (juntos) return "¡Por fin juntos!";
    if (!exacta) return dias ? "¡Es mañana! ¡Mañana se ven!" : "¡Es hoy! ¡Hoy se ven!";
    const h = s / HORA, m = Math.ceil(s / 60);
    if (s <= 60) return "¡Ya, ya, ya, ya!";
    if (m <= 3) return "Lo que dura una canción";
    if (m <= 10) return `${m} minutos. ¡No es un simulacro!`;
    if (m <= 30) return "Menos que un capítulo de una serie";
    if (h <= 1) return "¡Queda menos de una hora!";
    if (h <= 2) return "Una película y ya";
    if (h <= 4) return "Dos películas y ya";
    if (h <= 5) return "Las horas caben en una mano";
    if (dias && (hora >= 20 || hora < 5)) return "La última noche lejos";
    if (!dias && hora < 11) return "¡Ya es hoy! ¡Hoy se ven!";
    if (h <= 10) return "Las horas caben en tus dos manos";
    if (h <= 20) return "Las horas caben en las manos de los dos";
    if (h > 22) return "Mañana a esta hora ya están juntos";
    return "Ya no quedan días. Solo horas";
  }
  function palabraDe({ s, exacta, dias, juntos }) {
    if (juntos) return ["¡Por fin", "juntos!"];
    if (!exacta) return dias ? ["¡Es", "mañana!"] : ["¡Es", "hoy!"];
    if (s < 90) return ["¡Ya casi!"];
    if (s < HORA * 1.5) { const m = Math.round(s / 60); return [String(m), "minutos"]; }
    return [String(Math.round(s / HORA)), "horas"];
  }

  // ---------- encender y apagar ----------
  let activa = false, escena = null, cielo = null, cartel = null, ahora = { s: DIA, exacta: true, dias: 1 }, proximoCohete = 0, latidoPuesto = 0, temas = null, ocupada = false, final = null, chispas = null;
  const $ = (x) => document.getElementById(x);
  // ¿Se está viendo el Inicio? (los fuegos no se gastan detrás de otra pestaña, de un juego o de una ventana)
  const seVe = () => activa && !document.hidden && !$("s-home").hidden && !$("tab-inicio").hidden && !/(^|\s)con-(noche|foco|sesion|psico|juego)(\s|$)/.test(document.body.className) && !document.querySelector("dialog[open]");
  function programarCohete(pronto) {
    clearTimeout(proximoCohete); if (!activa || quieto()) return;
    const { s, exacta, juntos } = ahora, [a, b] = juntos ? [1.2, 2.6] : !exacta ? [3.5, 7] : s > 12 * HORA ? [5, 9] : s > HORA ? [3, 6] : s > 600 ? [1.8, 3.4] : s > 60 ? [1, 2] : [.5, 1];
    proximoCohete = setTimeout(() => { if (seVe() && !final) { cielo.cohete(); if (juntos || (exacta && s < 600)) setTimeout(() => activa && seVe() && cielo.cohete(), 260); } programarCohete(); }, (pronto ? .5 : azar(a, b)) * 1000);
  }
  function alMedir() {
    if (!escena) return;
    escena.querySelector(".fi-arriba").innerHTML = guirnaldas(window.innerWidth); cielo.medir(); if (cartel) cartel.rehacer();
  }
  let anchoVisto = 0, medirEn = 0;
  window.addEventListener("resize", () => { if (!activa || window.innerWidth === anchoVisto) return; anchoVisto = window.innerWidth; clearTimeout(medirEn); medirEn = setTimeout(alMedir, 180); });
  // tocar el cielo (cualquier parte que no sea un botón) lanza un cohete justo ahí
  document.addEventListener("click", (e) => {
    if (!seVe() || ocupada || quieto() || !e.target.closest("#app") || e.target.closest("button,a,input,textarea,select,label,summary,[role=button],.status,.notita,.cancion")) return;
    cielo.cohete(e.clientX, e.clientY);
  });

  // La fiesta es de noche también en los teléfonos en claro: lo que cada hoja de estilos guarda para el modo oscuro se
  // usa mientras dure (y las de los juegos, que se cargan después, al llegar). Al apagarla, cada una vuelve a lo suyo.
  const OSCURO = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/; let cambiadas = [];
  function deNoche() {
    const mirar = (rs) => { for (const r of rs) { if (r.media && OSCURO.test(r.media.mediaText)) { cambiadas.push([r.media, r.media.mediaText]); r.media.mediaText = r.media.mediaText.replace(OSCURO, "(min-width:0px)"); } if (r.cssRules && r.cssRules.length && !r.selectorText) mirar(r.cssRules); } };
    [...document.styleSheets].forEach((h) => { try { mirar(h.cssRules); } catch (e) {} });
  }
  const comoAntes = () => { cambiadas.forEach(([m, txt]) => { m.mediaText = txt; }); cambiadas = []; };
  document.addEventListener("load", (e) => { if (activa && e.target.tagName === "LINK") deNoche(); }, true);

  function encender(estado) {
    if (estado) ahora = estado;
    if (activa) return;
    activa = true; RAIZ.classList.add("fiesta"); deNoche();
    escena = crear("fi-escena", `<div class="fi-halo"></div>${CERROS}<canvas class="fi-cielo"></canvas><div class="fi-arriba"></div>`);
    document.querySelector(".fondo").append(escena);
    cielo = Fuegos(escena.querySelector(".fi-cielo"), { estela: true }); anchoVisto = window.innerWidth;
    escena.querySelector(".fi-arriba").innerHTML = guirnaldas(window.innerWidth);
    temas = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => { const c = m.content; m.content = "#081548"; return [m, c]; });
    // las puntas de las mechas: una estrellita que chisporrotea
    const ruta = document.querySelector("#ruta svg");
    if (ruta && !chispas) {
      const rayos = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, r = i % 2 ? 9 : 14; return `M${(Math.cos(a) * 3).toFixed(1)} ${(Math.sin(a) * 3).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("");
      chispas = [0, 1].map(() => { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "fi-chispa"); g.innerHTML = `<circle r="8"/><g><path d="${rayos}"/></g>`; ruta.append(g); return g; });
    }
    latidoPuesto = 0; pintar(); programarCohete(true);
  }
  function apagar() {
    if (!activa) return;
    activa = false; RAIZ.classList.remove("fiesta"); comoAntes(); RAIZ.style.removeProperty("--fi-late");
    clearTimeout(proximoCohete); clearInterval(turnos); cielo.parar(); escena.remove(); escena = cielo = cartel = null;
    (temas || []).forEach(([m, c]) => { m.content = c; }); temas = null;
    (chispas || []).forEach((c) => c.remove()); chispas = null; quitarFinal();
    ["fi-pulso", "fi-nota"].forEach((x) => { const e = $(x); if (e) e.remove(); });
  }

  // El letrero vive donde estaba la cuenta (la caja que le pasa app.js) y se pinta una vez por segundo
  const textoDe = ({ s, exacta, dias, juntos }) => juntos ? "JUNTOS" : !exacta ? (dias ? "MAÑANA" : "HOY") : s >= HORA ? [s / HORA, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":")
    : s >= 60 ? [s / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":") : String(s);
  let turnos = null;
  function letrero(caja, escenaCuenta) {
    if (caja.dataset.etapa !== "fiesta" || !cartel) {
      caja.dataset.etapa = "fiesta"; caja.classList.remove("de-dia", "ultima-hora", "ultimo-minuto", "cambia");
      escenaCuenta.innerHTML = '<canvas class="fi-letrero"></canvas><div class="fi-partes"></div>';
      cartel = Letrero(escenaCuenta.firstChild, { tamMax: 15 });
      const partes = escenaCuenta.lastChild;
      // «horas», «minutos» y «segundos», cada una bajo sus números
      cartel.alMedir = (tam, M, W) => {
        const n = Math.round((M.ancho + 3) / 14), nombres = ["horas", "minutos", "segundos"].slice(-n), reloj = /^[\d:]+$/.test(textoDe(ahora));
        partes.hidden = !reloj; partes.innerHTML = reloj ? nombres.map((t, i) => `<span style="left:${(((W - M.ancho * tam) / 2 + (i * 14 + M.ancho - (n - 1) * 14 - (M.ancho - (n - 1) * 14) / 2) * tam) / W * 100).toFixed(2)}%">${t}</span>`).join("") : "";
      };
    }
    const { s, exacta, juntos } = ahora;
    cartel.poner(textoDe(ahora), juntos || !exacta || s < HORA ? "todos" : 24 - Math.ceil(s / HORA), juntos || !exacta ? Math.floor(Date.now() / 700) : DIA - s);
    // sin segundos que contar («JUNTOS», «HOY», «MAÑANA»), las luces del marco se siguen turnando solas
    clearInterval(turnos); turnos = !juntos && exacta ? null : setInterval(() => { if (cartel && !document.hidden && caja.offsetParent) cartel.poner(textoDe(ahora), "todos", Math.floor(Date.now() / 700)); }, 700);
  }
  // Lo que cambia más lento: el pulso, las notas y el ritmo del cielo
  function pintar(estado) {
    if (estado) ahora = estado;
    if (!activa) return;
    const { s, exacta, dias, juntos } = ahora, p = juntos ? 128 : exacta ? pulsoDe(s) : dias ? 88 : 120;
    let c = $("fi-pulso"), n = $("fi-nota");
    if (!c) { c = document.createElement("p"); c.id = "fi-pulso"; $("nido").after(c); }
    if (!n) { n = document.createElement("p"); n.id = "fi-nota"; n.className = "small-note"; $("cuenta-viva").after(n); }
    if (p !== latidoPuesto) { latidoPuesto = p; RAIZ.style.setProperty("--fi-late", (60 / p).toFixed(3) + "s"); c.innerHTML = `<b>${p}</b> latidos por minuto${juntos ? "" : p < 150 ? ", y subiendo" : ". ¡Se sale!"}`; }
    const van = 24 - Math.ceil(s / HORA), t = juntos || !exacta ? "" : s < HORA ? "¡Ya se prendieron todos los focos del marco!" : van ? `Cada hora se prende un foco del marco: ${van === 1 ? "va 1" : "van " + van} de 24.` : "Cada hora que pase se prende un foco del marco.";
    if (n.textContent !== t) n.textContent = t;
    n.hidden = !t;
  }
  function moverChispas(a, b) { if (chispas) [a, b].forEach(([x, y], i) => { chispas[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }); }

  // ---------- sonido (sin archivos; solo si ya se tocó la app y los juegos no están en silencio) ----------
  let AC = null, sonar = false;
  const despertar = () => { if (sonar) return; try { const A = window.AudioContext || window.webkitAudioContext; if (!AC && A) AC = new A(); if (AC) AC.resume().then(() => { sonar = AC.state === "running"; }, () => {}); } catch (e) {} };
  function preparar() { document.addEventListener("pointerdown", despertar, { passive: true }); document.addEventListener("click", despertar, { passive: true }); }
  const conSonido = () => { let mudo = false; try { mudo = localStorage.getItem("juegos-mudo") === "1"; } catch (e) {} return !mudo && AC && AC.state === "running"; };
  function tono(f, hacia, dur, vol, en = 0, tipo = "sine") {
    if (!conSonido()) return; const t = AC.currentTime + en, o = AC.createOscillator(), g = AC.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(hacia, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + .03);
  }
  function ruido(dur, vol, en = 0, corte = 900) {
    if (!conSonido()) return; const t = AC.currentTime + en, b = AC.createBuffer(1, Math.ceil(AC.sampleRate * dur), AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.4);
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = "lowpass"; f.frequency.value = corte; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(t);
  }
  const SON = {
    tumtum: () => { tono(140, 52, .16, .4); tono(118, 48, .18, .3, .2); },
    boom: () => { tono(150, 32, .9, .5); ruido(1.1, .5, 0, 700); for (let i = 0; i < 12; i++) ruido(.05, .16, .35 + Math.random() * 1.1, 5200); [523, 659, 784, 1046].forEach((f, i) => tono(f, f, .5, .07, .12 + i * .09, "triangle")); },
    tic: (n) => { tono(n <= 3 ? 880 : 620, n <= 3 ? 860 : 600, .14, .16, 0, "triangle"); tono(120, 50, .2, .4); },
  };

  // ---------- la explosión ----------
  // Los pedazos son la propia pantalla: cada uno lleva una copia de lo que tiene encima, recortada por las grietas. Las
  // copias van fuera de #app y con los colores de antes, así que los estilos de la fiesta (#app …) no las tocan.
  function coloresDeAntes() {
    const nombres = new Set(), mirar = (rs) => [...rs].forEach((r) => { if (r.cssRules && !r.selectorText) mirar(r.cssRules); else if (r.selectorText === ":root" && r.style) for (const p of r.style) if (p.startsWith("--")) nombres.add(p); });
    [...document.styleSheets].forEach((h) => { try { mirar(h.cssRules); } catch (e) {} });
    const c = getComputedStyle(RAIZ); return [...nombres].map((p) => [p, c.getPropertyValue(p)]);
  }
  // Grietas desde (cx, cy): rayos torcidos hasta el borde, partidos por un anillo. Devuelve polígonos y líneas.
  function grietas(cx, cy, W, H) {
    const K = 8, giro = azar(0, TAU), lejos = Math.hypot(W, H), cerca = Math.min(W, H) * .3, a = [], puntos = [], lineas = [];
    for (let i = 0; i < K; i++) a.push(giro + ((i + azar(-.24, .24)) / K) * TAU);
    a.forEach((t) => { const t2 = t + azar(-.16, .16), r = cerca * azar(.75, 1.35); puntos.push([[cx + Math.cos(t) * r, cy + Math.sin(t) * r], [cx + Math.cos(t2) * lejos, cy + Math.sin(t2) * lejos]]); });
    const polis = [];
    puntos.forEach(([p, f], i) => { const [p2, f2] = puntos[(i + 1) % K]; polis.push([[cx, cy], p, p2], [p, f, f2, p2]); lineas.push([[cx, cy], p, f], [p, p2]); });
    return { polis, lineas };
  }
  const M = (ps) => "M" + ps.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
  // La corona son cientos de trazos: para los pedazos se convierte en una sola imagen (si no, cada uno los copiaría todos).
  async function fotoDeLaCorona(colores) {
    const capas = [...document.querySelectorAll("#guirnalda .gn-capa")]; if (!capas.length) return null;
    let reglas = ""; [...document.styleSheets].forEach((h) => { if (!/guirnalda\.css/.test(h.href || "")) return; try { [...h.cssRules].forEach((r) => { if (r.selectorText && r.selectorText !== ":root" && !/animation|^\.nido/.test(r.cssText)) reglas += r.cssText; }); } catch (e) {} });
    const num = (c, k, d) => { const n = parseFloat(c.style[k]); return Number.isFinite(n) ? n * 3 : d; }; // (las capas van en % de un cuadro de 300)
    const dentro = capas.map((c) => `<svg class="${c.getAttribute("class")}" viewBox="${c.getAttribute("viewBox")}" x="${num(c, "left", 0)}" y="${num(c, "top", 0)}" width="${num(c, "width", 300)}" height="${num(c, "width", 300)}" overflow="visible">${c.innerHTML}</svg>`).join("");
    const img = new Image(); img.decoding = "async";
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-15 -15 330 330" width="660" height="660"><style>:root{${colores.filter(([p]) => /^--(gn|accent|card|destello)/.test(p)).map(([p, v]) => `${p}:${v}`).join(";")}}${reglas.replace(/[<&]/g, " ")}</style>${dentro}</svg>`);
    try { await Promise.race([img.decode(), dormir(700).then(() => { throw 0; })]); return img; } catch (e) { return null; }
  }
  // Se arman de a dos por cuadro mientras la pantalla tiembla, y ya dibujados (casi transparentes): al reventar solo se mueven.
  async function trozos(caja, polis, W, H) {
    const colores = coloresDeAntes(); colores.forEach(([p, v]) => caja.style.setProperty(p, v));
    const corona = await fotoDeLaCorona(colores);
    // lo que se ve ahora, por partes: la tarjeta, cada bloque del Inicio (en la fiesta, también los de la cuenta) y la barra
    const tarjeta = $("app"), bloques = [], estiloFondo = getComputedStyle(document.querySelector(".fondo")), et = getComputedStyle(tarjeta), rt = tarjeta.getBoundingClientRect();
    [...$("tab-inicio").querySelectorAll(":scope > .col > *"), ...(activa ? $("cuenta").children : []), $("tabs")].forEach((el) => { if (el.hidden) return; const r = el.getBoundingClientRect(); if (!r.width || r.bottom <= 0 || r.top >= H) return;
      const copia = el.cloneNode(true), g = copia.querySelector("#guirnalda");
      if (g) { g.innerHTML = ""; if (corona) { corona.style.cssText = "position:absolute;left:-5%;top:-5%;width:110%;height:110%"; g.append(corona.cloneNode()); } }
      bloques.push([copia, r]);
    });
    for (let n = 0; n < polis.length; n++) {
      if (n % 2 === 0) await cuadros(1);
      const poli = polis[n], xs = poli.map((p) => p[0]), ys = poli.map((p) => p[1]), x0 = lim(Math.min(...xs), 0, W), x1 = lim(Math.max(...xs), 0, W), y0 = lim(Math.min(...ys), 0, H), y1 = lim(Math.max(...ys), 0, H);
      if (x1 - x0 < 4 || y1 - y0 < 4) continue;
      const t = document.createElement("div"), d = document.createElement("div"); t.className = "fi-trozo"; t.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
      const corte = `polygon(${poli.map(([x, y]) => `${(x - x0).toFixed(1)}px ${(y - y0).toFixed(1)}px`).join(",")})`; d.className = "fi-dentro"; d.style.clipPath = corte; d.style.webkitClipPath = corte;
      const poner = (el, l, tp, w, h) => { el.style.cssText += `;position:absolute;left:${l - x0}px;top:${tp - y0}px;width:${w}px;height:${h}px;margin:0;box-sizing:border-box`; d.append(el); };
      const f = document.createElement("div"); f.style.background = estiloFondo.background; poner(f, 0, 0, W, H);
      const c = document.createElement("div"); c.style.cssText = `background:${et.background};border:${et.border};border-radius:${et.borderRadius}`; poner(c, rt.left, rt.top, rt.width, rt.height);
      const fuera = (r) => r.right < x0 || r.left > x1 || r.bottom < y0 || r.top > y1;
      bloques.forEach(([copia, r]) => { if (fuera(r)) return; const k = copia.cloneNode(true); k.style.transform = "none"; k.style.animation = "none"; poner(k, r.left, r.top, r.width, r.height); });
      // las letras de los lienzos no se copian solas
      const borde = crear("fi-borde", `<svg width="100%" height="100%"><path d="${M(poli.map(([x, y]) => [x - x0, y - y0]))}Z"/></svg>`); d.append(borde.firstChild);
      t.append(d); t.centro = [xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length]; caja.append(t);
    }
  }
  // alCambiar: app.js enciende la fiesta y repinta, justo cuando la pantalla revienta. Dura 3 segundos; un toque la salta.
  async function explotar({ estado, alCambiar }) {
    if (ocupada) return; ocupada = true; if (estado) ahora = estado;
    if (quieto()) { alCambiar(); ocupada = false; return; }
    const W = window.innerWidth, H = window.innerHeight, nido = $("heart").getBoundingClientRect(), cx = lim(nido.left + nido.width / 2, 40, W - 40), cy = lim(nido.top + nido.height / 2, 60, H - 90);
    const quitar = []; let saltar = false, cambiado = false, avisarSalto = null; const salto = new Promise((r) => { avisarSalto = () => { saltar = true; r(); }; });
    const esperar = (ms) => (saltar ? Promise.resolve() : Promise.race([dormir(ms), salto]));
    const tapa = crear("fi-tapa"); document.body.append(tapa); quitar.push(tapa); tapa.addEventListener("pointerdown", avisarSalto);
    try {
      const { polis, lineas } = grietas(cx, cy, W, H), pedazos = crear("fi-trozos"); pedazos.style.opacity = ".01"; document.body.append(pedazos); quitar.push(pedazos);
      // tum-tum: el corazón ya no cabe y la pantalla se empieza a quebrar
      const luz = crear("fi-grietas", `<svg width="${W}" height="${H}">${["ancha", "fina"].map((c) => `<g class="${c}">${lineas.map((l, i) => `<path pathLength="1" style="--d:${(i % 2 ? .34 : .08) + (i % 5) * .03}s" d="${M(l)}"/>`).join("")}</g>`).join("")}</svg>`);
      document.body.append(luz); quitar.push(luz); vibrar([70, 90, 90, 120, 60, 40, 60, 30, 60]); SON.tumtum();
      $("heart").animate([{ transform: "scale(1)" }, { transform: "scale(1.16)", offset: .18 }, { transform: "scale(1)", offset: .36 }, { transform: "scale(1.3)", offset: .6 }, { transform: "scale(1.12)", offset: .75 }, { transform: "scale(1.6)" }], { duration: 820, easing: "ease-in-out" });
      $("app").animate(Array.from({ length: 18 }, (_, i) => ({ transform: `translate(${azar(-1, 1) * i * .42}px,${azar(-1, 1) * i * .42}px)` })), { duration: 820 });
      await Promise.all([esperar(800), trozos(pedazos, polis, W, H)]);
      // ¡pum!
      const lienzo = document.createElement("canvas"); lienzo.className = "fi-frente"; const frente = Fuegos(lienzo, { tope: 900 });
      const destello = crear("fi-destello"); quitar.push(destello, lienzo); pedazos.style.opacity = ""; luz.remove();
      // (primero se pinta el destello y detrás cambia todo: si el teléfono se demora un instante, no se nota)
      document.body.append(lienzo, destello); vibrar([0, 260, 60, 90, 50, 60]); SON.boom();
      await cuadros(2); cambiado = true; alCambiar(); window.scrollTo(0, 0); await cuadros(2);
      if (!saltar) {
        destello.animate([{ opacity: .95 }, { opacity: .3, offset: .35 }, { opacity: 0 }], { duration: 340, fill: "forwards" });
        // los pedazos se separan y quedan un instante en el aire (por las rendijas ya se ve la fiesta); después caen
        [...pedazos.children].forEach((t) => {
          let dx = t.centro[0] - cx, dy = t.centro[1] - cy; const d = Math.hypot(dx, dy) || 1, v = azar(.8, 1.25) * (70 + 26000 / (d + 160)); dx = (dx / d) * v; dy = (dy / d) * v;
          const e = `${azar(-1, 1).toFixed(2)},${azar(-1, 1).toFixed(2)},${azar(-.5, .5).toFixed(2)}`, a = azar(90, 260) * uno([-1, 1]);
          t.animate([{ transform: "translate3d(0,0,0) rotate3d(1,1,0,0deg)", opacity: 1, easing: "cubic-bezier(.15,.6,.4,1)" }, { transform: `translate3d(${dx}px,${dy}px,110px) rotate3d(${e},${a * .22}deg)`, opacity: 1, offset: .46, easing: "cubic-bezier(.5,0,.9,.6)" },
            { transform: `translate3d(${dx * 2.4}px,${dy * 1.6 + H * .9}px,60px) rotate3d(${e},${a}deg)`, opacity: .2 }], { duration: azar(1250, 1650), fill: "forwards" });
        });
        frente.estallar(cx, cy, "peonia", 430); frente.estallar(cx, cy, "corazon", 330); frente.confeti(cx, cy, 90, 900);
        [[0, .25], [1, .25]].forEach(([x, y], i) => setTimeout(() => frente.confeti(x * W, H * (.75 - y * .2), 36, 760), 260 + i * 130));
        [[.24, .2, "girasol"], [.78, .26, "anillos"], [.5, .13, "corazon"]].forEach(([x, y, f], i) => setTimeout(() => cielo && cielo.cohete(W * x, H * y, f), 200 + i * 260));
        const palabras = palabraDe(ahora), cartelon = crear("fi-palabra", palabras.map((p, i) => `<span class="p${i} ${p.length > 5 ? "larga" : ""}">${p}</span>`).join("")); document.body.append(cartelon); quitar.push(cartelon);
        await esperar(1650); cartelon.classList.add("fuera"); await esperar(420);
        if (!saltar) { quitar.splice(quitar.indexOf(lienzo), 1); setTimeout(() => { frente.parar(); lienzo.remove(); }, 1700); } // (los últimos papelitos caen con la app ya lista)
      }
    } catch (e) { console.warn("fiesta", e); if (!cambiado) { cambiado = true; alCambiar(); } }
    quitar.forEach((e) => e.remove()); ocupada = false;
  }

  // ---------- los últimos diez segundos ----------
  function ultimos(s) {
    if (!activa || ocupada) return;
    if (!final) {
      const caja = document.createElement("div"); caja.className = "fi-final"; caja.setAttribute("role", "timer"); caja.innerHTML = '<div class="fi-numero"><canvas></canvas></div>'; document.body.append(caja);
      final = { caja, cartel: Letrero(caja.querySelector("canvas"), { marco: false, tamMax: 60, altoMax: window.innerHeight * .6 }) };
    }
    if (final.s === s) return;
    final.s = s; final.caja.setAttribute("aria-label", String(s)); final.caja.classList.toggle("par", s % 2 === 0); final.cartel.poner(s < 10 ? String(s) : "10");
    vibrar(s <= 3 ? [120, 60, 120] : 70); SON.tic(s);
    if (!quieto()) final.caja.firstChild.animate([{ transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  function quitarFinal() { if (final) { final.caja.remove(); final = null; } }
  // En cero: revienta todo y queda la fiesta con «JUNTOS» en el letrero
  function llegar() {
    quitarFinal(); if (!activa || ocupada) return; vibrar([300, 80, 120, 60, 120, 60, 700]); SON.boom(); if (quieto()) return;
    const W = window.innerWidth, H = window.innerHeight, lienzo = document.createElement("canvas"), destello = crear("fi-destello"); lienzo.className = "fi-frente"; document.body.append(lienzo, destello);
    const f = Fuegos(lienzo, { tope: 1100 }); destello.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-out", fill: "forwards" });
    f.estallar(W / 2, H * .36, "corazon", 420); f.confeti(W / 2, H * .4, 110, 950); [[.2, .3, "girasol"], [.8, .26, "anillos"], [.5, .18, "corazon"], [.3, .5, "peonia"], [.72, .48, "corazon"]].forEach(([x, y, k], i) => setTimeout(() => f.estallar(W * x, H * y, k, 260), 250 + i * 230));
    setTimeout(() => destello.remove(), 800); setTimeout(() => { f.parar(); lienzo.remove(); }, 4200);
  }

  window.NosotrosFiesta = { activa: () => activa, ocupada: () => ocupada, encender, apagar, explotar, letrero, pintar, frase, moverChispas, ultimos, quitarFinal, llegar, preparar };
})();
