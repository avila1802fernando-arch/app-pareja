// Monopolio · lo que hace el servidor con cada pedido (sin red ni Supabase: por eso se puede probar en Node, ver
// supabase/pruebas/monopolio.mjs). index.ts le pasa quién llama, cómo hablar con la base (rpc) y el azar.
//   { accion: "crear", invitados, compus, ficha, largo, apuesta }  → abre una mesa (o devuelve la que ya hay)
//   { accion: "jugar", id, jugada }                                → sentarse, tirar, comprar… (JUGADAS de motor.js) y cancelar
// Contesta { mesa } o { error }: el error es para mostrarlo tal cual.
// Con cada jugada puede venir "mirando" (quiénes tienen la mesa abierta): a los demás que hagan falta les llega una
// notificación (avisos.js). avisar(armar, mesa) la manda sin demorar la respuesta; si falla, la jugada vale igual.
import { avisosDe, avisosDeInvitar } from "./avisos.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INTENTOS = 6; // si justo jugó otra persona (dos pujas a la vez), se lee la mesa de nuevo y se revisa otra vez

export async function atender({ M, rpc, quien, datos, azar, ahora, avisar = () => {} }) {
  if (datos.accion === "crear") return crear({ M, rpc, quien, datos, avisar });
  if (datos.accion === "jugar") return jugar({ M, rpc, quien, datos, azar, ahora, avisar });
  return { error: "Pedido desconocido" };
}

async function crear({ M, rpc, quien, datos, avisar }) {
  const lista = (Array.isArray(datos.invitados) ? datos.invitados : []).filter((x) => typeof x === "string" && UUID.test(x)).map((x) => x.toLowerCase());
  const invitados = [...new Set(lista)].filter((x) => x !== quien);
  if (!invitados.length) return { error: "Elige con quién jugar" };
  if (invitados.length >= M.MAX) return { error: `En la mesa caben hasta ${M.MAX}` };
  const S = M.abrir({ quien, invitados, compus: Number(datos.compus) || 0, ficha: String(datos.ficha || ""), largo: Number(datos.largo) || 0 });
  if (!S) return { error: `En la mesa caben hasta ${M.MAX}` };
  const r = M.resumen(S);
  const d = await rpc("monopolio_crear", {
    p_quien: quien, p_invitados: invitados, p_partida: S, p_estado: r.estado, p_esperan: r.esperan, p_mazos: null,
    p_apuesta: typeof datos.apuesta === "string" ? datos.apuesta.replace(/[\u0000-\u001f\u007f]/g, " ").trim() : null,
  });
  if (d && !d.ya) avisar((nombres) => avisosDeInvitar({ mesa: d.mesa, quien, nombres }), d.mesa);
  return d ? { mesa: d.mesa, ya: d.ya } : { error: "No puedes invitar a esa persona" };
}

async function jugar({ M, rpc, quien, datos, azar, ahora, avisar }) {
  const jugada = datos.jugada, mirando = Array.isArray(datos.mirando) ? datos.mirando.filter((x) => typeof x === "string").slice(0, 12) : null;
  if (typeof datos.id !== "string" || !UUID.test(datos.id) || !jugada || typeof jugada !== "object" || JSON.stringify(jugada).length > 2000) {
    return { error: "Pedido desconocido" };
  }
  for (let k = 0; k < INTENTOS; k++) {
    const d = await rpc("monopolio_leer", { p_id: datos.id, p_quien: quien });
    if (!d) return { error: "Esta mesa ya no existe" };
    if (d.mesa.estado === "terminada" || d.mesa.estado === "cancelada") return { mesa: d.mesa, error: "La partida ya terminó" };
    const r = M.jugar(M.juntar(d.mesa.partida, d.mazos), quien, jugada, { azar, ahora, creo: d.mesa.creado_por });
    if (!r.ok) return { mesa: d.mesa, error: r.por };
    const { partida, mazos } = M.separar(r.S), x = M.resumen(r.S);
    const mesa = await rpc("monopolio_guardar", {
      p_id: datos.id, p_version: d.mesa.version, p_partida: partida, p_mazos: mazos, p_estado: x.estado, p_esperan: x.esperan,
      p_jugadores: x.jugadores, p_ganador: x.ganador,
    });
    if (mesa) {
      avisar((nombres) => avisosDe({ M, antes: d.mesa, mesa, quien, mirando, nombres }), mesa);
      return { mesa };
    }
  }
  return { error: "Todos jugaron a la vez: intenta de nuevo" };
}
