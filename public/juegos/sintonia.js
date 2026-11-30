// Sintonía 💞 · dos postales, a la vez (juego para dos, ver duo.js)
// Siete preguntas con cuatro respuestas. En cada una, cada uno elige lo suyo y lo que cree que eligió el otro, y sella
// su postal. La del otro se ve recién cuando sellaste la tuya (lo cuida la base: duo_veo en duos.sql). Cuando los dos
// sellaron, las postales se dan vuelta: si eligieron lo mismo, cae el matasellos «Misma onda».
// Al final: cuánto adivinó cada uno y la sintonía de los dos (todos los aciertos sobre todos los intentos).
(() => {
  "use strict";
  const D = window.Duo;
  if (!D) return;
  const TOTAL = 7;
  // [pregunta, [[emoji, respuesta] × 4]]. Lo de cada uno, no "quién de los dos" (así cada uno contesta por sí mismo).
  // Se pueden agregar más al final: las partidas guardan el número de cada pregunta, así que no se cambian de lugar.
  const PREGUNTAS = [
    ["El primer domingo juntos empieza con…", [["🥐", "Desayuno sin apuro"], ["🛏️", "Quedarnos en cama"], ["🚶", "Salir a caminar"], ["🎬", "Maratón de pelis"]]],
    ["Lo primero que comeremos cuando nos veamos", [["🥟", "Empanadas"], ["🍣", "Sushi"], ["🍕", "Pizza"], ["🍳", "Algo hecho por los dos"]]],
    ["Un viaje soñado para los dos", [["🏝️", "Playa y sol"], ["🏔️", "Montaña y nieve"], ["🏙️", "Una ciudad grande"], ["🚐", "Ruta sin plan"]]],
    ["La música de fondo de nuestra noche", [["🎸", "Rock"], ["💃", "Reguetón"], ["🎹", "Baladas"], ["🎷", "Jazz suave"]]],
    ["Si llueve todo el día…", [["☕", "Café y conversa"], ["🎲", "Juegos de mesa"], ["🍿", "Películas"], ["🌧️", "Salir a mojarnos"]]],
    ["El superpoder que más nos serviría", [["✨", "Teletransportarnos"], ["⏸️", "Pausar el tiempo"], ["🧠", "Leernos la mente"], ["🕊️", "Volar"]]],
    ["Nuestra mascota ideal", [["🐶", "Un perro"], ["🐱", "Un gato"], ["🐰", "Un conejo"], ["🐢", "Una tortuga"]]],
    ["En una llamada larga, lo que más me gusta es…", [["😂", "Reírnos"], ["🤫", "Los silencios cómodos"], ["🌙", "Dormirnos juntos"], ["💬", "Contarnos el día"]]],
    ["El regalo que más ilusión me haría", [["💌", "Una carta a mano"], ["🎁", "Una sorpresa"], ["📸", "Un álbum de fotos"], ["🎶", "Una canción"]]],
    ["Mi momento favorito del día", [["🌅", "La mañana"], ["☀️", "La tarde"], ["🌆", "El atardecer"], ["🌙", "La noche"]]],
    ["El postre para compartir", [["🍫", "Chocolate"], ["🍦", "Helado"], ["🍓", "Frutillas con crema"], ["🍮", "Flan"]]],
    ["Una cita perfecta en Talca", [["🧺", "Picnic en un parque"], ["🕯️", "Cena tranquila"], ["🎡", "Feria y juegos"], ["🏞️", "Paseo junto al río"]]],
    ["Si ganáramos la lotería, primero…", [["🏡", "Una casa juntos"], ["✈️", "Viajar por el mundo"], ["💝", "Ayudar a la familia"], ["🐕", "Muchos perritos"]]],
    ["Lo primero que quiero hacer en persona", [["🫂", "Un abrazo eterno"], ["🤝", "Tomarnos de la mano"], ["👀", "Mirarnos sin pantalla"], ["😘", "Un beso"]]],
    ["Nuestro apodo de pareja sería…", [["🍯", "Los melosos"], ["🌙", "Los trasnochadores"], ["✈️", "Los viajeros"], ["🔗", "Los inseparables"]]],
    ["Noche de películas: el género", [["😱", "Terror"], ["😂", "Comedia"], ["💘", "Romántica"], ["🚀", "Ciencia ficción"]]],
    ["La foto que no puede faltar en nuestro álbum", [["🤳", "Selfie apretados"], ["🌄", "Con paisaje de fondo"], ["🍝", "La primera comida"], ["🎉", "Los dos riéndonos"]]],
    ["Si fuéramos un dúo de película…", [["🦸", "Superhéroes"], ["🕵️", "Detectives"], ["🏴‍☠️", "Piratas"], ["🧙", "Magos"]]],
    ["El idioma que aprenderíamos juntos", [["🍝", "Italiano"], ["🥐", "Francés"], ["🍙", "Japonés"], ["🌴", "Portugués"]]],
    ["Nuestra casa del futuro estaría…", [["🌊", "Cerca del mar"], ["🌲", "En el bosque"], ["🏙️", "En la ciudad"], ["🌄", "En el campo"]]],
    ["El desayuno ideal", [["🍌", "Bolón de verde"], ["🥑", "Pan con palta"], ["🥞", "Panqueques"], ["🥐", "Algo de panadería"]]],
    ["El sabor que más me representa", [["🌶️", "Picante"], ["🍯", "Dulce"], ["🍋", "Ácido"], ["🧂", "Salado"]]],
    ["Un día sin teléfonos lo pasaríamos…", [["📚", "Leyendo juntos"], ["🚲", "En bici"], ["🧑‍🍳", "Cocinando"], ["🌌", "Mirando estrellas"]]],
    ["Cuando estoy triste, me ayuda…", [["🫂", "Un abrazo"], ["🍫", "Comer algo rico"], ["🎧", "Escuchar música"], ["🛌", "Dormir un rato"]]],
    ["La estación del año que más nos queda", [["🌸", "Primavera"], ["☀️", "Verano"], ["🍂", "Otoño"], ["❄️", "Invierno"]]],
    ["El juego que nos haría pelear de mentira", [["🃏", "Cartas"], ["♟️", "Ajedrez"], ["🎮", "Videojuegos"], ["🧩", "Rompecabezas"]]],
    ["Un antojo de medianoche", [["🍟", "Papas fritas"], ["🍫", "Chocolate"], ["🍜", "Fideos instantáneos"], ["🍉", "Fruta"]]],
    ["Un mesiversario juntos sería…", [["🕯️", "Cena con velas"], ["💃", "Salir a bailar"], ["🎒", "Escapada sorpresa"], ["🛋️", "Pijama y película"]]],
    ["Mi lugar favorito de una casa", [["🛋️", "El sillón"], ["🛏️", "La cama"], ["🍳", "La cocina"], ["🌿", "El balcón"]]],
    ["Lo primero que bailaríamos", [["💃", "Una salsa"], ["🎻", "Un pasillo"], ["🧣", "Una cueca"], ["🪩", "Una cumbia"]]],
    ["El clima perfecto para pasear de la mano", [["🌤️", "Sol suave"], ["🌫️", "Neblina"], ["🌧️", "Llovizna"], ["🌙", "Noche fresca"]]],
    ["El detalle que más me derrite", [["☀️", "Un mensaje de buenos días"], ["🎵", "Una canción dedicada"], ["📞", "Una llamada sorpresa"], ["🖼️", "Una foto tuya"]]],
    ["Para el viaje en avión no puede faltar…", [["🎧", "Audífonos"], ["📖", "Un libro"], ["🍬", "Dulces"], ["😴", "Almohada de cuello"]]],
    ["Nuestra historia como película sería…", [["💘", "Comedia romántica"], ["🗺️", "Aventura"], ["🎭", "Drama"], ["🎶", "Musical"]]],
    ["Si tuviéramos un restaurante, serviríamos…", [["🦐", "Ceviche"], ["🌭", "Completos"], ["🍝", "Pastas"], ["🧁", "Postres"]]],
    ["El talento que me gustaría tener", [["🎸", "Tocar guitarra"], ["🎨", "Pintar"], ["🕺", "Bailar bien"], ["🍰", "Hacer postres"]]],
    ["Cuando más pienso en ti es…", [["🌅", "Al despertar"], ["🍽️", "Almorzando"], ["🚌", "En el camino"], ["🌙", "Antes de dormir"]]],
    ["Lo que más quiero que hagamos el próximo año", [["✈️", "Viajar juntos"], ["📚", "Aprender algo nuevo"], ["🏃", "Hacer ejercicio"], ["🐷", "Ahorrar para nosotros"]]],
    ["Un picnic perfecto lleva…", [["🍓", "Fruta"], ["🥪", "Sándwiches"], ["🧀", "Quesos"], ["🍪", "Galletas"]]],
    ["Si pudiéramos vivir en otra época…", [["🏰", "La Edad Media"], ["🕺", "Los años 70"], ["🚀", "El futuro"], ["🦖", "La prehistoria"]]],
    ["La forma de decir te quiero que más me gusta", [["🗣️", "Diciéndolo"], ["✍️", "Escribiéndolo"], ["🤗", "Con un abrazo"], ["🎁", "Con detalles"]]],
    ["El animal que más se parece a mí", [["🦥", "Perezoso"], ["🦊", "Zorro"], ["🐧", "Pingüino"], ["🦁", "León"]]],
    ["La primera foto juntos la tomaríamos en…", [["🛬", "El aeropuerto"], ["🌳", "Un parque"], ["🍽️", "Un restaurante"], ["🌇", "Un mirador"]]],
    ["Nuestro sábado en la noche", [["🎤", "Karaoke"], ["🍷", "Vino y conversa"], ["🎳", "Bolos"], ["🍕", "Pizza y series"]]],
  ];
  const ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.6" y="6.4" width="12.4" height="9.4" rx="1.4" transform="rotate(-8 8.8 11.1)"/><rect x="9" y="8.4" width="12.4" height="9.4" rx="1.4" transform="rotate(7 15.2 13.1)"/><path d="M12.2 13.4c1-.9 1.9-.9 2.9 0s1.9.9 2.9 0"/><circle cx="18.6" cy="10.8" r="1.1"/></svg>';

  const pregunta = (P, r) => PREGUNTAS[(P.datos.preguntas || [])[r - 1]] || PREGUNTAS[0];
  function sortear(n) {
    const idx = PREGUNTAS.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, n);
  }
  // Las respuestas de cada pregunta: { r: { mia: {mia, suya}, suya: {mia, suya} } }
  function porRonda(A) {
    const m = {};
    A.J.forEach((j) => { const k = j.usuario_id === A.yo.id ? "mia" : "suya"; (m[j.ronda] = m[j.ronda] || {})[k] = j.dato; });
    return m;
  }
  // La última pregunta cuyo resultado ya viste (para no volver a mostrártelo); se guarda en el teléfono
  const claveVisto = (P) => `sintonia-visto-${P.id}`;
  const visto = (A) => +(A.leer(claveVisto(A.P)) || 0);
  // La próxima pregunta con las dos postales a la vista que todavía no viste
  function porVer(A) {
    const m = porRonda(A), v = visto(A);
    for (let r = v + 1; r <= A.P.total; r++) if (m[r] && m[r].mia && m[r].suya) return r;
    return 0;
  }
  function cuenta(A) {
    const m = porRonda(A);
    let yo = 0, el = 0, iguales = 0, rondas = 0;
    Object.keys(m).forEach((r) => {
      const x = m[r];
      if (!x.mia || !x.suya) return;
      rondas++;
      if (x.mia.suya === x.suya.mia) yo++;
      if (x.suya.suya === x.mia.mia) el++;
      if (x.mia.mia === x.suya.mia) iguales++;
    });
    return { yo, el, iguales, rondas };
  }
  const porcentaje = (P, yoId) => {
    const a = P.resultado && P.resultado.aciertos;
    if (!a) return null;
    const total = Object.values(a).reduce((s, n) => s + Number(n || 0), 0);
    return Math.round((total / (2 * P.total)) * 100);
  };
  function rango(p) {
    if (p >= 86) return ["Almas gemelas", "Se leen la mente a 4.000 km 💞"];
    if (p >= 64) return ["En la misma onda", "Se conocen de verdad. Un par de sorpresas para la próxima 😏"];
    if (p >= 40) return ["Sintonizando", "Hay cosas que todavía se están descubriendo: eso también es lindo."];
    return ["Interferencia", "¡Cuánto misterio! Esta noche hay mucho de qué conversar 😏"];
  }

  // Una opción, como un sello pegado en la postal
  function sello(A, [emoji, texto], cls, fn, foco, marcas) {
    const b = A.boton(`si-sello ${cls || ""}`, null, fn, foco);
    const e = A.nodo("span", "si-emoji", emoji); e.setAttribute("aria-hidden", "true");
    b.append(e, A.nodo("span", "si-txt", texto));
    (marcas || []).forEach((m) => b.append(m));
    return b;
  }
  function marca(A, quien, texto) {
    const s = A.nodo("span", `si-marca ${quien}`, texto);
    return s;
  }

  // ---------- la pregunta de ahora ----------
  function pintarPregunta(A, r, P) {
    const [txt, ops] = pregunta(P, r), c = A.cuerpo, k = `${P.id}:${r}`;
    const sel = A.mem[k] || (A.mem[k] = { mia: null, suya: null, paso: 1 });
    const postal = A.nodo("article", "si-postal");
    postal.setAttribute("aria-labelledby", "si-q");
    const sellito = A.nodo("span", "si-numero", `${r}`); sellito.setAttribute("aria-hidden", "true");
    const q = A.nodo("h3", "si-pregunta", txt); q.id = "si-q";
    postal.append(sellito, q);
    const listo = (P.listos || []).includes(A.otro.id);
    if (listo) postal.append(A.nodo("p", "si-ya", `✉️ ${A.otro.nombre} ya selló su postal`));
    const paso = A.nodo("p", `si-paso p${sel.paso}`);
    paso.textContent = sel.paso === 1 ? "¿Qué eliges tú?" : sel.paso === 2 ? `¿Y qué crees que eligió ${A.otro.nombre}?` : "Revisa tu postal antes de sellarla";
    postal.append(paso);
    if (sel.paso < 3) {
      const g = A.nodo("div", "si-sellos");
      g.setAttribute("role", "group"); g.setAttribute("aria-label", paso.textContent);
      ops.forEach((op, i) => {
        const marcas = sel.paso === 2 && sel.mia === i ? [marca(A, "yo", "tú")] : [];
        const b = sello(A, op, sel.paso === 1 ? "yo" : "otro", () => {
          A.SON.toque();
          if (sel.paso === 1) { sel.mia = i; sel.paso = 2; } else { sel.suya = i; sel.paso = 3; }
          A.repintar();
        }, `op-${sel.paso}-${i}`, marcas);
        if (i === 0) b.dataset.primero = "";
        g.append(b);
      });
      postal.append(g);
      if (sel.paso === 2) postal.append(A.boton("link si-volver", "← Cambiar lo mío", () => { sel.paso = 1; A.repintar(); }, "volver1"));
    } else {
      const res = A.nodo("div", "si-resumen");
      const fila = (quien, etiqueta, i, volver) => {
        const d = A.nodo("div", `si-elegida ${quien}`);
        const e = A.nodo("span", "si-emoji", ops[i][0]); e.setAttribute("aria-hidden", "true");
        const t = A.nodo("span", "si-elegida-txt"); t.append(A.nodo("small", null, etiqueta), A.nodo("b", null, ops[i][1]));
        d.append(e, t, A.boton("link", "cambiar", () => { sel.paso = volver; A.repintar(); }, `cambiar-${volver}`));
        return d;
      };
      res.append(fila("yo", "Tú eliges", sel.mia, 1), fila("otro", `Crees que ${A.otro.nombre} eligió`, sel.suya, 2));
      postal.append(res);
      const b = A.boton("jv-jugar si-sellar", "Sellar mi postal 📮", async () => {
        b.disabled = true;
        A.SON.enviar(); A.vibrar(20);
        const ok = await A.jugar({ mia: sel.mia, suya: sel.suya });
        if (ok) delete A.mem[k];
      }, "sellar");
      b.dataset.primero = "";
      b.disabled = A.ocupado();
      postal.append(b);
    }
    c.append(postal);
  }

  // Esperando la postal del otro: la mía, sellada y boca abajo
  function pintarEsperando(A, r, P, mia) {
    const [txt, ops] = pregunta(P, r);
    const d = A.nodo("div", "si-sobre");
    const s = A.nodo("div", "si-sellada");
    s.append(A.nodo("p", "si-pregunta chica", txt));
    const e = A.nodo("span", "si-emoji grande", ops[mia.mia][0]); e.setAttribute("aria-hidden", "true");
    s.append(e, A.nodo("p", "si-sellada-txt", `Elegiste «${ops[mia.mia][1]}» y crees que ${A.otro.nombre} eligió «${ops[mia.suya][1]}».`));
    d.append(s);
    A.cuerpo.append(d, A.esperando(`Tu postal ya va en camino. Falta la de ${A.otro.nombre}.`));
  }

  // Las dos postales dadas vuelta
  function pintarRevelada(A, r, P) {
    const m = porRonda(A)[r], [txt, ops] = pregunta(P, r);
    const iguales = m.mia.mia === m.suya.mia, yoAcerte = m.mia.suya === m.suya.mia, elAcerto = m.suya.suya === m.mia.mia;
    const caja = A.nodo("div", `si-revela${iguales ? " iguales" : ""}`);
    caja.append(A.nodo("p", "si-ronda", `Pregunta ${r} de ${P.total}`), A.nodo("h3", "si-pregunta", txt));
    const par = A.nodo("div", "si-par");
    const postal = (quien, nombre, elegida, adivino, acierto) => {
      const p = A.nodo("div", `si-cara ${quien}`);
      const e = A.nodo("span", "si-emoji grande", ops[elegida][0]); e.setAttribute("aria-hidden", "true");
      p.append(A.nodo("small", "si-quien", nombre), e, A.nodo("b", "si-cara-txt", ops[elegida][1]));
      const g = A.nodo("p", `si-adivino${acierto ? " bien" : ""}`);
      g.textContent = acierto ? "✓ adivinó" : `creyó: ${ops[adivino][0]}`;
      g.setAttribute("aria-label", acierto ? `${nombre} adivinó` : `${nombre} creyó: ${ops[adivino][1]}`);
      p.append(g);
      return p;
    };
    par.append(postal("yo", "Tú", m.mia.mia, m.mia.suya, yoAcerte), postal("otro", A.otro.nombre, m.suya.mia, m.suya.suya, elAcerto));
    if (iguales) {
      const ms = A.nodo("div", "si-matasellos"); ms.setAttribute("aria-hidden", "true");
      ms.innerHTML = '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="43"/><path id="si-arco" d="M22 60a38 38 0 0 1 76 0" fill="none" stroke="none"/><text><textPath href="#si-arco" startOffset="50%" text-anchor="middle">MISMA ONDA</textPath></text><path class="ondas" d="M30 72c6-5 11-5 17 0s11 5 17 0 11-5 17 0 11 5 17 0M30 82c6-5 11-5 17 0s11 5 17 0 11-5 17 0 11 5 17 0"/></svg>';
      par.append(ms);
    }
    caja.append(par);
    const frase = iguales && yoAcerte && elAcerto ? "Eligieron lo mismo y los dos lo adivinaron. ¡Sintonía total! 💞"
      : iguales ? "¡Eligieron lo mismo! 💞"
      : yoAcerte && elAcerto ? "Distinto gusto, pero los dos se adivinaron 😏"
      : yoAcerte ? `Adivinaste lo de ${A.otro.nombre} ✨`
      : elAcerto ? `${A.otro.nombre} te adivinó ✨`
      : "Esta vez se les escapó a los dos 🙈";
    caja.append(A.nodo("p", "si-frase", frase));
    A.decir(`${frase} Tú elegiste ${ops[m.mia.mia][1]}; ${A.otro.nombre}, ${ops[m.suya.mia][1]}.`);
    const ultima = r >= P.total;
    const b = A.boton("jv-jugar", ultima ? "Ver cómo nos fue" : P.estado === "jugando" && P.ronda > r ? "Siguiente pregunta" : "Seguir", () => {
      A.anotar(claveVisto(P), String(r));
      A.repintar();
    }, `seguir-${r}`);
    b.dataset.primero = "";
    caja.append(b);
    A.cuerpo.append(caja);
    // la primera vez que se ve: las postales se dan vuelta, el sonido y, si coinciden, el matasellos que cae
    // (si la pantalla se vuelve a dibujar a mitad, la animación sigue donde iba)
    const k = `rev-${P.id}-${r}`, e = A.reciente(k, 1800);
    if (e != null && !A.poco()) { caja.classList.add("entra"); caja.style.setProperty("--d", `${-e}ms`); }
    if (!A.mem[k]) {
      A.mem[k] = true;
      if (iguales) { A.SON.bien(); A.vibrar([30, 40, 80]); }
      else if (yoAcerte || elAcerto) A.SON.llega(); else A.SON.suave();
    }
  }

  D.registrar({
    id: "sintonia",
    nombre: "Sintonía",
    emoji: "💞",
    ritmo: "A la vez",
    tono: ["#ff8fab", "#ffbe5c", "#b8285a"],
    icono: ICONO,
    lema: "Eligen a la vez sin verse y adivinan lo que eligió el otro. ¿Cuánto se conocen?",
    cargando: "Escribiendo las postales…",
    invitacion: (a) => `¿Cuánto conoces a ${a.otro.nombre}?`,
    titulo: (A) => `¿Cuánto conoces a ${A.otro.nombre}?`,
    descripcion: `${TOTAL} preguntas con cuatro respuestas. En cada una eliges lo tuyo y lo que crees que eligió el otro. Las postales se dan vuelta cuando los dos sellaron la suya.`,
    reglas: [["✉️", "eliges lo tuyo"], ["🔮", "adivinas lo del otro"], ["📮", "se abren cuando sellan los dos"], ["💞", "coincidir da matasellos"]],
    botonEmpezar: "Escribir las postales 💌",
    botonOtra: "Otras 7 postales 💌",
    avisoFin: (o) => `💞 Terminó la Sintonía con ${o}: mira cuánto se conocen`,
    nuevo: () => ({ preguntas: sortear(TOTAL) }),
    // dos postales de correo aéreo, una con la tinta de cada uno
    portada() {
      const d = document.createElement("div");
      d.className = "du-muestra";
      const postal = (x, giro, k, emoji) => `<g transform="rotate(${giro} ${x + 46} 58)"><rect x="${x}" y="22" width="92" height="64" rx="5" fill="url(#si-m-aereo)"/><rect x="${x + 5}" y="27" width="82" height="54" rx="2" class="du-m-papel"/><rect x="${x + 62}" y="32" width="18" height="21" rx="1" class="du-m-sello ${k}"/><text x="${x + 71}" y="47" text-anchor="middle" class="du-m-emoji">${emoji}</text><path d="M${x + 12} 62h40M${x + 12} 70h28" class="du-m-renglon"/></g>`;
      d.innerHTML = `<svg viewBox="0 0 200 108" aria-hidden="true"><defs><pattern id="si-m-aereo" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" class="du-m-papel"/><rect width="3.4" height="10" class="du-m-tinta yo"/><rect x="5" width="3.4" height="10" class="du-m-tinta otro"/></pattern></defs>${postal(8, -8, "yo", "☕")}${postal(98, 7, "otro", "☕")}<path class="du-m-corazon" d="M100 92c-5-3.6-8.2-6.5-8.2-9.6a4 4 0 0 1 8.2-1.6 4 4 0 0 1 8.2 1.6c0 3.1-3.2 6-8.2 9.6Z"/></svg>`;
      return d;
    },
    // la tarjeta en la sala
    estado(P, a) {
      const o = a.otro.nombre;
      if (!P) return { t1: `¿Cuánto conoces a ${o}?`, t2: "Empieza una partida y elijan a la vez", toca: false };
      const yoListo = (P.listos || []).includes(a.yo.id), elListo = (P.listos || []).includes(a.otro.id);
      if (!yoListo && elListo) return { t1: `${o} ya selló la pregunta ${P.ronda} ✉️`, t2: "Falta tu postal para darlas vuelta", toca: true };
      if (yoListo) return { t1: `Pregunta ${P.ronda} de ${P.total}: tu postal va en camino`, t2: `Falta la de ${o}`, toca: false };
      return { t1: `Pregunta ${P.ronda} de ${P.total}`, t2: "Los dos tienen que elegir", toca: true };
    },
    marcador(hist, a) {
      if (!hist.length) return null;
      const ps = hist.map((h) => porcentaje(h, a.yo.id)).filter((p) => p != null);
      return ps.length ? `Mejor sintonía: ${Math.max(...ps)} % · ${hist.length} ${hist.length === 1 ? "partida" : "partidas"}` : null;
    },
    cabecera(A) {
      const P = A.P, r = porVer(A);
      if (r) return { texto: `Pregunta ${r} de ${P.total}`, toca: null };
      if (P.estado !== "jugando") return { texto: "¡Listo!", toca: null };
      const yoListo = (P.listos || []).includes(A.yo.id), elListo = (P.listos || []).includes(A.otro.id);
      return { texto: `Pregunta ${P.ronda} de ${P.total}`, toca: yoListo ? "otro" : elListo ? "yo" : "los dos" };
    },
    // terminada, pero todavía no viste la última postal: se queda en el juego
    sigue: (A) => !!porVer(A),
    pintar(A) {
      const P = A.P, r = porVer(A);
      if (r) { pintarRevelada(A, r, P); return; }
      const m = porRonda(A)[P.ronda] || {};
      if (m.mia) pintarEsperando(A, P.ronda, P, m.mia);
      else pintarPregunta(A, P.ronda, P);
    },
    pintarFin(A) {
      const P = A.P, c = A.cuerpo, n = cuenta(A);
      const a = (P.resultado && P.resultado.aciertos) || {};
      const yo = a[A.yo.id] != null ? +a[A.yo.id] : n.yo, el = a[A.otro.id] != null ? +a[A.otro.id] : n.el;
      const pct = Math.round(((yo + el) / (2 * P.total)) * 100), [nombre, frase] = rango(pct);
      const top = A.nodo("div", "si-final");
      top.append(A.nodo("p", "jv-rango", nombre));
      const num = A.nodo("p", "si-pct"); num.append(A.nodo("span", null, String(pct)), A.nodo("small", null, "% de sintonía"));
      top.append(num, A.nodo("p", "si-frase", frase));
      const st = A.nodo("div", "jv-stats");
      [[`${yo} de ${P.total}`, "adivinaste"], [`${el} de ${P.total}`, `adivinó ${A.otro.nombre}`], [String(P.resultado && P.resultado.iguales != null ? P.resultado.iguales : n.iguales), "coincidieron"]]
        .forEach(([v, t]) => { const d = A.nodo("div"); d.append(A.nodo("b", null, v), A.nodo("span", null, t)); st.append(d); });
      top.append(st);
      c.append(top);
      // el repaso: cada pregunta con las dos respuestas
      const m = porRonda(A), ul = A.nodo("ol", "si-repaso");
      for (let r = 1; r <= P.total; r++) {
        const x = m[r];
        if (!x || !x.mia || !x.suya) continue;
        const [txt, ops] = pregunta(P, r), li = A.nodo("li", x.mia.mia === x.suya.mia ? "iguales" : null);
        const q = A.nodo("span", "si-repaso-q", txt);
        const yoE = A.nodo("span", "si-repaso-r yo", ops[x.mia.mia][0]), elE = A.nodo("span", "si-repaso-r otro", ops[x.suya.mia][0]);
        yoE.title = `Tú: ${ops[x.mia.mia][1]}`; elE.title = `${A.otro.nombre}: ${ops[x.suya.mia][1]}`;
        yoE.setAttribute("aria-label", yoE.title); elE.setAttribute("aria-label", elE.title);
        li.append(q, yoE, elE);
        ul.append(li);
      }
      c.append(ul);
      const k = `fin-${P.id}`;
      if (!A.mem[k]) { A.mem[k] = true; if (pct >= 64) { A.SON.bien(); A.lluvia("💞", 14); } else A.SON.llega(); }
    },
    historial(A, cont) {
      cont.append(A.nodo("h4", "du-historial-titulo", "Partidas anteriores"));
      const ul = A.nodo("ul", "du-lista");
      A.historial.slice(0, 6).forEach((h) => {
        const p = porcentaje(h, A.yo.id), li = A.nodo("li");
        const b = A.boton("du-fila", null, () => A.verPartida(h.id), `h-${h.id}`);
        b.append(A.nodo("b", null, p == null ? "—" : `${p} %`), A.nodo("span", null, p == null ? "" : rango(p)[0]), A.nodo("small", null, A.ago(h.actualizado_en)));
        li.append(b); ul.append(li);
      });
      cont.append(ul);
    },
  });
})();
