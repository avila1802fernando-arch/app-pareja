// Monopolio · a quién le llega una notificación después de cada jugada, y qué dice (sin red: index.ts la manda).
// Solo a quien no tiene la mesa abierta: quien juega dice quiénes la están mirando (mirando), porque eso lo sabe el
// tiempo real y no la base. Una app vieja no lo dice: entonces no se avisa a nadie, para no sonar de más.
const $ = (n) => `$${n}`;

// Por qué se espera a alguien ahora: si cambia, es otro aviso aunque ya se le esperaba por lo anterior
const motivo = (P) => (P.fase === "subasta" ? `s${P.sub.c}${P.sub.que || ""}` : P.fase === "deuda" ? "d" : `t${P.turno}-${P.ronda}`);

// antes y mesa: la fila de `monopolios` antes y después de la jugada. Devuelve [{ para, title, body }]
export function avisosDe({ M, antes, mesa, quien, mirando, nombres }) {
  if (!Array.isArray(mirando)) return [];
  const P = mesa.partida, lista = [], fuera = (id) => id !== quien && mirando.indexOf(id) < 0;
  const nombre = (id) => (nombres && nombres[id]) || "Alguien";
  if (mesa.estado === "terminada") {
    const g = P.js[P.ganador];
    return mesa.jugadores.filter(fuera).map((para) => ({ para, title: "🏁 Terminó el Monopolio", body: g.id === para ? "¡Ganaste! 🏆" : `Ganó ${g.bot ? g.nombre : nombre(g.id)}` }));
  }
  if (mesa.estado !== "jugando") return [];
  // (al empezar la mesa de los dos, el aviso ya lo manda la base: monopolios_aviso)
  const yaAvisa = antes.estado === "espera" && !!mesa.pareja_id;
  const nuevo = antes.estado === "espera" || motivo(antes.partida) !== motivo(P);
  if (!yaAvisa) mesa.esperan.filter((id) => fuera(id) && (nuevo || antes.esperan.indexOf(id) < 0)).forEach((para) => {
    const j = P.js.find((x) => x.id === para);
    if (P.fase === "subasta") {
      const que = P.sub.que ? (P.sub.que === "hotel" ? "Un hotel del banco" : "Una casa del banco") : M.TABLERO[P.sub.c].n;
      lista.push({ para, title: "🔨 Subasta en el Monopolio", body: P.sub.j < 0 ? `${que}: todavía nadie ofrece` : `${que}: van ${$(P.sub.m)}. ¿Ofreces más?` });
    } else if (P.fase === "deuda") lista.push({ para, title: `💸 Tienes que pagar ${$(P.cola[0].m)}`, body: "Junta la plata o propón un trato para seguir en el Monopolio." });
    else lista.push({ para, title: "🎲 ¡Te toca en el Monopolio!", body: `Tienes ${$(j.plata)} y la mesa te espera` });
  });
  // Un trato recién ofrecido (si además le toca, un solo aviso)
  const habia = (antes.partida.tratos || []).map((t) => t.id);
  (P.tratos || []).filter((t) => habia.indexOf(t.id) < 0).forEach((t) => {
    const para = P.js[t.para].id, de = P.js[t.de];
    if (P.js[t.para].bot || !fuera(para) || lista.some((x) => x.para === para)) return;
    lista.push({ para, title: `🤝 ${de.bot ? de.nombre : nombre(de.id)} te ofrece un trato`, body: "Entra al Monopolio a verlo" });
  });
  return lista;
}

// Una mesa nueva: a quienes invitaron. (La de los dos solos la avisa la base.)
export function avisosDeInvitar({ mesa, quien, nombres }) {
  if (!mesa.familia) return [];
  return mesa.jugadores.filter((id) => id !== quien).map((para) => ({
    para, title: `🎩 ${(nombres && nombres[quien]) || "Alguien"} te invita a un Monopolio`, body: mesa.apuesta ? `Se juegan: «${mesa.apuesta}»` : "Elige tu ficha y a jugar",
  }));
}
