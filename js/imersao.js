// Íris 1.16: o acampamento ganha vida. Chalés com fundo, cor e som; céu que segue o
// horário de Brasília com fogueira à noite; avisos do Quíron; eventos do mestre com
// tremor e contagem; mapa com conversa e clima por lugar; dracmas e Mensagem de Íris.
// Mesmo servidor e mesmas funções do app Android (core/Imersao.kt). Imagens são fotos
// pintadas para o app (WebP), sem desenho vetorial.

import { ErroServidor, mensagemAmigavel, DEUSES } from './api.js?v=145';
import {
  h, limpar, botaoIcone, avatar, carregando, aviso, horaSo, avisoRapido, dialogo, confirmar, campo, CORES, aoSegurar,
} from './ui.js?v=145';
import { tocar as tocarBase, tremer, Preferencias, interruptor } from './efeitos.js?v=145';

// ---------------------------------------------------------------- Tabelas (iguais ao app)

const CHALES = {
  1: ['zeus', 'Chalé de Zeus', '#7E9CFF', '#D6E0FF', 'amb_tempestade'],
  2: ['hera', 'Chalé de Hera', '#C9A24A', '#F2E8D4', 'amb_sininhos'],
  3: ['poseidon', 'Chalé de Poseidon', '#2A9FD0', '#BDF3FF', 'amb_mar'],
  4: ['demeter', 'Chalé de Deméter', '#D6A556', '#FFE1A8', 'amb_floresta_dia'],
  5: ['ares', 'Chalé de Ares', '#D0401A', '#FFB347', 'amb_fogo'],
  6: ['atena', 'Chalé de Atena', '#9A9A8A', '#E6D8B4', 'amb_vento'],
  7: ['apolo', 'Chalé de Apolo', '#FFB347', '#FFF0C0', 'amb_floresta_dia'],
  8: ['artemis', 'Chalé de Ártemis', '#9FB2E8', '#EEF2FF', 'amb_floresta_noite'],
  9: ['hefesto', 'Chalé de Hefesto', '#FF6A10', '#FFD27A', 'amb_forja'],
  10: ['afrodite', 'Chalé de Afrodite', '#FF6F9E', '#FFD0E2', 'amb_sininhos'],
  11: ['hermes', 'Chalé de Hermes', '#FFCF5A', '#7AD0FF', 'amb_vento'],
  12: ['dionisio', 'Chalé de Dionísio', '#B3264F', '#E0A040', 'amb_floresta_noite'],
  13: ['hades', 'Chalé de Hades', '#2FD0A8', '#7AF0D0', 'amb_submundo'],
  14: ['iris', 'Chalé de Íris', '#8AB4E8', '#F2F5F8', 'amb_cachoeira'],
  15: ['hipnos', 'Chalé de Hipnos', '#8A7CB8', '#E8E0FF', 'amb_floresta_noite'],
  16: ['nemesis', 'Chalé de Nêmesis', '#8A2A2A', '#C04040', 'amb_vento'],
  17: ['nice', 'Chalé de Nice', '#FFC24A', '#FFF3C4', 'amb_vento'],
  18: ['hebe', 'Chalé de Hebe', '#86C48A', '#FFD1E0', 'amb_floresta_dia'],
  19: ['tique', 'Chalé de Tique', '#E8A530', '#FFF0B0', 'amb_sininhos'],
  20: ['hecate', 'Chalé de Hécate', '#7A4AC8', '#FFB24A', 'amb_submundo'],
};
const PADRAO = { chave: 'floresta', nome: 'Acampamento', cor: '#6F8F7A', corClara: '#C8D8CC', fundo: 'chale_floresta', som: 'amb_floresta_dia' };

/** Tema do chalé: pelo número; se não tiver, pelo progenitor; senão, a floresta. */
export function temaChale(p) {
  if (!p) return PADRAO;
  let n = p.chale;
  if (!CHALES[n] && p.progenitor) { const d = DEUSES.find((x) => x.nome === p.progenitor); n = d && d.chale; }
  const c = CHALES[n];
  return c ? { chave: c[0], nome: c[1], cor: c[2], corClara: c[3], fundo: `chale_${c[0]}`, som: c[4] } : PADRAO;
}

const img = (nome) => `img/${nome}.webp`;

// Relógio do acampamento: sempre no horário de Brasília.
const FUSO = 'America/Sao_Paulo';
const HORA_RECOLHER = 22;
const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23' });
export function agoraBrasilia(ms = Date.now()) {
  const partes = Object.fromEntries(formatoHora.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { hora: Number(partes.hour) % 24, minuto: Number(partes.minute), dia: `${partes.year}-${partes.month}-${partes.day}` };
}
export const PERIODOS = { amanhecer: 'Amanhecer', dia: 'Dia', entardecer: 'Entardecer', noite: 'Noite' };
export function periodo(ms = Date.now()) {
  const { hora } = agoraBrasilia(ms);
  if (hora >= 5 && hora <= 6) return 'amanhecer';
  if (hora >= 7 && hora <= 16) return 'dia';
  if (hora >= 17 && hora <= 18) return 'entardecer';
  return 'noite';
}
const recolher = (ms = Date.now()) => { const { hora } = agoraBrasilia(ms); return hora >= HORA_RECOLHER || hora < 5; };

const ROTINA_QUIRON = [
  [7, 0, 'Bom dia, campistas. O café está servido no pavilhão. Ninguém treina de barriga vazia.'],
  [12, 0, 'Almoço no pavilhão. Lembrem-se de oferecer uma parte aos deuses.'],
  [18, 30, 'O sol está se pondo. Terminem os treinos e guardem as armas no arsenal.'],
  [20, 0, 'A fogueira está acesa. Venham cantar com o chalé de Apolo.'],
  [HORA_RECOLHER, 0, 'Toque de recolher, campistas. Todos para os chalés. As harpias estão de olho.'],
];
function falaDoMomento(ms = Date.now()) {
  const a = agoraBrasilia(ms);
  const min = a.hora * 60 + a.minuto;
  const fala = ROTINA_QUIRON.filter(([hh, mm]) => hh * 60 + mm <= min).pop();
  if (!fala || min - (fala[0] * 60 + fala[1]) > 90) return null;
  return { chave: `${a.dia}|${String(fala[0]).padStart(2, '0')}:${String(fala[1]).padStart(2, '0')}`, texto: fala[2] };
}

export const CLIMA = {
  sol: ['Céu limpo', '☀️'], nublado: ['Nublado', '☁️'], neblina: ['Neblina', '🌫️'], vento: ['Ventania', '🍃'],
  chuva: ['Chuva', '🌧️'], tempestade: ['Tempestade', '⛈️'], neve: ['Neve', '❄️'],
};
const rotuloClima = (c) => (CLIMA[c] || ['Tempo firme'])[0];
const iconeClima = (c) => (CLIMA[c] || [null, '🌤️'])[1];
const somClima = (c) => ({ chuva: 'amb_chuva', tempestade: 'amb_tempestade', vento: 'amb_vento', neve: 'amb_vento' })[c] || null;
const somLugar = (chave, noite) => ({
  lago: 'amb_cachoeira', praia: 'amb_mar', fogueira: 'amb_fogo', arena: 'amb_vento', colina: 'amb_vento', 'casa-grande': 'amb_vento',
})[chave] || (noite ? 'amb_floresta_noite' : 'amb_floresta_dia');

export const EVENTOS = {
  monstro: ['Ataque de monstro', 'Monstro na fronteira!', '⚔️'],
  bandeira: ['Captura a Bandeira', 'Captura a Bandeira!', '🚩'],
  tempestade: ['Tempestade', 'Tempestade sobre o acampamento', '⛈️'],
  convocacao: ['Convocação', 'Reunião no pavilhão', '📯'],
  alerta: ['Alerta', 'Alerta no acampamento', '⚠️'],
};
const evento = (t) => EVENTOS[t] || EVENTOS.alerta;

export const CUSTO_IRIS = 3;
export const premioMissao = (d) => 5 * Math.min(3, Math.max(1, Number(d) || 1));
export const textoDracmas = (n) => (Math.abs(n) === 1 ? `${n} dracma` : `${n} dracmas`);
const MOTIVOS = { 'boas-vindas': 'Boas-vindas ao acampamento', missao: 'Missão cumprida', iris: 'Mensagem de Íris', mestre: 'Presente do mestre' };
export function tempo(seg) {
  const s = Math.max(0, Math.floor(seg));
  const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); const ss = s % 60;
  const d2 = (x) => String(x).padStart(2, '0');
  return hh > 0 ? `${hh}:${d2(mm)}:${d2(ss)}` : `${d2(mm)}:${d2(ss)}`;
}
export const ehIris = (m) => !!m && m.efeito === 'iris';
const ms = (iso) => { const t = Date.parse(String(iso || '').replace(' ', 'T')); return Number.isNaN(t) ? 0 : t; };
const ativo = (e, agora = Date.now()) => !e.encerrado_em && ms(e.inicio) <= agora && agora < ms(e.fim);

// ---------------------------------------------------------------- Servidor

/** Funções da 1.16. Se o servidor ainda não tem a 1.16, tudo volta vazio e o app segue. */
export function criarImersao(sb) {
  const falta = (e) => e instanceof ErroServidor && ['PGRST205', '42P01', 'PGRST202', 'PGRST200', '42883'].includes(e.codigo || '');
  const r = {
    disponivel: true,
    async seguro(vazio, fn) {
      try { const x = await fn(); r.disponivel = true; return x; } catch (e) { if (falta(e)) { r.disponivel = false; return vazio; } throw e; }
    },
    lugares() { return r.seguro([], async () => (await sb.rpc('lugares_agora', {})) || []); },
    presentes(lugar) { return r.seguro([], async () => (await sb.rpc('lugar_presentes', { p_lugar: lugar })) || []); },
    entrar(p, lugar) { return r.seguro(null, () => sb.rpc('lugar_entrar', { p_personagem: p, p_lugar: lugar })); },
    sair(p) { return r.seguro(null, () => sb.rpc('lugar_sair', { p_personagem: p })); },
    mensagens(lugar, limite = 60) {
      return r.seguro([], async () => ((await sb.get('lugar_mensagens', [
        ['select', 'id,lugar,de,texto,criado_em,personagem:personagens!de(id,nome,foto_url,progenitor,lado)'],
        ['lugar', `eq.${lugar}`], ['order', 'criado_em.desc'], ['limit', String(limite)],
      ])) || []).reverse());
    },
    falar(p, lugar, texto) { return sb.rpc('lugar_falar', { p_personagem: p, p_lugar: lugar, p_texto: texto.trim() }); },
    apagarMensagem(id) { return sb.delete('lugar_mensagens', [['id', `eq.${id}`]]); },
    eventos() {
      return r.seguro([], async () => (await sb.get('eventos_acampamento', [
        ['select', 'id,tipo,titulo,texto,lugar,inicio,fim,encerrado_em'], ['encerrado_em', 'is.null'], ['order', 'inicio.desc'], ['limit', '5'],
      ])) || []);
    },
    avisosQuiron() {
      return r.seguro([], async () => ((await sb.get('quiron_avisos', [['select', 'id,texto,inicio,fim'], ['order', 'inicio.desc'], ['limit', '5']])) || [])
        .filter((a) => ms(a.fim) > Date.now()));
    },
    saldo(p) { return r.seguro(null, async () => { const n = Number(await sb.rpc('dracmas_saldo', { p_personagem: p })); return Number.isFinite(n) ? n : null; }); },
    extrato(p) {
      return r.seguro([], async () => (await sb.get('dracmas', [
        ['select', 'id,valor,motivo,nota,criado_em'], ['personagem_id', `eq.${p}`], ['order', 'criado_em.desc'], ['limit', '30'],
      ])) || []);
    },
    iris(de, para, texto) { return sb.rpc('iris_mensagem', { p_de: de, p_para: para, p_texto: texto.trim() }); },
    dispararEvento(tipo, titulo, texto, minutos, lugar) {
      return sb.rpc('mestre_evento_disparar', { p_tipo: tipo, p_titulo: titulo.trim(), p_texto: texto.trim(), p_minutos: minutos, p_lugar: lugar || null });
    },
    encerrarEvento(id) { return sb.rpc('mestre_evento_encerrar', { p_id: id }); },
    mudarClima(lugar, clima, horas) { return sb.rpc('mestre_lugar_clima', { p_lugar: lugar, p_clima: clima || null, p_horas: horas }); },
    avisoDoQuiron(texto, horas) { return sb.rpc('mestre_quiron', { p_texto: texto.trim(), p_horas: horas }); },
    apagarAvisoDoQuiron(id) { return sb.rpc('mestre_quiron_apagar', { p_id: id }); },
    async darDracmas(p, valor, nota) { return Number(await sb.rpc('mestre_dracmas', { p_personagem: p, p_valor: valor, p_nota: nota.trim() })) || 0; },
  };
  return r;
}

/** Erros da 1.16 viram o texto que o servidor escreveu depois do prefixo. */
export function erroImersao(e) {
  if (e instanceof ErroServidor) {
    const m = e.message || '';
    const achado = /iris_(dracma|evento|lugar|quiron):/i.exec(m);
    if (achado) return m.slice(achado.index + achado[0].length).trim();
    if (/iris_mestre/i.test(m)) return 'Só o mestre pode fazer isso.';
  }
  return mensagemAmigavel(e);
}

// ---------------------------------------------------------------- Preferências

const lerTexto = (k, padrao) => { try { return localStorage.getItem(k) ?? padrao; } catch (_) { return padrao; } };
const gravarTexto = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* modo privado */ } };
const semMovimento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export const ConfigImersao = {
  get ambiente() { return lerTexto('iris.ambiente', '1') === '1'; },
  set ambiente(v) { gravarTexto('iris.ambiente', v ? '1' : '0'); Ambiente.atualizar(); },
  /** completos, reduzidos ou desligados. */
  get efeitos() { return lerTexto('iris.efeitos', semMovimento() ? 'reduzidos' : 'completos'); },
  set efeitos(v) { gravarTexto('iris.efeitos', v); document.body.dataset.efeitos = v; },
  visto(chave) { return lerTexto(`iris.visto:${chave}`, '') === '1'; },
  marcar(chave) { gravarTexto(`iris.visto:${chave}`, '1'); },
};

// ---------------------------------------------------------------- Sons da 1.16 (AAC)

let audio = null;
const buffers = new Map();
function ctxAudio() {
  if (audio) return audio;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  try { audio = new C(); } catch (_) { audio = null; }
  return audio;
}
function carregarSom(nome) {
  if (buffers.has(nome)) return buffers.get(nome);
  const c = ctxAudio();
  if (!c) return Promise.resolve(null);
  const p = fetch(`sons/${nome}.m4a`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('som'))))
    .then((b) => new Promise((ok, falhou) => c.decodeAudioData(b, ok, falhou)))
    .catch(() => { buffers.delete(nome); return null; });
  buffers.set(nome, p);
  return p;
}
['touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => {
  const c = ctxAudio();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  Ambiente.atualizar();
}, { passive: true }));

/** Efeitos novos: trompa, iris, moeda, quiron. Os antigos continuam no efeitos.js. */
export function tocar(nome, volume = 0.85) {
  if (!['trompa', 'iris', 'moeda', 'quiron'].includes(nome)) { tocarBase(nome); return; }
  if (!Preferencias.som || document.hidden) return;
  const c = ctxAudio();
  if (!c) return;
  carregarSom(`ef_${nome}`).then((buf) => {
    if (!buf) return;
    try {
      const f = c.createBufferSource(); const g = c.createGain();
      g.gain.value = volume; f.buffer = buf; f.connect(g).connect(c.destination); f.start(0);
    } catch (_) { /* sem som */ }
  });
}

/** Som ambiente em laço: só uma faixa por vez, a da tela mais recente. */
export const Ambiente = {
  pedidos: [],
  tocando: null,
  fonte: null,
  ganho: null,
  pedir(nome) { const id = Symbol(nome); this.pedidos.push([id, nome]); this.atualizar(); return id; },
  soltar(id) { this.pedidos = this.pedidos.filter((p) => p[0] !== id); this.atualizar(); },
  atualizar() {
    const pode = Preferencias.som && ConfigImersao.ambiente && !document.hidden;
    const desejado = pode && this.pedidos.length ? this.pedidos[this.pedidos.length - 1][1] : null;
    if (desejado === this.tocando) return;
    if (this.fonte) { const f = this.fonte; const g = this.ganho; try { g.gain.setTargetAtTime(0, ctxAudio().currentTime, 0.3); setTimeout(() => { try { f.stop(); } catch (_) { /* já parou */ } }, 1200); } catch (_) { /* nada */ } }
    this.fonte = null; this.ganho = null; this.tocando = desejado;
    if (!desejado) return;
    const c = ctxAudio();
    if (!c) return;
    carregarSom(desejado).then((buf) => {
      if (!buf || this.tocando !== desejado || this.fonte) return;
      try {
        const f = c.createBufferSource(); const g = c.createGain();
        f.buffer = buf; f.loop = true;
        g.gain.value = 0; g.gain.setTargetAtTime(0.32, c.currentTime, 0.6);
        f.connect(g).connect(c.destination); f.start(0);
        this.fonte = f; this.ganho = g;
      } catch (_) { /* sem som */ }
    });
  },
};
document.addEventListener('visibilitychange', () => Ambiente.atualizar());

/** Toca o som ambiente enquanto a tela de [ctx] estiver aberta. */
export function somAmbiente(ctx, nome) {
  if (!nome) return () => {};
  const id = Ambiente.pedir(nome);
  let solto = false;
  const soltar = () => { if (!solto) { solto = true; Ambiente.soltar(id); } };
  ctx.aoSair(soltar);
  return soltar;
}

// ---------------------------------------------------------------- Céu do acampamento

/** Céu que segue o horário de Brasília, com a fogueira acesa à noite. Fica atrás de tudo. */
export function ceuDoAcampamento() {
  if (document.querySelector('.ceu-acampamento')) return;
  document.body.dataset.efeitos = ConfigImersao.efeitos;
  const camadas = [h('div', { class: 'ceu-foto' }), h('div', { class: 'ceu-foto' })];
  const veu = h('div', { class: 'ceu-veu' });
  const fogo = fogueira();
  const ceu = h('div', { class: 'ceu-acampamento', 'aria-hidden': 'true' }, ...camadas, veu, fogo);
  document.body.prepend(ceu);
  let atual = null; let vez = 0;
  const trocar = () => {
    const p = periodo();
    document.body.dataset.periodo = p;
    fogo.hidden = p !== 'noite';
    if (p === atual) return;
    atual = p;
    const nova = camadas[vez % 2]; const velha = camadas[(vez + 1) % 2];
    vez += 1;
    nova.style.backgroundImage = `url(${img(`ceu_${p}`)})`;
    nova.classList.add('visivel'); velha.classList.remove('visivel');
  };
  trocar();
  setInterval(trocar, 60_000);
}

function fogueira() {
  const quadros = Array.from({ length: 8 }, (_, i) => img(`fogo_${i}`));
  quadros.forEach((u) => { const x = new Image(); x.src = u; });
  const chama = h('img', { class: 'chama', src: quadros[0], alt: '' });
  const el = h('div', { class: 'fogueira', hidden: true }, h('div', { class: 'brilho-fogo' }), chama);
  let q = 0;
  setInterval(() => {
    if (el.hidden || document.hidden || ConfigImersao.efeitos === 'desligados') return;
    q = (q + 1) % quadros.length;
    chama.src = quadros[q];
  }, 110);
  return el;
}

/** Camada de clima (chuva e neve descem; neblina fica parada). */
export function camadaClima(clima) {
  const nome = { chuva: 'camada_chuva', tempestade: 'camada_chuva', neve: 'camada_neve', neblina: 'camada_neblina' }[clima];
  const el = h('div', { class: `camada-clima${nome ? ` ${nome}` : ''}`, 'aria-hidden': 'true' });
  if (nome) el.style.backgroundImage = `url(${img(nome)})`;
  if (clima === 'tempestade') {
    const raio = h('div', { class: 'clarao-raio', style: { backgroundImage: `url(${img('camada_raio')})` } });
    el.append(raio);
    const piscar = () => {
      if (!el.isConnected) return;
      if (ConfigImersao.efeitos !== 'desligados') { raio.classList.remove('piscando'); void raio.offsetWidth; raio.classList.add('piscando'); }
      setTimeout(piscar, 7000 + Math.random() * 9000);
    };
    setTimeout(piscar, 4000);
  }
  return el;
}

// ---------------------------------------------------------------- Quíron e eventos

/** Avisos do Quíron e eventos do mestre, por cima de todas as telas. */
export function iniciarImersao({ sb, imersao }) {
  let mostrando = false;
  const fechados = new Set();
  let doServidor = [];

  function pergaminho(chave, texto) {
    mostrando = true;
    ConfigImersao.marcar(chave);
    tocar('quiron');
    const el = h('div', { class: 'pergaminho', role: 'status' },
      h('div', { class: 'texto-quiron', texto }), h('div', { class: 'assinatura', texto: 'Quíron' }));
    const fechar = () => { fechados.add(chave); el.classList.add('saindo'); setTimeout(() => { el.remove(); mostrando = false; }, 400); };
    el.addEventListener('click', fechar);
    document.body.append(el);
    setTimeout(fechar, 14_000);
  }

  function conferirQuiron() {
    if (!sb.sessao || mostrando) return;
    const a = doServidor.find((x) => !fechados.has(`q:${x.id}`) && !ConfigImersao.visto(`q:${x.id}`));
    if (a) { pergaminho(`q:${a.id}`, a.texto); return; }
    const f = falaDoMomento();
    if (f && !fechados.has(`r:${f.chave}`) && !ConfigImersao.visto(`r:${f.chave}`)) pergaminho(`r:${f.chave}`, f.texto);
  }

  async function buscarAvisos() {
    if (!sb.sessao || document.hidden) return;
    try { doServidor = await imersao.avisosQuiron(); } catch (_) { /* depois */ }
    conferirQuiron();
  }

  // Eventos
  let eventos = [];
  let aberto = null;
  let faixa = null;
  let telaEvento = null;
  let relogio = null;

  function sacudir() {
    const modo = ConfigImersao.efeitos;
    if (modo === 'desligados') return;
    const clarao = h('div', { class: `clarao-evento${modo === 'reduzidos' ? ' fraco' : ''}` });
    document.body.append(clarao);
    setTimeout(() => clarao.remove(), 1000);
    if (modo === 'completos') {
      const app = document.getElementById('app');
      app.classList.remove('tremendo'); void app.offsetWidth; app.classList.add('tremendo');
      setTimeout(() => app.classList.remove('tremendo'), 700);
    }
  }

  function desenhar() {
    const agora = Date.now();
    const e = eventos.find((x) => ativo(x, agora));
    if (!e) {
      if (faixa) { faixa.remove(); faixa = null; }
      if (telaEvento) { telaEvento.remove(); telaEvento = null; }
      aberto = null;
      return;
    }
    const [rotulo, , icone] = evento(e.tipo);
    const falta = tempo((ms(e.fim) - agora) / 1000);
    if (aberto === e.id) {
      if (faixa) { faixa.remove(); faixa = null; }
      if (!telaEvento) {
        const cont = h('div', { class: 'contagem', texto: falta });
        telaEvento = h('div', { class: `tela-evento evento-${e.tipo}`, role: 'alertdialog' },
          h('div', { class: 'foto-evento', style: { backgroundImage: `url(${img(`evento_${EVENTOS[e.tipo] ? e.tipo : 'alerta'}`)})` } }),
          e.tipo === 'tempestade' ? camadaClima('tempestade') : null,
          h('div', { class: 'veu-evento' }),
          h('div', { class: 'miolo-evento' },
            h('div', { class: 'icone-evento', texto: icone }),
            h('div', { class: 'rotulo-evento', texto: rotulo.toUpperCase() }),
            h('h2', { texto: e.titulo }),
            e.texto ? h('p', { texto: e.texto }) : null,
            cont,
            h('div', { class: 'suave pequeno', texto: 'para acabar' }),
            h('button', {
              type: 'button', class: 'botao largo', texto: 'Entendido',
              onclick: () => { aberto = null; telaEvento.remove(); telaEvento = null; desenhar(); },
            })));
        telaEvento.cont = cont;
        document.body.append(telaEvento);
      }
      telaEvento.cont.textContent = falta;
    } else {
      if (!faixa) {
        faixa = h('button', { type: 'button', class: 'faixa-evento', onclick: () => { aberto = e.id; desenhar(); } });
        document.body.append(faixa);
      }
      limpar(faixa, h('span', { texto: icone }), h('span', { class: 'cortar', texto: e.titulo }), h('b', { texto: falta }));
    }
  }

  async function buscarEventos() {
    if (!sb.sessao || document.hidden) return;
    try { eventos = await imersao.eventos(); } catch (_) { return; }
    const e = eventos.find((x) => ativo(x));
    if (e && !ConfigImersao.visto(`e:${e.id}`)) {
      ConfigImersao.marcar(`e:${e.id}`);
      aberto = e.id;
      tocar('trompa', 1);
      if (e.tipo === 'tempestade') tocarBase('trovao');
      tremer(true);
      sacudir();
    }
    desenhar();
  }

  setInterval(buscarEventos, 20_000);
  setInterval(buscarAvisos, 60_000);
  setInterval(conferirQuiron, 20_000);
  relogio = setInterval(() => { if (eventos.length) desenhar(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { buscarEventos(); buscarAvisos(); } });
  setTimeout(() => { buscarEventos(); buscarAvisos(); }, 1500);
  return () => clearInterval(relogio);
}

// ---------------------------------------------------------------- Mensagem de Íris

/** Névoa sobe e o arco-íris aparece por cima da tela. */
export function efeitoIris() {
  tocar('iris');
  const modo = ConfigImersao.efeitos;
  const el = h('div', { class: `efeito-iris ${modo}`, 'aria-hidden': 'true' },
    h('div', { class: 'nevoa', style: { backgroundImage: `url(${img('camada_neblina')})` } }),
    h('div', { class: 'arco', style: { backgroundImage: `url(${img('camada_arco_iris')})` } }));
  document.body.append(el);
  setTimeout(() => el.remove(), modo === 'desligados' ? 900 : 4200);
}

export function moedaComSaldo(saldo) {
  return h('span', { class: 'saldo-dracmas' }, h('img', { src: img('dracma'), alt: '' }), h('b', { texto: saldo == null ? '…' : String(saldo) }));
}

// ---------------------------------------------------------------- Mapa

function subtituloHora() {
  const a = agoraBrasilia();
  return `${PERIODOS[periodo()]} · ${String(a.hora).padStart(2, '0')}:${String(a.minuto).padStart(2, '0')}${recolher() ? ' · toque de recolher' : ''}`;
}

function topo(titulo, subtitulo, aoVoltar, direita = null) {
  return h('header', { class: 'barra-topo alta' }, botaoIcone('voltar', 'Voltar', aoVoltar),
    h('div', { class: 'titulo-chat' }, h('div', { class: 'nomes' },
      h('div', { class: 'nome cortar', texto: titulo }), subtitulo ? h('div', { class: 'suave pequeno cortar', texto: subtitulo }) : null)),
    direita);
}

export function telaMapa(app, ctx) {
  const { imersao, estado } = ctx;
  const sub = h('div', { class: 'suave pequeno cortar', texto: subtituloHora() });
  const cab = topo('Mapa do acampamento', null, () => ctx.voltar('feed'),
    estado.mestre ? h('button', { type: 'button', class: 'botao texto', texto: '📯 Painel', onclick: () => ctx.ir('acampamento/painel') }) : null);
  cab.querySelector('.nomes').append(sub);
  const rol = h('div', { class: 'rolagem' });
  limpar(app, h('div', { class: 'tela' }, cab, rol));
  limpar(rol, carregando());
  somAmbiente(ctx, periodo() === 'noite' ? 'amb_floresta_noite' : 'amb_floresta_dia');

  ctx.repetir(30_000, async () => {
    let lugares;
    try { lugares = await imersao.lugares(); } catch (e) {
      if (ctx.viva && !rol.querySelector('.mapa')) limpar(rol, aviso('Não deu para abrir o mapa', erroImersao(e)));
      return;
    }
    if (!ctx.viva) return;
    sub.textContent = subtituloHora();
    if (!lugares.length && !imersao.disponivel) {
      limpar(rol, aviso('O mapa ainda está sendo preparado', 'Ele aparece assim que o acampamento abrir os portões nesta versão.'));
      return;
    }
    const mapa = h('div', { class: 'mapa' }, h('img', { class: 'foto-mapa', src: img('mapa_acampamento'), alt: 'Mapa do acampamento' }));
    lugares.forEach((l) => {
      mapa.append(h('button', {
        type: 'button', class: 'marcador', style: { left: `${l.x * 100}%`, top: `${l.y * 100}%` },
        onclick: () => { tocarBase('clique'); ctx.ir(`lugar/${l.chave}`); },
      }, h('span', { texto: iconeClima(l.clima) }), h('span', { class: 'cortar', texto: l.nome }),
      l.presentes > 0 ? h('b', { texto: String(l.presentes) }) : null));
    });
    const linhas = [...lugares].sort((a, b) => a.ordem - b.ordem).map((l) => h('button', {
      type: 'button', class: 'linha-lugar', onclick: () => ctx.ir(`lugar/${l.chave}`),
    }, h('span', { class: 'icone-clima', texto: iconeClima(l.clima) }),
    h('span', { class: 'cheio' }, h('b', { texto: l.nome }), h('div', { class: 'suave pequeno', texto: rotuloClima(l.clima) + (l.presentes > 0 ? ` · ${l.presentes} por aqui` : '') })),
    h('span', { class: 'ouro-texto', texto: '›' })));
    const botao3d = h('button', { type: 'button', class: 'linha-lugar', onclick: () => { tocarBase('clique'); abrirAcampamento3D(ctx, lugares); } },
      h('span', { class: 'icone-clima', texto: '🧭' }),
      h('span', { class: 'cheio' }, h('b', { texto: 'Andar pelo acampamento em 3D' }), h('div', { class: 'suave pequeno', texto: 'Ande pelos chalés, a arena, o lago e até o Acampamento Júpiter.' })),
      h('span', { class: 'ouro-texto', texto: '›' }));
    limpar(rol, botao3d, mapa, h('p', { class: 'suave pequeno', style: { padding: '12px 16px' }, texto: 'Toque num lugar para entrar, ver quem está lá e conversar.' }), ...linhas);
  }, true);
}

// 1.26: passeio em 3D pelo acampamento, numa tela cheia por cima do app.
function abrirAcampamento3D(ctx, lugares) {
  const quadro = h('iframe', {
    src: `acampamento3d/index.html?v=145${Preferencias.som && ConfigImersao.ambiente ? '' : '&som=0'}`, title: 'Acampamento em 3D', allow: 'fullscreen',
    style: { display: 'block', width: '100%', height: '100%', border: '0', background: '#0B1026' },
  });
  const capa = h('div', {
    style: { position: 'fixed', inset: '0', zIndex: '9999', background: '#0B1026', boxSizing: 'border-box', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' },
  }, quadro);
  const dados = (lugares || []).map((l) => ({ chave: l.chave, presentes: l.presentes || 0 }));
  // O 3D tem o próprio som: o do mapa fica em silêncio enquanto ele está aberto.
  const silencio = Ambiente.pedir(null);
  const fechar = () => { window.removeEventListener('message', ouvir); capa.remove(); Ambiente.soltar(silencio); };
  function ouvir(ev) {
    if (ev.source !== quadro.contentWindow || !ev.data) return;
    const { iris3d, chave } = ev.data;
    if (iris3d === 'pronto') quadro.contentWindow.postMessage({ iris3dLugares: dados }, '*');
    else if (iris3d === 'voltar') fechar();
    else if (iris3d === 'lugar' && typeof chave === 'string' && /^[a-z0-9-]{1,40}$/.test(chave)) { fechar(); ctx.ir(`lugar/${chave}`); }
  }
  window.addEventListener('message', ouvir);
  document.body.append(capa);
}

export function telaLugar(app, ctx, chave) {
  const { imersao, estado } = ctx;
  const eu = estado.ativo;
  let lugar = null;
  let mensagens = null;
  let soltarSom = null;
  const cab = topo('Acampamento', null, () => ctx.voltar('mapa'));
  const clima = h('div', { class: 'fundo-lugar' });
  const vista = h('div', { class: 'vista-lugar' });
  const presentes = h('div', { class: 'presentes' });
  const lista = h('div', { class: 'mensagens' });
  const rol = h('div', { class: 'rolagem' }, vista, presentes, lista);
  const texto = h('textarea', { rows: 1, maxlength: 500, placeholder: eu ? `Falar como ${eu.nome}...` : '', class: 'cheio' });
  const enviar = h('button', { type: 'button', class: 'botao-enviar pronto', 'aria-label': 'Enviar', texto: '➤' });
  const barra = h('div', { class: 'barra-envio chat' }, h('div', { class: 'linha-envio' }, texto, enviar));
  limpar(app, h('div', { class: 'tela tela-lugar' }, clima, cab, rol, eu ? h('div', { class: 'rodape-chat' }, barra) : null));
  limpar(lista, carregando());

  if (eu) {
    imersao.entrar(eu.id, chave).catch(() => {});
    ctx.aoSair(() => { imersao.sair(eu.id).catch(() => {}); });
  }

  function trocarSom() {
    const nome = (lugar && somClima(lugar.clima)) || somLugar(chave, periodo() === 'noite');
    if (soltarSom && soltarSom.nome === nome) return;
    if (soltarSom) soltarSom();
    soltarSom = somAmbiente(ctx, nome);
    soltarSom.nome = nome;
  }
  trocarSom();

  function desenharLugar() {
    if (!lugar) return;
    cab.querySelector('.nome').textContent = lugar.nome;
    const nomes = cab.querySelector('.nomes');
    nomes.querySelectorAll('.suave').forEach((x) => x.remove());
    nomes.append(h('div', { class: 'suave pequeno cortar', texto: `${iconeClima(lugar.clima)} ${rotuloClima(lugar.clima)} · ${subtituloHora()}` }));
    limpar(vista,
      h('div', { class: 'recorte', style: { backgroundImage: `url(${img('mapa_acampamento')})`, backgroundPosition: `${lugar.x * 100}% ${lugar.y * 100}%` } }),
      h('div', { class: 'descricao-lugar', texto: lugar.descricao || '' }));
    limpar(clima, camadaClima(lugar.clima));
    trocarSom();
  }

  function linha(m) {
    const p = m.personagem || {};
    const minha = eu && m.de === eu.id;
    const caixa = h('div', { class: `msg-lugar${minha ? ' minha' : ''}` },
      h('div', { class: 'cabeca' }, h('b', { style: { color: CORES[p.lado === 'Héresis' ? 'heresis' : p.lado === 'Olimpo' ? 'ouro' : 'neutro'] || '' }, texto: p.nome || 'Campista' }),
        h('span', { class: 'suave pequeno', texto: ` ${horaSo(m.criado_em)}` })),
      h('div', { texto: m.texto }));
    const el = h('div', { class: 'linha-msg-lugar' }, avatar(p.foto_url, p.nome || '?', p.lado, 36, () => ctx.ir(`perfil/${m.de}`)), caixa);
    if (minha || estado.mestre) {
      aoSegurar(caixa, () => confirmar('Apagar mensagem?', 'Ela some para todo mundo neste lugar.', 'Apagar', async () => {
        try { await imersao.apagarMensagem(m.id); mensagens = mensagens.filter((x) => x.id !== m.id); desenharMensagens(); } catch (e) { avisoRapido(erroImersao(e)); }
      }));
    }
    return el;
  }

  function desenharMensagens() {
    if (!mensagens) return;
    const perto = rol.scrollHeight - rol.scrollTop - rol.clientHeight < 160;
    if (!mensagens.length) limpar(lista, h('p', { class: 'suave', style: { padding: '16px' }, texto: 'Ainda ninguém falou nada aqui. Que tal começar?' }));
    else limpar(lista, mensagens.map(linha));
    if (perto) requestAnimationFrame(() => { rol.scrollTop = rol.scrollHeight; });
  }

  async function falar() {
    const t = texto.value.trim();
    if (!t || enviar.disabled) return;
    enviar.disabled = true;
    try {
      await imersao.falar(eu.id, chave, t);
      texto.value = '';
      tocarBase('envio');
      mensagens = await imersao.mensagens(chave);
      if (ctx.viva) { desenharMensagens(); rol.scrollTop = rol.scrollHeight; }
    } catch (e) { tocarBase('erro'); avisoRapido(erroImersao(e)); }
    enviar.disabled = false;
  }
  enviar.addEventListener('click', falar);
  texto.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); falar(); } });

  ctx.repetir(20_000, async () => {
    const ls = await imersao.lugares();
    const l = ls.find((x) => x.chave === chave);
    if (!ctx.viva) return;
    if (l) { lugar = l; desenharLugar(); }
    const ps = await imersao.presentes(chave);
    if (!ctx.viva) return;
    limpar(presentes, h('span', { class: 'suave pequeno', texto: ps.length ? 'Aqui agora:' : 'Ninguém por aqui agora.' }),
      ps.map((p) => h('button', { type: 'button', class: 'presente', onclick: () => ctx.ir(`perfil/${p.id}`) },
        avatar(p.foto_url, p.nome, p.lado, 34), h('span', { texto: (p.nome || '').split(' ')[0] }))));
  }, true);

  ctx.repetir(6_000, async () => {
    const novas = await imersao.mensagens(chave);
    if (!ctx.viva) return;
    if (mensagens && novas.length > mensagens.length && novas[novas.length - 1].de !== (eu && eu.id)) tocarBase('chegada');
    const mudou = !mensagens || novas.length !== mensagens.length || (novas.length && novas[novas.length - 1].id !== mensagens[mensagens.length - 1].id);
    mensagens = novas;
    if (mudou) desenharMensagens();
  }, true);
}

// ---------------------------------------------------------------- Painel do mestre

function chips(opcoes, escolhido, aoEscolher) {
  const el = h('div', { class: 'chips' });
  const desenhar = (atual) => limpar(el, opcoes.map(([v, r]) => h('button', {
    type: 'button', class: `chip${v === atual ? ' ativo' : ''}`, texto: r, onclick: () => { aoEscolher(v); desenhar(v); },
  })));
  desenhar(escolhido);
  return el;
}

export function telaPainelAcampamento(app, ctx) {
  const { imersao, estado, repos } = ctx;
  const rol = h('div', { class: 'rolagem painel-acampamento' });
  limpar(app, h('div', { class: 'tela' }, topo('Painel do acampamento', 'Só o mestre vê esta tela', () => ctx.voltar('mapa')), rol));
  if (!estado.mestre) { limpar(rol, aviso('Só o mestre pode abrir o painel')); return; }
  let lugares = []; let eventos = []; let avisos = []; let personagens = [];
  const recado = h('div', { class: 'recado', hidden: true });
  let ocupado = false;

  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try { recado.textContent = await acao(); } catch (e) { tocarBase('erro'); recado.textContent = erroImersao(e); }
    recado.hidden = false;
    ocupado = false;
    await recarregar();
  }

  const secao = (titulo, ...filhos) => h('section', { class: 'secao-painel' }, h('h3', { texto: titulo }), ...filhos);

  // Evento
  let tipo = 'monstro'; let minutos = 15; let ondeEvento = '';
  const titulo = campo({ rotulo: 'Título', valor: EVENTOS.monstro[1], max: 60 });
  const textoEv = campo({ rotulo: 'O que está acontecendo (opcional)', max: 280, multilinha: true });
  const chipsTipo = chips(Object.entries(EVENTOS).map(([k, v]) => [k, v[0]]), tipo, (v) => {
    if (!titulo.entrada.value.trim() || titulo.entrada.value === EVENTOS[tipo][1]) titulo.entrada.value = EVENTOS[v][1];
    tipo = v;
  });
  const listaEventos = h('div', {});
  const ondeEventoEl = h('div', {});
  const secEvento = secao('Evento para todos', chipsTipo, titulo.el, textoEv.el,
    h('div', { class: 'suave pequeno', texto: 'Duração' }),
    chips([5, 10, 15, 30, 60, 120].map((m) => [m, `${m} min`]), minutos, (v) => { minutos = v; }),
    h('div', { class: 'suave pequeno', texto: 'Onde (opcional)' }), ondeEventoEl,
    h('button', {
      type: 'button', class: 'botao perigo largo', texto: 'Disparar para todos',
      onclick: () => {
        const t = titulo.entrada.value.trim();
        if (!t) return;
        confirmar('Confirmar', `Disparar "${t}" para todos os jogadores por ${minutos} minutos? A tela de todo mundo vai tremer.`, 'Disparar',
          () => executar(async () => { await imersao.dispararEvento(tipo, t, textoEv.entrada.value, minutos, ondeEvento); return 'Evento disparado.'; }));
      },
    }), listaEventos);

  // Clima
  let lugarClima = '*'; let clima = 'chuva'; let horasClima = 3;
  const lugarClimaEl = h('div', {});
  const secClima = secao('Clima', lugarClimaEl,
    chips([['', 'Automático'], ...Object.entries(CLIMA).map(([k, v]) => [k, `${v[1]} ${v[0]}`])], clima, (v) => { clima = v; }),
    chips([1, 3, 6, 12, 24].map((x) => [x, `${x}h`]), horasClima, (v) => { horasClima = v; }),
    h('button', {
      type: 'button', class: 'botao largo', texto: 'Mudar clima',
      onclick: () => executar(async () => { await imersao.mudarClima(lugarClima, clima, horasClima); return 'Clima atualizado.'; }),
    }));

  // Quíron
  let horasQuiron = 12;
  const textoQ = campo({ rotulo: 'O que o Quíron vai dizer', max: 200, multilinha: true });
  const listaAvisos = h('div', {});
  const secQuiron = secao('Aviso do Quíron', textoQ.el,
    chips([1, 6, 12, 24, 72].map((x) => [x, `${x}h`]), horasQuiron, (v) => { horasQuiron = v; }),
    h('button', {
      type: 'button', class: 'botao largo', texto: 'Publicar aviso',
      onclick: () => {
        const t = textoQ.entrada.value.trim();
        if (!t) return;
        confirmar('Confirmar', `Publicar este aviso do Quíron para todos?\n\n"${t}"`, 'Publicar',
          () => executar(async () => { await imersao.avisoDoQuiron(t, horasQuiron); textoQ.entrada.value = ''; return 'Aviso publicado.'; }), false);
      },
    }), listaAvisos);

  // Dracmas
  let escolhido = null;
  const busca = campo({ rotulo: 'Personagem', max: 60 });
  const achados = h('div', {});
  const valor = campo({ rotulo: 'Quantia (- tira)', valor: '5', max: 5 });
  const nota = campo({ rotulo: 'Motivo', max: 120 });
  busca.entrada.addEventListener('input', () => {
    escolhido = null;
    const t = busca.entrada.value.trim().toLowerCase();
    limpar(achados, !t ? [] : personagens.filter((p) => p.nome.toLowerCase().includes(t)).slice(0, 5).map((p) => h('button', {
      type: 'button', class: 'linha-lugar', onclick: () => { escolhido = p; busca.entrada.value = p.nome; limpar(achados); },
    }, avatar(p.foto_url, p.nome, p.lado, 28), h('span', { texto: p.nome }))));
  });
  const secDracmas = secao('Dar ou tirar dracmas', busca.el, achados, h('div', { class: 'linha-campos' }, valor.el, nota.el),
    h('button', {
      type: 'button', class: 'botao largo', texto: 'Confirmar dracmas',
      onclick: () => {
        const v = parseInt(valor.entrada.value, 10);
        if (!escolhido || !v) { avisoRapido('Escolha o personagem e a quantia.'); return; }
        const p = escolhido;
        executar(async () => { const s = await imersao.darDracmas(p.id, v, nota.entrada.value); tocar('moeda'); return `${p.nome} agora tem ${textoDracmas(s)}.`; });
      },
    }));

  limpar(rol, recado, secEvento, secClima, secQuiron, secDracmas);

  async function recarregar() {
    [lugares, eventos, avisos] = await Promise.all([
      imersao.lugares().catch(() => lugares), imersao.eventos().catch(() => eventos), imersao.avisosQuiron().catch(() => avisos),
    ]);
    if (!personagens.length) personagens = await repos.personagens.todos().catch(() => []);
    if (!ctx.viva) return;
    limpar(ondeEventoEl, chips([['', 'Todo o acampamento'], ...lugares.map((l) => [l.chave, l.nome])], ondeEvento, (v) => { ondeEvento = v; }));
    limpar(lugarClimaEl, chips([['*', 'Todos os lugares'], ...lugares.map((l) => [l.chave, l.nome])], lugarClima, (v) => { lugarClima = v; }));
    limpar(listaEventos, eventos.filter((e) => ativo(e)).map((e) => h('div', { class: 'linha-item' },
      h('span', { class: 'cheio', texto: `${e.titulo} · termina às ${horaSo(e.fim)}` }),
      h('button', { type: 'button', class: 'botao texto', texto: 'Encerrar', onclick: () => executar(async () => { await imersao.encerrarEvento(e.id); return 'Evento encerrado.'; }) }))));
    limpar(listaAvisos, avisos.map((a) => h('div', { class: 'linha-item' }, h('span', { class: 'cheio', texto: a.texto }),
      h('button', { type: 'button', class: 'botao texto', texto: 'Apagar', onclick: () => executar(async () => { await imersao.apagarAvisoDoQuiron(a.id); return 'Aviso apagado.'; }) }))));
  }
  recarregar();
}

// ---------------------------------------------------------------- Perfil

/** Saldo de dracmas e extrato (só o dono e o mestre veem). */
export function dracmasNoPerfil(imersao, personagemId) {
  const el = h('div', { class: 'dracmas-perfil', hidden: true });
  imersao.saldo(personagemId).then((s) => {
    if (s == null) return;
    el.hidden = false;
    const extrato = h('div', { class: 'extrato', hidden: true });
    let carregado = false;
    const botao = h('button', {
      type: 'button', class: 'pilula-dracmas',
      onclick: async () => {
        extrato.hidden = !extrato.hidden;
        if (!extrato.hidden && !carregado) {
          carregado = true;
          limpar(extrato, carregando(true));
          const l = await imersao.extrato(personagemId).catch(() => []);
          limpar(extrato, l.length ? l.map((x) => h('div', { class: 'linha-item' },
            h('span', { class: 'cheio cortar', texto: (MOTIVOS[x.motivo] || x.motivo) + (x.nota ? ` · ${x.nota}` : '') }),
            h('b', { class: x.valor >= 0 ? 'ouro-texto' : 'heresis-texto', texto: (x.valor > 0 ? '+' : '') + x.valor })))
            : h('div', { class: 'suave pequeno', texto: 'Nada por aqui ainda.' }));
        }
      },
    }, moedaComSaldo(s), h('span', { class: 'suave pequeno', texto: s === 1 ? ' dracma' : ' dracmas' }));
    limpar(el, botao, extrato);
  }).catch(() => {});
  return el;
}

/** Chaves de som ambiente e efeitos de tela. */
export function painelImersao() {
  const efeitos = h('div', { class: 'chips' });
  const desenhar = () => limpar(efeitos, [['completos', 'Completos'], ['reduzidos', 'Reduzidos'], ['desligados', 'Desligados']].map(([v, r]) => h('button', {
    type: 'button', class: `chip${ConfigImersao.efeitos === v ? ' ativo' : ''}`, texto: r, onclick: () => { ConfigImersao.efeitos = v; desenhar(); },
  })));
  desenhar();
  return h('div', {},
    interruptor('🌊 Som ambiente', ConfigImersao.ambiente, (v) => { ConfigImersao.ambiente = v; }),
    h('div', { class: 'suave pequeno', style: { margin: '8px 0 4px' }, texto: '✨ Efeitos de tela (tremor, clarão e animações)' }),
    efeitos);
}

/** Conversa com a cara do chalé de quem está do outro lado. */
export function vestirConversa(ctx, tela, outro) {
  const t = temaChale(outro);
  tela.classList.add('conversa-chale');
  tela.style.setProperty('--cor-chale', t.cor);
  tela.style.setProperty('--cor-chale-clara', t.corClara);
  tela.prepend(h('div', { class: 'fundo-chale', style: { backgroundImage: `url(${img(t.fundo)})` } }));
  somAmbiente(ctx, t.som);
  return t;
}

export function mostrarErroImersao(e) { avisoRapido(erroImersao(e)); }
export { dialogo };
