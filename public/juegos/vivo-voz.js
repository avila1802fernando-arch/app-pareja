// Juegos en vivo · hablar mientras se juega (el mismo archivo en las dos apps)
// La voz va directa de teléfono a teléfono (WebRTC), entre todos los que entraron; no pasa por ningún servidor ni se
// graba. Para encontrarse usan el canal de la mesa. Hay redes que no dejan la conexión directa (datos móviles de
// algunas compañías): a los 9 segundos sin lograrlo, para esa persona la voz viaja en pedacitos por el canal de la mesa
// (comprimida a 4 bits, 16 kHz, solo mientras se habla). Se oye un poco después, pero se oye.
//   const voz = VivoVoz({ yo, mandar(m), permitido(id), alCambiar() })
//   voz.entrar() / voz.salir() / voz.alternar() (prender o apagar mi micrófono) / voz.recibe(m) / voz.apagar()
//   voz.estado: "fuera", "entrando" o "dentro"; voz.mic; voz.problema: "" | "permiso" | "sin"; voz.quienes() y voz.de(id)
// Lo que se manda por el canal: { de, k, t } con t: "estado" (cada 4 s), "chao", "senal" y "audio".
(() => {
  "use strict";
  const SERVIDORES = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }, { urls: "stun:stun.cloudflare.com:3478" }]; // (solo dicen cuál es mi dirección; gratis)
  const LATIDO = 4000, SE_FUE = 13000, PACIENCIA = 9000, HZ = 16000, TROZO = 3200; // (200 ms por pedacito)

  // ---------- la voz en chiquito: IMA ADPCM, 4 bits por muestra ----------
  const PASOS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
  const SALTOS = [-1, -1, -1, -1, 2, 4, 6, 8];
  const entre = (v, a, b) => (v < a ? a : v > b ? b : v);
  function avanzar(e, n) { // lo que hacen igual quien comprime y quien descomprime
    const p = PASOS[e.i]; let d = p >> 3;
    if (n & 4) d += p; if (n & 2) d += p >> 1; if (n & 1) d += p >> 2;
    e.v = entre(e.v + (n & 8 ? -d : d), -32768, 32767); e.i = entre(e.i + SALTOS[n & 7], 0, 88);
  }
  // e: { v, i } de quien habla; los primeros 3 bytes llevan cómo partía, así un pedacito perdido no daña los demás
  function comprimir(m, e) {
    const o = new Uint8Array(3 + Math.ceil(m.length / 2)), v0 = e.v & 0xffff;
    o[0] = v0 & 255; o[1] = v0 >> 8; o[2] = e.i;
    for (let k = 0; k < m.length; k++) {
      let p = PASOS[e.i], d = entre(Math.round(m[k] * 32767), -32768, 32767) - e.v, n = 0;
      if (d < 0) { n = 8; d = -d; }
      if (d >= p) { n |= 4; d -= p; } p >>= 1; if (d >= p) { n |= 2; d -= p; } p >>= 1; if (d >= p) n |= 1;
      avanzar(e, n); o[3 + (k >> 1)] |= k & 1 ? n << 4 : n;
    }
    return o;
  }
  function descomprimir(o) {
    const e = { v: ((o[0] | (o[1] << 8)) << 16) >> 16, i: entre(o[2], 0, 88) }, m = new Float32Array((o.length - 3) * 2);
    for (let k = 0; k < m.length; k++) { avanzar(e, (o[3 + (k >> 1)] >> (k & 1 ? 4 : 0)) & 15); m[k] = e.v / 32768; }
    return m;
  }
  const aTexto = (o) => { let s = ""; for (let k = 0; k < o.length; k++) s += String.fromCharCode(o[k]); return btoa(s); };
  const aBytes = (t) => { const s = atob(t), o = new Uint8Array(s.length); for (let k = 0; k < o.length; k++) o[k] = s.charCodeAt(k); return o; };

  function VivoVoz(op) {
    const gente = new Map();   // id → { k, mic, sin, visto, pc, via, audio, habla, … }
    let estado = "fuera", mic = false, problema = "", k = "", pista = null, flujo = null, AC = null, nodos = null, relojes = [], candado = null, habloHasta = 0, dibujado = "";
    const mandar = (m) => op.mandar(Object.assign({ de: op.yo, k }, m));
    const ahora = () => Date.now();
    function avisar() {
      const d = JSON.stringify([estado, mic, problema, hablo(), quienes()]);
      if (d !== dibujado) { dibujado = d; op.alCambiar(); }
    }
    const hablo = () => estado === "dentro" && mic && ahora() < habloHasta;
    const quienes = () => Array.from(gente.entries()).map(([id, p]) => ({ id, mic: p.mic, habla: p.mic && ahora() < p.habla, lejos: p.via === "nube", oye: p.via === "directo" || p.via === "nube" }));
    const latir = () => { if (estado === "dentro") mandar({ t: "estado", mic, sin: Array.from(gente.entries()).filter(([, p]) => p.via === "nube").map(([id]) => id) }); };

    // ---------- mi micrófono ----------
    async function pedirMicro() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { problema = "sin"; return false; }
      try {
        if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; // iPhone: que se oiga por el parlante
        flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) { problema = e && (e.name === "NotFoundError" || e.name === "NotReadableError") ? "sin" : "permiso"; return false; }
      pista = flujo.getAudioTracks()[0] || null; problema = pista ? "" : "sin";
      if (pista) pista.onended = () => { mic = false; soltarMicro(); latir(); avisar(); }; // se lo llevó una llamada, o le quitaron el permiso
      return !!pista;
    }
    function soltarMicro() {
      if (nodos) { try { nodos.fuente.disconnect(); nodos.oido.disconnect(); nodos.proc.disconnect(); nodos.proc.onaudioprocess = null; } catch (e) {} nodos = null; }
      if (flujo) flujo.getTracks().forEach((t) => { t.onended = null; t.stop(); });
      flujo = pista = null;
      gente.forEach((p) => { if (p.emisor) p.emisor.replaceTrack(null).catch(() => {}); });
    }
    // Escucha mi propio micrófono: si estoy hablando (el aro) y, si alguien lo necesita, los pedacitos para el canal
    function oirme() {
      if (!pista || !AC || nodos) return;
      const fuente = AC.createMediaStreamSource(flujo), oido = AC.createAnalyser(), proc = AC.createScriptProcessor(2048, 1, 1), paso = AC.sampleRate / HZ;
      let ruido = 0.006, resto = [], pos = 0, n = 0; const e = { v: 0, i: 0 };
      oido.fftSize = 512; fuente.connect(oido); fuente.connect(proc); proc.connect(AC.destination);
      proc.onaudioprocess = (x) => {
        const m = x.inputBuffer.getChannelData(0); let s = 0;
        for (let q = 0; q < m.length; q += 4) s += m[q] * m[q];
        const f = Math.sqrt(s / (m.length / 4));
        ruido = f < ruido ? ruido * 0.9 + f * 0.1 : Math.min(0.03, ruido * 1.002 + 0.000002); // el ruido de la pieza
        if (mic && f > Math.max(0.01, ruido * 2.6)) habloHasta = ahora() + 450;
        if (!hablo() || !Array.from(gente.values()).some((p) => p.pide)) { resto = []; pos = 0; return; }
        for (; pos < m.length; pos += paso) { const a = Math.floor(pos), b = Math.min(m.length, Math.max(a + 1, Math.floor(pos + paso))); let v = 0; for (let q = a; q < b; q++) v += m[q]; resto.push(v / (b - a)); }
        pos -= m.length;
        while (resto.length >= TROZO) mandar({ t: "audio", n: n++, d: aTexto(comprimir(resto.splice(0, TROZO), e)) });
      };
      nodos = { fuente, oido, proc };
    }

    // ---------- cada conexión directa ----------
    // Ofrece quien tiene el id menor; al llegar una oferta, del otro lado siempre se parte de cero
    const ofrezco = (id) => op.yo < id;
    function cerrarPc(p) {
      clearTimeout(p.reloj); clearTimeout(p.reloj2); clearTimeout(p.reloj3);
      const pc = p.pc; p.pc = p.emisor = null; p.ices = []; p.porPoner = [];
      if (pc) { pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = pc.oniceconnectionstatechange = null; try { pc.close(); } catch (e) {} }
      if (p.audio) { p.audio.srcObject = null; p.audio.remove(); p.audio = null; }
    }
    function porNube(id, p) { if (p.via === "nube") return; p.via = "nube"; latir(); avisar(); }
    function armarPc(id, p) {
      cerrarPc(p);
      if (!window.RTCPeerConnection) { porNube(id, p); return null; }
      const pc = (p.pc = new RTCPeerConnection({ iceServers: SERVIDORES }));
      pc.onicecandidate = (e) => { if (!e.candidate || p.pc !== pc) return; p.ices.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); if (!p.reloj2) p.reloj2 = setTimeout(() => soltarIces(id, p), 250); };
      pc.ontrack = (e) => {
        if (p.pc !== pc) return;
        const a = p.audio || (p.audio = document.createElement("audio"));
        a.autoplay = true; a.setAttribute("playsinline", ""); a.hidden = true; a.srcObject = (e.streams && e.streams[0]) || new MediaStream([e.track]);
        document.body.append(a); p.receptor = e.receiver;
        const s = a.play(); if (s && s.catch) s.catch(() => { document.addEventListener("pointerdown", () => a.play().catch(() => {}), { once: true }); });
      };
      const cambio = () => {
        if (p.pc !== pc) return;
        const c = pc.connectionState || pc.iceConnectionState;
        if (c === "connected" || c === "completed") { clearTimeout(p.reloj); clearTimeout(p.reloj3); p.veces = 0; if (p.via !== "directo") { p.via = "directo"; latir(); avisar(); } }
        else if (c === "failed") otraVez(id, p);
        else if (c === "disconnected") { clearTimeout(p.reloj3); p.reloj3 = setTimeout(() => { if (p.pc === pc && (pc.connectionState || pc.iceConnectionState) === "disconnected") otraVez(id, p); }, 4000); } // (cambió de wifi a datos)
      };
      if ("onconnectionstatechange" in pc) pc.onconnectionstatechange = cambio; else pc.oniceconnectionstatechange = cambio;
      p.reloj = setTimeout(() => { if (p.pc === pc && p.via !== "directo") porNube(id, p); }, PACIENCIA);
      return pc;
    }
    function otraVez(id, p) { porNube(id, p); p.veces = (p.veces || 0) + 1; if (ofrezco(id) && p.veces < 4) setTimeout(() => { if (gente.get(id) === p && estado === "dentro" && p.via === "nube") ofrecer(id, p); }, 1500 * p.veces); }
    function soltarIces(id, p) { clearTimeout(p.reloj2); p.reloj2 = 0; if (p.dicho && p.ices.length) mandar({ t: "senal", para: id, kk: p.k, ice: p.ices.splice(0) }); }
    async function ofrecer(id, p) {
      const pc = armarPc(id, p); if (!pc) return;
      try {
        const t = pc.addTransceiver("audio", { direction: "sendrecv" }); p.emisor = t.sender;
        if (pista) await p.emisor.replaceTrack(pista);
        await pc.setLocalDescription(await pc.createOffer());
        if (p.pc !== pc) return;
        p.dicho = true; mandar({ t: "senal", para: id, kk: p.k, sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); soltarIces(id, p);
      } catch (e) { if (p.pc === pc) porNube(id, p); }
    }
    async function senal(id, p, m) {
      try {
        if (m.sdp && m.sdp.type === "offer") {
          const pc = armarPc(id, p); if (!pc) return;
          p.dicho = false;
          await pc.setRemoteDescription(m.sdp); if (p.pc !== pc) return;
          const t = pc.getTransceivers()[0]; t.direction = "sendrecv"; p.emisor = t.sender;
          if (pista) await p.emisor.replaceTrack(pista);
          await pc.setLocalDescription(await pc.createAnswer()); if (p.pc !== pc) return;
          p.dicho = true; mandar({ t: "senal", para: id, kk: p.k, sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); soltarIces(id, p);
        } else if (m.sdp && p.pc) await p.pc.setRemoteDescription(m.sdp);
        if (!p.pc) return;
        if (Array.isArray(m.ice)) p.porPoner = (p.porPoner || []).concat(m.ice.slice(0, 40));
        if (p.pc.remoteDescription && p.porPoner.length) for (const c of p.porPoner.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      } catch (e) { if (gente.get(id) === p) porNube(id, p); }
    }

    // ---------- lo que llega por el canal ----------
    function sonar(p, m) {
      if (!AC || p.via === "directo" || typeof m.d !== "string" || m.d.length > 6000) return;
      const x = descomprimir(aBytes(m.d)), b = AC.createBuffer(1, x.length, HZ), s = AC.createBufferSource(), t = AC.currentTime;
      b.getChannelData(0).set(x); s.buffer = b; s.connect(AC.destination);
      if (!p.sigue || p.sigue < t + 0.02) p.sigue = t + 0.22; // un colchón, por si el siguiente se demora
      if (p.sigue > t + 1.6) return;                          // se juntó demasiado: mejor saltarse uno que quedar atrás
      s.start(p.sigue); p.sigue += b.duration; p.habla = ahora() + (p.sigue - t) * 1000;
    }
    function recibe(m) {
      if (!m || !m.de || m.de === op.yo || !op.permitido(m.de)) return;
      const id = m.de; let p = gente.get(id);
      if (m.t === "chao") { if (p) { cerrarPc(p); gente.delete(id); avisar(); } return; }
      if (m.t === "estado") {
        const nueva = !p || p.k !== m.k;
        if (nueva) { if (p) cerrarPc(p); p = { k: m.k, via: "", ices: [], porPoner: [], habla: 0 }; gente.set(id, p); }
        p.visto = ahora(); p.mic = !!m.mic; p.pide = Array.isArray(m.sin) && m.sin.indexOf(op.yo) >= 0;
        if (estado === "dentro" && (nueva || !p.saludado)) { p.saludado = true; latir(); if (ofrezco(id)) ofrecer(id, p); else if (!p.pc) p.reloj = setTimeout(() => { if (gente.get(id) === p && !p.pc) porNube(id, p); }, PACIENCIA); }
        avisar(); return;
      }
      if (estado !== "dentro" || !p || p.k !== m.k) return;
      if (m.t === "senal" && m.para === op.yo && m.kk === k) { p.cola = (p.cola || Promise.resolve()).then(() => senal(id, p, m)); } // (en orden: una espera a la otra)
      else if (m.t === "audio") { try { sonar(p, m); } catch (e) {} }
    }
    function repasar() { // quién se fue sin despedirse y quién está hablando
      gente.forEach((p, id) => {
        if (ahora() - p.visto > SE_FUE) { cerrarPc(p); gente.delete(id); return; }
        if (p.via === "directo" && p.receptor) nivel(p);
      });
      avisar();
    }
    // Si está sonando lo que llega por la conexión directa: la energía desde la última vez (el volumen de un instante
    // se salta las palabras cortas)
    async function nivel(p) {
      if (p.midiendo) return;
      p.midiendo = true;
      try {
        (await p.receptor.getStats()).forEach((s) => {
          if (s.type !== "inbound-rtp" || s.totalAudioEnergy == null) return;
          const e = s.totalAudioEnergy - (p.energia || 0), t = s.totalSamplesDuration - (p.duracion || 0);
          p.energia = s.totalAudioEnergy; p.duracion = s.totalSamplesDuration;
          if (t > 0 && Math.sqrt(Math.max(0, e) / t) > 0.01) p.habla = ahora() + 450;
        });
      } catch (e) { /* ya se cerró */ }
      p.midiendo = false;
    }

    // ---------- entrar y salir ----------
    async function despierta() { try { if (navigator.wakeLock && !document.hidden && estado === "dentro") candado = await navigator.wakeLock.request("screen"); } catch (e) {} } // que la pantalla no se apague hablando
    const alVolver = () => { if (!document.hidden) { despierta(); if (AC && AC.state !== "running") AC.resume().catch(() => {}); latir(); } };
    const alIrse = () => { if (estado === "dentro") mandar({ t: "chao" }); };
    async function entrar() {
      if (estado !== "fuera") return;
      estado = "entrando"; problema = ""; k = Math.random().toString(36).slice(2, 10); avisar();
      const mia = k;
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); AC.resume().catch(() => {}); } catch (e) { AC = null; } // (dentro del toque: si no, el iPhone no lo deja sonar)
      const hay = await pedirMicro();
      if (estado !== "entrando" || k !== mia) { soltarMicro(); return; }
      estado = "dentro"; mic = hay;
      if (hay) oirme();
      gente.forEach((p) => { p.saludado = false; }); // (a quienes ya se sabía que estaban: la conexión parte ahora)
      latir();
      relojes = [setInterval(latir, LATIDO), setInterval(repasar, 180)];
      document.addEventListener("visibilitychange", alVolver); window.addEventListener("pagehide", alIrse);
      despierta(); avisar();
    }
    function salir() {
      if (estado === "fuera") return;
      if (estado === "dentro") mandar({ t: "chao" });
      estado = "fuera"; mic = false; k = "";
      relojes.forEach(clearInterval); relojes = [];
      document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("pagehide", alIrse);
      gente.forEach((p) => { cerrarPc(p); p.via = ""; p.saludado = false; p.pide = false; });
      soltarMicro();
      if (AC) { try { AC.close(); } catch (e) {} AC = null; }
      if (candado) { candado.release().catch(() => {}); candado = null; }
      if (navigator.audioSession) { try { navigator.audioSession.type = "auto"; } catch (e) {} }
      avisar();
    }
    async function alternar() {
      if (estado !== "dentro") return;
      if (!pista) { // no había permiso: se pide de nuevo
        const mia = k, hay = await pedirMicro();
        if (estado !== "dentro" || k !== mia) { soltarMicro(); return; }
        mic = hay; if (hay) { oirme(); gente.forEach((p) => { if (p.emisor) p.emisor.replaceTrack(pista).catch(() => {}); }); }
      } else { mic = !mic; pista.enabled = mic; if (mic && AC && AC.state !== "running") AC.resume().catch(() => {}); }
      latir(); avisar();
    }
    // Desde afuera también se sabe quién está hablando (para invitar a entrar); sin latidos, se borran
    const afuera = setInterval(() => { if (estado === "fuera" && gente.size) repasar(); }, 2000);
    return {
      get estado() { return estado; }, get mic() { return mic; }, get problema() { return problema; }, get hablo() { return hablo(); },
      quienes, de: (id) => quienes().find((x) => x.id === id) || null,
      entrar, salir, alternar, recibe,
      apagar() { salir(); clearInterval(afuera); gente.forEach(cerrarPc); gente.clear(); },
    };
  }
  VivoVoz.comprimir = comprimir; VivoVoz.descomprimir = descomprimir; // (para probarlas)
  window.VivoVoz = VivoVoz;
})();
