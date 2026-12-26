// Íris 1.40 (web): nível 3 da árvore, Os Quatro Ventos. Mesmas regras do app
// Android (core/Ventos.kt): a sequência cresce e acelera, um erro volta para o
// começo e, a cada 5 sopros, o disco gira. O servidor confere os pontos.

import { h, botaoIcone } from './ui.js?v=145';
import { Preferencias } from './efeitos.js?v=145';

export const NOMES = ['Bóreas', 'Euro', 'Noto', 'Zéfiro']; // norte, leste, sul, oeste
export const TEMPESTADE = 15;
const INICIO = 2;
const GIRA_A_CADA = 5;
const RESPOSTA_MS = 4000;
const PEDRA_DENTRO = 0.34;
const PEDRA_FORA = 0.80;
const NOME_RAIO = 0.56;

export const RITMOS_VENTOS = [
  { minutos: 15, titulo: '15 minutos por dia', vantagem: 'Termina em uns 14 dias. O fôlego enche em 18 horas.' },
  { minutos: 30, titulo: '30 minutos por dia', vantagem: 'Termina em uns 10 dias.' },
  { minutos: 60, titulo: '1 hora por dia', vantagem: 'Termina em uns 7 dias, com o dobro de fôlego por dia.' },
];

const mod = (a, n) => ((a % n) + n) % n;
export const acesoMs = (n) => Math.min(620, Math.max(250, 620 - 30 * (n - INICIO)));
export const pausaMs = (n) => Math.max(90, Math.floor(acesoMs(n) / 3));
export const giros = (n) => Math.floor(Math.max(0, n - 1) / GIRA_A_CADA);
export const naPosicao = (posicao, g) => mod(posicao - g, 4);
export const pontos = (n) => 10 * n * n;
const sortear = () => Math.floor(Math.random() * 4);

// ---------------------------------------------------------------- Sons (os mesmos do app)

let audio = null;
const buffers = {};
const ARQUIVOS = ['boreas', 'euro', 'noto', 'zefiro', 'erro'];

function prepararSom() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    ARQUIVOS.forEach((nome) => {
      if (buffers[nome]) return;
      buffers[nome] = fetch(`sons/ventos/vento_${nome}.wav`)
        .then((r) => r.arrayBuffer())
        // A forma com retornos funciona também no Safari antigo.
        .then((b) => new Promise((ok, falhou) => audio.decodeAudioData(b, ok, falhou)))
        .catch(() => { delete buffers[nome]; return null; });
    });
  } catch (_) { /* aparelho sem som */ }
}

async function tocarSom(nome) {
  if (!Preferencias.som || document.hidden || !audio || !buffers[nome]) return;
  try {
    const buf = await buffers[nome];
    if (!buf) return;
    const fonte = audio.createBufferSource();
    fonte.buffer = buf;
    const ganho = audio.createGain();
    ganho.gain.value = 0.85;
    fonte.connect(ganho).connect(audio.destination);
    fonte.start();
  } catch (_) { /* sem som */ }
}

/** A fatia de uma pedra (0 norte, 1 leste, 2 sul, 3 oeste), como recorte da imagem acesa. */
function setor(posicao) {
  const meio = -90 + posicao * 90;
  const ponto = (r, graus) => {
    const a = (graus * Math.PI) / 180;
    return `${(50 + 50 * r * Math.cos(a)).toFixed(2)}% ${(50 + 50 * r * Math.sin(a)).toFixed(2)}%`;
  };
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(ponto(PEDRA_FORA, meio - 43 + (86 * i) / 8));
  for (let i = 8; i >= 0; i--) pts.push(ponto(PEDRA_DENTRO, meio - 43 + (86 * i) / 8));
  return `polygon(${pts.join(', ')})`;
}

// ---------------------------------------------------------------- Tela

/**
 * Monta o jogo. `op`: estado, tempestade, enviar(sopros, pontos), enviarTempestade(maior),
 * aoMudar(estado), aoSair(), aoTerminar(estado), fmt, tempoTexto, estaminaEstimada,
 * minutosParaEncher. Devolve { no, parar }.
 */
export function jogoVentos(op) {
  const { tempestade, fmt } = op;
  let estado = op.estado;
  let desde = Date.now();
  let soprosPendentes = 0;
  let pontosPendentes = 0;
  let enviando = false;
  let vivo = true;
  let jogando = false;
  let minhaVez = false;
  let partida = 0;
  let giro = 0;
  let maior = Number(estado.desafio_pontos || 0);
  let terminado = false;
  const toques = [];
  let esperando = null;

  const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const proximoToque = (ms) => new Promise((ok) => {
    if (toques.length) return ok(toques.shift());
    const fim = setTimeout(() => { esperando = null; ok(null); }, ms);
    esperando = (v) => { clearTimeout(fim); esperando = null; ok(v); };
  });
  const tocarPedra = (v) => {
    if (!minhaVez) return;
    if (esperando) esperando(v); else toques.push(v);
  };

  // ---------- desenho
  const contagem = h('span');
  const hoje = h('span', { class: 'ventos-fraco' });
  const barra = h('div');
  const folego = h('div', { class: 'ventos-fraco pequeno' });
  const recorde = h('div', { class: 'ventos-fraco' });
  const placar = tempestade ? recorde : h('div', {},
    h('div', { class: 'ventos-linha' }, contagem, hoje),
    h('div', { class: 'ventos-barra' }, barra), folego);

  const aceso = h('img', { class: 'ventos-aceso', src: 'img/ventos/disco_aceso.webp', alt: '' });
  const rotulos = NOMES.map((nome, v) => {
    const a = ((-90 + v * 90) * Math.PI) / 180;
    return h('button', {
      type: 'button', class: 'ventos-nome', texto: nome, 'aria-label': `Vento ${nome}`,
      style: { left: `${50 + 50 * NOME_RAIO * Math.cos(a)}%`, top: `${50 + 50 * NOME_RAIO * Math.sin(a)}%` },
      // Teclado e leitor de tela; o dedo é tratado pelo disco.
      onclick: (ev) => { if (ev.detail === 0) tocarPedra(v); },
    });
  });
  const roda = h('div', { class: 'ventos-roda' },
    h('img', { class: 'ventos-apagado', src: 'img/ventos/disco.webp', alt: '' }), aceso, ...rotulos);
  const disco = h('div', { class: 'ventos-disco' }, roda);
  disco.addEventListener('pointerdown', (ev) => {
    const r = disco.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    const dy = ev.clientY - (r.top + r.height / 2);
    const raio = Math.hypot(dx, dy) / (r.width / 2);
    if (raio < PEDRA_DENTRO - 0.04 || raio > PEDRA_FORA + 0.1) return;
    // Norte é o topo; no sentido horário vêm leste, sul e oeste.
    const angulo = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    tocarPedra(naPosicao(mod(Math.floor((angulo + 45) / 90), 4), giro));
  });

  const sopro = h('div', { class: 'ventos-sopro' });
  const fala = h('div', { class: 'ventos-fala', 'aria-live': 'polite',
    texto: tempestade ? `Repita ${TEMPESTADE} sopros sem errar.` : 'Toque em Começar e ouça os ventos.' });
  const aviso = h('div', { class: 'ventos-aviso' });
  const botao = h('button', { type: 'button', class: 'ventos-comecar', texto: 'Começar' });

  const raizJogo = h('div', { class: 'arv-jogo ventos' },
    h('header', { class: 'ventos-topo' },
      botaoIcone('voltar', 'Sair do minijogo', () => { parar(); op.aoSair(); }),
      h('div', {},
        h('div', { class: 'ventos-titulo', texto: tempestade ? 'A Tempestade' : 'Os Quatro Ventos' }),
        h('div', { class: 'ventos-fraco pequeno', texto: tempestade ? 'Desafio final do nível 3' : 'Nível 3 da árvore' }))),
    h('div', { class: 'ventos-meio' }, placar, disco, sopro, fala, aviso),
    botao);

  const total = () => Math.min(estado.meta, estado.cortes + pontosPendentes);
  const estamina = () => op.estaminaEstimada(estado, (Date.now() - desde) / 1000, soprosPendentes);
  const motivoParar = () => {
    if (tempestade) return null;
    if (estado.cortes + pontosPendentes >= estado.meta) return 'Os ventos já estão completos. Falta a Tempestade.';
    if (estado.limite_dia > 0 && estado.cortes_hoje + pontosPendentes >= estado.limite_dia) return 'Por hoje chega de vento. Volte amanhã.';
    if (estamina() <= 0) return `Sem fôlego. Ele enche de novo em ${op.tempoTexto(op.minutosParaEncher(estado))}.`;
    return null;
  };

  function pintar() {
    if (tempestade) {
      recorde.textContent = maior > 0 ? `Sua maior sequência: ${maior} de ${TEMPESTADE}` : 'Sem fôlego e sem pontos: só memória.';
    } else {
      contagem.textContent = `${fmt(total())} de ${fmt(estado.meta)} pontos`;
      hoje.textContent = `Hoje ${fmt(estado.cortes_hoje + pontosPendentes)}`;
      barra.style.width = `${estado.meta ? (total() / estado.meta) * 100 : 0}%`;
      folego.textContent = `Fôlego ${fmt(estamina())} de ${fmt(estado.estamina_max)}`;
    }
    botao.disabled = jogando;
    botao.textContent = jogando ? (minhaVez ? 'Sua vez' : 'Ouvindo')
      : !tempestade && estado.cortes >= estado.meta ? 'Completo' : partida === 0 ? 'Começar' : 'De novo';
  }

  function acender(v) {
    if (v == null) { aceso.classList.remove('on'); return; }
    aceso.style.clipPath = setor(v);
    aceso.style.webkitClipPath = setor(v);
    aceso.classList.add('on');
  }

  function girar(g) {
    giro = g;
    roda.style.transform = `rotate(${g * 90}deg)`;
    rotulos.forEach((r) => { r.style.transform = `translate(-50%, -50%) rotate(${-g * 90}deg)`; });
  }

  // Um envio por vez. Os pontos só saem de "pendentes" quando o servidor confirma.
  async function mandar() {
    if (enviando || tempestade) return;
    enviando = true;
    try {
      while (soprosPendentes > 0) {
        const n = soprosPendentes;
        const p = pontosPendentes;
        const novo = await op.enviar(n, p);
        soprosPendentes -= n;
        pontosPendentes -= p;
        estado = novo;
        desde = Date.now();
        op.aoMudar(novo);
        aviso.textContent = '';
        if (vivo) pintar();
        if (novo.cortes >= novo.meta) { terminar(novo); break; }
      }
    } catch (_) {
      aviso.textContent = 'Sem conexão. Seus pontos estão guardados e vão ser enviados.';
    } finally {
      enviando = false;
    }
  }

  function terminar(novo) {
    if (terminado || !vivo) return;
    terminado = true;
    parar();
    op.aoTerminar(novo);
  }

  async function jogar() {
    jogando = true;
    partida++;
    const minha = partida;
    const sigo = () => vivo && minha === partida;
    const sequencia = [sortear(), sortear()];
    girar(0);
    let trava = null;
    try { trava = await navigator.wakeLock?.request('screen'); } catch (_) { /* sem bloqueio de tela */ }
    try {
      while (sigo()) {
        const tamanho = sequencia.length;
        sopro.textContent = `Sopro ${tamanho}`;
        const g = giros(tamanho);
        if (g !== giro) {
          fala.textContent = 'Os ventos mudaram de lugar.';
          girar(g);
          await dormir(1100);
        }
        fala.textContent = 'Ouça…';
        pintar();
        await dormir(500);
        // Na Tempestade os sopros já começam mais rápidos.
        const ritmo = tempestade ? tamanho + 3 : tamanho;
        for (const v of sequencia) {
          if (!sigo()) return;
          acender(v);
          tocarSom(ARQUIVOS[v]);
          await dormir(acesoMs(ritmo));
          acender(null);
          await dormir(pausaMs(ritmo));
        }
        if (!sigo()) return;
        toques.length = 0;
        minhaVez = true;
        pintar();
        let feitos = 0;
        let errou = null;
        let apagar = null;
        while (feitos < tamanho) {
          fala.textContent = `Sua vez: ${feitos} de ${tamanho}`;
          const v = await proximoToque(RESPOSTA_MS);
          if (!sigo()) return;
          if (v == null) { errou = `O vento passou. Era ${NOMES[sequencia[feitos]]}.`; break; }
          clearTimeout(apagar);
          acender(v);
          apagar = setTimeout(() => acender(null), 230);
          if (v !== sequencia[feitos]) { errou = `Era ${NOMES[sequencia[feitos]]}.`; break; }
          tocarSom(ARQUIVOS[v]);
          feitos++;
          sopro.textContent = `Sopro ${tamanho} · ${feitos} certos`;
        }
        minhaVez = false;
        if (errou) {
          tocarSom('erro');
          try { navigator.vibrate?.(120); } catch (_) { /* sem vibração */ }
          fala.textContent = `${errou} Os ventos recomeçam do zero.`;
          if (tempestade && tamanho - 1 > maior) {
            maior = tamanho - 1;
            try { estado = await op.enviarTempestade(maior); op.aoMudar(estado); } catch (_) { /* tenta na próxima */ }
          }
          return;
        }
        if (tempestade) {
          fala.textContent = `${tamanho} de ${TEMPESTADE}`;
          if (tamanho >= TEMPESTADE) {
            maior = tamanho;
            try {
              const novo = await op.enviarTempestade(maior);
              estado = novo;
              op.aoMudar(novo);
              terminar(novo);
            } catch (_) {
              aviso.textContent = 'Sem conexão para registrar a vitória. Tente de novo.';
            }
            return;
          }
        } else {
          const falta = estado.limite_dia > 0 ? estado.limite_dia - estado.cortes_hoje - pontosPendentes : Infinity;
          const ganho = Math.min(pontos(tamanho), Math.max(0, falta));
          soprosPendentes += tamanho;
          pontosPendentes += ganho;
          fala.textContent = `+${fmt(ganho)} pontos.`;
          mandar();
          const fim = motivoParar();
          if (fim) { fala.textContent = fim; return; }
        }
        pintar();
        await dormir(800);
        sequencia.push(sortear());
      }
    } finally {
      trava?.release().catch(() => {});
      if (minha === partida) {
        minhaVez = false;
        jogando = false;
        acender(null);
        if (vivo) pintar();
      }
    }
  }

  botao.addEventListener('click', () => {
    if (jogando) return;
    const fim = motivoParar();
    if (fim) { fala.textContent = fim; return; }
    prepararSom();
    jogar();
  });

  function parar() {
    if (!vivo) return;
    vivo = false;
    minhaVez = false;
    if (esperando) esperando(null);
    mandar();
  }

  pintar();
  return { no: raizJogo, parar };
}
