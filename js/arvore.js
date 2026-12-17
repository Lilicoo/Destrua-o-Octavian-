// Íris 1.24 (web): árvore de habilidades (1023 níveis em 10 eras) e o nível 1,
// O Pomar: minijogo retrô de cortar 3 milhões de maçãs. Mesmo servidor e mesmas
// regras do app Android 1.24. O servidor decide quanto vale cada lote de toques.
// Íris 1.25: nível 2, a Lira de Apolo (minijogo de ritmo, partituras em lira.js).

import { mensagemAmigavel, INDEFINIDO } from './api.js?v=8';
import { h, limpar, botaoIcone, carregando } from './ui.js?v=8';
import { Preferencias } from './efeitos.js?v=8';
import * as Lira from './lira.js?v=1';

// ---------------------------------------------------------------- Regras (iguais ao core/Arvore.kt)

const NIVEIS = 1023;
const NOMES_ERAS = ['Despertar', 'Sangue Divino', 'Campista', 'Herói', 'Lenda',
  'Campeão do Olimpo', 'Semideus Supremo', 'Titânico', 'Primordial', 'Quase Deus'];
export const ERAS = NOMES_ERAS.map((nome, i) => ({ numero: i + 1, nome, primeiro: 1 << i, ultimo: (1 << (i + 1)) - 1 }));
const eraDo = (n) => ERAS.find((e) => n >= e.primeiro && n <= e.ultimo) || ERAS[0];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const RITMOS = [
  { minutos: 15, titulo: '15 minutos por dia', vantagem: 'Termina em uns 14 dias. Cabe em qualquer rotina, cada toque vale mais e a estamina enche em 18 horas.' },
  { minutos: 30, titulo: '30 minutos por dia', vantagem: 'Termina em uns 10 dias. Aparecem mais maçãs douradas.' },
  { minutos: 60, titulo: '1 hora por dia', vantagem: 'Termina em uns 7 dias. O combo vai até 4x.' },
];

const combo = (seq, max) => Math.min(max, 1 + Math.floor(seq / 20) * 0.25);
const valorToque = (base, faca, c) => Math.max(1, Math.round(base * faca * c));
const estaminaEstimada = (e, seg, gastos) => {
  if (!e.estamina_max) return 0;
  const ganho = (seg / (e.horas_encher * 3600)) * e.estamina_max;
  return Math.max(0, Math.min(e.estamina_max, Math.floor(e.estamina + ganho - gastos)));
};
const minutosParaEncher = (e) => {
  if (!e.estamina_max) return 0;
  return Math.ceil((Math.max(0, e.estamina_max - e.estamina) / e.estamina_max) * e.horas_encher * 60);
};
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const tempoTexto = (m) => (m <= 1 ? '1 minuto' : m < 60 ? `${m} minutos` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`);
const sangue = (d) => (!d || d === INDEFINIDO ? 'sangue divino' : `sangue de ${d}`);
const quemDeu = (d) => (!d || d === INDEFINIDO ? 'o seu pai ou mãe divina' : d);

// ---------------------------------------------------------------- Sons de 8 bits (onda quadrada)

let audio = null;
function chip(notas) {
  if (!Preferencias.som || document.hidden) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    let t = audio.currentTime;
    for (const [freq, dur] of notas) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + dur);
      t += dur;
    }
  } catch (_) { /* aparelho sem som */ }
}
const SOM = {
  corte: [[880, 0.03], [660, 0.03]],
  combo: [[523, 0.05], [659, 0.05], [784, 0.07]],
  dourada: [[784, 0.05], [988, 0.05], [1319, 0.05], [1568, 0.1]],
  cansado: [[330, 0.1], [262, 0.15]],
  nivel: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
  letra: [[1200, 0.015]],
  erro: [[200, 0.12], [150, 0.18]],
};

// ---------------------------------------------------------------- Servidor

const api = (sb) => ({
  estado: (p) => sb.rpc('arvore_estado', { p_personagem: p }),
  ritmo: (p, m) => sb.rpc('arvore_ritmo', { p_personagem: p, p_ritmo: m }),
  cortar: (p, t, c) => sb.rpc('arvore_cortar', { p_personagem: p, p_toques: t, p_cortes: c }),
  tocar: (p, n, pts) => sb.rpc('arvore_tocar', { p_personagem: p, p_notas: n, p_pontos: pts }),
  responder: (p, r) => sb.rpc('arvore_enigma', { p_personagem: p, p_resposta: String(r).slice(0, 120) }),
});
const erroArvore = (e) => {
  const m = (e && e.message) || '';
  const i = m.toLowerCase().indexOf('iris_arvore:');
  if (i >= 0) return m.slice(i + 'iris_arvore:'.length).trim();
  if (e && (e.codigo === 'PGRST202' || e.codigo === '42883')) return 'A árvore de habilidades ainda não foi ligada no servidor.';
  return mensagemAmigavel(e);
};

// ---------------------------------------------------------------- Tela

export function telaArvore(app, ctx, personagemId) {
  const srv = api(ctx.sb);
  let estado = null;
  let marina = null;
  const raiz = h('div', { class: 'tela tela-arvore' });
  limpar(app, raiz);

  const sairDoJogo = [];
  ctx.aoSair(() => sairDoJogo.splice(0).forEach((f) => f()));

  async function carregar() {
    limpar(raiz, topo('Árvore de habilidades', () => ctx.voltar('eu')), carregando());
    try {
      estado = await srv.estado(personagemId);
    } catch (e) {
      if (!ctx.viva) return;
      limpar(raiz, topo('Árvore de habilidades', () => ctx.voltar('eu')),
        h('div', { class: 'arv-erro' }, h('p', { texto: erroArvore(e) }),
          h('button', { type: 'button', class: 'botao', texto: 'Tentar de novo', onclick: carregar })));
      return;
    }
    if (!ctx.viva) return;
    mostrarArvore();
    if (estado.nivel === 1 && estado.ritmo == null) {
      falar([
        `Então você é a cria nova de ${quemDeu(estado.deus)}. Eu sou a Marina.`,
        'Essa árvore tem 1023 níveis. Quem chega lá em cima fica a um passo de virar deus.',
        'O primeiro teste é simples: três milhões de maçãs cortadas. Escolha o seu ritmo e não me decepcione.',
      ]);
    }
  }

  function topo(titulo, aoVoltar, sub) {
    return h('header', { class: 'barra-topo arv-topo' },
      botaoIcone('voltar', 'Voltar', aoVoltar),
      h('div', { class: 'arv-titulo' }, h('div', { class: 'titulo', texto: titulo }), sub ? h('div', { class: 'arv-sub', texto: sub }) : null),
      h('div', { class: 'lado-vazio' }));
  }

  // ------------------------------------------------ árvore

  function mostrarArvore() {
    const nivel = Math.min(estado.nivel, NIVEIS);
    const lista = h('div', { class: 'arv-lista' });
    lista.append(cabecalho());
    let alvo = null;
    for (const era of [...ERAS].reverse()) {
      for (let n = era.ultimo; n >= era.primeiro; n--) {
        const no = noArvore(n);
        if (n === nivel) alvo = no;
        lista.append(no);
      }
      lista.append(h('div', { class: `arv-era${estado.nivel > era.ultimo ? ' feita' : ''}` },
        h('span', { class: 'arv-era-linha' }),
        h('div', {},
          h('div', { class: 'arv-era-num', texto: `ERA ${ROMANOS[era.numero - 1]}` }),
          h('div', { class: 'arv-era-nome', texto: era.nome }),
          h('div', { class: 'arv-era-tam', texto: era.ultimo === era.primeiro ? '1 nível' : `${era.ultimo - era.primeiro + 1} níveis` })),
        h('span', { class: 'arv-era-linha' })));
    }
    lista.append(h('div', { style: { height: '120px' } }));
    limpar(raiz, topo('Árvore de habilidades', () => ctx.voltar('eu'), `Nível ${nivel} de 1023 · ${eraDo(nivel).nome}`), lista);
    if (marina) raiz.append(marina);
    if (alvo) requestAnimationFrame(() => { lista.scrollTop = Math.max(0, alvo.offsetTop - lista.clientHeight * 0.55); });
  }

  function cabecalho() {
    const c = h('div', { class: 'arv-cabecalho' });
    const lira = estado.nivel === 2 && estado.jogo === 'lira';
    if (estado.nivel === 1 || lira) {
      const faltam = Math.max(0, estado.meta - estado.cortes);
      const ritmo = estado.ritmo == null ? null : h('div', { class: 'arv-ritmo' },
        h('span', { texto: `Ritmo: ${estado.ritmo === 60 ? '1 hora' : `${estado.ritmo} minutos`} por dia` }),
        estado.pode_trocar_ritmo ? h('button', { type: 'button', class: 'arv-link', texto: 'Trocar', onclick: escolherRitmo }) : null);
      const frase = estado.enigma_aberto
        ? (lira ? 'A Lira está completa. Falta o enigma.' : 'As maçãs acabaram. Falta o enigma.')
        : (lira ? `Faltam ${fmt(faltam)} de harmonia.` : `Faltam ${fmt(faltam)} maçãs.`);
      c.append(h('div', { class: 'arv-cartao' },
        h('div', { class: 'arv-rotulo', texto: lira ? 'NÍVEL 2 · A LIRA DE APOLO' : 'NÍVEL 1 · O POMAR' }),
        h('div', { class: 'arv-grande', texto: frase }),
        h('div', { class: 'arv-barra' }, h('div', { style: { width: `${estado.meta ? Math.min(100, (estado.cortes / estado.meta) * 100) : 0}%` } })),
        ritmo,
        h('div', { class: 'arv-dica', texto: `Toque no nível ${estado.nivel}, lá embaixo, para jogar.` })));
    }
    if (estado.ganhas && estado.ganhas.length) {
      c.append(h('div', { class: 'arv-rotulo', texto: 'SUAS HABILIDADES' }));
      for (const hab of [...estado.ganhas].sort((x, y) => y.nivel - x.nivel)) {
        c.append(h('div', { class: 'arv-hab' },
          h('strong', { texto: hab.nome }), h('div', { class: 'suave', texto: hab.descricao }),
          h('div', { class: 'arv-hab-pe', texto: `Nível ${hab.nivel} · ${hab.deus}` })));
      }
    }
    return c;
  }

  function posX(n) { return 50 + 28 * Math.sin(n * 0.55); }

  function noArvore(n) {
    const feito = n < estado.nivel;
    const atual = n === estado.nivel;
    const x = posX(n);
    const xb = posX(n - 1);
    const linha = n > 1 ? h('div', { class: 'arv-fio' }) : null;
    if (linha) {
      linha.innerHTML = `<svg viewBox="0 0 100 128" preserveAspectRatio="none"><line x1="${x}" y1="32" x2="${xb}" y2="96" class="${n <= estado.nivel ? 'aceso' : ''}" vector-effect="non-scaling-stroke"/></svg>`;
    }
    const grande = atual ? 'atual' : n === 1 || n % 64 === 0 ? 'medio' : '';
    const bola = h('button', {
      type: 'button',
      class: `arv-no ${feito ? 'feito' : atual ? 'atual' : 'trancado'} ${grande}`,
      style: { left: `${x}%` },
      'aria-label': `Nível ${n}`,
      texto: String(n),
      onclick: () => tocarNivel(n),
    });
    const etiqueta = atual ? h('span', { class: 'arv-etiqueta', style: x > 50 ? { right: `${100 - x + 9}%` } : { left: `${x + 9}%` }, texto: n === 1 ? 'O POMAR' : n === 2 && estado.jogo === 'lira' ? 'A LIRA' : 'EM BREVE' }) : null;
    return h('div', { class: 'arv-linha' }, linha, bola, etiqueta);
  }

  function tocarNivel(n) {
    const e = estado;
    if (n === 1 && e.nivel === 1 && e.ritmo == null) escolherRitmo();
    else if (n === 1 && e.nivel === 1 && e.enigma_aberto) mostrarEnigma();
    else if (n === 1 && e.nivel === 1) jogar();
    else if (n === 2 && e.nivel === 2 && e.jogo === 'lira' && e.ritmo == null) escolherRitmo();
    else if (n === 2 && e.nivel === 2 && e.jogo === 'lira' && e.enigma_aberto) mostrarEnigma();
    else if (n === 2 && e.nivel === 2 && e.jogo === 'lira') jogarLira();
    else if (n === e.nivel) falar([`O nível ${n} ainda está sendo preparado. Eu aviso quando abrir.`]);
    else if (n > e.nivel) falar([`Calma. Um nível de cada vez. Esse aí é da era ${eraDo(n).nome}.`]);
    else falar(['Esse você já passou. Olhe as habilidades lá em cima.']);
  }

  // ------------------------------------------------ ritmo

  function escolherRitmo() {
    const fundo = h('div', { class: 'arv-veu' });
    const fechar = () => fundo.remove();
    fundo.onclick = (ev) => { if (ev.target === fundo) fechar(); };
    const caixa = h('div', { class: 'arv-ritmos' },
      h('div', { class: 'arv-pixel-titulo', texto: 'ESCOLHA O SEU RITMO' }),
      h('p', { texto: estado.jogo === 'lira' ? 'Quanto tempo por dia você quer tocar a lira? Dá para trocar uma vez por dia.' : 'Quanto tempo por dia você quer cortar maçãs? Dá para trocar uma vez por dia.' }),
      ...(estado.jogo === 'lira' ? Lira.RITMOS_LIRA : RITMOS).map((r) => h('button', {
        type: 'button', class: `arv-opcao${estado.ritmo === r.minutos ? ' escolhida' : ''}`,
        onclick: async () => {
          try {
            estado = await srv.ritmo(personagemId, r.minutos);
            fechar();
            chip(SOM.combo);
            if (!ctx.viva) return;
            if (!estado.cortes) { if (estado.jogo === 'lira') jogarLira(); else jogar(); } else mostrarArvore();
          } catch (e) { fechar(); falar([erroArvore(e)]); }
        },
      }, h('div', { class: 'arv-opcao-titulo', texto: `▶ ${r.titulo.toUpperCase()}` }), h('div', { texto: r.vantagem }))),
      h('button', { type: 'button', class: 'arv-link direita', texto: 'Cancelar', onclick: fechar }));
    fundo.append(caixa);
    raiz.append(fundo);
  }

  // ------------------------------------------------ minijogo

  function jogar() {
    let e = estado;
    let desde = Date.now();
    let toques = 0;
    let cortes = 0;
    let seq = 0;
    let ultimo = 0;
    let douradaAte = 0;
    let corteEm = 0;
    let bonus = '';
    let aviso = '';
    let enviando = false;
    let rodando = true;
    const lascas = [];

    const canvas = h('canvas', { class: 'arv-canvas' });
    const hud = h('div', { class: 'arv-hud' });
    const rodape = h('div', { class: 'arv-rodape' });
    const tela = h('div', { class: 'arv-jogo' },
      h('header', { class: 'arv-jogo-topo' },
        botaoIcone('voltar', 'Sair do minijogo', () => sair()),
        h('span', { texto: 'NÍVEL 1 · O POMAR' })),
      hud, canvas, rodape);
    limpar(raiz, tela);

    async function mandar() {
      if (enviando || (!toques && !cortes)) return;
      const t = toques; const c = cortes;
      toques = 0; cortes = 0; enviando = true;
      try {
        const novo = await srv.cortar(personagemId, t, c);
        e = novo; estado = novo; desde = Date.now();
        if (aviso.startsWith('Sem conexão')) aviso = '';
        if (novo.cortes >= novo.meta && rodando) {
          parar();
          falar(['Três milhões. Eu contei cada uma, viu?', 'Agora a parte que separa campista de herói. Responda o enigma.']);
          mostrarEnigma();
        }
      } catch (_) {
        toques += t; cortes += c;
        aviso = 'Sem conexão. Seus cortes estão guardados e vão ser enviados.';
      } finally { enviando = false; }
    }

    const lote = setInterval(mandar, 3000);
    const aoEsconder = () => { if (document.hidden) mandar(); };
    document.addEventListener('visibilitychange', aoEsconder);
    function parar() {
      rodando = false;
      clearInterval(lote);
      document.removeEventListener('visibilitychange', aoEsconder);
    }
    sairDoJogo.push(() => { parar(); mandar(); });
    function sair() { parar(); mandar().finally(() => { if (ctx.viva) mostrarArvore(); }); }

    const situacao = () => {
      const agora = Date.now();
      const est = estaminaEstimada(e, (agora - desde) / 1000, toques);
      const total = Math.min(e.meta, e.cortes + cortes);
      const hoje = e.cortes_hoje + cortes;
      return { est, total, hoje, limite: e.limite_dia > 0 && hoje >= e.limite_dia, cansado: est <= 0 };
    };

    function toque(px, py) {
      if (!rodando) return;
      const s = situacao();
      if (s.total >= e.meta) return;
      if (s.limite) { aviso = 'Você chegou no limite de hoje. A faca descansa até amanhã.'; return; }
      if (s.cansado) {
        if (!aviso.startsWith('Sem estamina')) chip(SOM.cansado);
        aviso = `Sem estamina. A barra enche de novo em ${tempoTexto(minutosParaEncher(e))}.`;
        return;
      }
      aviso = '';
      const t = Date.now();
      seq = t - ultimo < 400 ? seq + 1 : 0;
      ultimo = t;
      const c = combo(seq, e.combo_max);
      let valor = valorToque(e.base, e.faca, c);
      const ouro = t < douradaAte;
      if (ouro) {
        valor += valorToque(e.base, e.faca, c) * 30;
        douradaAte = 0;
        bonus = `+${fmt(valor)} MAÇÃ DOURADA`;
        chip(SOM.dourada);
      } else {
        chip(seq > 0 && seq % 20 === 0 && c < e.combo_max + 0.01 ? SOM.combo : SOM.corte);
        bonus = `+${fmt(valor)}`;
        if (Math.floor(Math.random() * Math.max(5, e.chance_dourada)) === 0) douradaAte = t + 1500;
      }
      toques += 1; cortes += valor; corteEm = t;
      for (let i = 0; i < 6; i++) {
        lascas.push({ x: px, y: py, vx: Math.random() * 18 - 9, vy: -Math.random() * 14 - 4, vida: 1, cor: Math.random() < 0.5 ? '#FFF3D6' : ouro ? '#FFE14D' : '#E8343C' });
      }
      if (lascas.length > 120) lascas.splice(0, lascas.length - 120);
      if (s.total + valor >= e.meta) mandar();
    }

    canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const r = canvas.getBoundingClientRect();
      toque((ev.clientX - r.left) * devicePixelRatio, (ev.clientY - r.top) * devicePixelRatio);
    });

    const MACA = [
      '.....cf.....', '.....cff....', '..rrrcrrr...', '.rbrrrrrrr..', 'rbbrrrrrrrr.', 'rbrrrrrrrrR.',
      'rrrrrrrrrrR.', 'rrrrrrrrrRR.', '.rrrrrrrRRR.', '.rrrrrrRRR..', '..rrRRRRR...', '...rr.rr....',
    ];
    function maca(g, ox, oy, px, ouro, metade, ab) {
      const cores = ouro
        ? { r: '#FFC928', R: '#B8860B', b: '#FFF59A', f: '#4CD964', c: '#7A4A1E' }
        : { r: '#E8343C', R: '#8E1520', b: '#FF8A80', f: '#4CD964', c: '#7A4A1E' };
      MACA.forEach((linha, y) => [...linha].forEach((ch, x) => {
        const cor = cores[ch];
        if (!cor) return;
        if (metade === 1 && x >= 6) return;
        if (metade === 2 && x < 6) return;
        const dx = metade === 1 ? -ab : metade === 2 ? ab : 0;
        const dy = metade ? ab * 0.5 : 0;
        g.fillStyle = cor;
        g.fillRect(Math.floor(ox + x * px + dx), Math.floor(oy + y * px + dy), Math.ceil(px), Math.ceil(px));
      }));
    }

    function blocos(frac, cor, n) {
      const cheios = Math.max(frac > 0 ? 1 : 0, Math.floor(Math.min(1, Math.max(0, frac)) * n));
      return h('div', { class: 'arv-blocos' }, ...Array.from({ length: n }, (_, i) => h('i', { style: { background: i < cheios ? cor : '#22223A' } })));
    }

    let ultimoHud = 0;
    function quadro() {
      if (!rodando || !ctx.viva) return;
      const s = situacao();
      const agora = Date.now();
      if (agora - ultimoHud > 90) {
        ultimoHud = agora;
        const c = combo(seq, e.combo_max);
        limpar(hud,
          h('div', { class: 'arv-mini', texto: 'CORTES' }),
          h('div', { class: 'arv-contador', texto: fmt(s.total) }),
          h('div', { class: 'arv-mini', texto: `de ${fmt(e.meta)}` }),
          blocos(s.total / e.meta, '#FFE14D', 30),
          h('div', { class: 'arv-hud-linha' },
            h('div', {}, h('div', { class: 'arv-mini', texto: 'HOJE' }),
              h('div', { class: s.hoje >= e.meta_dia ? 'arv-verde' : '', texto: `${fmt(s.hoje)} / ${fmt(e.meta_dia)}` })),
            h('div', { class: 'direita' },
              h('div', { class: 'arv-azul', texto: `FACA x${Number(e.faca).toFixed(2)}` }),
              h('div', { class: c > 1 ? 'arv-amarelo' : 'arv-mini', texto: `COMBO x${c.toFixed(2)}` }))),
          h('div', { class: 'arv-mini', texto: `ESTAMINA ${s.est}/${e.estamina_max}` }),
          blocos(e.estamina_max ? s.est / e.estamina_max : 0, '#7CFF6B', 20));
        const texto = aviso || (s.limite ? 'Você chegou no limite de hoje. A faca descansa até amanhã.'
          : s.cansado ? `Sem estamina. A barra enche de novo em ${tempoTexto(minutosParaEncher(e))}.`
            : agora < douradaAte ? 'TOQUE NA MAÇÃ DOURADA!' : 'Toque rápido e sem parar para subir o combo.');
        rodape.textContent = texto;
        rodape.className = `arv-rodape${s.limite || s.cansado ? ' ruim' : agora < douradaAte ? ' ouro' : ''}`;
      }
      // Desenho
      const w = canvas.clientWidth * devicePixelRatio;
      const hh = canvas.clientHeight * devicePixelRatio;
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#0B0B12'; g.fillRect(0, 0, w, hh);
      g.fillStyle = 'rgba(255,255,255,0.03)';
      for (let y = 0; y < hh; y += 6) g.fillRect(0, y, w, 2);
      const px = Math.max(4, (Math.min(w, hh) * 0.6) / 12);
      const lado = px * 12;
      const ox = (w - lado) / 2;
      const oy = (hh - lado) / 2;
      const desdeCorte = agora - corteEm;
      const ouro = agora < douradaAte;
      if (desdeCorte < 140) {
        const ab = (desdeCorte / 140) * px * 3;
        maca(g, ox, oy, px, ouro, 1, ab);
        maca(g, ox, oy, px, ouro, 2, ab);
        g.strokeStyle = '#FFFFFF'; g.lineWidth = px * 0.6;
        g.beginPath(); g.moveTo(ox - px, oy + lado); g.lineTo(ox + lado + px, oy); g.stroke();
      } else {
        const tremor = desdeCorte < 80 ? (Math.random() - 0.5) * px * 0.6 : 0;
        maca(g, ox + tremor, oy, px, ouro, 0, 0);
      }
      if (ouro) { g.strokeStyle = 'rgba(255,225,77,0.6)'; g.lineWidth = px * 0.5; g.strokeRect(ox - px, oy - px, lado + 2 * px, lado + 2 * px); }
      for (let i = lascas.length - 1; i >= 0; i--) {
        const l = lascas[i];
        l.x += l.vx; l.y += l.vy; l.vy += 1.2; l.vida -= 0.035;
        if (l.vida <= 0) { lascas.splice(i, 1); continue; }
        g.globalAlpha = l.vida; g.fillStyle = l.cor; g.fillRect(l.x, l.y, px * 0.7, px * 0.7); g.globalAlpha = 1;
      }
      if (bonus && desdeCorte < 500) {
        g.font = `bold ${Math.round(px * (bonus.includes('DOURADA') ? 1.4 : 1.1))}px monospace`;
        g.textAlign = 'center';
        g.fillStyle = bonus.includes('DOURADA') ? '#FFE14D' : '#FFFFFF';
        g.fillText(bonus, w / 2, oy - px * 1.5 - desdeCorte / 10);
      }
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  }

  // ------------------------------------------------ nível 2: a Lira de Apolo

  function jogarLira() {
    const CORES = ['#E8343C', '#FFE14D', '#7CFF6B', '#5CC8FF'];
    const DIFICULDADE = ['Fácil', 'Calma', 'Rápida', 'Difícil'];
    const ORDEM = [1, 0, 2, 3];
    let e = estado;
    let desde = Date.now();
    let notas = 0;
    let pontos = 0;
    let enviando = false;
    let aviso = '';
    let ativo = true;
    let resultado = null;
    let palco = null; // música tocando

    async function mandar() {
      if (enviando || (!notas && !pontos)) return;
      const n = notas; const p = pontos;
      notas = 0; pontos = 0; enviando = true;
      try {
        const novo = await srv.tocar(personagemId, n, p);
        e = novo; estado = novo; desde = Date.now();
        if (aviso.startsWith('Sem conexão')) aviso = '';
        if (novo.cortes >= novo.meta && ativo) {
          encerrarTudo();
          falar(['Um milhão de harmonia. Até Apolo pararia para ouvir.', 'Agora o enigma. Ele fala de um lugar que Apolo conhece muito bem.']);
          mostrarEnigma();
        }
      } catch (_) {
        notas += n; pontos += p;
        aviso = 'Sem conexão. Sua harmonia está guardada e vai ser enviada.';
      } finally { enviando = false; }
    }
    const lote = setInterval(mandar, 3000);
    const aoEsconder = () => { if (document.hidden) { if (palco) palco.fim('Você saiu do jogo.'); mandar(); } };
    document.addEventListener('visibilitychange', aoEsconder);
    function encerrarTudo() {
      ativo = false;
      if (palco) palco.fim(null, true);
      clearInterval(lote);
      document.removeEventListener('visibilitychange', aoEsconder);
    }
    sairDoJogo.push(() => { encerrarTudo(); mandar(); });
    function sair() { encerrarTudo(); mandar().finally(() => { if (ctx.viva) mostrarArvore(); }); }

    const situacao = () => {
      const est = estaminaEstimada(e, (Date.now() - desde) / 1000, notas);
      const total = Math.min(e.meta, e.cortes + pontos);
      const hoje = e.cortes_hoje + pontos;
      return { est, total, hoje, limite: e.limite_dia > 0 && hoje >= e.limite_dia, cansado: est <= 0 };
    };
    const blocos = (frac, cor, n) => {
      const cheios = Math.max(frac > 0 ? 1 : 0, Math.floor(Math.min(1, Math.max(0, frac)) * n));
      return h('div', { class: 'arv-blocos' }, ...Array.from({ length: n }, (_, i) => h('i', { style: { background: i < cheios ? cor : '#22223A' } })));
    };

    function lista() {
      if (!ativo || !ctx.viva) return;
      const s = situacao();
      const msgCansado = `Sem estamina. A barra enche de novo em ${tempoTexto(minutosParaEncher(e))}.`;
      const res = resultado ? h('div', { class: 'arv-lira-resultado' },
        h('div', { class: 'arv-verde', texto: resultado.titulo.toUpperCase() }),
        h('div', { class: 'arv-grande-pixel', texto: `+${fmt(resultado.pontos)} de harmonia` }),
        h('div', { class: 'arv-mini', texto: `Perfeitos ${resultado.perfeitos} · Bons ${resultado.bons} · Errou ${resultado.erros}` }),
        h('div', { class: 'arv-amarelo', texto: `Maior combo ${resultado.maior}` }),
        resultado.motivo ? h('div', { class: 'arv-vermelho', texto: resultado.motivo }) : null) : null;
      const botoes = ORDEM.map((i, pos) => {
        const m = Lira.MUSICAS[i];
        return h('button', {
          type: 'button', class: 'arv-opcao arv-musica', style: { borderColor: CORES[pos] },
          onclick: () => {
            const s2 = situacao();
            if (s2.total >= e.meta) aviso = 'A Lira já está completa. Falta o enigma.';
            else if (s2.limite) aviso = 'Você chegou no limite de hoje. A lira descansa até amanhã.';
            else if (s2.cansado) { chip(SOM.cansado); aviso = msgCansado; } else { aviso = ''; resultado = null; tocarMusica(i, s2); return; }
            lista();
          },
        }, h('div', { class: 'arv-opcao-titulo', style: { color: CORES[pos] }, texto: `▶ ${m.titulo.toUpperCase()}` }),
        h('div', { texto: `${DIFICULDADE[pos]} · ${m.bpm} batidas por minuto` }));
      });
      const rodape = aviso || (s.limite ? 'Você chegou no limite de hoje. A lira descansa até amanhã.' : s.cansado ? msgCansado : 'Toque na pista quando a nota passar pela linha dourada.');
      limpar(raiz, h('div', { class: 'arv-jogo' },
        h('header', { class: 'arv-jogo-topo' }, botaoIcone('voltar', 'Sair do minijogo', () => sair()), h('span', { texto: 'NÍVEL 2 · A LIRA DE APOLO' })),
        h('div', { class: 'arv-hud arv-lira-lista' },
          h('div', { class: 'arv-mini', texto: 'HARMONIA' }),
          h('div', { class: 'arv-contador', texto: fmt(s.total) }),
          h('div', { class: 'arv-mini', texto: `de ${fmt(e.meta)}` }),
          blocos(s.total / e.meta, '#FFE14D', 30),
          h('div', { class: 'arv-hud-linha' },
            h('div', {}, h('div', { class: 'arv-mini', texto: 'HOJE' }),
              h('div', { class: s.hoje >= e.meta_dia ? 'arv-verde' : '', texto: `${fmt(s.hoje)} / ${fmt(e.meta_dia)}` })),
            h('div', { class: 'direita' }, h('div', { class: 'arv-azul', texto: `AFINAÇÃO x${Number(e.faca).toFixed(2)}` }))),
          h('div', { class: 'arv-mini', texto: `ESTAMINA ${s.est}/${e.estamina_max}` }),
          blocos(e.estamina_max ? s.est / e.estamina_max : 0, '#7CFF6B', 20),
          res,
          h('div', { class: 'arv-rotulo arv-lira-escolha', texto: 'ESCOLHA A MÚSICA' }),
          ...botoes),
        h('div', { class: `arv-rodape${s.limite || s.cansado ? ' ruim' : ''}`, texto: rodape })));
      if (marina) raiz.append(marina);
    }

    function tocarMusica(indice, s0) {
      const musica = Lira.MUSICAS[indice];
      const f = Lira.montar(musica);
      const chance = Math.max(5, e.chance_dourada);
      const douradas = new Set(f.notas.map((_, k) => k).filter(() => Math.floor(Math.random() * chance) === 0));
      const feitas = new Uint8Array(f.notas.length);
      const folgaHoje = e.limite_dia > 0 ? Math.max(0, e.limite_dia - s0.hoje) : Infinity;
      const folgaMeta = Math.max(0, e.meta - s0.total);
      const estaminaIni = s0.est;
      let seq = 0; let maior = 0; let ganhos = 0; let perf = 0; let bons = 0; let erros = 0; let gastas = 0; let proxima = 0;
      let acabou = false;
      const brilhos = [];
      const toqueEm = [-9999, -9999, -9999, -9999];
      const relogio = Lira.tocar(f, Preferencias.som && !document.hidden);

      const placar = h('div', { class: 'arv-lira-placar' });
      const canvas = h('canvas', { class: 'arv-canvas' });
      const contagem = h('div', { class: 'arv-lira-contagem' });
      limpar(raiz, h('div', { class: 'arv-jogo' },
        h('header', { class: 'arv-jogo-topo' }, botaoIcone('voltar', 'Parar a música', () => fim('Você parou a música.')), h('span', { texto: musica.titulo.toUpperCase() })),
        placar, canvas, contagem));

      function contar(v) {
        const x = Math.max(0, Math.min(v, folgaHoje - ganhos, folgaMeta - ganhos));
        ganhos += x; gastas += 1; notas += 1; pontos += x;
      }
      function fim(motivo, calado) {
        if (acabou) return;
        acabou = true;
        relogio.parar();
        palco = null;
        resultado = { titulo: musica.titulo, pontos: ganhos, perfeitos: perf, bons, erros, maior, motivo };
        if (!calado) { mandar(); lista(); }
      }
      palco = { fim };

      function tocarPista(pista) {
        if (acabou) return;
        const agora = relogio.posicao();
        toqueEm[pista] = agora;
        let melhor = -1; let dist = Infinity;
        for (let k = proxima; k < f.notas.length && f.notas[k].ms <= agora + Lira.BOM_MS; k++) {
          const n = f.notas[k];
          if (!feitas[k] && n.pista === pista && Math.abs(n.ms - agora) < dist) { dist = Math.abs(n.ms - agora); melhor = k; }
        }
        const acerto = melhor >= 0 ? Lira.julgar(f.notas[melhor].ms - agora) : null;
        if (!acerto) return;
        feitas[melhor] = 1;
        seq++; if (seq > maior) maior = seq;
        const dourada = douradas.has(melhor);
        const c = Lira.comboLira(seq, e.combo_max);
        const v = Lira.valorNota(e.base, e.faca, c, acerto, dourada);
        if (acerto === 'perfeito') perf++; else bons++;
        contar(v);
        if (dourada) chip(SOM.dourada); else if (seq % 16 === 0) chip(SOM.combo);
        brilhos.push({ pista, texto: dourada ? `DOURADA +${fmt(v)}` : acerto === 'perfeito' ? 'PERFEITO' : 'BOM', cor: dourada ? '#FFE14D' : acerto === 'perfeito' ? '#7CFF6B' : '#5CC8FF', em: agora });
      }
      canvas.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        const r = canvas.getBoundingClientRect();
        tocarPista(Math.max(0, Math.min(3, Math.floor(((ev.clientX - r.left) / r.width) * Lira.PISTAS))));
      });

      let ultimoPlacar = 0;
      function quadro() {
        if (acabou || !ctx.viva) return;
        const pos = relogio.posicao();
        while (proxima < f.notas.length && (feitas[proxima] || f.notas[proxima].ms + Lira.BOM_MS < pos)) {
          if (!feitas[proxima]) {
            feitas[proxima] = 1; erros++; seq = 0; contar(0);
            brilhos.push({ pista: f.notas[proxima].pista, texto: 'ERROU', cor: '#E8343C', em: pos });
          }
          proxima++;
        }
        if (brilhos.length > 30) brilhos.splice(0, brilhos.length - 30);
        if (gastas >= estaminaIni) { fim('A estamina acabou no meio da música.'); return; }
        if (folgaMeta > 0 && ganhos >= folgaMeta) { fim(null); return; }
        if (folgaHoje !== Infinity && ganhos >= folgaHoje) { fim('Você chegou no limite de hoje.'); return; }
        if (pos >= f.duracaoMs || (proxima >= f.notas.length && pos > f.notas[f.notas.length - 1].ms + 1200)) { fim(null); return; }

        const agora = Date.now();
        if (agora - ultimoPlacar > 90) {
          ultimoPlacar = agora;
          const c = Lira.comboLira(seq, e.combo_max);
          limpar(placar,
            h('div', {}, h('div', { class: 'arv-contador', texto: `+${fmt(ganhos)}` }), h('div', { class: 'arv-mini', texto: `ESTAMINA ${Math.max(0, estaminaIni - gastas)}` })),
            h('div', { class: 'direita' }, h('div', { class: seq >= 16 ? 'arv-amarelo' : 'arv-mini', texto: `COMBO ${seq}` }), h('div', { class: 'arv-mini', texto: `x${c.toFixed(2)}` })));
          contagem.textContent = `PERFEITO ${perf}   BOM ${bons}   ERROU ${erros}`;
        }

        const w = canvas.clientWidth * devicePixelRatio;
        const hh = canvas.clientHeight * devicePixelRatio;
        if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
        const g = canvas.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.fillStyle = '#0B0B12'; g.fillRect(0, 0, w, hh);
        g.fillStyle = 'rgba(255,255,255,0.03)';
        for (let y = 0; y < hh; y += 6) g.fillRect(0, y, w, 2);
        const larg = w / Lira.PISTAS;
        const linha = hh * 0.84;
        const px = Math.max(4, larg / 10);
        for (let p = 0; p < Lira.PISTAS; p++) {
          const x = p * larg;
          const acesa = pos - toqueEm[p] >= 0 && pos - toqueEm[p] <= 120;
          g.globalAlpha = acesa ? 0.18 : 0.05; g.fillStyle = CORES[p]; g.fillRect(x, 0, larg, hh);
          g.globalAlpha = 1; g.fillStyle = '#22223A'; g.fillRect(x, 0, 2, hh);
          g.globalAlpha = acesa ? 1 : 0.55; g.strokeStyle = CORES[p]; g.lineWidth = px * 0.5;
          g.strokeRect(x + larg * 0.15, linha - px, larg * 0.7, px * 2);
          g.globalAlpha = 1;
        }
        g.fillStyle = 'rgba(255,225,77,0.8)'; g.fillRect(0, linha - 1.5, w, 3);
        for (let k = proxima; k < f.notas.length; k++) {
          const n = f.notas[k];
          const falta = n.ms - pos;
          if (falta > Lira.QUEDA_MS) break;
          if (feitas[k]) continue;
          const ny = linha - (falta / Lira.QUEDA_MS) * linha;
          const x = n.pista * larg + larg * 0.2;
          const lw = larg * 0.6;
          const ouro = douradas.has(k);
          g.fillStyle = ouro ? '#FFE14D' : CORES[n.pista]; g.fillRect(x, ny - px, lw, px * 2);
          g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + px * 0.5, ny - px * 0.6, lw * 0.35, px * 0.5);
          if (ouro) { g.strokeStyle = '#FFFFFF'; g.lineWidth = px * 0.3; g.strokeRect(x - px * 0.5, ny - px * 1.5, lw + px, px * 3); }
        }
        g.textAlign = 'center';
        for (const b of brilhos) {
          const idade = pos - b.em;
          if (idade < 0 || idade > 600) continue;
          g.globalAlpha = 1 - idade / 600;
          g.fillStyle = b.cor;
          g.font = `bold ${Math.round(px * 1.2)}px monospace`;
          g.fillText(b.texto, b.pista * larg + larg / 2, linha - px * 4 - idade / 8);
          g.globalAlpha = 1;
        }
        if (pos < Lira.ENTRADA_MS - 400) {
          g.fillStyle = '#FFE14D'; g.font = `bold ${Math.round(px * 2)}px monospace`;
          g.fillText('PREPARE-SE', w / 2, hh * 0.4);
        }
        requestAnimationFrame(quadro);
      }
      requestAnimationFrame(quadro);
    }

    lista();
  }

  // ------------------------------------------------ enigma

  function mostrarEnigma() {
    const campo = h('input', { type: 'text', class: 'arv-resposta', maxlength: '120', placeholder: 'Sua resposta', autocomplete: 'off' });
    const retorno = h('div', { class: 'arv-retorno' });
    const botao = h('button', { type: 'button', class: 'arv-responder', texto: 'RESPONDER' });
    let ocupado = false;
    async function enviar() {
      if (ocupado || !campo.value.trim()) return;
      ocupado = true; botao.textContent = 'CONFERINDO...';
      try {
        const novo = await srv.responder(personagemId, campo.value);
        if (novo.certo) {
          estado = novo;
          chip(SOM.nivel);
          if (!ctx.viva) return;
          mostrarArvore();
          const passou = novo.nivel - 1;
          falar(passou === 2 ? [
            `Um milhão de notas e a resposta certa. Delfos ficaria orgulhosa de quem tem ${sangue(novo.deus)}.`,
            `O seu sangue está acordando de verdade. Olhe o que ${quemDeu(novo.deus)} liberou agora.`,
          ] : [
            `Três milhões de cortes e a resposta certa. Nada mal para quem tem ${sangue(novo.deus)}.`,
            `Isto é o que ${quemDeu(novo.deus)} deixou adormecido em você. Use com cabeça.`,
          ], (novo.ganhas || []).filter((x) => x.nivel === passou), novo.jogo === 'lira' ? () => falar([
            'Agora o nível 2: a Lira de Apolo. Aqui não basta força, tem que ter ritmo.',
            'As notas descem e você toca quando elas passam pela linha dourada. Um milhão de harmonia e outro enigma.',
            'Escolha o seu ritmo de novo, se quiser. Toque no nível 2 para começar.',
          ]) : null);
          return;
        }
        chip(SOM.erro);
        retorno.textContent = `Não é isso. ${novo.restam ?? 0} tentativa(s) antes de a Marina mandar você respirar.`;
      } catch (e) {
        retorno.textContent = erroArvore(e);
      } finally { ocupado = false; botao.textContent = 'RESPONDER'; }
    }
    botao.onclick = enviar;
    campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') enviar(); });
    limpar(raiz, h('div', { class: 'arv-jogo arv-enigma' },
      h('header', { class: 'arv-jogo-topo' }, botaoIcone('voltar', 'Voltar', () => mostrarArvore()), h('span', { texto: estado.jogo === 'lira' ? 'O ENIGMA DA LIRA' : 'O ENIGMA DO POMAR' })),
      h('div', { class: 'arv-enigma-texto', texto: estado.enigma || '' }),
      campo, botao, retorno));
    if (marina) raiz.append(marina);
  }

  // ------------------------------------------------ Marina (caixa de texto de jogo)

  function falar(falas, habilidades = [], depois = null) {
    const passos = [...falas.map((t) => ({ t, hab: false })), ...habilidades.map((x) => ({ t: `${x.nome}: ${x.descricao}`, hab: true }))];
    if (!passos.length) return;
    if (marina) marina.remove();
    let i = 0;
    let letras = 0;
    let timer = null;
    const foto = estado && estado.marina_foto
      ? h('img', { src: estado.marina_foto, alt: 'Marina' }) : h('span', { texto: 'M' });
    const selo = h('div', { class: 'arv-selo', texto: 'HABILIDADE DESBLOQUEADA' });
    const texto = h('div', { class: 'arv-fala' });
    const seta = h('div', { class: 'arv-seta' });
    const caixa = h('div', { class: 'arv-marina', role: 'button', tabindex: '0' },
      h('div', { class: 'arv-retrato' }, foto),
      h('div', { class: 'arv-marina-corpo' }, h('div', { class: 'arv-marina-nome', texto: 'MARINA' }), selo, texto), seta);
    marina = caixa;
    raiz.append(caixa);

    function mostrarPasso() {
      const p = passos[i];
      letras = 0;
      selo.style.display = p.hab ? '' : 'none';
      texto.className = `arv-fala${p.hab ? ' hab' : ''}`;
      if (p.hab) chip(SOM.combo);
      clearInterval(timer);
      timer = setInterval(() => {
        letras++;
        texto.textContent = (p.hab ? '▶ ' : '') + p.t.slice(0, letras);
        if (letras % 3 === 0) chip(SOM.letra);
        if (letras >= p.t.length) { clearInterval(timer); seta.textContent = i < passos.length - 1 ? '▼ toque para continuar' : '▼ toque para fechar'; }
      }, 22);
      seta.textContent = '';
    }
    caixa.onclick = () => {
      const p = passos[i];
      if (letras < p.t.length) {
        letras = p.t.length; clearInterval(timer);
        texto.textContent = (p.hab ? '▶ ' : '') + p.t;
        seta.textContent = i < passos.length - 1 ? '▼ toque para continuar' : '▼ toque para fechar';
      } else if (i < passos.length - 1) { i++; mostrarPasso(); } else {
        clearInterval(timer); caixa.remove(); if (marina === caixa) marina = null;
        if (depois && ctx.viva) depois();
      }
    };
    ctx.aoSair(() => clearInterval(timer));
    mostrarPasso();
  }

  carregar();
}
