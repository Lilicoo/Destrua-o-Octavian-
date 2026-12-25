// Peças de tela usadas em todo o app (mesmo visual do app Android 1.11).

export const CORES = {
  noite: '#0B1026', superficie: '#141B3A', superficieAlta: '#1D2650', borda: '#2C3768',
  ouro: '#E8B84A', ouroEscuro: '#8A6A1F', mar: '#3FB8AF', heresis: '#C0395B', neutro: '#8A93B5',
  texto: '#ECE7DA', textoSuave: '#A9B0C8', lida: '#8FF0FF',
};

export function corDoLado(lado) {
  if (lado === 'Olimpo') return CORES.ouro;
  if (lado === 'Héresis') return CORES.heresis;
  return CORES.neutro;
}

export function comAlfa(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// ---------------------------------------------------------------- DOM

/** Cria um elemento. Texto sempre entra como texto (nunca como HTML). */
export function h(tag, props, ...filhos) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'texto') el.textContent = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  anexar(el, filhos);
  return el;
}

function anexar(el, filhos) {
  for (const f of filhos.flat(Infinity)) {
    if (f == null || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export function limpar(el, ...filhos) {
  el.replaceChildren();
  anexar(el, filhos);
  return el;
}

// ---------------------------------------------------------------- Ícones

const CAMINHOS = {
  voltar: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  fechar: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  mais: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  casa: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  rosto: 'M9 11.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5zm6 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-.29.02-.58.05-.86 2.36-1.05 4.23-2.98 5.21-5.37a9.97 9.97 0 0 0 10.41 3.97c.21.71.33 1.47.33 2.26 0 4.41-3.59 8-8 8z',
  email: 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
  conta: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 4c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm0 14c-2.03 0-4.43-.82-6.14-2.88a9.95 9.95 0 0 1 12.28 0C16.43 19.18 14.03 20 12 20z',
  enviar: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
  lixo: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  lapis: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  cadeado: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
  trocar: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  sair: 'M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
  coracao: 'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z',
  comentar: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z',
  imagem: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
  play: 'M8 5v14l11-7z',
  baixo: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',
  clipe: 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5a2.5 2.5 0 0 1 5 0v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5a2.5 2.5 0 0 0 5 0V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z',
  camera: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z',
  microfone: 'M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
  certo: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  mudo: 'M4.34 2.93 2.93 4.34 7.29 8.7 7 9H3v6h4l5 5v-6.59l4.18 4.18c-.65.49-1.38.88-2.18 1.11v2.06a8.94 8.94 0 0 0 3.61-1.75l2.05 2.05 1.41-1.41L4.34 2.93zM19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zm-7-8-1.88 1.88L12 7.76zm4.5 8A4.5 4.5 0 0 0 14 7.97v1.79l2.48 2.48c.01-.08.02-.16.02-.24z',
  sino: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  estrela: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  pausa: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
  busca: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  maisCirculo: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z',
  compartilhar: 'M16 5l-1.42 1.42-1.59-1.59V16h-1.98V4.83L9.42 6.42 8 5l4-4 4 4zm4 5v11c0 1.1-.9 2-2 2H6a2 2 0 0 1-2-2V10c0-1.11.89-2 2-2h3v2H6v11h12V10h-3V8h3a2 2 0 0 1 2 2z',
};

export function icone(nome, classe) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (classe) svg.setAttribute('class', classe);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', CAMINHOS[nome] || '');
  svg.append(p);
  return svg;
}

export function botaoIcone(nome, rotulo, aoClicar, classe = '') {
  return h('button', { class: `botao-icone ${classe}`, type: 'button', 'aria-label': rotulo, title: rotulo, onclick: aoClicar }, icone(nome));
}

// ---------------------------------------------------------------- Avatar, selo e textos de personagem

export function iniciais(nome) {
  const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
  const letras = p.map((x) => (x.match(/[\p{L}\p{N}]/u) || [''])[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  return letras || (p[0] ? [...p[0]][0] : '?');
}

export function avatar(fotoUrl, nome, lado, tamanho = 44, aoClicar = null) {
  const cor = corDoLado(lado);
  const el = h('div', {
    class: `avatar${aoClicar ? ' toque' : ''}`,
    style: {
      width: `${tamanho}px`, height: `${tamanho}px`, border: `${tamanho > 80 ? 3 : 2}px solid ${cor}`,
      boxShadow: `0 ${Math.round(tamanho / 12) + 2}px ${Math.round(tamanho / 5) + 4}px ${comAlfa(cor, 0.35)}, 0 2px 4px rgba(0, 0, 0, .5)`,
      background: `linear-gradient(135deg, ${CORES.superficieAlta}, ${comAlfa(cor, 0.45)})`,
      fontSize: `${Math.round(tamanho * 0.38)}px`,
    },
    'aria-label': nome || '',
  });
  if (fotoUrl) {
    const img = h('img', { src: fotoUrl, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.remove(); el.textContent = iniciais(nome); });
    el.append(img);
  } else {
    el.textContent = iniciais(nome);
  }
  if (aoClicar) el.addEventListener('click', (e) => { e.stopPropagation(); aoClicar(); });
  return el;
}

export function seloLado(lado) {
  const cor = corDoLado(lado);
  return h('span', {
    class: 'selo', texto: String(lado || ''),
    style: { color: cor, background: comAlfa(cor, 0.16) },
  });
}

export function descricaoProgenitor(progenitor, chale) {
  if (!progenitor || progenitor === 'Indefinido') return `Indefinido${chale != null ? `, chalé ${chale}` : ''}`;
  return chale != null ? `Filho(a) de ${progenitor}, chalé ${chale}` : `Filho(a) de ${progenitor}`;
}

// ---------------------------------------------------------------- Estados

export function carregando(mini = false) {
  return h('div', { class: 'centro', style: { padding: mini ? '16px' : '48px 0', flex: mini ? 'none' : '1' } },
    h('div', { class: `girando${mini ? ' mini' : ''}`, 'aria-label': 'Carregando' }));
}

export function aviso(titulo, texto, acao, aoClicar) {
  return h('div', { class: 'aviso' },
    h('h3', { texto: titulo }),
    texto ? h('div', { class: 'suave', texto }) : null,
    acao ? h('button', { class: 'botao contorno', type: 'button', texto: acao, onclick: aoClicar }) : null);
}

// ---------------------------------------------------------------- Tempo

const ptBR = 'pt-BR';
const dataDe = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : d; };
const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function tempoRelativo(iso) {
  const t = dataDe(iso);
  if (!t) return '';
  const agora = new Date();
  const s = Math.max(0, (agora.getTime() - t.getTime()) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  // 1.40: "ontem" e "N dias" contam dias do calendário (35 h atrás pode ser anteontem).
  const meiaNoite = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const dias = Math.round((meiaNoite(agora) - meiaNoite(t)) / 86400000);
  if (dias <= 1) return 'ontem';
  if (dias < 7) return `${dias} dias`;
  return t.toLocaleDateString(ptBR, { day: 'numeric', month: 'short' }).replace('.', '');
}

export function horaSo(iso) {
  const t = dataDe(iso);
  return t ? t.toLocaleTimeString(ptBR, { hour: '2-digit', minute: '2-digit' }) : '';
}

export function diaDe(iso) {
  const d = dataDe(iso);
  if (!d) return '';
  const hoje = new Date();
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
  if (mesmoDia(d, hoje)) return 'Hoje';
  if (mesmoDia(d, ontem)) return 'Ontem';
  const semana = new Date(); semana.setDate(hoje.getDate() - 6); semana.setHours(0, 0, 0, 0);
  if (d >= semana) return d.toLocaleDateString(ptBR, { weekday: 'long' });
  if (d.getFullYear() === hoje.getFullYear()) return d.toLocaleDateString(ptBR, { day: 'numeric', month: 'long' });
  return d.toLocaleDateString(ptBR, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function duracaoCurta(seg) {
  const s = Math.max(0, Math.round(seg || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- Camada de diálogos

const camada = () => document.getElementById('camada');

/** Abre um diálogo. Devolve a função que fecha. */
export function dialogo({ titulo, conteudo, acoes = [], aoFechar, larguraMax }) {
  const fundo = h('div', { class: 'fundo-dialogo', role: 'dialog', 'aria-modal': 'true' });
  const caixa = h('div', { class: 'dialogo', style: larguraMax ? { maxWidth: larguraMax } : null });
  let fechado = false;
  const fechar = () => {
    if (fechado) return;
    fechado = true;
    fundo.remove();
    if (aoFechar) aoFechar();
  };
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });
  if (titulo) caixa.append(h('h3', { texto: titulo }));
  const miolo = h('div', { class: 'conteudo' });
  if (typeof conteudo === 'string') miolo.textContent = conteudo; else if (conteudo) miolo.append(conteudo);
  caixa.append(miolo);
  if (acoes.length) {
    caixa.append(h('div', { class: 'acoes-dialogo' }, acoes.map((a) => h('button', {
      type: 'button', class: `botao ${a.classe || 'texto'}`, texto: a.texto, disabled: a.desativado,
      onclick: () => { if (a.aoClicar && a.aoClicar(fechar) === false) return; if (!a.manter) fechar(); },
    }))));
  }
  fundo.append(caixa);
  camada().append(fundo);
  return fechar;
}

export function confirmar(titulo, texto, rotulo, aoConfirmar, perigo = true) {
  return dialogo({
    titulo, conteudo: texto,
    acoes: [
      { texto: 'Cancelar', classe: 'texto' },
      { texto: rotulo, classe: perigo ? 'perigo' : 'texto', aoClicar: aoConfirmar },
    ],
  });
}

/** Foto em tela cheia: dois dedos ampliam, toque duplo amplia, um toque fecha. */
export function verImagem(url) {
  const img = h('img', { src: url, alt: '', draggable: false });
  const fundo = h('div', { class: 'imagem-cheia zoom' }, img,
    h('button', { class: 'botao-icone fechar-cheia', type: 'button', 'aria-label': 'Fechar', onclick: (e) => { e.stopPropagation(); fundo.remove(); } }, icone('fechar')));
  let escala = 1; let dx = 0; let dy = 0;
  let pinca = null; let arrasto = null; let mexeu = false; let ultimoToque = 0;
  const aplicar = () => { img.style.transform = `translate(${dx}px, ${dy}px) scale(${escala})`; };
  const limitar = () => { escala = Math.max(1, Math.min(5, escala)); if (escala === 1) { dx = 0; dy = 0; } };
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  fundo.addEventListener('touchstart', (e) => {
    mexeu = false;
    if (e.touches.length === 2) { pinca = { d: dist(e.touches), e: escala }; arrasto = null; } else if (e.touches.length === 1) {
      arrasto = { x: e.touches[0].clientX - dx, y: e.touches[0].clientY - dy };
    }
  }, { passive: true });
  fundo.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (pinca && e.touches.length === 2) { escala = pinca.e * (dist(e.touches) / pinca.d); mexeu = true; aplicar(); } else if (arrasto && escala > 1 && e.touches.length === 1) {
      dx = e.touches[0].clientX - arrasto.x; dy = e.touches[0].clientY - arrasto.y; mexeu = true; aplicar();
    }
  }, { passive: false });
  fundo.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) pinca = null;
    if (!e.touches.length) { arrasto = null; limitar(); img.style.transition = 'transform .15s'; aplicar(); setTimeout(() => { img.style.transition = ''; }, 160); }
  });
  fundo.addEventListener('click', () => {
    if (mexeu) { mexeu = false; return; }
    const agora = Date.now();
    if (agora - ultimoToque < 300) {
      ultimoToque = 0;
      escala = escala > 1 ? 1 : 2.5; dx = 0; dy = 0;
      img.style.transition = 'transform .2s'; aplicar();
      return;
    }
    ultimoToque = agora;
    setTimeout(() => { if (ultimoToque === agora && escala === 1) fundo.remove(); }, 310);
  });
  camada().append(fundo);
}

export function verVideo(url) {
  const video = h('video', { src: url, controls: true, playsinline: true, autoplay: true, preload: 'metadata' });
  const fundo = h('div', { class: 'imagem-cheia' },
    video,
    h('button', { class: 'botao-icone fechar-cheia', type: 'button', 'aria-label': 'Fechar', onclick: () => { video.pause(); fundo.remove(); } }, icone('fechar')));
  camada().append(fundo);
}

let temporizadorAviso = null;
/** Mensagem curta no rodapé da tela. */
export function avisoRapido(texto, aoTocar) {
  document.querySelectorAll('.torrada').forEach((t) => t.remove());
  const t = h('div', { class: `torrada${aoTocar ? ' toque' : ''}`, texto, onclick: () => { t.remove(); if (aoTocar) aoTocar(); } });
  document.body.append(t);
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => t.remove(), 4500);
}

/** Menu de ações (lista de botões) num diálogo. */
export function menuAcoes(titulo, opcoes) {
  const lista = h('div', { class: 'menu-acoes' });
  const fechar = dialogo({ titulo, conteudo: lista, acoes: [{ texto: 'Fechar', classe: 'texto' }] });
  opcoes.filter(Boolean).forEach((o) => lista.append(h('button', {
    type: 'button', class: 'opcao-menu', texto: o.texto, style: o.cor ? { color: o.cor } : null,
    onclick: () => { fechar(); o.aoClicar(); },
  })));
  return fechar;
}

// ---------------------------------------------------------------- Campos

/** Campo com rótulo por cima, como os OutlinedTextField do Android. */
export function campo({ rotulo, tipo = 'text', valor = '', max, multilinha = false, contador = false, aoMudar, attrs = {} }) {
  const entrada = multilinha
    ? h('textarea', { maxlength: max, ...attrs })
    : h('input', { type: tipo, maxlength: max, ...attrs });
  entrada.value = valor;
  entrada.placeholder = ' ';
  const ajuda = contador ? h('small', { class: 'ajuda suave' }) : null;
  const atualizar = () => { if (ajuda) ajuda.textContent = `${entrada.value.length}/${max}`; };
  entrada.addEventListener('input', () => { atualizar(); if (aoMudar) aoMudar(entrada.value); });
  atualizar();
  const el = h('label', { class: 'campo' }, entrada, h('span', { texto: rotulo }), ajuda);
  return { el, entrada };
}

/** Faz uma área de texto crescer com o conteúdo até um limite. */
export function crescer(area, max = 140) {
  const ajustar = () => { area.style.height = 'auto'; area.style.height = `${Math.min(area.scrollHeight, max)}px`; };
  area.addEventListener('input', ajustar);
  requestAnimationFrame(ajustar);
  return ajustar;
}

/** Abre o seletor de arquivos do aparelho. */
export function escolherArquivo(aceita) {
  return new Promise((resolver) => {
    const i = h('input', { type: 'file', accept: aceita, style: { position: 'fixed', left: '-1000px', opacity: '0' } });
    document.body.append(i);
    let feito = false;
    const fim = (f) => { if (feito) return; feito = true; i.remove(); resolver(f); };
    i.addEventListener('change', () => fim(i.files && i.files[0] ? i.files[0] : null));
    i.addEventListener('cancel', () => fim(null));
    i.click();
  });
}

/** Toque longo (meio segundo) que funciona no iPhone. */
export function aoSegurar(el, fn) {
  let t = null; let x = 0; let y = 0;
  const parar = () => { clearTimeout(t); t = null; };
  el.addEventListener('touchstart', (e) => {
    const p = e.touches[0]; x = p.clientX; y = p.clientY;
    parar();
    t = setTimeout(() => { t = null; el.dataset.segurou = '1'; fn(); }, 500);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    const p = e.touches[0];
    if (Math.abs(p.clientX - x) > 10 || Math.abs(p.clientY - y) > 10) parar();
  }, { passive: true });
  el.addEventListener('touchend', parar);
  el.addEventListener('touchcancel', parar);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!el.dataset.segurou) fn(); });
  el.addEventListener('click', (e) => {
    if (el.dataset.segurou) { e.stopPropagation(); e.preventDefault(); delete el.dataset.segurou; }
  }, true);
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (_) {
    const a = h('textarea', { style: { position: 'fixed', top: '-1000px' } });
    a.value = texto;
    document.body.append(a);
    a.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    a.remove();
    return ok;
  }
}

// ---------------------------------------------------------------- Imagens

async function abrirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } catch (_) {
    throw new Error('Não consegui abrir essa imagem. Tente outra foto.');
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function paraBlob(canvas, tipo, qualidade) {
  return new Promise((resolver, rejeitar) => {
    canvas.toBlob((b) => (b ? resolver(b) : rejeitar(new Error('Não consegui preparar a imagem.'))), tipo, qualidade);
  });
}

/** Reduz a foto (lado maior até 1280) e devolve um JPEG leve, como no Android. */
export async function prepararImagem(arquivo, maxLado = 1280) {
  const img = await abrirImagem(arquivo);
  const w = img.naturalWidth; const alt = img.naturalHeight;
  const escala = Math.min(1, maxLado / Math.max(w, alt));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * escala));
  c.height = Math.max(1, Math.round(alt * escala));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return paraBlob(c, 'image/jpeg', 0.85);
}

/** Recorte quadrado do centro. Figurinha: 512 x 512 com fundo transparente (WEBP, ou PNG no iPhone). */
export async function recorteQuadrado(arquivo, lado = 512, figurinha = false) {
  const img = await abrirImagem(arquivo);
  const menor = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas');
  c.width = lado; c.height = lado;
  const ctx = c.getContext('2d');
  if (!figurinha) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, lado, lado); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.naturalWidth - menor) / 2, (img.naturalHeight - menor) / 2, menor, menor, 0, 0, lado, lado);
  if (!figurinha) return paraBlob(c, 'image/jpeg', 0.88);
  const webp = await paraBlob(c, 'image/webp', 0.8).catch(() => null);
  if (webp && webp.type === 'image/webp') return webp;
  return paraBlob(c, 'image/png');
}
