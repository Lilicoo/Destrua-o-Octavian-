// Íris 1.11: efeitos sonoros, vibração, céu estrelado, links clicáveis, rascunhos e
// pequenos gestos (toque duplo, compartilhar). Mesmos sons do app Android.

import { h } from './ui.js?v=136';

// ---------------------------------------------------------------- Preferências

const PREF_SOM = 'iris.sons';
const PREF_VIBRA = 'iris.vibracao';
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v == null ? padrao : v === '1'; } catch (_) { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (_) { /* modo privado */ } };

export const Preferencias = {
  get som() { return ler(PREF_SOM, true); },
  set som(v) { gravar(PREF_SOM, v); },
  get vibracao() { return ler(PREF_VIBRA, true); },
  set vibracao(v) { gravar(PREF_VIBRA, v); },
};

// ---------------------------------------------------------------- Sons

const VOLUMES = {
  envio: 0.55, chegada: 0.6, dado: 0.7, critico: 0.8, falha: 0.7, pop: 0.5,
  postar: 0.6, clique: 0.35, gravar: 0.6, coracao: 0.6, erro: 0.55, trovao: 1,
};

let contexto = null;
const buffers = new Map();
const carregando = new Map();

function criarContexto() {
  if (contexto) return contexto;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  try { contexto = new C(); } catch (_) { contexto = null; }
  return contexto;
}

function carregar(nome) {
  if (buffers.has(nome) || carregando.has(nome)) return carregando.get(nome);
  const ctx = criarContexto();
  if (!ctx) return null;
  const p = fetch(`sons/${nome}.wav`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('som'))))
    .then((b) => new Promise((ok, falhou) => ctx.decodeAudioData(b, ok, falhou)))
    .then((buf) => { buffers.set(nome, buf); return buf; })
    .catch(() => null)
    .finally(() => carregando.delete(nome));
  carregando.set(nome, p);
  return p;
}

// O iPhone só libera o som depois de um toque na tela.
function destravar() {
  const ctx = criarContexto();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  try {
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch (_) { /* nada */ }
  Object.keys(VOLUMES).forEach(carregar);
}
['touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, destravar, { passive: true }));

/** Toca um efeito (envio, chegada, dado, critico, falha, pop, postar, clique, gravar, coracao, erro). */
export function tocar(nome) {
  if (!Preferencias.som || document.hidden) return;
  const ctx = criarContexto();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const tocarBuffer = (buf) => {
    if (!buf) return;
    try {
      const fonte = ctx.createBufferSource();
      const ganho = ctx.createGain();
      ganho.gain.value = VOLUMES[nome] ?? 0.6;
      fonte.buffer = buf;
      fonte.connect(ganho).connect(ctx.destination);
      fonte.start(0);
    } catch (_) { /* aparelho sem som */ }
  };
  const buf = buffers.get(nome);
  if (buf) tocarBuffer(buf);
  else { const p = carregar(nome); if (p) p.then(tocarBuffer); }
}

/** Vibra o aparelho (Android). O iPhone não deixa sites vibrarem. */
export function tremer(forte = false) {
  if (!Preferencias.vibracao || !navigator.vibrate) return;
  try { navigator.vibrate(forte ? [30, 40, 60] : 12); } catch (_) { /* nada */ }
}

// ---------------------------------------------------------------- Céu estrelado

/** Fundo de estrelas piscando atrás de todas as telas. */
export function ceuEstrelado() {
  if (document.querySelector('.ceu-estrelas')) return;
  const tela = h('canvas', { class: 'ceu-estrelas', 'aria-hidden': 'true' });
  document.body.prepend(tela);
  const c = tela.getContext && tela.getContext('2d');
  if (!c) return;
  const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let estrelas = [];
  let largura = 0; let altura = 0;
  const semente = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  function medir() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    largura = window.innerWidth; altura = window.innerHeight;
    tela.width = Math.round(largura * dpr); tela.height = Math.round(altura * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    estrelas = Array.from({ length: 90 }, (_, i) => ({
      x: semente(i + 1) * largura, y: semente(i + 101) * altura,
      r: 0.5 + semente(i + 201) * 1.4, fase: semente(i + 301) * Math.PI * 2,
      vel: 0.6 + semente(i + 401) * 1.6, ouro: semente(i + 501) > 0.82,
    }));
  }
  let ultimo = 0;
  function desenhar(t) {
    if (!document.hidden && t - ultimo > 60) {
      ultimo = t;
      c.clearRect(0, 0, largura, altura);
      const s = t / 1000;
      for (const e of estrelas) {
        const brilho = quieto ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s * e.vel + e.fase));
        c.globalAlpha = brilho;
        c.fillStyle = e.ouro ? '#F2D27A' : '#DDE6FF';
        c.beginPath(); c.arc(e.x, e.y, e.r, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
    if (!quieto) requestAnimationFrame(desenhar);
  }
  medir();
  window.addEventListener('resize', medir);
  requestAnimationFrame(desenhar);
}

// ---------------------------------------------------------------- Texto com links e marcações

const LINK = /\bhttps?:\/\/[^\s<>"']+/gi;

/** Texto com links que abrem com um toque e marcações @Nome em dourado. */
export function textoRico(texto, trechosMarcacao = []) {
  const frag = document.createDocumentFragment();
  const partes = [];
  for (const [a, b] of trechosMarcacao) partes.push({ a, b, tipo: 'marca' });
  let m;
  LINK.lastIndex = 0;
  while ((m = LINK.exec(texto))) {
    let fim = m.index + m[0].length;
    while (fim > m.index && /[.,;:!?)\]]/.test(texto[fim - 1])) fim -= 1;
    const a = m.index;
    if (!partes.some((p) => a < p.b && fim > p.a)) partes.push({ a, b: fim, tipo: 'link' });
  }
  partes.sort((x, y) => x.a - y.a);
  let i = 0;
  for (const p of partes) {
    if (p.a < i) continue;
    frag.append(texto.slice(i, p.a));
    const pedaco = texto.slice(p.a, p.b);
    if (p.tipo === 'link') {
      frag.append(h('a', {
        class: 'link', href: pedaco, target: '_blank', rel: 'noopener noreferrer nofollow', texto: pedaco,
        onclick: (e) => e.stopPropagation(),
      }));
    } else frag.append(h('span', { class: 'marcacao', texto: pedaco }));
    i = p.b;
  }
  frag.append(texto.slice(i));
  return frag;
}

// ---------------------------------------------------------------- Gestos

/** Toque duplo (o primeiro toque ainda passa normalmente se não vier o segundo). */
export function aoTocarDuas(el, fn, aoTocarUma) {
  let ultimo = 0; let espera = null;
  el.addEventListener('click', (e) => {
    if (e.target.closest('button, a, video, input, textarea, .reagir')) return;
    const agora = Date.now();
    if (agora - ultimo < 300) {
      clearTimeout(espera); espera = null; ultimo = 0;
      e.stopPropagation();
      fn(e);
      return;
    }
    ultimo = agora;
    if (aoTocarUma) {
      e.stopPropagation();
      clearTimeout(espera);
      espera = setTimeout(() => { espera = null; aoTocarUma(e); }, 300);
    }
  });
}

/** Coração grande que pula no meio do elemento. */
export function coracaoPulando(el) {
  const c = h('div', { class: 'coracao-pulando', texto: '❤️', 'aria-hidden': 'true' });
  el.append(c);
  setTimeout(() => c.remove(), 900);
}

/** Compartilha pelo menu do aparelho, ou copia se não der. */
export async function compartilhar(titulo, texto) {
  const corpo = `${titulo}\n\n${texto}`.trim();
  if (navigator.share) {
    try { await navigator.share({ title: titulo, text: corpo }); return 'ok'; } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelado';
    }
  }
  try { await navigator.clipboard.writeText(corpo); return 'copiado'; } catch (_) { return 'falhou'; }
}

// ---------------------------------------------------------------- Rascunhos

const chaveRascunho = (k) => `iris.rascunho.${k}`;
export function rascunho(k) { try { return localStorage.getItem(chaveRascunho(k)) || ''; } catch (_) { return ''; } }
export function guardarRascunho(k, t) {
  try { if (t && t.trim()) localStorage.setItem(chaveRascunho(k), t); else localStorage.removeItem(chaveRascunho(k)); } catch (_) { /* nada */ }
}

// ---------------------------------------------------------------- Esqueleto de carregamento

export function esqueletoFeed(n = 3) {
  return h('div', { 'aria-label': 'Carregando' }, Array.from({ length: n }, () => h('div', { class: 'post esqueleto' },
    h('div', { class: 'autor' }, h('div', { class: 'osso redondo' }), h('div', { class: 'nomes' }, h('div', { class: 'osso linha-curta' }), h('div', { class: 'osso linha-mini' }))),
    h('div', { class: 'osso linha' }), h('div', { class: 'osso linha' }), h('div', { class: 'osso linha-media' }))));
}

/** Interruptor (liga/desliga) para o perfil. */
export function interruptor(rotulo, ligado, aoMudar) {
  const entrada = h('input', { type: 'checkbox', role: 'switch' });
  entrada.checked = ligado;
  entrada.addEventListener('change', () => aoMudar(entrada.checked));
  return h('label', { class: 'interruptor' }, h('span', { texto: rotulo }), entrada, h('span', { class: 'trilho', 'aria-hidden': 'true' }));
}

// ---------------------------------------------------------------- Raios das divindades (1.15)

/** Clarão e raio em zigue-zague por cima de [alvo] (ou da tela toda). Só efeito: não bloqueia toques. */
export function raioNaTela(alvo = null) {
  const largura = 100;
  let x = 30 + Math.random() * 40;
  const pontos = [[x, 0]];
  for (let i = 1; i <= 9; i += 1) {
    x = Math.min(92, Math.max(8, x + (Math.random() - 0.5) * 22));
    pontos.push([x, (i / 9) * 100]);
  }
  const o = pontos[3 + Math.floor(Math.random() * 3)];
  const lado = Math.random() < 0.5 ? -1 : 1;
  const galho = [o, [Math.min(100, Math.max(0, o[0] + 15 * lado)), o[1] + 16], [Math.min(100, Math.max(0, o[0] + 22 * lado)), o[1] + 30]];
  const caminho = (l) => l.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join(' ');
  const svg = `<svg viewBox="0 0 ${largura} 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="${caminho(pontos)}" class="raio-brilho"/><path d="${caminho(pontos)}" class="raio-meio"/><path d="${caminho(pontos)}" class="raio-nucleo"/>
    <path d="${caminho(galho)}" class="raio-brilho fino"/><path d="${caminho(galho)}" class="raio-nucleo fino"/></svg>`;
  const camada = document.createElement('div');
  camada.className = `raio-tela${alvo ? ' local' : ''}`;
  camada.innerHTML = svg;
  (alvo || document.body).appendChild(camada);
  setTimeout(() => camada.remove(), 1000);
}

/** Trovão: som, vibração forte e o raio caindo. */
export function trovao(alvo = null) {
  tocar('trovao');
  tremer(true);
  raioNaTela(alvo);
}
