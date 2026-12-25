// Íris 1.32 (web): desafio final do nível 2, a música MEGAHAIR inteira.
// Mesmas regras do core/DesafioFinal.kt do app Android. As notas saem das batidas
// da própria gravação (sons/lira/megahair.json: [ms desde o começo da música, pista]).

import { ENTRADA_MS, PISTAS } from './lira.js?v=143';

export const TITULO = 'MEGAHAIR';
export const PASSA = 70;
export const PONTOS_PERFEITO = 300;
export const PONTOS_BOM = 100;

/** O combo soma 2% por nota seguida, até dobrar os pontos (50 notas). */
export const multiplicador = (seq) => 1 + Math.min(seq, 50) / 50;
export const pontosNota = (acerto, seq) => Math.round((acerto === 'perfeito' ? PONTOS_PERFEITO : PONTOS_BOM) * multiplicador(seq));
/** Cada toque fora de nota conta como uma nota errada a mais (não dá para passar batendo em tudo). */
export const precisao = (perf, bons, total, foras = 0) => (total + foras > 0 ? ((perf + bons * 0.5) * 100) / (total + foras) : 0);
export const nota = (p) => (p >= 95 ? 'S' : p >= 85 ? 'A' : p >= PASSA ? 'B' : p >= 55 ? 'C' : 'D');
export const passou = (p) => p >= PASSA;

let mapa = null;
let bytes = null;
let buffer = null;

/** Notas com a entrada na frente, em ordem. */
export async function carregarMapa() {
  if (mapa) return mapa;
  const r = await fetch('sons/lira/megahair.json?v=143');
  const j = await r.json();
  mapa = j.notas.map(([ms, p]) => ({ ms: ENTRADA_MS + ms, pista: Math.max(0, Math.min(PISTAS - 1, p)) }))
    .sort((a, b) => a.ms - b.ms || a.pista - b.pista);
  return mapa;
}

/** Baixa o MP3 cedo (sem decodificar), para o "Tocar" responder rápido. */
export function preBaixar() {
  if (bytes) return bytes;
  bytes = fetch('sons/lira/megahair.mp3?v=143').then((r) => { if (!r.ok) throw new Error('som'); return r.arrayBuffer(); });
  bytes.catch(() => { bytes = null; });
  return bytes;
}

/**
 * Cria o AudioContext já no toque (o iPhone só deixa tocar assim) e devolve
 * { pronto: Promise, posicao(), duracao(), parar() }. Sem som, segue o relógio.
 */
export function tocar(comSom) {
  let ctxAudio = null;
  let fonte = null;
  let t0 = 0;
  let inicio = 0;
  let dur = 0;
  let parado = false;
  let usaSom = false;
  // iPhone: o Web Audio fica mudo com a chavinha no silencioso (e o tic-tac do Cronos deixa a sessão
  // de áudio nesse modo). A MEGAHAIR é a música do desafio: pede "playback" enquanto ela toca.
  const sessao = (tipo) => { try { if (navigator.audioSession) navigator.audioSession.type = tipo; } catch (_) { /* nada */ } };
  if (comSom) {
    sessao('playback');
    try {
      ctxAudio = new (window.AudioContext || window.webkitAudioContext)();
      // Toca um silêncio curtinho para destravar o som no iPhone.
      const vazio = ctxAudio.createBuffer(1, 1, 22050);
      const s = ctxAudio.createBufferSource(); s.buffer = vazio; s.connect(ctxAudio.destination); s.start(0);
      if (ctxAudio.state === 'suspended') ctxAudio.resume().catch(() => {});
    } catch (_) { ctxAudio = null; }
  }
  const pronto = (async () => {
    if (ctxAudio) {
      try {
        if (!buffer) {
          const dados = await preBaixar();
          buffer = await new Promise((ok, falha) => ctxAudio.decodeAudioData(dados.slice(0), ok, falha));
        }
        if (parado) return;
        fonte = ctxAudio.createBufferSource();
        fonte.buffer = buffer;
        const ganho = ctxAudio.createGain();
        ganho.gain.value = 0.9;
        fonte.connect(ganho).connect(ctxAudio.destination);
        t0 = ctxAudio.currentTime + 0.08;
        fonte.start(t0 + ENTRADA_MS / 1000);
        dur = ENTRADA_MS + buffer.duration * 1000;
        usaSom = true;
        return;
      } catch (_) { /* segue sem som */ }
    }
    inicio = performance.now();
    dur = 0;
  })();
  const latencia = () => (ctxAudio && (ctxAudio.outputLatency || ctxAudio.baseLatency || 0)) * 1000;
  return {
    pronto,
    usaSom: () => usaSom,
    posicao: () => (usaSom ? (ctxAudio.currentTime - t0) * 1000 - latencia() : performance.now() - inicio),
    duracao: () => dur,
    parar: () => {
      parado = true;
      try { if (fonte) fonte.stop(); } catch (_) { /* já parou */ }
      if (ctxAudio) ctxAudio.close().catch(() => {});
      sessao('auto');
    },
  };
}
