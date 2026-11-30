// Carta a ciegas 💌 · una carta doblada en acordeón, por turnos (juego para dos, ver duo.js)
// Escriben una carta entre los dos, una línea cada uno (8 en total). Antes de escribir solo se ven las últimas tres
// palabras de la línea anterior, que asoman por el doblez; lo demás queda doblado. Las líneas del otro se leen
// recién cuando la carta está terminada (lo cuida la base: duo_veo en duos.sql). Al final se desdobla y queda guardada.
(() => {
  "use strict";
  const D = window.Duo;
  if (!D) return;
  const C = window.NOSOTROS_CONFIG || {};
  const MAX = 140;
  // El tema de cada carta (las partidas guardan el número: se agregan al final, no se cambian de lugar).
  // Los que hablan del encuentro solo salen mientras falte para verse.
  const TEMAS = [
    { t: "Una carta para leer en el avión rumbo a Talca", antes: true },
    { t: "Lo que haremos el primer día juntos", antes: true },
    { t: "Una carta para nosotros dentro de un año" },
    { t: "Nuestro domingo perfecto, contado como cuento" },
    { t: "Instrucciones para extrañarte bonito" },
    { t: "Una receta de amor con ingredientes de Ecuador y Chile" },
    { t: "Un cuento de dos que viven lejos y se quieren cerca" },
    { t: "La carta que le escribiríamos a la luna" },
    { t: "Todo lo que nos prometemos para cuando nos veamos", antes: true },
    { t: "Una canción inventada, verso por verso" },
    { t: "Lo que diría de nosotros nuestro perro imaginario" },
    { t: "El diario de un viaje que todavía no hacemos" },
    { t: "Una carta de amor escrita por nuestras llamadas" },
    { t: "Diez años después: cómo nos imaginamos" },
  ];
  const ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.8h10.5l3.5 3.5v12.9H5z"/><path d="M15.5 3.8v3.5H19"/><path d="M7.8 10.5h8.4M7.8 13.5h8.4M7.8 16.5h5"/><path d="M5 9.2l14 0" stroke-dasharray="1.4 1.6"/></svg>';
  const SELLO = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="cera" d="M32 4c4 0 5 3 8.5 3.6S47 5.5 50 8s1.7 6.3 3.5 9.3 5.8 4 6.2 7.8-2.8 5.3-2.8 8.9 3.4 5.4 2.6 9.1-4.9 4.4-6.9 7.4-.9 7-4 9.1-6.6-.1-10.2 1-5.3 4.4-9.1 4.4-5.3-3.4-8.9-4.3-7.3 1.2-10.3-.9-1.6-6.4-3.6-9.3-6.4-3.9-7-7.5 2.6-5.4 2.6-9-3.5-5.3-2.7-9 5-4.3 7-7.3.8-6.9 3.8-9 6.6.1 10.2-1S28.1 4 32 4Z"/><path class="corazon" d="M32 45c-7-5-11.5-9-11.5-13.6a5.6 5.6 0 0 1 11.5-2.2 5.6 5.6 0 0 1 11.5 2.2C43.5 36 39 40 32 45Z"/></svg>';

  const tema = (P) => (TEMAS[P.datos.tema] || TEMAS[2]).t;
  function sortearTema() {
    const hoy = new Date().toISOString().slice(0, 10), falta = !!(C.FECHAS && C.FECHAS.encuentro && C.FECHAS.encuentro > hoy);
    const vale = TEMAS.map((x, i) => [x, i]).filter(([x]) => falta || !x.antes);
    return vale[Math.floor(Math.random() * vale.length)][1];
  }
  const claveAbierta = (P) => `carta-abierta-${P.id}`;
  const quienEscribe = (P, r, A) => {
    // empieza quien la creó y se van turnando
    const empieza = P.creado_por;
    return (r % 2 === 1) === (empieza === A.yo.id) ? "yo" : "otro";
  };

  // Los pliegues: una tira por línea ya escrita (de quién es se nota por el color del canto)
  function acordeon(A, P, hasta, cola) {
    const d = A.nodo("div", "ca-pliegues");
    d.setAttribute("aria-hidden", "true");
    for (let r = 1; r <= hasta; r++) {
      const t = A.nodo("span", `ca-pliegue ${quienEscribe(P, r, A)}`);
      t.style.setProperty("--i", r);
      d.append(t);
    }
    if (cola) {
      const asoma = A.nodo("p", `ca-asoma ${quienEscribe(P, hasta, A)}`);
      asoma.append(A.nodo("span", "ca-puntos", "…"), document.createTextNode(cola));
      d.append(asoma);
    }
    return d;
  }

  function pintarEscribir(A, P) {
    const r = P.ronda, c = A.cuerpo, k = `borrador-${P.id}-${r}`;
    const hoja = A.nodo("article", "ca-hoja");
    hoja.append(A.nodo("p", "ca-tema", tema(P)));
    if (r > 1) {
      hoja.append(acordeon(A, P, r - 1, P.datos.cola || ""));
      hoja.append(A.nodo("p", "ca-pista", `Así terminó la línea de ${A.otro.nombre}. Sigue desde ahí sin saber qué venía antes.`));
    } else {
      hoja.append(A.nodo("p", "ca-pista", "Empiezas tú: la primera línea de la carta. Después la doblas y sigue la otra persona."));
    }
    const lab = A.nodo("label", "sr", `Tu línea, la ${r} de ${P.total}`); lab.htmlFor = "ca-linea";
    const ta = A.nodo("textarea", "ca-linea");
    ta.id = "ca-linea"; ta.maxLength = MAX; ta.rows = 3; ta.dataset.foco = "linea"; ta.dataset.primero = "";
    ta.placeholder = r === 1 ? "Querido nosotros…" : r === P.total ? "La última línea: ciérrala bonito…" : "Sigue la frase…";
    ta.value = A.mem[k] || "";
    const cuenta = A.nodo("small", "ca-cuenta");
    const enviar = A.boton("jv-jugar ca-enviar", r === P.total ? "Cerrar la carta 💌" : `Doblar y pasar a ${A.otro.nombre}`, async () => {
      const texto = ta.value.replace(/\s+/g, " ").trim();
      if (!texto) { ta.focus(); return; }
      enviar.disabled = true; ta.disabled = true;
      A.SON.enviar(); A.vibrar(20);
      if (!A.poco()) { hoja.classList.add("doblando"); await new Promise((ok) => setTimeout(ok, 420)); }
      const ok = await A.jugar({ texto });
      if (ok) delete A.mem[k];
      else { hoja.classList.remove("doblando"); }
    }, "enviar");
    const actualizar = () => {
      A.mem[k] = ta.value;
      const n = ta.value.trim().length;
      cuenta.textContent = `${MAX - ta.value.length}`;
      cuenta.classList.toggle("poco", MAX - ta.value.length < 20);
      enviar.disabled = !n || A.ocupado();
    };
    ta.addEventListener("input", actualizar);
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!enviar.disabled) enviar.click(); } });
    const renglon = A.nodo("div", "ca-renglon");
    renglon.append(lab, ta, cuenta);
    hoja.append(renglon, enviar);
    actualizar();
    c.append(hoja);
  }

  function pintarEsperar(A, P) {
    const r = P.ronda, c = A.cuerpo;
    const hoja = A.nodo("article", "ca-hoja espera");
    hoja.append(A.nodo("p", "ca-tema", tema(P)));
    hoja.append(acordeon(A, P, r - 1, ""));
    // lo mío de la última vuelta, para recordar qué escribí (lo del otro sigue doblado)
    const mias = A.mias(), ultima = mias[mias.length - 1];
    if (ultima) {
      const p = A.nodo("p", "ca-mia");
      p.append(A.nodo("small", null, "Tu última línea"), A.nodo("span", null, ultima.dato.texto));
      hoja.append(p);
    }
    c.append(hoja, A.esperando(`Ahora escribe ${A.otro.nombre}: línea ${r} de ${P.total}.`, `Le llega un aviso cuando le toca. Te avisamos cuando la doble.`));
  }

  // La carta terminada: el sello de cera y, al abrirla, se desdobla línea por línea
  function pintarCarta(A, P, abierta) {
    const c = A.cuerpo;
    if (!abierta) {
      const sobre = A.nodo("div", "ca-cerrada");
      const s = A.nodo("span", "ca-sello"); s.innerHTML = SELLO;
      sobre.append(A.nodo("p", "ca-tema", tema(P)), s, A.nodo("p", "du-texto", `La carta está terminada: ${P.total} líneas, la mitad de cada uno. Nadie la ha leído entera todavía.`));
      const b = A.boton("jv-jugar", "Abrir la carta 💌", () => {
        A.anotar(claveAbierta(P), "1");
        A.mem[`desdoblar-${P.id}`] = Date.now();
        A.SON.bien(); A.vibrar([30, 40, 30]);
        A.repintar();
      }, "abrir");
      b.dataset.primero = "";
      sobre.append(b);
      c.append(sobre);
      return;
    }
    const papel = A.nodo("article", "ca-carta");
    // se desdobla una vez, al abrirla (si se vuelve a dibujar a mitad, sigue donde iba)
    const t0 = A.mem[`desdoblar-${P.id}`], pasado = t0 ? Date.now() - t0 : Infinity;
    if (pasado < 2800 && !A.poco()) { papel.classList.add("desdobla"); papel.style.setProperty("--d", `${-pasado}ms`); }
    papel.append(A.nodo("h3", "ca-titulo", tema(P)));
    const ol = A.nodo("ol", "ca-lineas");
    A.J.slice().sort((a, b) => a.ronda - b.ronda).forEach((j, i) => {
      const yo = j.usuario_id === A.yo.id;
      const li = A.nodo("li", yo ? "yo" : "otro");
      li.style.setProperty("--i", i);
      const ini = A.nodo("span", "ca-inicial", (yo ? A.yo.nombre : A.otro.nombre).charAt(0).toUpperCase());
      ini.title = yo ? "Tú" : A.otro.nombre;
      ini.setAttribute("aria-label", yo ? "Tú:" : `${A.otro.nombre}:`);
      li.append(ini, A.nodo("span", "ca-texto", j.dato.texto));
      ol.append(li);
    });
    papel.append(ol, A.nodo("p", "ca-firma", `${A.yo.nombre} y ${A.otro.nombre}`));
    const fecha = new Date(P.actualizado_en);
    papel.append(A.nodo("p", "ca-fecha", isNaN(fecha) ? "" : fecha.toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" })));
    c.append(papel);
    const copiar = A.boton("ghost ca-copiar", "Copiar la carta", async () => {
      const texto = `${tema(P)}\n\n${A.J.slice().sort((a, b) => a.ronda - b.ronda).map((j) => j.dato.texto).join("\n")}\n\n— ${A.yo.nombre} y ${A.otro.nombre}`;
      try { await navigator.clipboard.writeText(texto); A.toast("Carta copiada 💌"); } catch (e) { A.toast("No se pudo copiar"); }
    }, "copiar");
    c.append(copiar);
  }

  D.registrar({
    id: "carta",
    nombre: "Carta a ciegas",
    emoji: "💌",
    ritmo: "Por turnos",
    tono: ["#f2b48a", "#ff9ab8", "#8f1d4a"],
    icono: ICONO,
    lema: "Una carta entre los dos, una línea cada uno, viendo solo las últimas palabras del otro.",
    cargando: "Buscando papel y tinta…",
    invitacion: () => "Escriban una carta a cuatro manos",
    titulo: "Una carta a cuatro manos",
    descripcion: (A) => `Se turnan para escribir 8 líneas. Antes de escribir solo ves las últimas tres palabras de ${A.otro.nombre}; lo demás queda doblado hasta el final.`,
    reglas: [["✍️", "una línea cada uno"], ["🙈", "solo asoma el final"], ["📜", "8 líneas en total"], ["💌", "al final se desdobla"]],
    botonEmpezar: "Empezar una carta ✍️",
    botonOtra: "Escribir otra carta ✍️",
    avisoFin: (o) => `💌 La carta a ciegas con ${o} está terminada: ábrela`,
    nuevo: () => ({ tema: sortearTema() }),
    // la carta doblada en acordeón: cada pliegue con un garabato de la tinta de quien lo escribió, y el sello
    portada() {
      const d = document.createElement("div");
      d.className = "du-muestra";
      const pliegue = (i) => {
        const y = 14 + i * 17, k = i % 2 ? "otro" : "yo", x = i % 2 ? 46 : 40;
        return `<path d="M${x} ${y}h112l${i % 2 ? -6 : 6} 17H${x + (i % 2 ? -6 : 6)}Z" class="du-m-pliegue${i % 2 ? " sombra" : ""}"/><path d="M${x + 14} ${y + 9}c8-4 14 3 22 0s14-3 22 0 14 2 22-1" class="du-m-garabato ${k}"/>`;
      };
      d.innerHTML = `<svg viewBox="0 0 200 108" aria-hidden="true">${[0, 1, 2, 3, 4].map(pliegue).join("")}<g transform="translate(146 70) scale(.44)">${SELLO.replace(/<\/?svg[^>]*>/g, "")}</g></svg>`;
      return d;
    },
    estado(P, a) {
      const o = a.otro.nombre;
      if (!P) return { t1: "Escriban una carta a cuatro manos", t2: a.historial.length ? "Empieza otra y sorpréndanse al abrirla" : "Ninguno sabrá qué escribió el otro hasta el final", toca: false };
      if (P.turno === a.yo.id) return { t1: `Te toca: línea ${P.ronda} de ${P.total} ✍️`, t2: P.ronda > 1 ? `${o} dejó la carta doblada en «…${P.datos.cola || ""}»` : "Empiezas tú la carta", toca: true };
      return { t1: `${o} está escribiendo la línea ${P.ronda}`, t2: "Te avisamos cuando te toque", toca: false };
    },
    marcador: (hist) => (hist.length ? `${hist.length} ${hist.length === 1 ? "carta escrita" : "cartas escritas"} entre los dos` : null),
    cabecera(A) {
      const P = A.P;
      return { texto: `Línea ${P.ronda} de ${P.total}`, toca: P.turno === A.yo.id ? "yo" : "otro" };
    },
    pintar(A) {
      if (A.meToca()) pintarEscribir(A, A.P); else pintarEsperar(A, A.P);
    },
    pintarFin(A) {
      pintarCarta(A, A.P, A.leer(claveAbierta(A.P)) === "1");
    },
    historial(A, cont) {
      cont.append(A.nodo("h4", "du-historial-titulo", "Cartas guardadas"));
      const ul = A.nodo("ul", "du-lista");
      A.historial.slice(0, 12).forEach((h) => {
        const li = A.nodo("li"), b = A.boton("du-fila ca-fila", null, () => A.verPartida(h.id), `h-${h.id}`);
        const nueva = A.leer(claveAbierta(h)) !== "1";
        b.append(A.nodo("b", null, (TEMAS[h.datos.tema] || TEMAS[2]).t), A.nodo("span", null, nueva ? "Sin abrir 💌" : ""), A.nodo("small", null, A.ago(h.actualizado_en)));
        li.append(b); ul.append(li);
      });
      cont.append(ul);
    },
  });
})();
