// La guirnalda de la espera: rodea el corazón del Inicio y se pone más linda cada día, hasta que se ven.
//
// Se abre una flor por día. La primera fue en la Nochebuena de 2026 (EMPIEZA) y la última, la víspera del viaje: si el
// viaje cambia de fecha, las que ya se abrieron siguen abiertas y las demás se reparten. (Para un viaje mucho más lejano,
// empieza cien días antes.) Por la izquierda suben rosas de Ecuador y por la derecha, copihues de Chile; arriba, donde
// se juntan, hay un girasol cerrado que se abre el día en que se ven. Lo que falta son botones. Las flores de un 5 o un 8 son de las que casi no se ven: rosa dorada y copihue blanco.
// Además, en el último mes se prende una luz por día y en la última semana el girasol se va abriendo.
//
// Este archivo solo dibuja: no consulta nada ni tiene temporizadores. Lo llama app.js (pintarGuirnalda) una vez por día.
// Va en muchos SVG chicos (un ramito de tres flores cada uno) y no en uno grande: así, al crecer, el teléfono solo mueve
// pedacitos ya dibujados. Con un solo SVG había que volver a pintar todas las flores en cada cuadro.
(() => {
  const EMPIEZA = "2026-12-24", LUCES = 30, SEMANA = 7;
  const C = 150, R = 101, INICIO = 17.5; // centro y radio del tallo (en un dibujo de 300 × 300) y dónde va la primera flor
  const enDias = (dia) => { const [y, m, d] = dia.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
  // Cuántos días dura la guirnalda de un viaje, con el del girasol: el primero faltan total - 1 y el último, 0
  const total = (dia) => { const n = enDias(dia) - enDias(EMPIEZA) + 1; return n > 130 ? 100 : Math.max(1, n); };
  // Un lugar por día; si la espera es corta van 60 y se abren varias por día, para que la corona igual se llene
  function reparto(dias, dia) {
    const T = total(dia), N = T - 1, S = Math.max(60, N);
    return { T, S, abiertas: dias <= 0 ? S : Math.max(0, Math.floor(((T - dias) * S) / N)), faltanEn: (k) => T - Math.ceil((k * N) / S) };
  }
  // Un azar que siempre da lo mismo: la guirnalda es idéntica en los dos teléfonos y no se mueve de un día a otro
  const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const f = (n) => Number(n.toFixed(2));
  // Un punto de la corona: lado -1 o 1, ángulo desde abajo (0) hasta arriba (180) y radio
  const punto = (lado, ang, r) => { const a = (ang * Math.PI) / 180; return [C + lado * r * Math.sin(a), C + r * Math.cos(a)]; };
  const onda = (ang) => R + 2.4 * Math.sin((ang * Math.PI) / 13); // el tallo va y viene un poquito

  // ---------- los dibujos ----------
  const repetir = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const PETALO = "M0 1C-5.6-.8-7.4-7-4.4-9.4-2.6-10.8-.9-10 0-9.1.9-10 2.6-10.8 4.4-9.4 7.4-7 5.6-.8 0 1Z";
  const vuelta = (n, giro, escala, color) => repetir(n, (i) =>
    `<path d="${PETALO}" transform="rotate(${giro + (i * 360) / n}) scale(${escala})" fill="var(${color})"/>`);
  const DEFS = `<defs>
    <pattern id="gn-aereo" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="9" height="9" fill="var(--gn-cinta)"/><rect width="2.6" height="9" fill="var(--accent)"/><rect x="4.5" width="2.6" height="9" fill="var(--tinta-b)"/></pattern>
    <radialGradient id="gn-brillo"><stop offset="0" stop-color="var(--gn-luz)" stop-opacity=".95"/><stop offset=".35" stop-color="var(--gn-luz)" stop-opacity=".4"/><stop offset="1" stop-color="var(--gn-luz)" stop-opacity="0"/></radialGradient>
    <g id="gn-rosa"><g stroke="var(--b3)" stroke-width=".55" stroke-opacity=".5">${vuelta(5, 0, 1, "--b1")}${vuelta(5, 36, .72, "--b2")}</g>${vuelta(3, 12, .46, "--b3")}<path d="M-1.9.3a1.9 1.9 0 1 1 2 1.7M.9-.2A1 1 0 1 0-.2.9" fill="none" stroke="var(--b1)" stroke-width=".7" stroke-linecap="round"/></g>
    <g id="gn-copihue"><circle cx="-2.4" cy="10.9" r="1.05" fill="var(--gn-polen)"/><circle cx="2.4" cy="10.9" r="1.05" fill="var(--gn-polen)"/><circle cy="12.7" r="1.05" fill="var(--gn-polen)"/>
      <path d="M-.6-10.6C-5.6-8.8-6.3-2.4-6.8 2.2-7.2 5.6-8.6 8-10.6 9.6-7.2 11-4.4 9.9-2.6 7L0-4ZM.6-10.6C5.6-8.8 6.3-2.4 6.8 2.2 7.2 5.6 8.6 8 10.6 9.6 7.2 11 4.4 9.9 2.6 7L0-4Z" fill="var(--b3)"/>
      <path d="M0-11C3.9-8.4 5-1.8 4.6 3.4 4.3 7 2.2 9.8 0 11.6-2.2 9.8-4.3 7-4.6 3.4-5-1.8-3.9-8.4 0-11Z" fill="var(--b2)"/>
      <path d="M-1.7-7.6C-2.9-3.8-3-.2-2.4 3.2" fill="none" stroke="var(--b1)" stroke-width="1.5" stroke-linecap="round" opacity=".85"/>
      <path d="M-3.1-9.4C-3-11.8-1.4-13 0-13.2 1.4-13 3-11.8 3.1-9.4 1.6-10.2-1.6-10.2-3.1-9.4Z" fill="var(--gn-verde-2)"/></g>
    <g id="gn-boton-rosa"><path d="M0-8C4.6-5 4.9.2 3.2 3.6 1.7 5.6-1.7 5.6-3.2 3.6-4.9.2-4.6-5 0-8Z" fill="var(--b2)"/><path d="M0-8C1-4.6-1.4-2.2-3.6-.6" fill="none" stroke="var(--b3)" stroke-width=".9" stroke-linecap="round"/><path d="M0 7.8C-3.6 7-5.2 3.4-4.4-.8-2.6 1.6-1 3 0 3.4 1 3 2.6 1.6 4.4-.8 5.2 3.4 3.6 7 0 7.8Z" fill="var(--gn-verde-2)"/></g>
    <g id="gn-boton-copihue"><path d="M0-7.6C3.2-6 3.6-.8 2.8 3.4 2.1 6.4.9 8.4 0 9.6-.9 8.4-2.1 6.4-2.8 3.4-3.6-.8-3.2-6 0-7.6Z" fill="var(--b2)"/><path d="M-3-5.8C-2.9-8.4-1.4-9.6 0-9.8 1.4-9.6 2.9-8.4 3-5.8 1.4-6.8-1.4-6.8-3-5.8Z" fill="var(--gn-verde-2)"/></g>
    <g id="gn-hoja"><path d="M0 1C-5.4-2-6.6-9-.4-16.6 6-9.6 5.4-2 0 1Z" fill="var(--gn-verde)"/><path d="M0 0C-.4-5-.4-9-.4-13" fill="none" stroke="var(--gn-verde-2)" stroke-width=".8" stroke-linecap="round" opacity=".75"/></g>
    <path id="gn-estrella" d="M0-5.4 1.2-1.2 5.4 0 1.2 1.2 0 5.4-1.2 1.2-5.4 0-1.2-1.2Z" fill="var(--destello)"/>
  </defs>`;

  // ---------- qué flor es cada una ----------
  // La última que se abrió cuando faltan esos días
  const diaDelMes = (dia, faltan) => { const [y, m, d] = dia.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d - faltan)).getUTCDate(); };
  function florDe(dias, dia) {
    const k = reparto(dias, dia).abiertas;
    if (k < 1) return null;
    if (dias <= 0) return { tipo: "girasol", nuestra: false };
    const n = diaDelMes(dia, dias);
    return { tipo: k % 2 ? "rosa" : "copihue", nuestra: n === 5 || n === 8 };
  }

  // El girasol: cerrado apunta hacia arriba; al abrirse, los pétalos se reparten en toda la vuelta
  function girasol(abre, tam) {
    const capa = (n, largo, color, corre) => repetir(n, (i) => {
      const base = -180 + ((i + corre) * 360) / n, giro = base * (0.13 + 0.87 * abre);
      return `<path d="M0 0C-4.4-5-4.2-${f(largo * .72)} 0-${f(largo)} 4.2-${f(largo * .72)} 4.4-5 0 0Z" transform="rotate(${f(giro)})" fill="var(${color})"/>`;
    });
    const largo = 19 + 4 * abre;
    const sepalos = Math.max(0, 1 - abre * 1.7); // el verde que lo envuelve se va encogiendo mientras se abre
    return `<g transform="translate(${C} ${f(C - R + 7 - 5 * abre)}) scale(${f(tam)})">
      ${abre > 0.05 ? `<circle r="${f(26 + 22 * abre)}" fill="url(#gn-brillo)" opacity="${f(0.35 + 0.6 * abre)}"/>` : ""}
      ${capa(15, largo + 2, "--gn-sol-2", 0)}${capa(15, largo - 1.5, "--gn-sol", .5)}
      ${abre > 0.12 ? `<circle r="${f(2 + 7 * abre)}" fill="var(--gn-centro)"/><circle r="${f(1 + 4.6 * abre)}" fill="none" stroke="var(--gn-sol-2)" stroke-width="1.1" stroke-dasharray=".1 2.1" stroke-linecap="round"/>` : ""}
      ${sepalos ? `<path transform="translate(0 ${f(4 * (1 - sepalos))}) scale(${f(0.4 + 0.6 * sepalos)})" d="M0 6C-7 4-9.6-4-7.4-12-4.2-7.6-1.4-4 0-2.4 1.4-4 4.2-7.6 7.4-12 9.6-4 7 4 0 6Z" fill="var(--gn-verde-2)"/>` : ""}</g>`;
  }

  // Un pedacito de la guirnalda: un SVG con centro en (x, y) y en su lugar de la corona. d: cuándo le toca al crecer (0 a 1)
  const capa = (x, y, lado, dentro, clase = "", d = 0) =>
    `<svg class="gn-capa ${clase}" viewBox="${f(x - lado / 2)} ${f(y - lado / 2)} ${lado} ${lado}" style="left:${f((x - lado / 2) / 3)}%;top:${f((y - lado / 2) / 3)}%;width:${f(lado / 3)}%;--d:${f(d)}">${dentro}</svg>`;

  // ---------- la guirnalda de un día ----------
  // caja: el elemento donde va; dias: los que faltan (0 = hoy se ven); dia: el día en que se ven, "2027-03-01"
  function pintar(caja, { dias, dia }) {
    const { T, S, abiertas, faltanEn } = reparto(dias, dia);
    const PASO = 293 / S, grande = Math.min(1.25, Math.sqrt(99 / S)); // con menos flores, cada una es más grande
    const angDe = (k) => INICIO + Math.floor((k - 1) / 2) * PASO;
    // hasta dónde va el tallo de cada lado
    const hasta = (lado) => (dias <= 0 ? 178 : Math.max(9, INICIO + (Math.floor((abiertas - (lado < 0 ? 1 : 2)) / 2) + 1) * PASO));
    const tallo = (lado, de, a) => { let d = ""; for (let x = de; x <= a + 0.01; x += 2) { const [px, py] = punto(lado, x, onda(x)); d += `${d ? "L" : "M"}${f(px)} ${f(py)}`; } return d; };
    let botones = "", verde = "", ramos = "", hoy = "", espera = 1;

    [-1, 1].forEach((lado) => {
      const rosa = lado < 0, ramo = {}; // las flores de este lado, de a tres
      for (let k = rosa ? 1 : 2; k <= S; k += 2) {
        const j = Math.floor((k - 1) / 2), ang = angDe(k), falta = k - abiertas;
        const fila = [0, 13.5, -12.5][j % 3] + (azar(k) - 0.5) * 4, dm = diaDelMes(dia, faltanEn(k)), nuestra = dm === 5 || dm === 8;
        const clase = `${rosa ? "rosa" : "copihue"} ${nuestra ? "nuestra" : "t" + Math.floor(azar(k + 500) * 3)}`;
        if (falta > 0) { // todavía es un botón, pegadito al tallo; los de los próximos días ya se están hinchando
          const [x, y] = punto(lado, ang, onda(ang) + fila * 0.55), cerca = Math.max(0, 1 - (falta - 1) / 8);
          const giro = (rosa ? lado * (180 - ang) + (fila < 0 ? 180 : 0) : 0) + (azar(k + 90) - 0.5) * (rosa ? 50 : 46);
          botones += `<use href="#gn-boton-${rosa ? "rosa" : "copihue"}" class="gn-boton ${clase}" transform="translate(${f(x)} ${f(y)}) rotate(${f(giro)}) scale(${f((0.4 + 0.42 * cerca) * grande)})" opacity="${f(0.5 + 0.5 * cerca)}"/>`;
          continue;
        }
        // abierta: la de hoy se luce; las de los últimos días son un poquito más chicas y terminan de crecer en cinco días
        const [x, y] = punto(lado, ang, onda(ang) + fila), crecio = falta ? Math.min(1, 0.8 - falta * 0.04) : 1.06;
        const tam = (rosa ? 0.98 : 0.94) * (0.9 + azar(k + 40) * 0.26) * crecio * grande, giro = rosa ? azar(k + 7) * 72 : (azar(k + 7) - 0.5) * 40 - lado * 8;
        const flor = `<g class="gn-flor ${clase}" transform="translate(${f(x)} ${f(y)}) rotate(${f(giro)}) scale(${f(tam)})"><use href="#gn-${rosa ? "rosa" : "copihue"}"/></g>`;
        if (!falta && dias > 0) {
          espera = 0.75 + (1.9 * ang) / 180; // se abre al final, cuando la guirnalda ya llegó hasta ella
          hoy = capa(x, y, 60, `<circle cx="${f(x)}" cy="${f(y)}" r="30" fill="url(#gn-brillo)"/>`, "gn-luz-hoy") + capa(x, y, 48, flor, "gn-hoy");
        } else { const g = Math.floor(j / 3); (ramo[g] = ramo[g] || []).push([j % 3 ? 0 : 1, flor, ang]); } // (la del medio, encima)
      }
      Object.values(ramo).forEach((fs) => {
        const ang = fs.reduce((n, x) => n + x[2], 0) / fs.length, [x, y] = punto(lado, ang, R);
        ramos += capa(x, y, 72, fs.sort((a, b) => a[0] - b[0]).map((z) => z[1]).join(""), "", ang / 180);
      });
      // el tallo vivo y sus hojas, que asoman por los dos bordes, también por pedazos
      for (let de = 4, i = 0; de < hasta(lado); de += 16) {
        const a = Math.min(hasta(lado), de + 16), [x, y] = punto(lado, (de + a) / 2, R);
        let hojas = "";
        for (; 8 + i * 6.2 < Math.min(168, a + 4); i++) {
          const ang = 8 + i * 6.2, fuera = i % 2 === 0, n = i + (lado > 0 ? 200 : 100), [hx, hy] = punto(lado, ang, fuera ? R + 12 : R - 13);
          const giro = lado * (180 - ang) + (fuera ? 0 : 180) + (azar(n) - 0.5) * 54 + lado * (fuera ? 22 : -22), nueva = Math.min(1, 0.45 + Math.max(0, hasta(lado) + 4 - ang) / 22);
          hojas += `<use href="#gn-hoja" transform="translate(${f(hx)} ${f(hy)}) rotate(${f(giro)}) scale(${f((fuera ? 1.08 : 0.72) * (0.86 + azar(n + 9) * 0.3) * nueva)})"/>`;
        }
        verde += capa(x, y, 76, `<path class="gn-tallo vivo" d="${tallo(lado, de, a)}"/>${hojas}`, "", de / 180);
      }
    });

    // en el último mes, una luz más cada día: de abajo hacia arriba, una a cada lado. Van en tres capas que titilan
    // cada una a su ritmo (así titilar no obliga a dibujar nada de nuevo)
    const luces = ["", "", ""], prendidas = Math.min(LUCES, Math.max(0, LUCES + 1 - dias));
    for (let i = 0; i < prendidas; i++) {
      const lado = i % 2 ? 1 : -1, p = Math.floor(i / 2), r = p % 3 !== 1 ? 131 + azar(i + 900) * 7 : 73 + azar(i + 900) * 3, [x, y] = punto(lado, 16 + p * 10.4, r);
      luces[(p + (i % 2)) % 3] += `<g class="gn-lucecita" transform="translate(${f(x)} ${f(y)})"><circle r="9" fill="url(#gn-brillo)"/><use href="#gn-estrella" transform="scale(${f(0.62 + azar(i + 950) * 0.5)})"/></g>`;
    }
    // el lazo que junta los dos tallos, con las rayas del correo aéreo
    const lazo = `<g class="gn-lazo" transform="translate(${C} ${C + R + 1})"><path d="M-2 2C-6 9-11 14-17 21L-10 20-7 26C-3 18 1 10 2 3ZM2 2C6 9 11 14 17 21L10 20 7 26C3 18-1 10-2 3Z"/><path d="M0 0C-7-10-21-13-25-5-27 4-12 8 0 0ZM0 0C7-10 21-13 25-5 27 4 12 8 0 0Z"/><rect x="-4.6" y="-5" width="9.2" height="10" rx="3.4"/></g>`;

    const abre = dias <= 0 ? 1 : dias <= SEMANA ? (SEMANA + 1 - dias) / 9 : 0;
    const tam = dias <= 0 ? 1.5 : dias <= SEMANA ? 1.16 + 0.03 * (SEMANA + 1 - dias) : 0.8 + 0.34 * Math.min(1, (T - dias) / Math.max(1, T - SEMANA - 1));
    caja.style.setProperty("--gn-espera", f(espera) + "s");
    caja.innerHTML = `<svg class="gn-capa gn-fondo" viewBox="0 0 300 300">${DEFS}<path class="gn-tallo" d="${tallo(-1, 4, 178)}"/><path class="gn-tallo" d="${tallo(1, 4, 178)}"/>${botones}</svg>`
      + verde + ramos + hoy + capa(C, C - R + 4, 110, girasol(abre, tam), dias <= 0 ? "gn-sol-abierto" : "gn-sol")
      + capa(C, C + R + 6, 64, lazo, "gn-quieta") + luces.map((x, i) => (x ? `<svg class="gn-capa gn-luces l${i}" viewBox="0 0 300 300">${x}</svg>` : "")).join("");
  }
  // Cuánta luz hay (0 a 1): sube todos los días y cada vez más rápido
  const luz = (dias, dia) => Math.pow(Math.min(1, Math.max(0, 1 - dias / total(dia))), 1.6);

  window.NosotrosGuirnalda = { total, pintar, florDe, luz };
})();
