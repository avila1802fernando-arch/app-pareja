// Monopolio 🎩 · el tablero desplegable
// Un libro pop-up: el tablero está acostado en 3D (transformaciones de CSS, sin librerías ni imágenes), y encima se
// levantan las fichas, las casas, los dados y, en el centro, la ciudad: parte vacía y cada propiedad que se compra
// levanta su edificio, que crece con las casas y el hotel. El cielo cambia con las rondas (hora), de día a noche, y
// de noche se encienden las ventanas. La cámara camina por el borde con quien juega:
// al doblar una esquina, el tablero gira, así lo que se lee siempre queda derecho. Con «ver todo» se aplana y se ve
// completo. Lo usa monopolio.js; las reglas y los precios vienen de monopolio-motor.js.
// Nada se dibuja si nada se mueve: hay un solo reloj (requestAnimationFrame) que se apaga cuando todo está quieto.
// El archivo es el mismo en las dos apps (lo revisa familia/herramientas/paridad.mjs).
(() => {
  "use strict";
  const M = window.MonopolioMotor;
  if (!M) return;
  const T = M.TABLERO, ANCHO = 70, HONDO = 108, LADO = ANCHO * 9 + HONDO * 2, MEDIO = LADO / 2;
  const INCLINA = 50, INCLINA_TODO = 13; // grados: caminando y viendo todo

  // ---------- los dibujos ----------
  // Las fichas: figuras de juguete paradas en una base de su color
  const base = (c) => `<ellipse cx="30" cy="66" rx="20" ry="5.6" fill="rgba(0,0,0,.35)"/><ellipse cx="30" cy="65" rx="19" ry="5.6" fill="${c}"/><ellipse cx="30" cy="65" rx="19" ry="5.6" fill="rgba(0,0,0,.28)"/><ellipse cx="30" cy="61.5" rx="19" ry="5.6" fill="${c}"/><path d="M13 60.4a17 4.6 0 0 1 34 0" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.3"/>`;
  const FIGURAS = {
    tortuga: (c) => `<g fill="#9ccb6e"><ellipse cx="17" cy="57" rx="5.5" ry="4.6"/><ellipse cx="39" cy="57" rx="5.5" ry="4.6"/><path d="M40 52c4-1 5-5 5-9a7 7 0 1 1 10 5c-3 3-6 8-12 8z"/><path d="M9 52l-6 3 7 1z"/></g>
      <path d="M8 53C8 28 46 27 46 53z" fill="${c}"/><path d="M27 34l8 5v8l-8 5-8-5v-8z" fill="#fff" fill-opacity=".22"/><path d="M27 34v-5M35 39l6-3M35 47l7 5M19 39l-6-3M19 47l-8 5" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" fill="none"/>
      <path d="M6 53h42" stroke="#0d5a34" stroke-width="3.4" stroke-linecap="round"/><circle cx="51.5" cy="40.5" r="1.5" fill="#20301a"/><path d="M50 45.5q2.5 1.2 4.5-.6" stroke="#20301a" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
    llama: (c) => `<g fill="#fbeedd"><rect x="15" y="46" width="5" height="15" rx="2.5"/><rect x="22" y="47" width="5" height="14" rx="2.5"/><rect x="33" y="47" width="5" height="14" rx="2.5"/><rect x="39" y="46" width="5" height="15" rx="2.5"/>
      <rect x="12" y="33" width="33" height="18" rx="9"/><path d="M36 40V17a5 5 0 0 1 10 0v24z"/><path d="M36 17c0-6 5-7 9-7 6 0 10 3 10 7s-4 5-9 5-10 0-10-5z"/><path d="M38 11l-1.5-8 5 5zM44 10l1-8 3.5 7z"/><circle cx="11" cy="37" r="4"/></g>
      <path d="M17 33h18v13q-9 5-18 0z" fill="${c}"/><path d="M17 37h18M17 42h18" stroke="#ffd66b" stroke-width="2"/><path d="M36 28h10" stroke="${c}" stroke-width="3.4"/><circle cx="46" cy="15" r="1.5" fill="#3a2a20"/><path d="M52 18.5h3" stroke="#a5765a" stroke-width="1.5" stroke-linecap="round"/>`,
    sombrero: (c) => `<ellipse cx="30" cy="53" rx="26" ry="7.5" fill="#d9c08a"/><ellipse cx="30" cy="51" rx="26" ry="7.5" fill="#f8ebc9"/><path d="M15 50c0-22 4-28 9-27 3 .6 4 3 6 3s3-2.4 6-3c5-1 9 5 9 27-8 4-22 4-30 0z" fill="#fdf5de"/>
      <path d="M15.3 43c8 4.5 21.4 4.5 29.4 0L45 50c-8 4-22 4-30 0z" fill="${c}"/><path d="M30 26v13M22 27l-2 13M38 27l2 13" stroke="#e2cd9b" stroke-width="1.2" fill="none"/><path d="M39 45.500l6 1.5-5 3.5z" fill="#fff" fill-opacity=".5"/>`,
    pinguino: (c) => `<g fill="#f39a2d"><ellipse cx="23" cy="60" rx="6" ry="2.8"/><ellipse cx="37" cy="60" rx="6" ry="2.8"/></g><path d="M14 38c-6 6-7 12-5 15 4-1 6-5 7-9zM46 38c6 6 7 12 5 15-4-1-6-5-7-9z" fill="#1c2840"/><path d="M30 8c11 0 13 9 13 17 0 6 4 12 4 20 0 10-7 15-17 15s-17-5-17-15c0-8 4-14 4-20 0-8 2-17 13-17z" fill="#26344f"/>
      <path d="M30 31c8 0 12 8 12 15 0 8-5 12-12 12s-12-4-12-12c0-7 4-15 12-15z" fill="#fff"/><path d="M20 22c0-5 4-6 7-5 2 .7 4 .7 6 0 3-1 7 0 7 5s-5 8-10 8-10-3-10-8z" fill="#fff"/><circle cx="25" cy="21" r="1.8" fill="#1c2840"/><circle cx="35" cy="21" r="1.8" fill="#1c2840"/><path d="M27 24.5h6L30 29z" fill="#f39a2d"/>
      <path d="M17 30q13 7 26 0v5q-13 7-26 0z" fill="${c}"/><path d="M36 34l5 11-6 1-3-10z" fill="${c}"/>`,
    barco: (c) => `<path d="M30 10l16 34H14z" fill="#fff"/><path d="M30 10v34h16z" fill="#d3e2ea"/><path d="M4 42h52L45 60H15z" fill="#f7fbfd"/><path d="M30 60V46l26-4-11 18z" fill="#d3e2ea"/><path d="M4 42l26 4 26-4" fill="none" stroke="#b9ced9" stroke-width="1.2"/><path d="M8.6 49.5h42.8L48.3 54H11.700z" fill="${c}"/><path d="M30 10V3l9 3.5z" fill="${c}"/>`,
    colibri: (c) => `<path d="M30 61q-3-9 1-18" stroke="#4d9b55" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M29 54c-6 1-9-2-10-5 5-1 9 1 10 5z" fill="#63b56b"/><path d="M27 20C15 18 8 8 9 2c10 1 19 6 23 15z" fill="#fff" fill-opacity=".92"/><path d="M27 20C17 17 12 9 12 5c8 2 15 7 19 13z" fill="${c}" fill-opacity=".45"/>
      <path d="M16 45c2-10 8-17 17-22 2-5 8-7 12-4 3 2 3 6 1 9-4 8-12 13-21 14z" fill="${c}"/><path d="M33 24c6-1 10 1 12 5-3 6-9 10-16 12 0-7 1-12 4-17z" fill="#fff" fill-opacity=".55"/><path d="M46 21.5L59 17l-12 7.6z" fill="#33303f"/><circle cx="41.5" cy="21.8" r="1.7" fill="#1f1b2c"/><path d="M36 26c3 3 7 3.5 9.5 2" stroke="#e8407c" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M17 44l-9 8 12-4z" fill="${c}"/>`,
    chiva: (c) => `<g><rect x="12" y="13" width="9" height="8" rx="2.5" fill="#e8503a"/><rect x="22" y="11" width="11" height="10" rx="2.5" fill="#3aa3c9"/><rect x="34" y="14" width="10" height="7" rx="2.5" fill="#59b36a"/></g><path d="M9 21h42" stroke="#6b4b2a" stroke-width="2.6" stroke-linecap="round"/><path d="M6 27q0-4 4-4h41q5 0 5 5v24q0 3-3 3H9q-3 0-3-3z" fill="${c}"/>
      <g fill="#fff8e6"><rect x="10" y="27" width="8" height="12" rx="1.5"/><rect x="20" y="27" width="8" height="12" rx="1.5"/><rect x="30" y="27" width="8" height="12" rx="1.5"/><path d="M41 27h9q3 0 3 3v9H41z"/></g><path d="M6 42h50" stroke="#e8503a" stroke-width="3"/><path d="M6 46h50" stroke="#2f7ac0" stroke-width="2.4"/>
      <g fill="#2b2b33"><circle cx="17" cy="55" r="6"/><circle cx="44" cy="55" r="6"/></g><g fill="#dfe6ea"><circle cx="17" cy="55" r="2.5"/><circle cx="44" cy="55" r="2.5"/></g><circle cx="54.5" cy="50" r="1.7" fill="#fff3b0"/>`,
    cuy: (c) => `<g fill="#f2b8a0"><ellipse cx="18" cy="60" rx="4.5" ry="2.4"/><ellipse cx="40" cy="60" rx="4.5" ry="2.4"/></g><path d="M7 48c0-12 11-18 23-18 4 0 8-5 14-4 8 1 13 9 13 17 0 11-9 17-26 17S7 59 7 48z" fill="${c}"/><path d="M22 31c7-2 13 0 14 9s-3 19-8 20c-9 0-15-2-18-6 6-5 13-13 12-23z" fill="#fdf3e4"/><path d="M45 26c2 7 1 16-1 22 4 5 12 3 13-5 0-8-5-16-12-17z" fill="#fdf3e4"/>
      <path d="M36 28c-3-7 4-11 8-7 2 3 0 7-3 9z" fill="#c98a6c"/><circle cx="47" cy="37" r="2.4" fill="#2a1a12"/><circle cx="47.8" cy="36.2" r=".8" fill="#fff"/><ellipse cx="55.5" cy="42.5" rx="2.2" ry="1.8" fill="#e58b7b"/><path d="M50 47q3 1.5 5-.5" stroke="#8b5a44" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  };
  // conBorde: la del tablero, con el contorno blanco de las figuras recortadas (para que resalte sobre cualquier casilla)
  function pieza(id, sinBase, conBorde) {
    const f = M.ficha(id), d = FIGURAS[f.id](f.color);
    return `<svg viewBox="0 0 60 72" aria-hidden="true">${sinBase ? "" : base(f.color)}${conBorde ? `<g stroke="#fff" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">${d}</g>` : ""}${d}</svg>`;
  }
  const ICONO = {
    tren: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 25V13a5 5 0 0 1 5-5h9v7h9a4 4 0 0 1 4 4v6z" fill="#17324c"/><path d="M11 12h8v6h-8z" fill="#bfe0ee"/><path d="M27 8h5v7h-5z" fill="#17324c"/><path d="M5 25h31l3 5H5z" fill="#e8503a"/><g fill="#17324c"><circle cx="12" cy="31" r="4"/><circle cx="22" cy="31" r="4"/><circle cx="32" cy="31" r="4"/></g><g fill="#fff"><circle cx="12" cy="31" r="1.4"/><circle cx="22" cy="31" r="1.4"/><circle cx="32" cy="31" r="1.4"/></g><path d="M30 5c3-3 6 0 9-3" stroke="#9fb6c4" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    luz: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5a11 11 0 0 1 6.5 19.9c-1.3 1-1.5 2-1.5 3.600H15c0-1.6-.2-2.6-1.5-3.600A11 11 0 0 1 20 5z" fill="#ffc83d"/><path d="M15.5 30.5h9M16.5 34h7" stroke="#17324c" stroke-width="2.6" stroke-linecap="round"/><path d="M17 27l-2-8 5 3 5-3-2 8" fill="none" stroke="#c77f00" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    agua: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 13h12V9h-4V6h12v3h-4v4h4a8 8 0 0 1 8 8v3h-7v-3a2 2 0 0 0-2-2H6z" fill="#7d93a3"/><path d="M6 11.5v9" stroke="#5c7282" stroke-width="3" stroke-linecap="round"/><path d="M30.5 26.5c3 4 4 5.5 4 7.3a4 4 0 0 1-8 0c0-1.8 1-3.3 4-7.3z" fill="#2ba3d4"/></svg>',
    suerte: '<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M11 15a9.5 9.5 0 1 1 14 8.3c-3.5 2-4.5 3.7-4.5 7.7" fill="none" stroke="#ef6c2e" stroke-width="6.5" stroke-linecap="round"/><circle cx="20.5" cy="40" r="4" fill="#ef6c2e"/></svg>',
    arca: '<svg viewBox="0 0 44 40" aria-hidden="true"><path d="M5 18c0-8 5-12 11-12h12c6 0 11 4 11 12z" fill="#b8743a"/><rect x="5" y="18" width="34" height="17" rx="2.5" fill="#d08b4a"/><path d="M5 18h34" stroke="#6d4120" stroke-width="2.4"/><path d="M12 7v28M32 7v28" stroke="#ffcc55" stroke-width="3"/><rect x="18" y="15" width="8" height="9" rx="2" fill="#ffcc55"/><circle cx="22" cy="19" r="1.5" fill="#6d4120"/></svg>',
    impuesto: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 5h22v31l-4-3-3.6 3-3.4-3-3.4 3-3.6-3-4 3z" fill="#fff" stroke="#17324c" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 12h12M14 17h12M14 22h7" stroke="#8fa5b3" stroke-width="2.2" stroke-linecap="round"/><path d="M24.5 21.5v6M22 24.5h5" stroke="#e8503a" stroke-width="2.4" stroke-linecap="round"/></svg>',
    lujo: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="26" r="9.5" fill="none" stroke="#e0a21c" stroke-width="4"/><path d="M13 5h14l5 6-12 9L8 11z" fill="#8fdcf2"/><path d="M8 11h24M16 11l4 9 4-9-4-6z" fill="none" stroke="#2f8fb0" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  };
  const ESQUINA = {
    0: '<b class="gr">SALIDA</b><svg viewBox="0 0 90 34" aria-hidden="true"><path d="M86 11v12H34v9L4 17 34 2v9z" fill="#e8503a"/></svg><small>Al pasar, cobra $200</small>',
    10: '<b class="ch">CÁRCEL</b><span class="mo-reja" aria-hidden="true"><i></i><i></i><i></i><i></i></span>',
    20: '<b>PARADA LIBRE</b><svg viewBox="0 0 80 46" aria-hidden="true"><path d="M8 44c3-14 4-24 2-34M72 44c-3-14-4-24-2-34" stroke="#7a5230" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M10 10C-2 12 0 4 10 8c-4-10 6-8 4 0 8-6 10 4 0 4M70 10c12 2 10-6 0-2 4-10-6-8-4 0-8-6-10 4 0 4" fill="#3fa667"/><path d="M10 18c16 24 44 24 60 0-8 6-52 6-60 0z" fill="#e8503a"/><path d="M18 26c13 12 31 12 44 0" stroke="#ffd66b" stroke-width="2.6" fill="none"/></svg><small>aquí no pasa nada</small>',
    30: '<b>¡A LA CÁRCEL!</b><svg viewBox="0 0 70 48" aria-hidden="true"><path d="M13 26a20 20 0 1 0 38-9H62V8H31a20 20 0 0 0-18 18z" fill="#2f5fc4"/><circle cx="31" cy="27" r="8" fill="#eaf1f6"/><circle cx="31" cy="27" r="3.5" fill="#e8503a"/><path d="M5 12l5 3M12 3l3 5M3 21h5" stroke="#e8503a" stroke-width="3" stroke-linecap="round"/></svg><small>directo, sin cobrar</small>',
  };
  // El centro: capas de papel recortado, de atrás para adelante. Las "ciudad" parten vacías (ver CIUDAD)
  const CAPAS = [
    [330, 150, -52, '<svg viewBox="0 0 330 150"><circle class="mo-astro" cx="232" cy="52" r="34"/><g class="mo-nube"><path d="M40 60a13 13 0 0 1 24-7 11 11 0 0 1 18 8 8 8 0 0 1-2 15H44a8.5 8.5 0 0 1-4-16z"/></g></svg>'],
    [340, 128, -34, '<svg viewBox="0 0 340 128"><path d="M0 128l34-62 26 18 42-52 30 34 26-20 44-46 40 48 24-14 38 34 36 60z" fill="#8fb1cb"/><path d="M102 32l-19 23 10-3 8 7 9-8 11 2zM202 0l-24 26 12-3 11 8 10-9 13 4z" fill="#fff"/></svg>'],
    [330, 112, -8, '<svg viewBox="0 0 330 112"><path d="M0 112l40-42 34 10 62-72 12-2 14 2 58 70 40-12 40 20 30 26z" fill="#4c739c"/><path d="M136 8l12-2 14 2 24 29-14-5-9 11-14-9-12 11-9-10-17 5z" fill="#f7fbff"/><path class="mo-humo" d="M148 6c-6-8 6-10 0-18 9 5 14 11 7 18z" fill="#fff"/></svg>'],
    [340, 190, -16, "atras"], [340, 150, 8, "medio"],
    [320, 62, 22, '<svg viewBox="0 0 320 62"><path d="M0 62c14-34 54-42 84-26 30-26 70-24 98 2 26-18 60-16 82 0 26-12 46 0 56 24z" fill="#3f9b6c"/><path d="M0 62c40-24 80-20 120-10 50-14 140-14 200 10z" fill="#5cb87c"/><g fill="#256b49"><path d="M46 42l8-20 8 20zM64 44l6-15 6 15zM246 44l8-22 8 22zM266 45l6-14 6 14z"/></g></svg>'],
    [340, 110, 40, "frente"],
    [300, 54, 66, '<svg viewBox="0 0 300 54"><text x="150" y="43" text-anchor="middle" class="mo-letrero">MONOPOLIO</text></svg>'],
  ];

  // ---------- la ciudad ----------
  // Dónde va el edificio de cada propiedad: fila, x y altura (las más caras, atrás y más altas)
  const CIUDAD = {
    21: ["atras", -142, 62], 26: ["atras", -108, 78], 31: ["atras", -73, 92], 37: ["atras", -36, 112], 39: ["atras", 4, 126], 34: ["atras", 44, 106], 32: ["atras", 80, 88], 29: ["atras", 114, 76], 27: ["atras", 146, 64],
    11: ["medio", -148, 40], 13: ["medio", -117, 46], 16: ["medio", -86, 52], 24: ["medio", -54, 64], 12: ["medio", -19, 50], 23: ["medio", 18, 60], 19: ["medio", 53, 56], 18: ["medio", 87, 50], 14: ["medio", 120, 44], 28: ["medio", 150, 46],
    1: ["frente", -150, 20], 6: ["frente", -124, 25], 5: ["frente", -90, 24], 8: ["frente", -55, 26], 15: ["frente", -19, 24], 25: ["frente", 21, 24], 9: ["frente", 56, 28], 35: ["frente", 91, 24], 3: ["frente", 125, 20],
  };
  const PISO = 11; // cuánto crece con cada casa (el hotel, seis pisos)
  // Las ventanas: dos trazos (encendidas y apagadas) en vez de un nodo por ventana. Cuáles se encienden no cambia nunca.
  function ventanas(c, w, h, y0) {
    let si = "", no = "";
    const n = Math.max(2, Math.floor((w - 5) / 6.5)), paso = (w - 5) / n;
    for (let f = 0; f * 9 + y0 + 6 < h - 4; f++) for (let k = 0; k < n; k++) {
      const d = `M${(-w / 2 + 2.5 + paso * k + paso / 2 - 1.8).toFixed(1)} ${(-(h - 6 - f * 9)).toFixed(1)}h3.6v4.6h-3.6z`;
      if ((c * 7 + f * 5 + k * 3 + f * k) % 5 < 3) si += d; else no += d;
    }
    return `<path class="mo-vent" d="${si}"/><path fill="#14304a" fill-opacity=".38" d="${no}"/>`;
  }
  function edificio(c, n, color, hipo) {
    const t = T[c], h0 = CIUDAD[c][2], h = h0 + (n === 5 ? PISO * 6 : n * PISO), w = t.g ? (h0 > 60 ? 30 : 26) : 32;
    const cuerpo = (alto, an) => `<path d="M${-an / 2} 0V${-alto}H${an / 2}V0z" fill="var(--g)"/><path d="M${-an / 2} 0V${-alto}H${an * 0.16}V0z" fill="#fff" fill-opacity=".26"/><path class="mo-sombra" d="M${-an / 2} 0V${-alto}H${an / 2}V0z"/>`;
    const bandera = (y) => `<path d="M0 ${y}v-15" stroke="#16304a" stroke-width="1.6" stroke-linecap="round"/><path class="mo-bandera" d="M.8 ${y - 15}h13l-3.500 4.200 3.500 4.300h-13z" fill="${color}" stroke="#fff" stroke-width=".8"/>`;
    let d;
    if (t.t === "tren") d = `<path d="M-16 0v-15h32V0z" fill="#f4e6cf"/><path d="M-18-14L0-26l18 12z" fill="#c9503c"/><circle cx="0" cy="-17" r="4.200" fill="#fff" stroke="#16304a" stroke-width="1.2"/><path d="M0-19.500v2.700l1.900 1" stroke="#16304a" stroke-width="1.1" fill="none"/><path class="mo-vent" d="M-12-11h5v11h-5zM-3-11h6v11h-6zM7-11h5v11H7z"/>${bandera(-25)}`;
    else if (c === 12) d = `<path d="M-15 0v-20h30V0z" fill="#d8dfe6"/><path d="M-11 0c3-20 3-32 1-${h} h9c-2 14-1 26 3 ${h}z" fill="#eef3f6"/><path d="M-9.800-${h - 9}h8.600M-9.400-${h - 16}h8" stroke="#e8503a" stroke-width="3.500"/><path class="mo-vent" d="M5-16h3.600v5H5zM10-16h3v5h-3z"/><path d="M7.500-37l-5 9h4l-2 8 7-10.500H7.500l2.500-6.500z" fill="#ffc83d" stroke="#16304a" stroke-width=".8"/>${bandera(-h)}`;
    else if (c === 28) d = `<path d="M-9 0l4-28M9 0L5-28M-7-12H7" stroke="#6d8596" stroke-width="2.600" fill="none"/><path d="M-13-28v-14h26v14q-13 7-26 0z" fill="#54b3d6"/><path d="M-14.500-42L0-52l14.500 10z" fill="#2f86ab"/><path d="M-8-38v8" stroke="#fff" stroke-opacity=".6" stroke-width="2.600" stroke-linecap="round"/>${bandera(-51)}`;
    else {
      const tipo = c % 4, alto = n === 5 ? h - 12 : h;
      d = cuerpo(alto, w) + ventanas(c, w, alto, 8) + `<path d="M-3 0v-7h6v7z" fill="#16304a" fill-opacity=".7"/>`;
      if (n === 5) d += `<g transform="translate(0,${-alto})">${cuerpo(9, w * 0.66)}<path d="M${-w * 0.34}-9h${w * 0.68}v-3h-${w * 0.68}z" fill="#ffc54d"/></g><g class="mo-neon"><rect x="${w / 2 - 3}" y="${-alto + 6}" width="9.500" height="46" rx="2" fill="#c8242f" stroke="#fff" stroke-width="1"/><text transform="translate(${w / 2 + 4.600},${-alto + 29}) rotate(-90)" text-anchor="middle">HOTEL</text></g>`;
      else if (tipo === 0) d += `<path d="M${-w / 2 - 1.5} ${-alto}h${w + 3}v-3.500h-${w + 3}z" fill="#fff" fill-opacity=".85"/>`;
      else if (tipo === 1) d += `<path d="M${-w / 2 - 1} ${-alto}L0 ${-alto - 11}l${w / 2 + 1} 11z" fill="var(--g)"/><path d="M${-w / 2 - 1} ${-alto}L0 ${-alto - 11}l${w / 2 + 1} 11z" fill="#16304a" fill-opacity=".3"/>`;
      else if (tipo === 2) d += `<path d="M${-w * 0.3} ${-alto}v-6h${w * 0.6}v6z" fill="var(--g)"/><path d="M${-w * 0.3} ${-alto}v-6h${w * 0.6}v6z" fill="#fff" fill-opacity=".4"/>`;
      else d += `<path d="M${-w * 0.36} ${-alto}a${w * 0.36} 8 0 0 1 ${w * 0.72} 0z" fill="#fff" fill-opacity=".8"/>`;
      d += bandera(-alto - (n === 5 ? 12 : tipo === 1 ? 10 : tipo === 2 ? 6 : tipo === 3 ? 7 : 3));
    }
    return `<g class="mo-crece${hipo ? " hipo" : ""}">${d}</g>`;
  }
  const filaCiudad = (fila, w, h) => `<svg viewBox="${-w / 2} ${-h} ${w} ${h}">${Object.keys(CIUDAD).filter((c) => CIUDAD[c][0] === fila).map((c) => `<g class="mo-edif${T[c].g ? ` g-${T[c].g}` : ""}" data-c="${c}" transform="translate(${CIUDAD[c][1]},0)"></g>`).join("")}</svg>`;

  // La foto del final: la ciudad que dejó la partida, de noche y con las ventanas encendidas
  function postal(S) {
    const fila = (f, y) => `<g transform="translate(0,${y})">${Object.keys(CIUDAD).filter((c) => CIUDAD[c][0] === f && S.lotes[c] && S.lotes[c].d != null && S.lotes[c].d >= 0).map((c) => { const l = S.lotes[c]; return `<g class="mo-edif${T[c].g ? ` g-${T[c].g}` : ""}" transform="translate(${CIUDAD[c][1]},0)">${edificio(Number(c), l.n || 0, M.ficha(S.js[l.d].ficha).color, l.h)}</g>`; }).join("")}</g>`;
    const estrellas = [-170, -131, -92, -60, -17, 22, 61, 97, 139, 171].map((x, i) => `<circle cx="${x}" cy="${-196 + ((i * 37) % 62)}" r="${i % 3 ? 0.9 : 1.5}"/>`).join("");
    return `<svg class="mo-postal" viewBox="-180 -212 360 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#fff">${estrellas}</g><circle cx="128" cy="-170" r="17" fill="#fff6da"/><path d="M-200-20l46-62 30 30 44-66 50 62 36-40 42 52 34-34 60 58v60h-342z" fill="#2b3a74"/>${fila("atras", -14)}<path d="M-200-22q70-16 150-6t140-4 110 4v80h-400z" fill="#1f4a55"/>${fila("medio", 4)}<path d="M-200-3q90-12 190-4t210-3v60h-400z" fill="#235a58"/>${fila("frente", 18)}<path d="M-200 16h400v40h-400z" fill="#1a3f4b"/></svg>`;
  }

  // ---------- la geometría ----------
  // El centro del tablero es (0, 0). En el lado de abajo (el de la Salida) se avanza hacia la izquierda; los otros tres
  // son el mismo lado girado 90°, 180° y 270°.
  const girar = (x, y, s) => (s === 0 ? [x, y] : s === 1 ? [-y, x] : s === 2 ? [-x, -y] : [y, -x]);
  const local = (k) => (k === 0 ? MEDIO - HONDO / 2 : MEDIO - HONDO - ANCHO * (k - 1) - ANCHO / 2);
  const centro = (c) => girar(local(c % 10), MEDIO - HONDO / 2, Math.floor(c / 10));
  const mod40 = (p) => ((p % 40) + 40) % 40;
  const mezcla = (a, b, k) => a + (b - a) * k;
  const suave = (k) => k * k * (3 - 2 * k);
  const frena = (k) => 1 - Math.pow(1 - k, 3);
  const rebota = (k) => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) { k -= 1.5 / d; return n * k * k + 0.75; } if (k < 2.5 / d) { k -= 2.25 / d; return n * k * k + 0.9375; } k -= 2.625 / d; return n * k * k + 0.984375; };
  const resorte = (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  // Un punto del recorrido (p puede llevar decimales y dar varias vueltas)
  function punto(p) {
    const a = Math.floor(p), k = p - a, u = centro(mod40(a)), v = centro(mod40(a + 1));
    return [mezcla(u[0], v[0], k), mezcla(u[1], v[1], k)];
  }
  // Cuánto gira el tablero ahí: derecho en cada lado, y a mitad de camino (45°) en las esquinas
  function angulo(p) {
    const s = Math.floor(p / 10), k = p - s * 10;
    if (k < 1) return 90 * s - 45 + 45 * suave(k);
    if (k > 9) return 90 * s + 45 * suave(k - 9);
    return 90 * s;
  }

  function nodo(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  const MENOS = window.matchMedia("(prefers-reduced-motion: reduce)"), poco = () => MENOS.matches;

  // op: { nombre(c), alTocar(c), alPaso(i, n, c), alArrastrar(), fichas: [id…] }
  function crear(caja, op) {
    const camara = nodo("div", "mo-camara"), mesa = nodo("div", "mo-tablero"), cielo = nodo("div", "mo-cielo", '<i class="manana"></i><i class="dia"></i><i class="tarde"></i><i class="noche"></i>');
    camara.append(mesa); caja.append(cielo, camara);
    mesa.style.width = mesa.style.height = `${LADO}px`;
    mesa.style.marginLeft = mesa.style.marginTop = `${-LADO / 2}px`;
    const poner = (e, x, y) => { e.style.left = `${LADO / 2 + (x || 0)}px`; e.style.top = `${LADO / 2 + (y || 0)}px`; mesa.append(e); return e; };

    // ---------- el papel y las 40 casillas ----------
    mesa.append(nodo("div", "mo-suelo"), nodo("div", "mo-papel", '<i class="mo-mar"></i>'));
    const celdas = [], etiquetas = [];
    for (let s = 0; s < 4; s++) {
      const lado = nodo("div", "mo-lado");
      lado.style.width = `${LADO}px`; lado.style.height = `${HONDO}px`; lado.style.top = `${LADO - HONDO}px`;
      lado.style.transformOrigin = `50% ${HONDO - LADO / 2}px`;
      lado.style.transform = `translateZ(1px) rotate(${s * 90}deg)`;
      for (let k = 0; k < 10; k++) {
        const c = s * 10 + k, q = T[c], b = nodo("button", `mo-celda t-${q.t}${q.g ? ` g-${q.g}` : ""}`);
        b.type = "button"; b.tabIndex = -1; b.dataset.c = c;
        b.style.left = `${LADO / 2 + local(k) - (k ? ANCHO : HONDO) / 2}px`; b.style.width = `${k ? ANCHO : HONDO}px`;
        const n = nodo("b"); n.textContent = op.nombre(c);
        const largo = Math.max.apply(null, op.nombre(c).split(" ").map((x) => x.length));
        if (largo > 9 || (!q.g && k)) n.className = largo > 11 ? "muy" : "largo";
        if (k === 0) b.innerHTML = `<span class="mo-esq">${ESQUINA[c]}</span>${c === M.CARCEL ? '<small class="visita uno">solo de</small><small class="visita dos">visita</small>' : ""}`;
        else if (q.g) { b.append(nodo("i", "mo-franja"), n, nodo("small", null, `$${q.p}`)); }
        else {
          const ic = q.t === "servicio" ? (c === 12 ? "luz" : "agua") : q.t === "impuesto" ? (c === 4 ? "impuesto" : "lujo") : q.t;
          b.append(n, nodo("span", "mo-ico", ICONO[ic]));
          if (q.p) b.append(nodo("small", null, `$${q.p}`)); else if (q.m) b.append(nodo("small", null, `Paga $${q.m}`));
        }
        b.setAttribute("aria-label", op.nombre(c));
        lado.append(b); celdas[c] = b;
        if (q.p) { // la pestaña de papel que dice de quién es (en el marco, por fuera de la casilla)
          const e = nodo("span", "mo-pestana"); e.hidden = true;
          e.style.left = b.style.left; e.style.width = b.style.width;
          lado.append(e); etiquetas[c] = e;
        }
      }
      mesa.append(lado);
    }
    const luz = poner(nodo("div", "mo-luz")); luz.style.opacity = 0;

    // ---------- la isla del centro: los dos mazos y la cordillera ----------
    // Siempre mira de frente y se corre hacia quien camina, para que se vea desde cualquier lado del tablero
    const paisaje = poner(nodo("div", "mo-paisaje")), mazos = {};
    paisaje.append(nodo("div", "mo-disco", '<svg viewBox="-190 -190 380 380" aria-hidden="true"><circle r="173" fill="none" stroke="#45586b" stroke-width="30"/><circle r="173" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.600" stroke-dasharray="13 11.700"/><circle r="156.500" fill="none" stroke="#f3e3b8" stroke-width="5"/><circle class="mo-faroles" r="189" fill="none" stroke="#ffe98a" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 32.9"/></svg>'));
    [["s", -118, -9], ["a", 118, 9]].forEach(([z, x, g]) => {
      for (let k = 0; k < 3; k++) { // tres capas: el grosor del montón
        const m = nodo("div", `mo-mazo z-${z}`, k === 2 ? `<span>${z === "s" ? ICONO.suerte : ICONO.arca}</span>` : "");
        m.style.transform = `translate3d(${x}px,112px,${1 + k * 3}px) rotate(${g}deg)`;
        paisaje.append(m); mazos[z] = m;
      }
    });
    const capas = CAPAS.map(([w, h, y, svg]) => {
      const c = nodo("div", svg.charAt(0) === "<" && !/mo-astro|mo-letrero/.test(svg) ? "mo-capa mo-monte" : "mo-capa", svg.charAt(0) === "<" ? svg : filaCiudad(svg, w, h));
      c.style.width = `${w}px`; c.style.height = `${h}px`; c.style.left = `${-w / 2}px`; c.style.top = `${-h}px`;
      paisaje.append(c);
      return { c, y };
    });
    const edificios = {}; // por propiedad: { g, n, f, h } (lo que tiene dibujado)
    paisaje.querySelectorAll(".mo-edif").forEach((g) => { edificios[g.dataset.c] = { g, n: -1 }; });
    // Deja el edificio de c como está la propiedad. n: casas (5, hotel); ficha null: terreno vacío
    function construir(c, n, ficha, hipo, animar) {
      const e = edificios[c];
      if (!e || (e.n === n && e.f === ficha && e.h === !!hipo)) return;
      const antes = e.f == null ? -1 : e.n;
      Object.assign(e, { n, f: ficha, h: !!hipo });
      e.g.innerHTML = ficha == null ? "" : edificio(c, n, M.ficha(ficha).color, hipo);
      const d = e.g.firstElementChild;
      if (!animar || poco() || !d || !d.animate || antes === n) return;
      const alto = (k) => CIUDAD[c][2] + (k === 5 ? PISO * 6 : k * PISO), de = antes < 0 ? 0.02 : alto(antes) / alto(n);
      d.animate([{ transform: `scaleY(${de})` }, { transform: "scaleY(1.09)", offset: 0.62 }, { transform: "scaleY(.97)", offset: 0.82 }, { transform: "none" }], { duration: 900 / Math.min(2, rapidez), easing: "ease-out" });
    }

    // ---------- las fichas ----------
    const fichas = op.fichas.map((id, j) => {
      const sombra = poner(nodo("div", "mo-sombra")), e = poner(nodo("div", "mo-ficha"));
      e.innerHTML = `<span class="mo-figura">${pieza(id, false, true)}</span><span class="mo-barrotes" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`;
      e.style.setProperty("--c", M.ficha(id).color);
      return { e, sombra, p: 0, z: 0, dx: 0, dy: 0, ex: 1, ey: 1, g: 0, t: 1, xy: null };
    });

    // ---------- los dados ----------
    const PUNTOS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
    const CARAS = { 1: "", 2: "rotateX(-90deg)", 3: "rotateY(90deg)", 4: "rotateY(-90deg)", 5: "rotateX(90deg)", 6: "rotateX(180deg)" };
    const ARRIBA = { 1: [0, 0], 2: [90, 0], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 6: [180, 0] };
    const TAM = 38, bandeja = poner(nodo("div", "mo-dados")); bandeja.hidden = true;
    const dados = [0, 1].map(() => {
      const d = nodo("div", "mo-dado"), s = nodo("div", "mo-dado-sombra");
      for (let v = 1; v <= 6; v++) {
        const f = nodo("i", `mo-cara${v === 1 ? " uno" : ""}`, Array.from({ length: 9 }, (_, i) => `<u${PUNTOS[v].indexOf(i + 1) >= 0 ? "" : ' class="no"'}></u>`).join(""));
        f.style.transform = `${CARAS[v]} translateZ(${TAM / 2}px)`;
        d.append(f);
      }
      bandeja.append(s, d);
      return { d, s, x: 0, y: 0, z: 0, a: 0, b: 0, g: 0, e: 1 };
    });

    // ---------- la cámara y el reloj ----------
    const C = { p: 0, todo: 0, z: 1, vel: 0 }; // lo que se ve ahora
    const Q = { p: 0, todo: 0 };              // adonde va
    let sigo = null;                          // la ficha que sigue la cámara mientras camina
    let W = 360, H = 360, cerca = 1, lejos = 0.4, baja = 4, rapidez = 1, cuadro = 0, antes = 0, vivo = true, arrastra = false, inercia = 0;
    let dormido = false; // el navegador dejó de dibujar (aunque diga que la página se ve)
    let tanda = 0;       // sincronizar() la cambia: lo que se estaba moviendo antes ya no manda
    let giro = null;     // los dados dando vueltas en el aire: { t }
    const tareas = new Set();
    function medir() {
      const r = caja.getBoundingClientRect();
      if (!r.width || !r.height) return;
      W = r.width; H = r.height;
      cerca = Math.max(0.86, Math.min(1.5, Math.min(W / 372, H / 300)));
      // «ver todo»: el tamaño más grande con el que el marco cabe entero (la perspectiva agranda el borde de abajo)
      const R = MEDIO + 34, an = (INCLINA_TODO * Math.PI) / 180, oy = H * 0.22;
      const borde = (y, z, b) => { const e = 820 / (820 - y * z * Math.sin(an)); return { e, y: oy + (H / 2 + b + y * z * Math.cos(an) - oy) * e }; };
      for (lejos = 1; lejos > 0.2; lejos *= 0.99) {
        baja = 0;
        for (let k = 0; k < 3; k++) baja += H / 2 - (borde(R, lejos, baja).y + borde(-R, lejos, baja).y) / 2;
        const ab = borde(R, lejos, baja);
        if (ab.y - borde(-R, lejos, baja).y <= H - 6 && 2 * R * lejos * ab.e <= W - 4) break;
      }
      pedir();
    }
    function pedir() { if (!cuadro && vivo) { antes = 0; cuadro = requestAnimationFrame(paso); } }
    function paso(t) {
      cuadro = 0; dormido = false;
      if (!vivo) return;
      const dt = Math.max(1, Math.min(100, antes ? t - antes : 16));
      antes = t;
      tareas.forEach((x) => {
        x.t += dt * rapidez;
        const k = Math.min(1, x.t / x.ms);
        x.fn(k, x);
        if (k >= 1) { tareas.delete(x); x.fin(); }
      });
      if (giro) { giro.t += dt; revolver(giro.t / 1000); }
      if (sigo != null && !arrastra) Q.p = fichas[sigo].p;
      if (inercia && !arrastra) { Q.p += inercia * dt; inercia *= Math.pow(0.994, dt); if (Math.abs(inercia) < 0.0006) inercia = 0; }
      const f = 1 - Math.exp(-dt * (arrastra ? 0.03 : 0.0075) * Math.max(1, rapidez * 0.8)), p0 = C.p;
      C.p = mezcla(C.p, Q.p, f); C.todo = mezcla(C.todo, Q.todo, 1 - Math.exp(-dt * 0.0072));
      C.vel = mezcla(C.vel, Math.min(1, (Math.abs(C.p - p0) / dt) * 60), 0.12);
      if (poco()) { C.p = Q.p; C.todo = Q.todo; C.vel = 0; }
      const quieto = Math.abs(C.p - Q.p) < 0.0015 && Math.abs(C.todo - Q.todo) < 0.0015 && C.vel < 0.004;
      if (quieto) { C.p = Q.p; C.todo = Q.todo; C.vel = 0; }
      pintar();
      if (tareas.size || giro || !quieto || inercia) cuadro = requestAnimationFrame(paso);
      else antes = 0;
    }
    // Algo que dura ms y va de 0 a 1. Con la app escondida (o con «menos movimiento») salta al final.
    // La promesa termina siempre: también si se apaga el tablero, si se sincroniza o si el navegador deja de dibujar.
    function anima(ms, fn, op2) {
      const o = op2 || {};
      if (!vivo || document.hidden || dormido || (poco() && !o.igual)) { fn(1); pedir(); return Promise.resolve(); }
      return new Promise((listo) => {
        const x = { t: 0, ms, fn, suya: !!o.suya, fin: () => { clearTimeout(x.red); listo(); } };
        x.red = setTimeout(() => { if (tareas.has(x)) { dormido = true; tareas.delete(x); fn(1); listo(); } }, ms / Math.min(1, rapidez) + 1500);
        tareas.add(x); pedir();
      });
    }
    const mueve = (ms, fn) => anima(ms, fn, { suya: true }); // lo de una ficha: sincronizar() lo corta
    const espera = (ms) => anima(ms, () => {}, { igual: true }); // (una pausa para leer: también con «menos movimiento»)
    // Termina de golpe lo que se está moviendo (lo que venga después sigue a su ritmo)
    function apurarTodo() {
      Array.from(tareas).forEach((x) => { tareas.delete(x); x.fn(1, x); x.fin(); });
      if (sigo != null) Q.p = fichas[sigo].p;
      C.p = Q.p; C.todo = Q.todo; pedir();
    }

    // Lo que se ve parado en p: hacia dónde mira la cámara, dónde queda la isla y dónde caen los dados
    function vista(p) {
      const q = punto(p), g0 = angulo(p), a = (-g0 * Math.PI) / 180, ux = Math.sin(a), uy = Math.cos(a); // u: «hacia abajo» en la pantalla
      const hondo = q[0] * ux + q[1] * uy, lado = q[0] * uy - q[1] * ux, esq = Math.abs(Math.sin(2 * a));
      const en = (h, l) => [ux * h + uy * l, uy * h - ux * l];
      // (se mira un poco hacia adentro, para que se vea la isla detrás)
      return { g0, esq, foco: en(hondo - 66, lado), isla: en(140, lado * 0.53), bandeja: en(256 + 92 * esq, lado * 0.62) };
    }
    function pintar() {
      const m = suave(Math.max(0, Math.min(1, C.todo))), v = vista(C.p), g = mezcla(v.g0, 360 * Math.round(v.g0 / 360), m);
      const fx = mezcla(v.foco[0], 0, m), fy = mezcla(v.foco[1], 0, m);
      const inc = mezcla(INCLINA, INCLINA_TODO, m), z = mezcla(cerca * (1 - C.vel * 0.16) * (1 - v.esq * 0.05), lejos, m);
      mesa.style.transform = `translate3d(0,${mezcla(H * 0.1, baja, m).toFixed(2)}px,0) rotateX(${inc.toFixed(3)}deg) scale(${z.toFixed(4)}) rotateZ(${(-g).toFixed(3)}deg) translate3d(${(-fx).toFixed(2)}px,${(-fy).toFixed(2)}px,0)`;
      paisaje.style.transform = `translate3d(${mezcla(v.isla[0], 0, m).toFixed(2)}px,${mezcla(v.isla[1], 0, m).toFixed(2)}px,.5px) rotateZ(${g.toFixed(3)}deg) scale(${(1 + m * 0.42).toFixed(3)})`;
      const pliegue = -Math.min(88, inc * 1.76); // al aplanar el tablero, la cordillera se pliega como en un libro
      capas.forEach((c) => { c.c.style.transform = `translate3d(0,${c.y}px,1px) rotateX(${pliegue.toFixed(2)}deg) scale(${(0.79 + m * 0.21).toFixed(3)})`; });
      asomar();
      const agranda = 1 + m * 0.75;
      fichas.forEach((f) => {
        const xy = f.xy || punto(f.p), x = xy[0] + f.dx, y = xy[1] + f.dy;
        f.e.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${(f.z + 2).toFixed(2)}px) rotateZ(${g.toFixed(3)}deg) rotateX(${(-inc).toFixed(2)}deg) rotateZ(${f.g.toFixed(2)}deg) scale(${(f.ex * f.t * agranda).toFixed(3)},${(f.ey * f.t * agranda).toFixed(3)})`;
        const ss = Math.max(0.35, 1 - f.z / 150) * f.t * agranda;
        f.sombra.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,2px) rotateZ(${g.toFixed(3)}deg) scale(${ss.toFixed(3)})`;
      });
      if (!bandeja.hidden) dados.forEach((d) => {
        d.d.style.transform = `translate3d(${d.x.toFixed(2)}px,${d.y.toFixed(2)}px,${(d.z + TAM / 2 + 2).toFixed(2)}px) rotateZ(${d.g.toFixed(2)}deg) rotateX(${d.a.toFixed(2)}deg) rotateY(${d.b.toFixed(2)}deg) scale3d(${d.e},${d.e},${d.e})`;
        d.s.style.transform = `translate3d(${(d.x + 4).toFixed(2)}px,${(d.y + 4).toFixed(2)}px,2px) scale(${(1 + d.z / 160).toFixed(3)})`;
        d.s.style.opacity = (Math.max(0.12, 0.5 - d.z / 260) * d.e).toFixed(3);
      });
    }

    // ---------- dónde se para cada ficha dentro de su casilla ----------
    // (abajo, para no tapar el nombre; si son varias, se achican un poco)
    const SITIOS = [[[0, 45]], [[-16, 40], [16, 46]], [[-18, 28], [18, 30], [0, 48]], [[-17, 25], [17, 25], [-17, 48], [17, 48]], [[-22, 22], [0, 25], [22, 22], [-12, 48], [12, 48]], [[-22, 22], [0, 25], [22, 22], [-22, 46], [0, 49], [22, 46]]];
    const TALLA = [0.9, 0.86, 0.8, 0.76, 0.7, 0.68], RAIZ = Math.SQRT1_2;
    const VISITA = [[38, 38], [8, 38], [38, 8], [-22, 38], [38, -22], [23, 23]]; // el borde de la cárcel, en forma de V
    let pos = []; // { c, preso, vivo } de cada una
    function acomodar(ms) {
      const metas = fichas.map(() => [0, 45, 0.9]);
      const grupos = {};
      pos.forEach((p, j) => { if (p && p.vivo) { const k = `${p.c}${p.preso ? "p" : ""}`; (grupos[k] = grupos[k] || []).push(j); } });
      Object.keys(grupos).forEach((k) => {
        const g = grupos[k], preso = k.slice(-1) === "p", c = parseInt(k, 10), s = Math.floor(c / 10), t = SITIOS[Math.min(g.length, 6) - 1];
        g.forEach((j, i) => {
          let [x, y] = t[Math.min(i, t.length - 1)];
          if (c === M.CARCEL && !preso) [x, y] = VISITA[i % 6];
          else if (c % 10 === 0) { // las esquinas se miran en diagonal
            const vx = x * (preso ? 0.8 : 1.1), vy = preso ? (y - 45) * 0.6 - 8 : y;
            x = RAIZ * (vx + vy); y = RAIZ * (vy - vx);
          }
          metas[j] = girar(x, y, s).concat(TALLA[Math.min(g.length, 6) - 1]);
        });
      });
      const de = fichas.map((f) => [f.dx, f.dy, f.t]);
      const fn = (k) => fichas.forEach((f, j) => { const e = suave(k), a = de[j], b = metas[j]; f.dx = mezcla(a[0], b[0], e); f.dy = mezcla(a[1], b[1], e); f.t = mezcla(a[2], b[2], e); });
      if (!ms) { fn(1); pedir(); return Promise.resolve(); }
      return mueve(ms, fn);
    }

    // ---------- las casas ----------
    const casas = {};
    // (cuatro caras y no seis, para que un teléfono lento no sufra: la de atrás solo la lleva el hotel y la de la derecha, la última de la fila)
    function casita(hotel, ultima) {
      const w = hotel ? 32 : 13, d = hotel ? 16 : 14, h = hotel ? 15 : 9, r = hotel ? 8 : 7, a = (Math.atan2(r, w / 2) * 180) / Math.PI, l = Math.sqrt((w / 2) * (w / 2) + r * r) + 1.2;
      const e = nodo("div", `mo-casa${hotel ? " hotel" : ""}`), pico = ((r / (h + r)) * 100).toFixed(1), corte = `polygon(50% 0,100% ${pico}%,100% 100%,0 100%,0 ${pico}%)`;
      const cara = (cls, an, al, tr, clip) => { const f = nodo("i", cls); f.style.width = `${an}px`; f.style.height = `${al}px`; f.style.transform = tr; if (clip) f.style.webkitClipPath = f.style.clipPath = clip; e.append(f); };
      if (hotel) cara("muro lado", w, h + r, `translate3d(${-w / 2}px,${-d / 2}px,${h + r}px) rotateX(-90deg)`, corte);
      cara("muro lado", d, h, `translate3d(${-w / 2}px,${-d / 2}px,${h}px) rotateZ(90deg) rotateX(-90deg)`);
      if (ultima) cara("muro lado", d, h, `translate3d(${w / 2}px,${-d / 2}px,${h}px) rotateZ(90deg) rotateX(-90deg)`);
      cara("muro frente", w, h + r, `translate3d(${-w / 2}px,${d / 2}px,${h + r}px) rotateX(-90deg)`, corte);
      cara("techo uno", l, d + 3, `translate3d(0,${-d / 2 - 1}px,${h + r + 0.6}px) rotateY(${180 - a}deg)`);
      cara("techo dos", l, d + 3, `translate3d(0,${-d / 2 - 1}px,${h + r + 0.6}px) rotateY(${a}deg)`);
      return e;
    }
    // Caminando solo existen las casas que pueden verse (las del otro lado del tablero se quitan mientras tanto)
    let zona = null;
    function asomar() {
      const z = C.todo > 0.02 || Q.todo ? "todo" : mod40(Math.round(C.p));
      if (z === zona) return;
      zona = z;
      Object.keys(casas).forEach((c) => {
        const d = z === "todo" ? 0 : mod40(Number(c) - z), lejos = Math.min(d, 40 - d) > 9;
        if (!!casas[c].lejos === lejos) return;
        casas[c].lejos = lejos;
        casas[c].forEach((e) => { e.style.display = lejos ? "none" : ""; });
      });
    }
    function lugarCasa(c, k, n) {
      const s = Math.floor(c / 10), x = local(c % 10) + (n === 5 ? 0 : (k - 1.5) * 16.5), y = MEDIO - HONDO + 13;
      return { xy: girar(x, y, s), s };
    }
    function ponerCasa(e, c, k, n, alto, z) {
      const l = lugarCasa(c, k, n);
      e.style.transform = `translate3d(${l.xy[0]}px,${l.xy[1]}px,${2 + (z || 0)}px) rotateZ(${l.s * 90}deg) scale3d(1,1,${Math.max(0.001, alto).toFixed(3)})`;
    }
    // Deja c con n casas (5: hotel). Con animar, las nuevas se despliegan y las que sobran se pliegan.
    function edificar(c, n, animar) {
      const hay = casas[c] || (casas[c] = []), era = hay.n || 0;
      if (era === n) return Promise.resolve();
      const quita = [], pone = [];
      if (n === 5 || era === 5 || n < era) { const deja = n === 5 || era === 5 ? 0 : n; while (hay.length > deja) quita.push([hay.pop(), hay.length]); }
      if (n === 5) { const e = casita(true, true); pone.push([e, 0]); hay.push(e); }
      else while (hay.length < n) { const e = casita(false, hay.length === n - 1); pone.push([e, hay.length]); hay.push(e); }
      hay.n = n; hay.lejos = false;
      if (edificios[c] && edificios[c].f != null) construir(c, n, edificios[c].f, false, animar);
      pone.forEach(([e, k]) => { poner(e); ponerCasa(e, c, k, n, animar ? 0 : 1); });
      zona = null; pedir();
      if (!animar) { quita.forEach(([e]) => e.remove()); return Promise.resolve(); }
      const sale = quita.length ? anima(220, (k) => quita.forEach(([e, i]) => ponerCasa(e, c, i, era, 1 - k))).then(() => quita.forEach(([e]) => e.remove())) : Promise.resolve();
      return sale.then(() => (pone.length ? anima(620, (k) => pone.forEach(([e, i]) => { const x = Math.max(0, Math.min(1, k * 1.25 - i * 0.05)); ponerCasa(e, c, i, n, resorte(x), Math.sin(Math.PI * x) * 9); })) : null));
    }

    // ---------- de quién es cada una ----------
    function dueno(c, ficha, hipotecada, animar) {
      const e = etiquetas[c];
      if (!e) return;
      celdas[c].classList.toggle("hipo", !!hipotecada);
      construir(c, (casas[c] && casas[c].n) || 0, ficha == null ? null : ficha, hipotecada, animar);
      if (ficha == null) { e.hidden = true; e.innerHTML = ""; return; }
      const f = M.ficha(ficha);
      if (e.dataset.f !== ficha || e.hidden) { e.innerHTML = `<i>${pieza(ficha, true)}</i>`; e.style.setProperty("--c", f.color); e.dataset.f = ficha; }
      e.classList.toggle("hipo", !!hipotecada);
      e.hidden = false;
      if (animar && !poco() && e.animate) e.animate([{ transform: "translateY(-22px) scaleY(.2)", opacity: 0 }, { transform: "translateY(5px) scaleY(1.15)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 520, easing: "ease-out" });
    }

    // ---------- lo que pide la pantalla ----------
    const cercano = (p, desde) => p + 40 * Math.round((desde - p) / 40); // la misma casilla, en la vuelta más cercana
    const api = {
      // Deja todo como está en la partida, sin animar
      sincronizar(V) {
        tanda++; sigo = null;
        Array.from(tareas).forEach((x) => { if (x.suya) { tareas.delete(x); x.fin(); } });
        pos = V.js.map((j) => ({ c: j.pos, preso: j.preso, vivo: j.vivo }));
        fichas.forEach((f, j) => {
          const v = V.js[j];
          Object.assign(f, { p: v.pos, z: 0, ex: 1, ey: 1, g: 0, xy: null });
          f.e.hidden = f.sombra.hidden = !v.vivo; f.e.style.opacity = "";
          f.e.classList.toggle("preso", !!v.preso); f.e.classList.remove("cae", "sale");
        });
        acomodar(0);
        for (let c = 0; c < 40; c++) {
          const l = V.lotes[c];
          if (etiquetas[c]) dueno(c, l ? op.fichas[l.d] : null, l && l.h);
          if (T[c].g) edificar(c, l ? l.n : 0, false);
        }
        pedir();
      },
      medir,
      // Pone la cámara en una casilla (o detrás de una ficha). yaMismo: sin viaje.
      mirar(c, yaMismo) { sigo = null; inercia = 0; Q.todo = 0; Q.p = cercano(c, C.p); if (yaMismo) { C.p = Q.p; C.todo = 0; } pedir(); },
      mirarFicha(j, yaMismo) { api.mirar(fichas[j].p, yaMismo); },
      turno(j) { fichas.forEach((f, k) => f.e.classList.toggle("turno", k === j)); },
      verTodo(si) { inercia = 0; Q.todo = si ? 1 : 0; pedir(); },
      get viendoTodo() { return Q.todo === 1; },
      // Espera a que la cámara llegue (o casi), como mucho ms
      llegar(ms) { return anima(ms || 900, (k, x) => { if (x && Math.abs(C.p - Q.p) < 0.25 && Math.abs(C.todo - Q.todo) < 0.06) x.t = x.ms; }); },
      // La ficha camina de casilla en casilla, a saltitos
      async caminar(j, hasta, modo) {
        const f = fichas[j], atras = modo === "atras", mia = tanda, desde = cercano(Math.round(f.p), C.p);
        const n = mod40(atras ? desde - hasta : hasta - desde);
        f.p = desde; Q.todo = 0; inercia = 0; sigo = j;
        pos[j] = { c: -1 - j, preso: 0, vivo: true }; // ya no está con las demás de su casilla
        acomodar(180);
        const largo = n > 14 ? 105 : n > 8 ? 160 : 235;
        for (let i = 1; i <= n; i++) {
          const a = f.p, b = desde + (atras ? -i : i);
          await mueve(largo, (k) => {
            const s = Math.sin(Math.PI * k);
            f.p = mezcla(a, b, suave(k)); f.z = s * (n > 14 ? 16 : 27);
            f.ey = 1 + s * 0.12 - (k < 0.12 || k > 0.9 ? 0.12 : 0); f.ex = 2 - f.ey; f.g = Math.sin(Math.PI * 2 * k) * 5;
          });
          if (mia !== tanda || !vivo) return;
          f.z = 0; f.ex = f.ey = 1; f.g = 0; f.p = b;
          if (op.alPaso) op.alPaso(i, n, mod40(b));
          brillar(mod40(b), i === n);
        }
        pos[j] = { c: hasta, preso: 0, vivo: true };
        if (sigo === j) { sigo = null; Q.p = f.p; }
        await acomodar(180);
      },
      // Derecho a la cárcel: sale volando, cae y se cierran los barrotes
      async encerrar(j) {
        const f = fichas[j], mia = tanda, de = punto(f.p), hasta = centro(M.CARCEL), sigue = () => mia === tanda && vivo;
        pos[j] = { c: -1 - j, preso: 0, vivo: true };
        await mueve(260, (k) => { f.z = frena(k) * 90; f.g = Math.sin(k * 30) * 6 * (1 - k); f.ey = 1 + k * 0.12; });
        if (!sigue()) return;
        api.mirar(M.CARCEL);
        await mueve(760, (k) => { const e = suave(k); f.xy = [mezcla(de[0], hasta[0], e), mezcla(de[1], hasta[1], e)]; f.z = 90 + Math.sin(Math.PI * k) * 70; f.g = e * 360; });
        if (!sigue()) return;
        f.xy = null; f.p = M.CARCEL; f.g = 0; f.ey = 1;
        pos[j] = { c: M.CARCEL, preso: 1, vivo: true };
        acomodar(240);
        await mueve(330, (k) => { f.z = 90 * (1 - rebota(k)); });
        if (!sigue()) return;
        f.e.classList.add("preso", "cae");
        await espera(poco() ? 0 : 420);
        f.e.classList.remove("cae");
      },
      async liberar(j) {
        const f = fichas[j], mia = tanda;
        f.e.classList.add("sale");
        await espera(poco() ? 0 : 340);
        if (mia !== tanda || !vivo) return;
        f.e.classList.remove("preso", "sale");
        pos[j] = { c: M.CARCEL, preso: 0, vivo: true };
        acomodar(260);
        await mueve(460, (k) => { f.z = Math.abs(Math.sin(Math.PI * 2 * k)) * 20 * (1 - k * 0.5); });
        if (mia === tanda) f.z = 0;
      },
      // Se queda sin nada: la ficha se tumba y desaparece
      async caer(j) {
        const f = fichas[j], mia = tanda;
        await mueve(700, (k) => { f.g = rebota(k) * 88; f.e.style.opacity = k > 0.7 ? String(1 - (k - 0.7) / 0.3) : "1"; });
        if (mia !== tanda || !vivo) return;
        f.e.hidden = f.sombra.hidden = true; f.g = 0; f.e.style.opacity = "";
        if (pos[j]) pos[j].vivo = false;
        acomodar(200);
      },
      saltar(j) { const f = fichas[j], mia = tanda; return mueve(520, (k) => { f.z = Math.abs(Math.sin(Math.PI * 2 * k)) * 22 * (1 - k * 0.6); f.ey = 1 + Math.sin(Math.PI * 4 * k) * 0.06; }).then(() => { if (mia === tanda) { f.z = 0; f.ey = 1; } }); },
      // Los dados: mientras contesta el servidor dan vueltas en el aire; después caen, rebotan y muestran lo que salió
      agitar() {
        ubicarBandeja();
        if (!giro) giro = { t: 0 };
        revolver(giro.t / 1000);
        pedir();
      },
      soltarDados() { giro = null; },
      get agitando() { return !!giro; },
      async tirar(a, b) {
        const venia = !!giro;
        giro = null;
        ubicarBandeja();
        const metas = [a, b].map((v, i) => {
          const d = dados[i], r = ARRIBA[v];
          return { x: (i ? 25 : -25) + (Math.random() * 8 - 4), y: (i ? 5 : -5) + (Math.random() * 10 - 5), a: r[0], b: r[1], g: Math.random() * 50 - 25, x0: venia ? d.x : (i ? 70 : 20), y0: venia ? d.y : 130, z0: venia ? d.z : 70 };
        });
        await anima(1080, (k) => {
          dados.forEach((d, i) => {
            const m = metas[i], e = frena(k), t = Math.max(0, Math.min(1, k * 1.08 - i * 0.05)), vueltas = Math.pow(1 - t, 2);
            d.x = mezcla(m.x0, m.x, e); d.y = mezcla(m.y0, m.y, e); d.z = m.z0 * (1 - rebota(t));
            d.a = m.a + (i ? 1080 : 720) * vueltas; d.b = m.b + 720 * vueltas; d.g = m.g + 260 * vueltas;
          });
        });
      },
      guardarDados() { if (bandeja.hidden || giro) return Promise.resolve(); return anima(240, (k) => { dados.forEach((d) => { d.e = 1 - k; }); }).then(() => { if (!giro) bandeja.hidden = true; }); },
      edificar, dueno,
      brillar: (c) => brillar(c, true),
      sello(c) { const e = celdas[c]; if (e && e.animate && !poco()) e.animate([{ filter: "brightness(1.5)" }, { filter: "none" }], { duration: 600 }); },
      // Dónde está en la pantalla (dentro de la caja): para lo que vuela por encima
      donde(j) { const r = fichas[j].e.getBoundingClientRect(), o = caja.getBoundingClientRect(); return { x: r.left + r.width / 2 - o.left, y: r.top - o.top }; },
      dondeCasilla(c) { return medio(celdas[c]); },
      dondeDados() { const r = dados.map((d) => d.d.getBoundingClientRect()), o = caja.getBoundingClientRect(); return { x: (r[0].left + r[1].right + r[0].right + r[1].left) / 4 - o.left, y: Math.min(r[0].top, r[1].top) - o.top }; },
      // La hora del cielo: "manana", "dia", "tarde" o "noche"
      hora(h) { caja.dataset.hora = h; },
      dondeMazo(z) { return medio(mazos[z === "suerte" || z === "s" ? "s" : "a"]); },
      espera, anima,
      get rapidez() { return rapidez; },
      set rapidez(v) { rapidez = Math.max(0.1, Number(v) || 1); },
      apurarTodo,
      apagar() { vivo = false; giro = null; clearTimeout(apagaLuz); Array.from(tareas).forEach((x) => x.fin()); tareas.clear(); if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; quitar.forEach((f) => f()); camara.remove(); cielo.remove(); },
    };
    function medio(e) { const r = e.getBoundingClientRect(), o = caja.getBoundingClientRect(); return { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top }; }
    function ubicarBandeja() {
      bandeja.hidden = false; bandeja.classList.remove("calienta"); dados.forEach((d) => { d.e = 1; });
      const v = vista(Q.p), todo = Q.todo === 1, xy = todo ? [0, 232] : v.bandeja;
      bandeja.style.transform = `translate3d(${xy[0].toFixed(1)}px,${xy[1].toFixed(1)}px,1px) rotateZ(${(todo ? 0 : v.g0).toFixed(2)}deg) scale3d(${todo ? "2.1,2.1,2.1" : "1.3,1.3,1.3"})`;
    }
    function revolver(u) { dados.forEach((d, i) => { d.y = 14; d.z = 44 + Math.sin((u + i * 0.4) * 9) * 14; d.x = (i ? 32 : -32) + Math.sin(u * 14 + i) * 7; d.a = u * 430 + i * 90; d.b = u * 520 + i * 40; d.g = u * 200; }); }
    let apagaLuz = null;
    function brillar(c, fuerte) {
      if (!vivo) return;
      const xy = centro(c), s = Math.floor(c / 10), esq = c % 10 === 0;
      luz.style.transform = `translate3d(${xy[0]}px,${xy[1]}px,2px) rotateZ(${s * 90}deg) scale(${esq ? HONDO / ANCHO : 1},1)`;
      luz.className = `mo-luz${fuerte ? " fuerte" : ""}`; luz.style.opacity = fuerte ? 1 : 0.65;
      clearTimeout(apagaLuz); apagaLuz = setTimeout(() => { luz.style.opacity = 0; }, fuerte ? 900 : 160);
    }

    // ---------- tocar y arrastrar: se camina por el borde con el dedo ----------
    const quitar = [];
    const oir = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); quitar.push(() => el.removeEventListener(ev, fn, o)); };
    let dedo = null, recien = 0;
    oir(caja, "pointerdown", (e) => { if (e.target.closest(".mo-boton")) return; dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, p: C.p, t: e.timeStamp, v: 0, ux: e.clientX, movio: false }; inercia = 0; });
    oir(caja, "pointermove", (e) => {
      if (!dedo || e.pointerId !== dedo.id) return;
      const dx = e.clientX - dedo.x;
      if (!dedo.movio && Math.abs(dx) < 8) return;
      if (!dedo.movio) { dedo.movio = true; try { caja.setPointerCapture(e.pointerId); } catch (x) {} if (Q.todo) { dedo = null; return; } }
      arrastra = true; sigo = null;
      const dt = Math.max(1, e.timeStamp - dedo.t);
      dedo.v = mezcla(dedo.v, (e.clientX - dedo.ux) / dt / (ANCHO * cerca), 0.5); dedo.ux = e.clientX; dedo.t = e.timeStamp;
      Q.p = dedo.p + dx / (ANCHO * cerca);
      if (op.alArrastrar) op.alArrastrar();
      pedir();
    });
    const soltar = (e) => { if (!dedo || e.pointerId !== dedo.id) return; if (dedo.movio) { inercia = Math.max(-0.02, Math.min(0.02, dedo.v)); recien = Date.now(); } dedo = null; arrastra = false; pedir(); };
    oir(caja, "pointerup", soltar); oir(caja, "pointercancel", soltar);
    oir(mesa, "click", (e) => { const b = e.target.closest(".mo-celda"); if (!b || Date.now() - recien < 250) return; op.alTocar(Number(b.dataset.c)); });
    oir(window, "resize", medir);
    oir(document, "visibilitychange", () => { if (document.hidden) { if (cuadro) { cancelAnimationFrame(cuadro); cuadro = 0; } apurarTodo(); } else { if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; pedir(); } });
    if (window.ResizeObserver) { const ro = new ResizeObserver(medir); ro.observe(caja); quitar.push(() => ro.disconnect()); }
    // Los dados se dibujan una vez sin que se vean: así la primera tirada no da un tirón
    medir(); ubicarBandeja(); bandeja.classList.add("calienta"); pintar();
    setTimeout(() => { if (bandeja.classList.contains("calienta")) { bandeja.classList.remove("calienta"); bandeja.hidden = true; } }, 700);
    return api;
  }

  window.MonopolioTablero = { postal, crear, pieza, ICONO };
})();
