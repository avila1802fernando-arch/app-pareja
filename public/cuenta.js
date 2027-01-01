// La cuenta regresiva al segundo cambia de diseño a medida que se acerca el día: cuenta el viaje.
//   más de 60 días    la carta: un sobre aéreo con cada número en su estampilla y el matasellos de hoy
//   60 a 31 días      el pasaje: el avioncito avanza un poco cada día de un país al otro
//   30 a 15 días      el tablero del aeropuerto: los números giran y cada día se prende una luz más
//   14 a 1 día        el cielo sobre los Andes: de noche cerrada a amanecer, un poco más claro cada hora
//   el último día     se hace de día y sale el sol; en la última hora quedan minutos y segundos, y en el último
//                     minuto, solo los segundos
// Este archivo dibuja (vestir) y escribe las cifras (cifras); los tiempos los lleva app.js, que tiene el único temporizador.
(() => {
  const DIA = 86400, f = (n) => Number(n.toFixed(2));
  const etapaDe = (s) => { const d = Math.floor(s / DIA); return d > 60 ? "carta" : d > 30 ? "pasaje" : d > 14 ? "tablero" : "cielo"; };
  const AVION = "M10.5 0c0 .8-.9 1.3-2 1.3H4.300L.4 7.400H-1.700L.2 1.300H-4.300L-6 3.300H-7.500L-6.500 0-7.500-3.300H-6L-4.300-1.300H.2L-1.700-7.400H.4L4.300-1.300H8.500c1.100 0 2 .5 2 1.300Z";

  // ---------- los colores del cielo ----------
  // p: cuánto pasó de las dos últimas semanas (0 a 1). Los tonos se mezclan entre un momento y el siguiente.
  const CIELO = [ // p, arriba, al medio, en el horizonte, montañas de atrás, montañas de adelante
    [0, "#0d1033", "#241c50", "#40295f", "#2b2050", "#170f30"],
    [.45, "#1f1b4f", "#4b2b6b", "#8d4576", "#432a5c", "#22153c"],
    [.75, "#33286a", "#7d3d78", "#e27a72", "#5d3260", "#2f1a41"],
    [.928, "#43357f", "#a34d78", "#ffab6b", "#74405f", "#3d2143"],
    [.93, "#7cc4ec", "#ffe3b3", "#ffc277", "#c98a72", "#7a4a55"],
    [1, "#6fbff0", "#fff0c4", "#ffd485", "#d79a78", "#8a5757"],
  ];
  const mezcla = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  function tonos(p) {
    const j = Math.max(1, CIELO.findIndex((c) => c[0] >= p)), a = CIELO[j - 1], b = CIELO[j], t = (p - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((c, i) => mezcla(c, b[i + 1], t));
  }
  // siempre las mismas estrellas, repartidas sin tapar los números
  const azar = (n) => { const x = Math.sin(n * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); };
  function cielo(s) {
    const p = Math.min(1, Math.max(0, 1 - s / (15 * DIA))), dia = s < DIA, [c1, c2, c3, m1, m2] = tonos(dia ? .93 + .07 * (1 - s / DIA) : Math.min(.928, p)), noche = Math.max(0, 1 - p / .8);
    const estrellas = Array.from({ length: 46 }, (_, i) => i / 46 < .25 + noche ? `<circle cx="${f(azar(i) * 340)}" cy="${f(azar(i + 60) * 92)}" r="${f(.5 + azar(i + 130) * 1)}" opacity="${f((.35 + azar(i + 200) * .65) * Math.min(1, noche * 1.6))}"/>` : "").join("");
    // el sol asoma detrás de la cordillera desde la última semana y el último día sube con las horas
    const sol = dia ? 102 - 56 * (1 - s / DIA) : 150 - 40 * Math.max(0, (p - .5) / .43), av = Math.min(1, p), ax = 20 + 298 * av, ay = 19 - 7 * Math.sin(av * Math.PI);
    const estela = Array.from({ length: 24 }, (_, i) => { const t = av * i / 24; return `${i ? "L" : "M"}${f(20 + 298 * t)} ${f(19 - 7 * Math.sin(t * Math.PI))}`; }).join("");
    return `<svg viewBox="0 0 340 150" preserveAspectRatio="xMidYMax slice"><defs>
      <linearGradient id="cv-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".5" stop-color="${c2}"/><stop offset=".84" stop-color="${c3}"/></linearGradient>
      <radialGradient id="cv-sol"><stop offset="0" stop-color="#fff3bf"/><stop offset=".34" stop-color="#ffdc7d"/><stop offset=".36" stop-color="#ffcf6b" stop-opacity=".6"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient></defs>
      <rect width="340" height="150" fill="url(#cv-cielo)"/><g class="cv-estrellas" fill="#fff6df">${estrellas}</g>
      ${p > .5 ? `<circle cx="170" cy="${f(sol)}" r="${dia ? 92 : f(50 + 34 * p)}" fill="url(#cv-sol)"/>` : `<g opacity="${f(1 - p * 1.7)}"><circle cx="166" cy="${f(91 + p * 60)}" r="17" fill="#fff1cf" opacity=".12"/><path transform="translate(166 ${f(91 + p * 60)}) rotate(-24)" d="M4-10A10.500 10.500 0 1 0 4 10 8.400 8.400 0 0 1 4-10Z" fill="#fff1cf"/></g>`}
      <path d="M0 118 26 104 48 112 82 88 104 102 128 92 158 111 186 98 214 108 246 84 272 101 300 91 340 112V150H0Z" fill="${m1}"/><path d="M82 88 91 93.700 85 97 78 94 73 95ZM246 84 256 90.500 249 94 241 90 236 91.500Z" fill="#fff6e6" opacity="${f(.3 + .55 * p)}"/>
      <path d="M0 132 34 116 62 126 96 111 134 128 170 117 206 129 244 113 280 127 312 116 340 126V150H0Z" fill="${m2}"/></svg>
      <svg class="cv-vuelo" viewBox="0 0 340 32"><path d="${estela}" fill="none" stroke="#fff" stroke-opacity="${dia ? .85 : .5}" stroke-width="1.300" stroke-dasharray=".1 4.200" stroke-linecap="round"/><path d="${AVION}" transform="translate(${f(ax)} ${f(ay)}) rotate(${f(-9 * Math.cos(av * Math.PI))}) scale(.86)" fill="#fff" ${dia ? 'stroke="#b8285a" stroke-width=".9"' : ""}/></svg>`;
  }

  // ---------- la escena de cada etapa ----------
  // lugares: [de dónde sale, a dónde llega] o null si los dos ya están en el mismo lugar; fecha: ["23", "dic"]
  const seguro = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const ESCENAS = {
    carta: (s, { fecha }) => `<svg class="cv-matasello" viewBox="40 0 110 60"><g fill="none" stroke="currentColor" stroke-width="1.500"><circle class="fondo" cx="118" cy="30" r="26"/><circle cx="118" cy="30" r="20.500" stroke-width=".9"/>
      <path d="M44 17q7-5 14 0t14 0 14 0 12 0M44 26q7-5 14 0t14 0 14 0 7 0M44 35q7-5 14 0t14 0 14 0 7 0M44 44q7-5 14 0t14 0 14 0 12 0"/></g>
      <text x="118" y="33" text-anchor="middle">${seguro(fecha[0])}</text><text class="mes" x="118" y="43" text-anchor="middle">${seguro(fecha[1])}</text></svg>`,
    pasaje: (s, { lugares }) => {
      const d = Math.floor(s / DIA), t = (60 - d + 1) / 31, x = 8 + 84 * t;
      return `<div class="cv-ruta"><b>${lugares ? seguro(lugares[0]) : ""}</b><svg viewBox="0 0 100 20"><path d="M4 10H96" stroke-opacity=".55" stroke-dasharray=".1 4"/><path d="M4 10H${f(x - 8)}"/><circle cx="4" cy="10" r="2.400"/><circle class="fin" cx="96" cy="10" r="2.800"/><path class="avion" d="${AVION}" transform="translate(${f(x)} 10) scale(.92)"/></svg><b>${lugares ? seguro(lugares[1]) : ""}</b></div><i class="cv-barras"></i>`;
    },
    tablero: (s) => { const luces = 31 - Math.floor(s / DIA); return `<div class="cv-cartel"><span class="cv-titulo">Próximo encuentro</span><span class="cv-atiempo">a tiempo</span></div><div class="cv-luces">${Array.from({ length: 16 }, (_, i) => `<i${i < luces ? ' class="on"' : ""}></i>`).join("")}</div>`; },
    cielo,
  };

  let puesta = "";
  // Viste la cuenta para los segundos que faltan. Se rehace solo cuando cambia algo que se nota: el día (en el cielo, la
  // hora y, el último día, cada cinco minutos)
  function vestir(caja, escena, s, datos) {
    const etapa = etapaDe(s), paso = etapa !== "cielo" ? Math.floor(s / DIA) : s >= DIA ? "h" + Math.floor(s / 3600) : "m" + Math.floor(s / 300);
    const clave = [etapa, paso, ...datos.fecha, ...(datos.lugares || [])].join("|"), cambio = caja.dataset.etapa && caja.dataset.etapa !== etapa;
    caja.classList.toggle("de-dia", s < DIA); caja.classList.toggle("ultima-hora", s < 3600); caja.classList.toggle("ultimo-minuto", s < 60);
    if (clave === puesta) return false;
    puesta = clave; caja.dataset.etapa = etapa; escena.innerHTML = ESCENAS[etapa](s, datos);
    return cambio;
  }
  // Escribe un número cifra por cifra y toca solo las que cambiaron: en el tablero, esas giran
  function cifras(el, txt) {
    if (el.textContent === txt) return;
    el.setAttribute("role", "img"); el.setAttribute("aria-label", txt); // (que se lea «67» y no «6, 7»)
    el.classList.toggle("largo", txt.length > 3); // más de mil días
    while (el.children.length > txt.length) el.lastChild.remove();
    while (el.children.length < txt.length) el.append(document.createElement("i"));
    [...txt].forEach((c, k) => {
      const i = el.children[k]; if (i.firstChild && i.firstChild.data === c) return;
      const antes = i.firstChild ? i.firstChild.data : c;
      i.textContent = c; i.dataset.v = c; i.dataset.a = antes; i.append(document.createElement("u"));
      i.lastChild.dataset.v = c; i.lastChild.dataset.a = antes;
    });
  }
  // (después de la fiesta hay que volver a vestirla, aunque sea con el mismo diseño de antes)
  window.NosotrosCuenta = { vestir, cifras, etapaDe, olvidar() { puesta = ""; } };
})();
