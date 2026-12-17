// Íris 1.25 (web): nível 2 da árvore, a Lira de Apolo. Partituras, regras e som.
// Mesmas músicas e regras do core/Lira.kt do app Android (gerado a partir dele).

export const PISTAS = 4;
export const PERFEITO_MS = 80;
export const BOM_MS = 160;
export const ENTRADA_MS = 2200;
export const QUEDA_MS = 1600;

const FORMA = [...Array(16).keys(), ...Array(7).keys(), 15];

export const MUSICAS = [
  {"titulo": "Hino do Sol", "bpm": 112, "compassos": ["E5:2 G5:2 C6:2 G5:2", "D5:2 G5:1 A5:1 B5:4", "C6:2 B5:1 A5:1 E5:2 A5:2", "F5:3 E5:1 D5:2 C5:2", "E5:1 E5:1 G5:2 C6:2 E6:2", "D6:2 B5:2 G5:2 B5:2", "A5:2 C6:2 A5:1 G5:1 F5:2", "E5:2 D5:2 C5:4", "A5:1 B5:1 C6:2 E6:2 C6:2", "A5:2 F5:2 A5:2 C6:2", "G5:1 A5:1 G5:2 E5:2 C5:2", "D5:2 G5:2 B5:4", "E6:2 D6:1 C6:1 B5:2 A5:2", "C6:2 A5:2 F5:2 A5:2", "B5:1 C6:1 D6:2 G5:2 B5:2", "C6:6 -:2"], "acordes": ["C3", "G2", "A2", "F2", "C3", "G2", "F2", "C3", "A2", "F2", "C3", "G2", "A2", "F2", "G2", "C3"]},
  {"titulo": "Canção das Musas", "bpm": 96, "compassos": ["A5:4 C6:2 A5:2", "G5:4 E5:2 G5:2", "F5:2 A5:2 D6:3 C6:1", "D6:2 A#5:2 F5:4", "A5:2 G5:1 F5:1 A5:2 C6:2", "E6:4 D6:2 C6:2", "D6:2 C6:2 A#5:2 A5:2", "G5:6 -:2", "A5:2 D6:2 F6:2 E6:2", "D6:2 F5:2 A#5:4", "C6:2 A5:2 F5:2 A5:2", "G5:2 C6:2 E6:4", "F6:2 E6:2 D6:2 A5:2", "A#5:2 D6:2 F6:4", "E6:2 D6:2 C6:2 E5:2", "F5:6 -:2"], "acordes": ["F2", "C3", "D3", "A#2", "F2", "C3", "A#2", "C3", "D3", "A#2", "F2", "C3", "D3", "A#2", "C3", "F2"]},
  {"titulo": "Corrida para Delfos", "bpm": 140, "compassos": ["A5:2 E5:1 A5:1 C6:2 B5:2", "A5:1 G5:1 E5:2 -:2 E5:2", "F5:2 A5:1 C6:1 A5:2 F5:2", "G5:2 B5:1 D6:1 B5:2 G5:2", "A5:2 E6:2 D6:1 C6:1 B5:2", "C6:2 A5:2 E5:4", "D5:1 F5:1 A5:2 D6:2 A5:2", "G#5:2 B5:2 E6:2 -:2", "C6:1 A5:1 F5:2 C6:1 A5:1 F5:2", "E5:1 G5:1 C6:2 E5:1 G5:1 C6:2", "D6:2 B5:2 G5:2 B5:2", "A5:2 C6:2 E6:4", "F6:2 E6:2 C6:2 A5:2", "D6:2 B5:2 G5:2 D5:2", "E5:1 G#5:1 B5:2 E6:2 D6:2", "C6:2 B5:2 A5:4"], "acordes": ["A2", "A2", "F2", "G2", "A2", "A2", "D3", "E2", "F2", "C3", "G2", "A2", "F2", "G2", "E2", "A2"]},
  {"titulo": "Carruagem do Sol", "bpm": 150, "compassos": ["E5:1 G5:1 B5:2 E6:2 B5:2", "C6:1 B5:1 G5:2 E5:2 G5:2", "F#5:1 A5:1 D6:2 F#6:2 D6:2", "D#6:2 B5:2 F#5:4", "G5:1 A5:1 B5:1 E6:1 D6:2 B5:2", "C6:2 E6:2 G6:2 E6:2", "A5:1 C6:1 E6:2 C6:1 A5:1 E5:2", "F#5:2 A5:2 D#6:4", "G6:2 E6:2 C6:2 G5:2", "F#6:2 D6:2 A5:2 F#5:2", "E6:1 D6:1 B5:2 G5:1 F#5:1 E5:2", "G5:2 B5:2 E6:4", "C6:1 B5:1 A5:2 E6:2 C6:2", "D6:1 C6:1 A5:2 F#5:2 A5:2", "B5:2 D#6:2 F#6:2 D#6:2", "E6:6 -:2"], "acordes": ["E2", "C3", "D3", "B2", "E2", "C3", "A2", "B2", "C3", "D3", "E2", "E2", "A2", "D3", "B2", "E2"]},
];

export const RITMOS_LIRA = [
  { minutos: 15, titulo: '15 minutos por dia', vantagem: 'Termina em uns 14 dias. Cada nota vale mais e a estamina enche em 18 horas.' },
  { minutos: 30, titulo: '30 minutos por dia', vantagem: 'Termina em uns 10 dias. Aparecem mais notas douradas.' },
  { minutos: 60, titulo: '1 hora por dia', vantagem: 'Termina em uns 7 dias. O combo vai até 2,5x.' },
];

const NOMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(nome) {
  let semi = NOMES[nome[0]];
  let i = 1;
  if (nome[i] === '#') { semi++; i++; }
  if (nome[i] === 'b') { semi--; i++; }
  return 12 * (Number(nome.slice(i)) + 1) + semi;
}
export const hertz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const lerCompasso = (t) => t.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [n === '-' ? null : midi(n), Number(d)]; });
export const colcheiaMs = (m) => 60000 / m.bpm / 2;

/** Notas com tempo e pista, baixo e duração total (igual ao app). */
export function montar(m) {
  const colcheia = colcheiaMs(m);
  const alturas = [...new Set(m.compassos.flatMap((c) => lerCompasso(c).map((x) => x[0]).filter((x) => x != null)))].sort((a, b) => a - b);
  const pista = (a) => Math.min(PISTAS - 1, Math.floor((alturas.indexOf(a) * PISTAS) / alturas.length));
  const notas = [];
  const baixo = [];
  let passo = 0;
  for (const c of FORMA) {
    let dentro = 0;
    for (const [alt, dur] of lerCompasso(m.compassos[c])) {
      if (alt != null) notas.push({ ms: ENTRADA_MS + Math.trunc((passo + dentro) * colcheia), pista: pista(alt), midi: alt, dur: Math.trunc(dur * colcheia) });
      dentro += dur;
    }
    const raiz = midi(m.acordes[c]);
    [0, 12, 7, 12, 0, 12, 7, 12].forEach((s, k) => baixo.push({ ms: ENTRADA_MS + Math.trunc((passo + k) * colcheia), midi: raiz + s, dur: Math.trunc(colcheia) }));
    passo += 8;
  }
  return { musica: m, notas, baixo, duracaoMs: ENTRADA_MS + Math.trunc(passo * colcheia) + 1200, compassos: FORMA.length };
}

export function julgar(dif) {
  const d = Math.abs(dif);
  return d <= PERFEITO_MS ? 'perfeito' : d <= BOM_MS ? 'bom' : null;
}
export const comboLira = (seq, max) => Math.min(max, 1 + Math.floor(seq / 16) * 0.25);
export function valorNota(base, afinacao, combo, acerto, dourada) {
  const v = Math.max(1, Math.round(base * afinacao * combo * (acerto === 'perfeito' ? 1 : 0.6)));
  return dourada ? v * 10 : v;
}

// ---------------------------------------------------------------- Som 8-bit

const TAXA = 22050;

/** Gera a música inteira (melodia quadrada, baixo triangular e bateria de ruído). */
export function gerarAudio(f) {
  const total = Math.trunc((f.duracaoMs * TAXA) / 1000);
  const mix = new Float32Array(total);
  const nota = (n, vol, quadrada) => {
    const ini = Math.trunc((n.ms * TAXA) / 1000);
    const dur = Math.trunc(((n.dur * TAXA) / 1000) * 0.9);
    const passo = hertz(n.midi) / TAXA;
    const ataque = Math.trunc((TAXA * 4) / 1000);
    let fase = 0;
    for (let k = 0; k < dur; k++) {
      const i = ini + k;
      if (i >= total) break;
      fase += passo;
      const p = fase % 1;
      const v = quadrada ? (p < 0.25 ? 1 : -0.6) : Math.round((1 - 4 * Math.abs(p - 0.5)) * 7.5) / 7.5;
      const env = k < ataque ? k / ataque : k > dur * 0.8 ? (dur - k) / (dur * 0.2) : 1 - (0.25 * k) / dur;
      mix[i] += v * vol * env;
    }
  };
  f.notas.forEach((n) => nota(n, 0.2, true));
  f.baixo.forEach((n) => nota(n, 0.17, false));
  const colcheia = colcheiaMs(f.musica);
  let semente = 22222;
  const ruido = () => { semente = (Math.imul(semente, 1103515245) + 12345) | 0; return ((semente >>> 16) & 0x7fff) / 16384 - 1; };
  for (let c = 0; c < f.compassos; c++) {
    for (let tempo = 0; tempo < 4; tempo++) {
      const ini = Math.trunc(((ENTRADA_MS + Math.trunc((c * 8 + tempo * 2) * colcheia)) * TAXA) / 1000);
      if (tempo % 2 === 0) {
        const dur = Math.trunc((TAXA * 70) / 1000);
        let fase = 0;
        for (let k = 0; k < dur && ini + k < total; k++) {
          fase += (130 - (80 * k) / dur) / TAXA;
          mix[ini + k] += (fase % 1 < 0.5 ? 1 : -1) * 0.16 * (1 - k / dur);
        }
      } else {
        const dur = Math.trunc((TAXA * 45) / 1000);
        for (let k = 0; k < dur && ini + k < total; k++) mix[ini + k] += ruido() * 0.09 * (1 - k / dur);
      }
      const ini2 = Math.trunc(((ENTRADA_MS + Math.trunc((c * 8 + tempo * 2 + 1) * colcheia)) * TAXA) / 1000);
      const dur2 = Math.trunc((TAXA * 18) / 1000);
      for (let k = 0; k < dur2 && ini2 + k < total; k++) mix[ini2 + k] += ruido() * 0.04 * (1 - k / dur2);
    }
  }
  for (let i = 0; i < total; i++) mix[i] = Math.max(-1, Math.min(1, mix[i])) * 0.92;
  return mix;
}

/**
 * Toca a música. Devolve um relógio (ms desde o começo) e uma função para parar.
 * Sem som: o relógio segue pelo tempo do aparelho e nada toca.
 */
export function tocar(f, comSom) {
  const inicio = performance.now();
  if (!comSom) return { posicao: () => performance.now() - inicio, parar: () => {} };
  try {
    const ctxAudio = new (window.AudioContext || window.webkitAudioContext)();
    if (ctxAudio.state === 'suspended') ctxAudio.resume().catch(() => {});
    const dados = gerarAudio(f);
    const buf = ctxAudio.createBuffer(1, dados.length, TAXA);
    buf.getChannelData(0).set(dados);
    const fonte = ctxAudio.createBufferSource();
    fonte.buffer = buf;
    const ganho = ctxAudio.createGain();
    ganho.gain.value = 0.5;
    fonte.connect(ganho).connect(ctxAudio.destination);
    const t0 = ctxAudio.currentTime + 0.05;
    fonte.start(t0);
    return {
      posicao: () => (ctxAudio.currentTime - t0) * 1000,
      parar: () => { try { fonte.stop(); } catch (_) { /* já parou */ } ctxAudio.close().catch(() => {}); },
    };
  } catch (_) {
    return { posicao: () => performance.now() - inicio, parar: () => {} };
  }
}
