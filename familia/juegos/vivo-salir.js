// Juegos en vivo · la hoja de «Salir»
// Salir de una partida puede ser cuatro cosas: dejarla guardada, jugar con otra persona, rendirse o cancelarla para todos.
// Cada juego (uno.js, batalla.js y monopolio.js) arma la lista según cómo va la suya; aquí se muestra, se confirma lo que no
// tiene vuelta atrás y se espera la respuesta. Lo usan las dos apps y el archivo es el mismo en las dos (lo revisa
// familia/herramientas/paridad.mjs). Los estilos (vs-…) están en batalla.css, que se baja siempre.
//   VivoSalir({ raiz, clases, titulo, texto, opciones, nota, volver, directo })
//     raiz: la pantalla del juego; clases: las de sus botones (CL() de cada juego)
//     opciones: [{ id, t, d, fn, seguro: { t, d, si } }]; con seguro, primero se pregunta. fn puede ser async: mientras
//       responde, los botones esperan, y si devuelve false la hoja se queda (algo falló y se puede intentar de nuevo)
//     directo: el id de una opción, para abrir la hoja en su pregunta
//   VivoSalir.cerrar()
(() => {
  "use strict";
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONOS = {
    seguir: svg('<path d="M7 4.500h10v15l-5-3.800-5 3.800z"/>'),
    otra: svg('<circle cx="9" cy="8.500" r="3.300"/><path d="M3.500 19c.4-3.300 2.600-5 5.500-5s5.100 1.700 5.500 5M18 8v6M15 11h6"/>'),
    rendirse: svg('<path d="M6 21V4M6 5c4-2.500 7 2.500 12 0v8.500c-5 2.500-8-2.500-12 0"/>'),
    cancelar: svg('<circle cx="12" cy="12" r="8.500"/><path d="M9 9l6 6M15 9l-6 6"/>'),
    quitar: svg('<path d="M3.500 12S6.500 6.500 12 6.500c1.600 0 3 .5 4.200 1.100M20.500 12s-3 5.500-8.500 5.500c-1.600 0-3-.5-4.200-1.100M4.500 19.500l15-15"/>'),
  };
  const PUERTA = svg('<path d="M14 4H6.500v16H14M10.500 12H20M16.500 8.500L20 12l-3.500 3.500"/>');
  function nodo(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  let abierta = null; // { velo, foco }
  function cerrar() {
    if (!abierta) return;
    const a = abierta; abierta = null;
    Array.from(a.raiz.children).forEach((x) => { if (x !== a.velo) x.inert = false; });
    a.velo.remove(); document.body.classList.remove("vs-abierta");
    if (a.foco && document.contains(a.foco) && a.foco.focus) a.foco.focus({ preventScroll: true });
  }

  function VivoSalir(op) {
    cerrar();
    const velo = nodo("div", "vs-velo"), hoja = nodo("div", "vs-hoja");
    const yo = (abierta = { velo, raiz: op.raiz, foco: document.activeElement });
    hoja.setAttribute("role", "dialog"); hoja.setAttribute("aria-modal", "true"); hoja.setAttribute("aria-labelledby", "vs-titulo");
    velo.append(hoja);
    let ocupado = false;
    velo.addEventListener("click", (e) => { if (e.target === velo && !ocupado) cerrar(); });
    velo.addEventListener("keydown", (e) => {
      e.stopPropagation(); // (Escape cierra la hoja, no la partida)
      if (e.key === "Escape") { e.preventDefault(); if (!ocupado) cerrar(); return; }
      if (e.key !== "Tab") return;
      const l = Array.from(hoja.querySelectorAll("button:not([disabled])")), i = l.indexOf(document.activeElement);
      if (!l.length) return;
      if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
    });

    async function hacer(o, b) {
      if (ocupado) return;
      if (!o.seguro) { cerrar(); o.fn(); return; }
      ocupado = true;
      const texto = b.textContent;
      hoja.querySelectorAll("button").forEach((x) => { x.disabled = true; });
      b.textContent = "Un momento…";
      let ok = false;
      try { ok = await o.fn(); } catch (e) { if (window.console) console.error("salir", o.id, e); }
      ocupado = false;
      if (abierta !== yo) return;
      if (ok !== false) { cerrar(); return; }
      b.textContent = texto;
      hoja.querySelectorAll("button").forEach((x) => { x.disabled = false; });
      b.focus({ preventScroll: true });
    }
    function preguntar(o) {
      hoja.innerHTML = ""; hoja.dataset.paso = "seguro";
      const t = nodo("h3", "vs-titulo", o.seguro.t), no = nodo("button", op.clases.secundario, "Mejor no"), si = nodo("button", "vs-si", o.seguro.si);
      t.id = "vs-titulo"; no.type = si.type = "button"; no.dataset.foco = "vs-no"; si.dataset.foco = "vs-si";
      no.addEventListener("click", () => { if (op.directo) cerrar(); else elegir(); });
      si.addEventListener("click", () => hacer(o, si));
      const ic = nodo("span", "vs-icono grande"); ic.innerHTML = ICONOS[o.id] || ICONOS.cancelar;
      hoja.append(ic, t, nodo("p", "vs-texto", o.seguro.d), si, no);
      no.focus({ preventScroll: true });
    }
    function elegir() {
      hoja.innerHTML = ""; hoja.dataset.paso = "elegir";
      const t = nodo("h3", "vs-titulo", op.titulo); t.id = "vs-titulo";
      hoja.append(t);
      if (op.texto) hoja.append(nodo("p", "vs-texto", op.texto));
      op.opciones.forEach((o) => {
        const b = nodo("button", `vs-op ${o.id}`), ic = nodo("span", "vs-icono"), tx = nodo("span", "vs-op-txt");
        b.type = "button"; b.dataset.foco = `vs-${o.id}`;
        ic.innerHTML = ICONOS[o.id] || ICONOS.seguir;
        tx.append(nodo("b", null, o.t), nodo("small", null, o.d));
        b.append(ic, tx);
        b.addEventListener("click", () => { if (o.seguro) preguntar(o); else hacer(o, b); });
        hoja.append(b);
      });
      if (op.nota) hoja.append(nodo("p", "vs-nota", op.nota));
      const volver = nodo("button", op.clases.enlace, op.volver || "Volver a la partida"); volver.type = "button"; volver.dataset.foco = "vs-volver";
      volver.addEventListener("click", cerrar);
      hoja.append(volver);
      const p = hoja.querySelector(".vs-op"); if (p) p.focus({ preventScroll: true });
    }
    Array.from(op.raiz.children).forEach((x) => { x.inert = true; });
    op.raiz.append(velo); document.body.classList.add("vs-abierta");
    const d = op.directo && op.opciones.find((o) => o.id === op.directo);
    if (d) preguntar(d); else elegir();
  }
  VivoSalir.cerrar = cerrar;
  VivoSalir.PUERTA = PUERTA;
  window.VivoSalir = VivoSalir;
})();
