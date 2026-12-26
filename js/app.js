// Íris · New Gen — versão web (iPhone e qualquer navegador).
// Mesmo servidor, mesmas contas e mesmas funções do app Android 1.15.

import {
  Supabase, criarRepos, mensagemAmigavel, ConfirmeEmail, SessaoExpirada,
  LADOS, DEUSES, totalComentarios, reacaoDe, resumoReacoes, Marcacoes, normalizarTipo, LIMITE_BYTES,
  totalRts, rtDe, chaveLista, momento, problemaNoPost, tituloDivindade,
} from './api.js?v=145';
import {
  h, limpar, icone, botaoIcone, avatar, seloLado, descricaoProgenitor, carregando, aviso, tempoRelativo,
  dialogo, confirmar, verImagem, avisoRapido, campo, crescer, escolherArquivo, prepararImagem,
  recorteQuadrado, corDoLado, comAlfa, CORES, aoSegurar, menuAcoes, copiarTexto,
} from './ui.js?v=145';
import { telaChat } from './chat.js?v=145';
import { criarGrupos, ehGrupo, linhaDoGrupo, telaGrupo } from './grupo.js?v=145'; // 1.43
import { telaDadosGrupo } from './grupo-dados.js?v=145';
import { telaElenco, telaElencoChat, cartaoContatosAutomaticos, cartaoTitular } from './elenco.js?v=145';
import { iniciarCronos } from './cronos.js?v=145';
import {
  criarImersao, ceuDoAcampamento, iniciarImersao, telaMapa, telaLugar, telaPainelAcampamento,
  temaChale, dracmasNoPerfil, painelImersao,
} from './imersao.js?v=145';
import {
  abaMissoes, cartaoMissaoNoPost, celebrar, seloMissao, linhaTorcida, comentarioTorcida, fasNoPerfil,
} from './missoes.js?v=145';
import {
  tocar, tremer, ceuEstrelado, textoRico, aoTocarDuas, coracaoPulando, compartilhar, esqueletoFeed,
  interruptor, Preferencias, trovao,
} from './efeitos.js?v=145';
import { telaSimbolo } from './simbolo.js?v=145';
import { telaArvore } from './arvore.js?v=145';
import { topoDoFeed } from './topo.js?v=145';
import { abrirCarteirinha } from './carteirinha.js?v=145';

export const VERSAO = '1.45';
const SERVIDOR = 'https://fpkwybioawkvqxokygch.supabase.co';
const CHAVE = 'sb_publishable_KeZAL9zM4pxfUW2yflmPDg_3gFvAEa4';
const EMOJIS_REACAO = ['❤️', '😂', '😮', '😢', '😡', '🔥', '⚡', '👍'];

// ---------------------------------------------------------------- Guarda local

const guarda = (chave) => ({
  carregar() { try { return JSON.parse(localStorage.getItem(chave)); } catch (_) { return null; } },
  salvar(v) { try { if (v == null) localStorage.removeItem(chave); else localStorage.setItem(chave, JSON.stringify(v)); } catch (_) { /* cheio */ } },
});
const guardaSessao = guarda('iris.sessao');
const guardaAtivo = guarda('iris.ativo');

const sb = new Supabase({ url: SERVIDOR, chave: CHAVE, guarda: guardaSessao });
const repos = criarRepos(sb);
const imersao = criarImersao(sb); // 1.16
const grupos = criarGrupos(sb); // 1.43

export const estado = {
  ativo: guardaAtivo.carregar(),
  mestre: false,
  autoEscolhaFeita: false,
  naoLidas: 0,
  versaoFeed: 0,
  feed: null, // lista do feed guardada para voltar no mesmo ponto
  campistas: null,
  campistasEm: 0,
  divindades: {}, // 1.15: personagem_id -> deus
  silenciadas: new Set(), // divindades cujos raios eu não quero receber
  grupoAberto: null, // 1.43: a última conversa de grupo, para voltar no mesmo ponto
  marinaExplicou: false,
};

/** 1.15: quem é divindade e quem eu silenciei. Servidor sem a 1.15: fica vazio. */
export async function carregarDivindades() {
  if (!sb.sessao) return;
  try { estado.divindades = await repos.divindades.todas(); } catch (_) { /* segue sem */ }
  try { estado.silenciadas = await repos.divindades.silenciadas(); } catch (_) { /* segue sem */ }
}
export const deusDe = (id) => (id && estado.divindades[id]) || null;

/** Selo "⚡ Divindade" ao lado do nome. */
export function seloDivindade() { return h('span', { class: 'selo-divindade', texto: '⚡ Divindade' }); }

function definirAtivo(p) {
  estado.ativo = p || null;
  guardaAtivo.salvar(p || null);
  estado.feed = null;
  estado.naoLidas = 0;
  estado.grupoAberto = null;
}

async function campistas() {
  if (estado.campistas && Date.now() - estado.campistasEm < 60_000) return estado.campistas;
  try {
    estado.campistas = await repos.personagens.todos();
    estado.campistasEm = Date.now();
  } catch (_) { /* fica com o que tinha */ }
  return estado.campistas || [];
}

async function conferirMestre() {
  estado.mestre = sb.sessao ? await repos.sistema.ehMestre() : false;
  carregarDivindades();
}

// ---------------------------------------------------------------- Rotas

const app = document.getElementById('app');
let telaAtual = null; // { fim: [] }

function rota() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return partes;
}

export function ir(caminho, trocar = false) {
  const alvo = `#/${caminho}`;
  const n = (history.state && history.state.n) || 0;
  if (trocar) history.replaceState({ n }, '', alvo);
  else history.pushState({ n: n + 1 }, '', alvo);
  mostrar();
}

function voltar(padrao = 'feed') {
  if (history.state && history.state.n > 0) history.back(); else ir(padrao, true);
}
window.addEventListener('popstate', () => mostrar());

/** Contexto que cada tela recebe: some tudo quando a tela muda. */
function novoContexto() {
  const fim = [];
  let viva = true;
  const ctx = {
    sb, repos, imersao, grupos, estado, ir, voltar, definirAtivo, campistas,
    get viva() { return viva; },
    aoSair(fn) { fim.push(fn); },
    repetir(ms, fn, imediato = false) {
      let parado = false;
      let t = null;
      const passo = async () => {
        if (parado) return;
        if (!document.hidden) { try { await fn(); } catch (_) { /* tenta de novo depois */ } }
        if (!parado) t = setTimeout(passo, ms);
      };
      t = setTimeout(passo, imediato ? 0 : ms);
      fim.push(() => { parado = true; clearTimeout(t); });
    },
    encerrar() { viva = false; fim.splice(0).forEach((f) => { try { f(); } catch (_) { /* nada */ } }); },
  };
  return ctx;
}

const PRECISA_ATIVO = new Set(['feed', 'campistas', 'missoes', 'mensagens', 'eu', 'post', 'perfil', 'chat', 'grupo', 'elenco', 'mapa', 'lugar', 'acampamento', 'simbolo', 'arvore']);

function mostrar() {
  if (telaAtual) telaAtual.encerrar();
  document.getElementById('camada').replaceChildren();
  document.querySelectorAll('.menu-emojis-fundo').forEach((x) => x.remove());
  const r = rota();
  const nome = r[0] || '';
  if (!sb.sessao) {
    if (nome !== 'entrar') return ir('entrar', true);
  } else if (nome === 'entrar' || nome === '') {
    return ir(estado.ativo ? 'feed' : 'escolher', true);
  } else if (PRECISA_ATIVO.has(nome) && !estado.ativo) {
    return ir('escolher', true);
  }
  const ctx = novoContexto();
  telaAtual = ctx;
  app.scrollTop = 0;
  switch (nome) {
    case 'entrar': return telaEntrar(ctx);
    case 'escolher': return telaEscolher(ctx);
    case 'personagem': return telaEditarPersonagem(ctx, r[1] === 'editar' ? r[2] : null);
    case 'feed': case 'campistas': case 'missoes': case 'mensagens': case 'eu': return telaPrincipal(ctx, nome);
    case 'post':
      if (r[1] === 'novo') return telaNovoPost(ctx);
      if (r[1] === 'missao') return telaNovoPost(ctx, r[2]);
      return telaPost(ctx, r[1]);
    case 'perfil': return telaPerfil(ctx, r[1]);
    case 'chat': return ehGrupo(r[1]) ? telaGrupo(app, ctx, r[1]) : telaChat(app, ctx, r[1]);
    case 'grupo': return ehGrupo(r[1]) ? telaDadosGrupo(app, ctx, r[1]) : ir('mensagens', true);
    case 'elenco': return r[1] ? telaElencoChat(app, ctx, r[1]) : telaElenco(app, ctx);
    case 'mapa': return telaMapa(app, ctx);
    case 'lugar': return r[1] ? telaLugar(app, ctx, r[1]) : ir('mapa', true);
    case 'acampamento': return telaPainelAcampamento(app, ctx);
    case 'simbolo': return telaDoSimbolo(ctx, r[1]);
    case 'arvore': return r[1] ? telaArvore(app, ctx, r[1]) : ir('eu', true); // 1.24
    default: return ir('feed', true);
  }
}

// ---------------------------------------------------------------- Peças comuns

function barraTopo({ titulo, voltar: aoVoltar, fechar: aoFechar, direita, ouro = false, centro = false, alta = false }) {
  return h('header', { class: `barra-topo${alta ? ' alta' : ''}` },
    aoVoltar ? botaoIcone('voltar', 'Voltar', aoVoltar) : aoFechar ? botaoIcone('fechar', 'Cancelar', aoFechar) : (centro ? h('div', { class: 'lado-vazio' }) : null),
    typeof titulo === 'string' || titulo == null
      ? h('div', { class: `titulo${ouro ? ' ouro' : ''}${centro ? ' centralizado' : ''}`, texto: titulo || '' })
      : titulo,
    direita || (centro ? h('div', { class: 'lado-vazio' }) : null));
}

function erroTexto(e) { return mensagemAmigavel(e); }

/** Deixa as marcações @Nome em dourado e os links clicáveis. */
function textoComMarcacoes(texto, nomes) {
  return textoRico(texto, Marcacoes.trechos(texto, nomes));
}

function escolherEmoji(ancora, atual, aoEscolher) {
  const r = ancora.getBoundingClientRect();
  const fundo = h('div', { class: 'menu-emojis-fundo', onclick: (e) => { if (e.target === fundo) fundo.remove(); } });
  const menu = h('div', { class: 'menu-emojis', role: 'menu' }, EMOJIS_REACAO.map((e) => h('button', {
    type: 'button', class: `emoji${e === atual ? ' escolhido' : ''}`, texto: e, 'aria-label': `Reagir ${e}`,
    onclick: (ev) => { ev.stopPropagation(); fundo.remove(); tocar('pop'); tremer(); aoEscolher(e); },
  })));
  fundo.append(menu);
  document.body.append(fundo);
  const largura = menu.offsetWidth;
  const esquerda = Math.max(8, Math.min(r.left, window.innerWidth - largura - 8));
  const acima = r.top - menu.offsetHeight - 8;
  menu.style.left = `${esquerda}px`;
  menu.style.top = `${acima > 8 ? acima : r.bottom + 8}px`;
}

/**
 * O vídeo só baixa quando a pessoa toca. Antes todo desenho do feed pedia cada vídeo de novo
 * (um iPhone chegou a baixar 493 MB num dia, e isso gasta a cota do servidor). [abertos] guarda
 * os que já foram abertos, para o redesenho não parar o vídeo.
 */
function videoNoPost(url, abertos, chave) {
  const pronto = abertos && abertos.get(chave);
  if (pronto) return pronto;
  const capa = h('button', { type: 'button', class: 'video-capa', 'aria-label': 'Assistir ao vídeo' },
    h('span', { class: 'video-capa-play' }, icone('play')),
    h('span', { class: 'pequeno', texto: 'Toque para assistir' }));
  capa.addEventListener('click', (e) => {
    e.stopPropagation();
    const v = h('video', { class: 'imagem video', src: url, controls: true, playsinline: true, autoplay: true, preload: 'metadata', onclick: (ev) => ev.stopPropagation() });
    if (abertos) abertos.set(chave, v);
    capa.replaceWith(v);
    v.play().catch(() => {});
  });
  return capa;
}

function cartaoPost(post, { euId, podeApagar, aoReagir, aoAbrir, aoPerfil, aoApagar, animar = false, aoRt = null, aoPerfilRt = null, missao = null, raios = [], aoRaio = null, videos = null, chaveVideo = null }) {
  const autor = post.personagem || {};
  const deusAutor = deusDe(post.personagem_id);
  const souDivindade = !!deusDe(euId) && post.personagem_id !== euId;
  const minha = reacaoDe(post, euId);
  const outros = resumoReacoes(post).map(([e]) => e).filter((e) => e !== minha).slice(0, 3);
  const botaoReagir = h('button', {
    type: 'button', class: `reagir${minha ? ' minha' : ''}`, 'aria-label': 'Reagir', disabled: !euId,
    onclick: (e) => { e.stopPropagation(); escolherEmoji(botaoReagir, minha, aoReagir); },
  },
  minha ? h('span', { class: 'emoji-meu', texto: minha }) : icone('coracao'),
  outros.length ? h('span', { class: 'emoji-outros', texto: outros.join('') }) : null,
  h('span', { class: 'num', texto: String((post.reacoes || []).length) }));

  let midia = null;
  if (post.imagem_url) {
    midia = h('img', {
      class: 'imagem toque', src: post.imagem_url, alt: 'Imagem do post', loading: 'lazy', decoding: 'async',
      onclick: (e) => { e.stopPropagation(); verImagem(post.imagem_url); },
    });
  } else if (post.video_url) {
    midia = videoNoPost(post.video_url, videos, chaveVideo);
  }

  const nomeAutor = autor.nome || 'Campista';
  const textoPost = (post.texto || '').trim();
  const repartir = async () => {
    const r = await compartilhar(`${nomeAutor} no Íris`, textoPost || '(post com imagem)');
    if (r === 'copiado') avisoRapido('Texto copiado para mandar onde quiser.');
    else if (r === 'falhou') avisoRapido('Não deu para compartilhar.');
  };
  const deiRt = rtDe(post, euId);
  const art = h('article', { class: `post${aoAbrir ? ' toque' : ''}${animar ? ' entrar' : ''}${raios.length ? ' eletrico' : ''}` },
    post.rtPor ? h('div', {
      class: `pequeno suave rt-de${aoPerfilRt ? ' toque' : ''}`, texto: `🔁 ${post.rtPor.nome} repostou · ${tempoRelativo(momento(post))}`,
      onclick: aoPerfilRt ? (e) => { e.stopPropagation(); aoPerfilRt(post.rtPor.id); } : null,
    }) : null,
    h('div', { class: 'autor' },
      avatar(autor.foto_url, autor.nome || '?', autor.lado || '', 42, aoPerfil),
      h('div', { class: `nomes${aoPerfil ? ' toque' : ''}`, onclick: aoPerfil ? (e) => { e.stopPropagation(); aoPerfil(); } : null },
        h('div', { class: 'nome-com-selo' }, h('div', { class: 'nome cortar', texto: autor.nome || 'Campista' }), deusAutor ? seloDivindade() : null),
        h('div', { class: 'pequeno suave cortar', texto: `${deusAutor ? tituloDivindade(deusAutor) : (autor.progenitor || '')} · ${tempoRelativo(post.criado_em)}` })),
      autor.lado ? seloLado(autor.lado) : null),
    missao ? seloMissao(missao) : null,
    post.texto && post.texto.trim() ? h('div', { class: 'corpo' }, textoRico(post.texto)) : null,
    midia,
    missao ? linhaTorcida(missao) : null,
    h('div', { class: 'acoes' },
      botaoReagir,
      h('button', {
        type: 'button', class: 'botao-icone', 'aria-label': 'Comentar',
        onclick: (e) => { e.stopPropagation(); if (aoAbrir) aoAbrir(); },
      }, icone('comentar')),
      h('span', { class: 'num', texto: String(totalComentarios(post) + ((missao && missao.comentarios) || 0)) }),
      aoRt || totalRts(post) ? h('button', {
        type: 'button', class: `botao-icone rt${deiRt ? ' minha' : ''}`, 'aria-label': deiRt ? 'Desfazer RT' : 'Dar RT', disabled: !aoRt,
        onclick: (e) => { e.stopPropagation(); tocar('pop'); tremer(); if (aoRt) aoRt(); },
      }, h('span', { texto: '🔁' }), h('span', { class: 'num', texto: String(totalRts(post)) })) : null,
      // 1.15: raio. A divindade lança; os outros tocam para ver o raio cair de novo.
      raios.length || (souDivindade && aoRaio) ? h('button', {
        type: 'button', class: 'botao-icone raio-chip', 'aria-label': souDivindade ? 'Lançar raio' : 'Ver o raio',
        onclick: (e) => {
          e.stopPropagation();
          if (souDivindade && aoRaio) aoRaio(art); else trovao(art);
        },
      }, h('span', { texto: '⚡' }), h('span', { class: 'num', texto: raios.length ? String(raios.length) : 'Raio' })) : null,
      h('button', {
        type: 'button', class: 'botao-icone', 'aria-label': 'Compartilhar',
        onclick: (e) => { e.stopPropagation(); repartir(); },
      }, icone('compartilhar')),
      h('span', { class: 'espaco' }),
      podeApagar ? h('button', {
        type: 'button', class: 'botao-icone', 'aria-label': 'Apagar',
        onclick: (e) => {
          e.stopPropagation();
          confirmar('Apagar este post?', 'Ele some do feed de todo mundo.', 'Apagar', aoApagar);
        },
      }, icone('lixo')) : null));

  aoTocarDuas(art, () => {
    if (!euId) return;
    coracaoPulando(art);
    tocar('coracao');
    tremer();
    if (minha !== '❤️') aoReagir('❤️');
  }, aoAbrir);
  aoSegurar(art, () => {
    tremer();
    menuAcoes(nomeAutor, [
      textoPost ? { texto: 'Copiar texto', aoClicar: async () => { avisoRapido(await copiarTexto(textoPost) ? 'Texto copiado.' : 'Não deu para copiar.'); } } : null,
      { texto: 'Compartilhar', aoClicar: repartir },
      aoAbrir ? { texto: 'Abrir comentários', aoClicar: aoAbrir } : null,
    ]);
  });
  return art;
}

/** Cópia do post com a reação de [eu] trocada (null tira). */
function comReacao(post, eu, emoji) {
  const outras = (post.reacoes || []).filter((r) => r.personagem_id !== eu);
  return { ...post, reacoes: emoji ? [...outras, { emoji, personagem_id: eu }] : outras };
}

/** Lista de posts (feed geral ou de um personagem), com mais posts ao rolar. */
function listaPosts(ctx, { personagemId = null, guardada = null, onde, rolagem, aoMudar, topoLista = null }) {
  const m = guardada || { posts: null, acabou: false, erro: null, carregandoMais: false, versao: estado.versaoFeed, soSeguindo: false, missoes: {}, raios: {} };
  if (!m.missoes) m.missoes = {};
  if (!m.raios) m.raios = {};
  const euId = () => (estado.ativo ? estado.ativo.id : null);
  const cartoes = new Map();
  const vistos = new Set();
  const videos = new Map();

  const desenharCartao = (p) => cartaoPost(p, {
    animar: !vistos.has(chaveLista(p)) && vistos.add(chaveLista(p)) && true,
    euId: euId(),
    podeApagar: p.dono === sb.usuarioId || estado.mestre,
    aoReagir: (e) => reagir(p.id, e),
    aoAbrir: () => ir(`post/${p.id}`),
    aoPerfil: personagemId ? null : () => ir(`perfil/${p.personagem_id}`),
    aoApagar: () => apagar(p.id),
    aoRt: euId() ? () => rt(p.id) : null,
    aoPerfilRt: (id) => ir(`perfil/${id}`),
    missao: m.missoes[p.id] || null,
    raios: m.raios[p.id] || [],
    aoRaio: (cartao) => lancarRaio(p.id, cartao),
    videos,
    chaveVideo: chaveLista(p),
  });

  /** 1.15: raios dos posts. Servidor sem a 1.15: nada muda. */
  async function buscarRaios(lista, juntar) {
    let achados = {};
    try { achados = await repos.divindades.raiosDosPosts(lista.map((p) => p.id)); } catch (_) { return; }
    m.raios = juntar ? { ...m.raios, ...achados } : achados;
    if (ctx.viva && Object.keys(achados).length) desenhar();
  }

  async function lancarRaio(id, cartao) {
    const eu = euId();
    if (!eu) return;
    try {
      await repos.divindades.raioNoPost(eu, id);
      trovao(cartao);
      m.raios = { ...m.raios, [id]: [...(m.raios[id] || []), eu] };
      trocarCartao(id);
    } catch (e) { tocar('erro'); avisoRapido(erroTexto(e)); }
  }

  /** 1.14: selo e torcida dos posts de missão. Servidor sem missões: nada muda. */
  async function buscarMissoes(lista, juntar) {
    let achadas = {};
    try { achadas = await repos.missoes.posts(lista.map((p) => p.id)); } catch (_) { return; }
    m.missoes = juntar ? { ...m.missoes, ...achadas } : achadas;
    if (ctx.viva && Object.keys(achadas).length) desenhar();
  }

  function desenhar() {
    if (!ctx.viva) return;
    cartoes.clear();
    if (m.posts == null) {
      limpar(onde, topoLista ? topoLista(m) : null, m.erro ? aviso('Não deu para carregar', m.erro, 'Tentar de novo', recarregar) : (personagemId ? carregando() : esqueletoFeed()));
      return;
    }
    const itens = m.posts.map((p) => { const c = desenharCartao(p); cartoes.set(chaveLista(p), c); return c; });
    limpar(onde,
      topoLista ? topoLista(m) : null,
      !m.posts.length && !personagemId && m.soSeguindo ? aviso('Nada de quem você segue', 'Abra o perfil de um campista e toque em Seguir para ver os posts e RTs dele aqui.') : null,
      !m.posts.length && !personagemId && !m.soSeguindo ? aviso('O acampamento está quieto', 'Ninguém postou ainda. Que tal ser o primeiro? Toque no botão dourado.') : null,
      !m.posts.length && personagemId ? h('div', { class: 'suave centro', style: { padding: '24px' }, texto: 'Nenhum post ainda.' }) : null,
      itens,
      m.carregandoMais ? carregando(true) : null,
      m.erro ? h('div', { class: 'erro', style: { padding: '16px' }, texto: m.erro }) : null,
      personagemId && !m.acabou && m.posts.length ? h('div', { style: { padding: '8px 20px' } },
        h('button', { type: 'button', class: 'botao contorno', style: { width: '100%' }, texto: m.carregandoMais ? 'Carregando...' : 'Ver posts mais antigos', onclick: carregarMais })) : null);
    if (aoMudar) aoMudar(m);
  }

  /** Redesenha todos os cartões do post [id] (ele pode aparecer sozinho e como RT). */
  function trocarCartao(id) {
    const copias = (m.posts || []).filter((x) => x.id === id);
    for (const p of copias) {
      const velho = cartoes.get(chaveLista(p));
      if (!velho || !velho.isConnected) return desenhar();
      const novo = desenharCartao(p);
      velho.replaceWith(novo);
      cartoes.set(chaveLista(p), novo);
    }
    if (aoMudar) aoMudar(m);
  }

  async function recarregar() {
    m.erro = null;
    if (m.posts == null) desenhar();
    try {
      const eu = euId();
      m.seguidos = m.soSeguindo && !personagemId && eu ? [...await repos.rede.seguindo(eu), eu] : null;
      const novos = await repos.posts.feed({ personagemId, deQuem: m.seguidos });
      m.posts = novos;
      m.acabou = novos.length < 30;
      m.versao = estado.versaoFeed;
      buscarMissoes(novos, false);
      buscarRaios(novos, false);
    } catch (e) { m.erro = erroTexto(e); }
    desenhar();
  }

  async function carregarMais() {
    if (!m.posts || m.carregandoMais || m.acabou || !m.posts.length) return;
    m.carregandoMais = true;
    desenhar();
    try {
      const mais = await repos.posts.feed({ antesDe: momento(m.posts[m.posts.length - 1]), personagemId, deQuem: m.seguidos || null });
      const ids = new Set(m.posts.map(chaveLista));
      m.posts = m.posts.concat(mais.filter((p) => !ids.has(chaveLista(p))));
      m.acabou = mais.length < 30;
      buscarMissoes(mais, true);
      buscarRaios(mais, true);
    } catch (e) { m.erro = erroTexto(e); }
    m.carregandoMais = false;
    desenhar();
  }

  async function reagir(id, emoji) {
    const eu = euId();
    const p = m.posts.find((x) => x.id === id);
    if (!eu || !p) return;
    const antes = reacaoDe(p, eu);
    m.posts = m.posts.map((x) => (x.id === id ? comReacao(x, eu, antes === emoji ? null : emoji) : x));
    trocarCartao(id);
    try {
      await repos.posts.reagir(id, eu, emoji, antes);
    } catch (e) {
      m.posts = m.posts.map((x) => (x.id === id ? comReacao(x, eu, antes) : x));
      trocarCartao(id);
      avisoRapido(erroTexto(e));
    }
  }

  async function rt(id) {
    const eu = euId();
    const p = m.posts.find((x) => x.id === id);
    if (!eu || !p) return;
    const tinha = rtDe(p, eu);
    const trocar = (sim) => {
      m.posts = m.posts
        .filter((x) => sim || !(x.id === id && x.rtPor && x.rtPor.id === eu))
        .map((x) => (x.id === id ? { ...x, reposts: [...(x.reposts || []).filter((r) => r.personagem_id !== eu), ...(sim ? [{ personagem_id: eu }] : [])] } : x));
    };
    trocar(!tinha);
    if (tinha) desenhar(); else trocarCartao(id);
    try {
      await repos.posts.alternarRt(id, eu, tinha);
    } catch (e) {
      trocar(tinha);
      desenhar();
      avisoRapido(erroTexto(e));
    }
  }

  function mostrarSeguindo(sim) {
    if (m.soSeguindo === sim) return;
    m.soSeguindo = sim;
    m.posts = null;
    recarregar();
  }

  async function apagar(id) {
    try {
      await repos.posts.excluir(id);
      m.posts = m.posts.filter((p) => p.id !== id);
      desenhar();
    } catch (e) { avisoRapido(erroTexto(e)); }
  }

  if (!personagemId && rolagem) {
    rolagem.addEventListener('scroll', () => {
      if (rolagem.scrollTop + rolagem.clientHeight > rolagem.scrollHeight - 1200) carregarMais();
    }, { passive: true });
  }

  if (m.posts == null || m.versao !== estado.versaoFeed) recarregar(); else desenhar();
  return { recarregar, mostrarSeguindo, modelo: m };
}

// ---------------------------------------------------------------- Entrada

function cabecalhoEntrada(subtitulo) {
  return h('div', { class: 'cabecalho' },
    h('img', { class: 'logo', src: 'icones/icone.svg', alt: '' }),
    h('h1', { texto: 'Íris' }),
    h('div', { class: 'rotulo', texto: 'NEW GEN · ACAMPAMENTO MEIO-SANGUE' }),
    h('div', { class: 'sub', texto: subtitulo }));
}

function telaEntrar(ctx) {
  let criando = false;
  let esqueci = false;
  let ocupado = false;
  const raiz = h('div', { class: 'tela ceu' });
  const rol = h('div', { class: 'rolagem' });
  raiz.append(rol);
  limpar(app, raiz);

  const email = campo({ rotulo: 'E-mail', tipo: 'email', attrs: { autocomplete: 'username', inputmode: 'email', autocapitalize: 'off', autocorrect: 'off', spellcheck: false } });
  const senha = campo({ rotulo: 'Senha', tipo: 'password', attrs: { autocomplete: 'current-password' } });
  const senha2 = campo({ rotulo: 'Repita a senha', tipo: 'password', attrs: { autocomplete: 'new-password' } });
  const msgErro = h('div', { class: 'erro' });
  const msgInfo = h('div', { class: 'info' });

  async function enviar(e) {
    if (e) e.preventDefault();
    if (ocupado) return;
    msgErro.textContent = ''; msgInfo.textContent = '';
    const em = email.entrada.value.trim();
    const s = senha.entrada.value;
    if (!em.includes('@')) { msgErro.textContent = 'Digite um e-mail válido.'; return; }
    if (!s) { msgErro.textContent = 'Digite a senha.'; return; }
    if (criando && s.length < 8) { msgErro.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
    if (criando && s !== senha2.entrada.value) { msgErro.textContent = 'As senhas não são iguais.'; return; }
    ocupado = true; desenhar();
    try {
      if (criando) await sb.criarConta(em, s); else await sb.entrar(em, s);
      await conferirMestre();
      estado.autoEscolhaFeita = false;
      ocupado = false;
      ir('escolher', true);
      return;
    } catch (err) {
      if (err instanceof ConfirmeEmail) { criando = false; msgInfo.textContent = err.message; } else msgErro.textContent = erroTexto(err);
    }
    ocupado = false; desenhar();
  }

  function desenhar() {
    senha.entrada.autocomplete = criando ? 'new-password' : 'current-password';
    limpar(rol, h('form', { class: 'entrada', onsubmit: enviar, novalidate: true },
      cabecalhoEntrada(criando
        ? 'Crie sua conta de jogador. Depois você cria quantos personagens quiser.'
        : 'A deusa das mensagens leva suas palavras a todo o acampamento.'),
      email.el, senha.el, criando ? senha2.el : null,
      msgErro, msgInfo,
      h('button', { class: 'botao cheio', type: 'submit', disabled: ocupado, texto: ocupado ? 'Aguarde...' : criando ? 'Criar conta' : 'Entrar' }),
      !criando ? h('button', { class: 'botao texto', type: 'button', style: { color: CORES.ouro }, texto: 'Esqueci minha senha', onclick: () => { esqueci = !esqueci; desenhar(); } }) : null,
      !criando && esqueci ? h('div', { class: 'info', style: { textAlign: 'center' }, texto: 'Fale com o mestre para trocar sua senha. Ele cria uma senha nova pelo app e passa para você.' }) : null,
      h('button', {
        class: 'botao texto', type: 'button', texto: criando ? 'Já tenho conta, quero entrar' : 'Ainda não tenho conta',
        onclick: () => { criando = !criando; esqueci = false; msgErro.textContent = ''; msgInfo.textContent = ''; desenhar(); },
      })));
  }
  desenhar();
}

// ---------------------------------------------------------------- Escolher personagem

function telaEscolher(ctx) {
  const raiz = h('div', { class: 'tela ceu' });
  const rol = h('div', { class: 'rolagem' });
  raiz.append(rol);
  limpar(app, raiz);
  limpar(rol, carregando());

  async function carregar() {
    try {
      const meus = await repos.personagens.meus();
      if (!ctx.viva) return;
      const salvo = estado.ativo && meus.find((p) => p.id === estado.ativo.id);
      const primeiraVez = !estado.autoEscolhaFeita;
      estado.autoEscolhaFeita = true;
      if (salvo && primeiraVez) { definirAtivo(salvo); ir('feed', true); return; }
      desenhar(meus);
    } catch (e) {
      if (!ctx.viva) return;
      limpar(rol, aviso('Não deu para carregar', erroTexto(e), 'Tentar de novo', () => { limpar(rol, carregando()); carregar(); }));
    }
  }

  function desenhar(meus) {
    limpar(rol, h('div', { class: 'escolher' },
      h('div', { class: 'linha-titulo' },
        h('div', { style: { flex: '1' } },
          h('h2', { class: 'titulo-grande', texto: 'Quem vai falar?' }),
          h('div', { class: 'suave', texto: meus.length ? 'Escolha o personagem que vai postar e conversar.' : 'Crie seu primeiro personagem para entrar no acampamento.' })),
        botaoIcone('sair', 'Sair', () => sair(), 'suave')),
      h('div', { class: 'lista', style: { padding: '0' } },
        meus.map((p) => h('button', {
          type: 'button', class: 'cartao-personagem', style: { borderColor: comAlfa(corDoLado(p.lado), 0.5) },
          onclick: () => { definirAtivo(p); ir('feed', true); },
        },
        avatar(p.foto_url, p.nome, p.lado, 56),
        h('div', { class: 'nomes' },
          h('div', { class: 'nome cortar', texto: p.nome }),
          h('div', { class: 'suave pequeno cortar', texto: descricaoProgenitor(p.progenitor, p.chale) })),
        seloLado(p.lado))),
        h('button', { type: 'button', class: 'botao contorno', style: { minHeight: '54px' }, onclick: () => ir('personagem/novo') },
          icone('mais'), 'Novo personagem'))));
  }
  carregar();
}

async function sair() {
  definirAtivo(null);
  estado.mestre = false;
  estado.autoEscolhaFeita = false;
  estado.campistas = null;
  await sb.sair();
  ir('entrar', true);
}

// ---------------------------------------------------------------- Criar e editar personagem

function telaEditarPersonagem(ctx, id) {
  const novo = id == null;
  const raiz = h('div', { class: 'tela' });
  const rol = h('div', { class: 'rolagem' });
  raiz.append(barraTopo({ titulo: novo ? 'Novo personagem' : 'Editar personagem', voltar: () => voltar(novo ? 'escolher' : 'eu') }), rol);
  limpar(app, raiz);

  const d = { nome: '', progenitor: 'Indefinido', chale: '11', lado: 'Indeciso', jogador: '', bio: '', foto_url: null };
  let novaFoto = null; let urlPrevia = null; let ocupado = false;

  async function carregar() {
    if (novo) return desenhar();
    limpar(rol, carregando());
    try {
      const p = await repos.personagens.porId(id);
      if (!p) throw new Error('Personagem não encontrado.');
      Object.assign(d, { nome: p.nome, progenitor: p.progenitor || 'Indefinido', chale: p.chale != null ? String(p.chale) : '', lado: p.lado || 'Indeciso', jogador: p.jogador || '', bio: p.bio || '', foto_url: p.foto_url });
      if (ctx.viva) desenhar();
    } catch (e) {
      if (ctx.viva) limpar(rol, aviso('Não deu para abrir', erroTexto(e)));
    }
  }

  const nome = campo({ rotulo: 'Nome do personagem', max: 60, aoMudar: (v) => { d.nome = v; } });
  const chale = campo({ rotulo: 'Chalé', attrs: { inputmode: 'numeric', pattern: '[0-9]*' }, max: 2, aoMudar: (v) => { d.chale = v.replace(/\D/g, '').slice(0, 2); chale.entrada.value = d.chale; } });
  const jogador = campo({ rotulo: 'Quem joga (opcional)', max: 60, aoMudar: (v) => { d.jogador = v; } });
  const bio = campo({ rotulo: 'Biografia', max: 1500, multilinha: true, contador: true, aoMudar: (v) => { d.bio = v; } });
  const msgErro = h('div', { class: 'erro' });

  function desenhar() {
    nome.entrada.value = d.nome; chale.entrada.value = d.chale; jogador.entrada.value = d.jogador;
    bio.entrada.value = d.bio; bio.entrada.dispatchEvent(new Event('input'));
    const foto = urlPrevia
      ? h('div', { class: 'avatar', style: { width: '120px', height: '120px', border: `3px solid ${corDoLado(d.lado)}` } }, h('img', { src: urlPrevia, alt: '' }))
      : avatar(d.foto_url, d.nome || '?', d.lado, 120);
    const ladoChips = h('div', { class: 'chips', style: { padding: '0' } }, LADOS.map((op) => {
      const cor = corDoLado(op);
      const ativo = d.lado === op;
      return h('button', {
        type: 'button', class: `chip${ativo ? ' ativo' : ''}`, texto: op,
        style: ativo ? { background: comAlfa(cor, 0.25), color: cor } : null,
        onclick: () => { d.lado = op; desenhar(); },
      });
    }));
    limpar(rol, h('div', { class: 'formulario' },
      h('button', { type: 'button', class: 'foto-editar', 'aria-label': 'Trocar foto', onclick: trocarFoto }, foto, h('span', { class: 'lapis' }, icone('lapis'))),
      nome.el,
      h('div', { class: 'rotulo', texto: 'Pai ou mãe divino(a)' }),
      h('div', { class: 'linha' },
        h('button', { type: 'button', class: 'botao contorno seletor-deus', texto: d.progenitor, onclick: escolherDeus }),
        h('div', { style: { width: '100px' } }, chale.el)),
      h('div', { class: 'rotulo', texto: 'Lado' }),
      ladoChips,
      jogador.el,
      bio.el,
      msgErro,
      h('button', { type: 'button', class: 'botao cheio', disabled: ocupado, texto: ocupado ? 'Salvando...' : 'Salvar', onclick: salvar }),
      !novo ? h('button', { type: 'button', class: 'botao perigo', texto: 'Apagar personagem', onclick: apagar }) : null));
  }

  async function trocarFoto() {
    const arq = await escolherArquivo('image/*');
    if (!arq) return;
    try {
      novaFoto = await recorteQuadrado(arq, 640);
      if (urlPrevia) URL.revokeObjectURL(urlPrevia);
      urlPrevia = URL.createObjectURL(novaFoto);
      desenhar();
    } catch (e) { msgErro.textContent = erroTexto(e); }
  }

  function escolherDeus() {
    const lista = h('div', {}, DEUSES.map((deus) => h('button', {
      type: 'button', class: `opcao-deus${deus.nome === d.progenitor ? ' escolhido' : ''}`,
      onclick: () => { d.progenitor = deus.nome; d.chale = deus.chale != null ? String(deus.chale) : ''; fechar(); desenhar(); },
    }, h('span', { class: 'nome-deus', texto: deus.nome }), deus.chale != null ? h('span', { class: 'suave', texto: `Chalé ${deus.chale}` }) : null)));
    const fechar = dialogo({ titulo: 'Pai ou mãe divino(a)', conteudo: lista, acoes: [{ texto: 'Fechar' }] });
  }

  async function salvar() {
    if (!d.nome.trim()) { msgErro.textContent = 'Dê um nome ao personagem.'; return; }
    ocupado = true; msgErro.textContent = ''; desenhar();
    try {
      const foto = novaFoto ? await repos.midia.enviar(novaFoto, 'image/jpeg') : d.foto_url;
      const dados = {
        nome: d.nome.trim(), progenitor: d.progenitor, chale: d.chale.trim() ? parseInt(d.chale, 10) : null,
        lado: d.lado, jogador: d.jogador.trim(), bio: d.bio.trim(), foto_url: foto,
      };
      const salvo = novo ? await repos.personagens.criar(dados) : await repos.personagens.atualizar(id, dados);
      estado.campistas = null;
      if (novo) { definirAtivo(salvo); ir('feed', true); return; }
      if (estado.ativo && estado.ativo.id === salvo.id) definirAtivo(salvo);
      voltar('eu');
    } catch (e) {
      ocupado = false;
      if (ctx.viva) { desenhar(); msgErro.textContent = erroTexto(e); }
    }
  }

  function apagar() {
    confirmar(`Apagar ${d.nome}?`, 'Os posts e mensagens deste personagem também somem. Não dá para desfazer.', 'Apagar', async () => {
      try {
        await repos.personagens.excluir(id);
        estado.campistas = null;
        if (estado.ativo && estado.ativo.id === id) { definirAtivo(null); ir('escolher', true); return; }
        voltar('eu');
      } catch (e) { msgErro.textContent = erroTexto(e); }
    });
  }

  ctx.aoSair(() => { if (urlPrevia) URL.revokeObjectURL(urlPrevia); });
  carregar();
}

// ---------------------------------------------------------------- Principal (abas)

const ABAS = [
  ['feed', 'Feed', 'casa'],
  ['campistas', 'Campistas', 'rosto'],
  ['missoes', 'Missões', 'estrela'],
  ['mensagens', 'Mensagens', 'email'],
  ['eu', 'Perfil', 'conta'],
];

function telaPrincipal(ctx, aba) {
  const ativo = estado.ativo;
  const raiz = h('div', { class: 'tela' });
  const contadores = {};
  const abas = h('nav', { class: 'barra-abas' }, ABAS.map(([id, titulo, ic]) => {
    const cont = h('span', { class: 'contador', hidden: true });
    if (id === 'mensagens') contadores.mensagens = cont;
    return h('button', {
      type: 'button', class: `aba${id === aba ? ' ativa' : ''}`, 'aria-label': titulo,
      onclick: () => {
        tocar('clique'); tremer();
        if (id === aba) { const r = raiz.querySelector('.rolagem'); if (r) r.scrollTo({ top: 0, behavior: 'smooth' }); } else ir(id, true);
      },
    }, h('span', { class: 'pilula' }, icone(ic), cont), titulo);
  }));
  const mostrarNaoLidas = (n) => {
    estado.naoLidas = n;
    const c = contadores.mensagens;
    c.hidden = !(n > 0);
    c.textContent = n > 99 ? '99+' : String(n);
  };
  mostrarNaoLidas(estado.naoLidas);

  const titulo = aba === 'feed' ? 'Íris' : ABAS.find((a) => a[0] === aba)[1];
  const topo = barraTopo({
    titulo, ouro: aba === 'feed', centro: true,
    direita: h('div', { class: 'grupo-topo' },
      h('button', { type: 'button', class: 'botao-icone simbolo-botao', 'aria-label': 'Ver meu símbolo divino na câmera', texto: '✨', onclick: () => { tocar('clique'); ir(`simbolo/${ativo.id}`); } }),
      h('button', { type: 'button', class: 'botao-icone mapa-topo', 'aria-label': 'Mapa do acampamento', texto: '🗺️', onclick: () => { tocar('clique'); ir('mapa'); } }),
      h('button', { type: 'button', class: 'botao-icone', 'aria-label': 'Trocar personagem', onclick: () => ir('escolher') },
        avatar(ativo.foto_url, ativo.nome, ativo.lado, 34))),
  });
  const area = h('div', { class: 'area-com-fab' });
  raiz.append(topo, area, abas);
  limpar(app, raiz);

  ctx.repetir(20_000, async () => {
    if (aba === 'mensagens') return;
    const [c, g] = await Promise.all([repos.mensagens.conversas(ativo.id), grupos.meus(ativo.id).catch(() => [])]);
    if (ctx.viva) mostrarNaoLidas(c.reduce((t, x) => t + (x.nao_lidas || 0), 0) + grupos.naoLidas(g));
  }, true);
  cairNoGrupo(ctx);

  if (aba === 'feed') abaFeed(ctx, area, topo);
  else if (aba === 'campistas') abaCampistas(ctx, area);
  else if (aba === 'missoes') abaMissoes(ctx, area);
  else if (aba === 'mensagens') abaConversas(ctx, area, mostrarNaoLidas);
  else perfilConteudo(ctx, area, ativo.id, true);
}

function abaFeed(ctx, area, topo) {
  const rol = h('div', { class: 'rolagem com-fab' });
  const lista = h('div', {});
  // 1.40: a pintura do topo, com quem está por aí (só quando há pintura).
  let lugares = [];
  const quadro = topoDoFeed(() => ({ nome: estado.ativo.nome, lugares }));
  if (quadro) {
    rol.append(quadro);
    ctx.repetir(120_000, async () => { lugares = await imersao.lugares(); quadro.atualizar(); }, true);
  }
  rol.append(lista);
  const atualizar = h('button', { type: 'button', class: 'botao-icone', 'aria-label': 'Atualizar o feed' }, icone('trocar'));
  topo.firstChild.replaceWith(atualizar);
  area.append(rol, h('button', { type: 'button', class: 'fab', 'aria-label': 'Novo post', onclick: () => ir('post/novo') }, icone('mais')));
  const voltarAoPonto = estado.feed && estado.feed.versao === estado.versaoFeed ? estado.feed.rolagem || 0 : 0;
  let l = null;
  const abas = (m) => h('div', { class: 'chips abas-feed' }, [[false, 'Todos'], [true, 'Seguindo']].map(([v, rotulo]) => h('button', {
    type: 'button', class: `chip${!!m.soSeguindo === v ? ' ativo' : ''}`, texto: rotulo,
    style: !!m.soSeguindo === v ? { background: 'rgba(232,184,74,.25)', color: CORES.ouro } : null,
    onclick: () => { if (!!m.soSeguindo !== v) { tocar('clique'); l.mostrarSeguindo(v); } },
  })));
  l = listaPosts(ctx, {
    guardada: estado.feed, onde: lista, rolagem: rol, topoLista: abas,
    aoMudar: (m) => { estado.feed = m; },
  });
  atualizar.addEventListener('click', async () => {
    atualizar.disabled = true;
    rol.scrollTo({ top: 0 });
    await l.recarregar();
    atualizar.disabled = false;
  });
  if (voltarAoPonto) requestAnimationFrame(() => { rol.scrollTop = voltarAoPonto; });
  const topoBotao = h('button', {
    type: 'button', class: 'voltar-topo', hidden: true, texto: '↑ Voltar ao topo',
    onclick: () => { tocar('clique'); rol.scrollTo({ top: 0, behavior: 'smooth' }); },
  });
  area.append(topoBotao);
  rol.addEventListener('scroll', () => {
    if (estado.feed) estado.feed.rolagem = rol.scrollTop;
    topoBotao.hidden = rol.scrollTop < 1400;
  }, { passive: true });
  puxarParaAtualizar(rol, () => l.recarregar());
}

/** Puxar a lista para baixo no topo para atualizar, como no Android. */
function puxarParaAtualizar(rol, aoAtualizar) {
  const indicador = h('div', { class: 'puxar' }, h('div', { class: 'girando mini' }));
  rol.prepend(indicador);
  let inicio = null; let dist = 0; let ocupado = false;
  rol.addEventListener('touchstart', (e) => { inicio = rol.scrollTop <= 0 && !ocupado ? e.touches[0].clientY : null; dist = 0; }, { passive: true });
  rol.addEventListener('touchmove', (e) => {
    if (inicio == null) return;
    dist = Math.max(0, e.touches[0].clientY - inicio);
    indicador.style.height = `${Math.min(70, dist / 2)}px`;
  }, { passive: true });
  rol.addEventListener('touchend', async () => {
    if (inicio == null) return;
    inicio = null;
    if (dist / 2 >= 55) {
      ocupado = true;
      indicador.style.height = '56px';
      try { await aoAtualizar(); } finally { ocupado = false; indicador.style.height = '0'; }
    } else indicador.style.height = '0';
  });
}

function abaCampistas(ctx, area) {
  let busca = '';
  let filtro = null;
  let espera = null;
  const entrada = h('input', { type: 'search', placeholder: 'Buscar campista pelo nome', enterkeyhint: 'search', autocomplete: 'off' });
  const chips = h('div', { class: 'chips' });
  const rol = h('div', { class: 'rolagem' });
  const conteudo = h('div', {});
  rol.append(conteudo);
  area.append(h('label', { class: 'busca' }, icone('busca'), entrada), chips, rol);

  function desenharChips() {
    limpar(chips, [null, ...LADOS].map((op) => {
      const cor = op ? corDoLado(op) : CORES.mar;
      const ativo = filtro === op;
      return h('button', {
        type: 'button', class: `chip${ativo ? ' ativo' : ''}`, texto: op || 'Todos',
        style: ativo ? { background: comAlfa(cor, 0.25), color: cor } : null,
        onclick: () => { filtro = op; desenharChips(); carregar(); },
      });
    }));
  }

  let pedido = 0;
  async function carregar() {
    const meu = ++pedido;
    if (!conteudo.firstChild) limpar(conteudo, carregando());
    try {
      const l = await repos.personagens.todos(filtro, busca);
      if (!ctx.viva || meu !== pedido) return;
      if (!l.length) { limpar(conteudo, aviso('Ninguém encontrado', 'Tente outro nome ou outro filtro.')); return; }
      limpar(conteudo, h('div', { class: 'lista', style: { padding: '12px 12px 80px', gap: '8px' } },
        h('div', { class: 'rotulo', texto: `${l.length} campistas` }),
        l.map((p) => linhaCampista(p, () => ir(`perfil/${p.id}`)))));
    } catch (e) {
      if (ctx.viva && meu === pedido) limpar(conteudo, aviso('Não deu para carregar', erroTexto(e), 'Tentar de novo', carregar));
    }
  }
  puxarParaAtualizar(rol, carregar);

  entrada.addEventListener('input', () => {
    busca = entrada.value;
    clearTimeout(espera);
    espera = setTimeout(carregar, busca.trim() ? 350 : 0);
  });
  ctx.aoSair(() => clearTimeout(espera));
  desenharChips();
  carregar();
}

export function linhaCampista(p, aoClicar) {
  return h('button', { type: 'button', class: 'linha-campista', onclick: aoClicar },
    avatar(p.foto_url, p.nome, p.lado, 48),
    h('div', { class: 'nomes' },
      h('div', { class: 'nome cortar', texto: p.nome }),
      h('div', { class: 'suave pequeno cortar', texto: descricaoProgenitor(p.progenitor, p.chale) })),
    seloLado(p.lado));
}

/** 1.43: na primeira vez que a pessoa abre a versão nova, cai direto no grupo das cenas. */
async function cairNoGrupo(ctx) {
  if (estado.marinaExplicou) return;
  try {
    const g = (await grupos.meus(estado.ativo.id)).find((x) => x.dentro && x.apresentar);
    if (g && ctx.viva && !estado.marinaExplicou) ir(`chat/${g.id}`);
  } catch (_) { /* fica para a próxima */ }
}

function abaConversas(ctx, area, aoContar) {
  const ativo = estado.ativo;
  const rol = h('div', { class: 'rolagem com-fab' });
  const conteudo = h('div', {});
  rol.append(conteudo);
  const entradaBusca = h('input', { type: 'search', placeholder: 'Buscar conversa', enterkeyhint: 'search', autocomplete: 'off' });
  const caixaBusca = h('label', { class: 'busca', hidden: true }, icone('busca'), entradaBusca);
  area.append(caixaBusca, rol, h('button', { type: 'button', class: 'fab mar', 'aria-label': 'Nova conversa', onclick: () => ir('campistas', true) }, icone('mais')));
  limpar(conteudo, carregando());
  let tem = false;
  let ultimaLista = [];
  let meusGrupos = []; // 1.43
  entradaBusca.addEventListener('input', () => desenharLista());

  function desenharLista() {
    const termo = entradaBusca.value.trim().toLowerCase();
    caixaBusca.hidden = ultimaLista.length <= 3 && !termo;
    const lista = [...ultimaLista, ...meusGrupos.map((g) => ({ grupo: g, outro_nome: g.nome, ultimo_em: g.ultimo_em || '' }))]
      .filter((c) => !termo || String(c.outro_nome || '').toLowerCase().includes(termo))
      .sort((a, b) => new Date(b.ultimo_em || 0) - new Date(a.ultimo_em || 0));
    if (!lista.length) {
      limpar(conteudo, h('div', { class: 'suave centro', style: { padding: '24px' }, texto: 'Nenhuma conversa com esse nome.' }));
      return;
    }
    const topo = rol.scrollTop;
    limpar(conteudo, h('div', { style: { padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: '8px' } }, cartaoContatosAutomaticos(() => ir('elenco')), lista.map((c) => (c.grupo ? linhaDoGrupo(c.grupo, ativo.id, () => ir(`chat/${c.grupo.id}`)) : h('button', {
        type: 'button', class: 'conversa', onclick: () => ir(`chat/${c.outro_id}`),
      },
      avatar(c.outro_foto, c.outro_nome, c.outro_lado, 52),
      h('div', { class: 'nomes' },
        h('div', { class: 'nome-com-selo' },
          h('div', { class: 'cortar', style: { fontWeight: c.nao_lidas > 0 ? '700' : '600' }, texto: c.outro_nome }),
          deusDe(c.outro_id) ? seloDivindade() : null),
        h('div', { class: `cortar${c.nao_lidas > 0 ? '' : ' suave'}`, texto: (c.ultimo_de === ativo.id ? 'Você: ' : '') + (c.ultimo_texto || '') })),
      h('div', { class: 'lado-dir' },
        h('span', { class: 'suave pequeno', texto: tempoRelativo(c.ultimo_em) }),
        c.nao_lidas > 0 ? h('span', { class: 'bolinha', texto: String(c.nao_lidas) }) : null))))));
    rol.scrollTop = topo;
  }

  async function atualizar() {
    try {
      const [lista, g] = await Promise.all([repos.mensagens.conversas(ativo.id), grupos.meus(ativo.id).catch(() => meusGrupos)]);
      if (!ctx.viva) return;
      tem = true;
      meusGrupos = g;
      aoContar(lista.reduce((t, c) => t + (c.nao_lidas || 0), 0) + grupos.naoLidas(g));
      if (!lista.length && !g.length) {
        caixaBusca.hidden = true;
        limpar(conteudo, h('div', { style: { padding: '6px 10px' } }, cartaoContatosAutomaticos(() => ir('elenco'))),
          aviso('Nenhuma mensagem de Íris', 'Abra o perfil de um campista e toque em "Mensagem de Íris" para começar uma conversa.', 'Procurar campistas', () => ir('campistas', true)));
        return;
      }
      ultimaLista = lista;
      desenharLista();
    } catch (e) {
      if (ctx.viva && !tem) limpar(conteudo, aviso('Não deu para carregar', erroTexto(e)));
    }
  }
  puxarParaAtualizar(rol, atualizar);
  ctx.repetir(8_000, atualizar, true);
}

// ---------------------------------------------------------------- Perfil

/** 1.18: símbolo divino na câmera da frente. */
async function telaDoSimbolo(ctx, id) {
  const ativo = estado.ativo;
  let p = !id || (ativo && id === ativo.id) ? ativo : null;
  if (!p) {
    limpar(app, h('div', { class: 'tela' }, barraTopo({ titulo: 'Símbolo divino', voltar: () => voltar('feed') }), carregando()));
    try { p = await repos.personagens.porId(id); } catch (e) {
      if (ctx.viva) limpar(app, h('div', { class: 'tela' }, barraTopo({ titulo: 'Símbolo divino', voltar: () => voltar('feed') }), aviso('Não deu para abrir', erroTexto(e))));
      return;
    }
    if (!ctx.viva) return;
    if (!p) { limpar(app, h('div', { class: 'tela' }, barraTopo({ titulo: 'Símbolo divino', voltar: () => voltar('feed') }), aviso('Não deu para abrir', 'Esse personagem não existe mais.'))); return; }
  }
  telaSimbolo(app, ctx, { personagem: p, divindade: deusDe(p.id) });
}

function telaPerfil(ctx, id) {
  const raiz = h('div', { class: 'tela' });
  const area = h('div', { class: 'area-com-fab' });
  raiz.append(barraTopo({ titulo: '', voltar: () => voltar('campistas') }), area);
  limpar(app, raiz);
  perfilConteudo(ctx, area, id, false);
}

function perfilConteudo(ctx, area, id, abaEu) {
  const rol = h('div', { class: 'rolagem' });
  area.append(rol);
  limpar(rol, carregando());
  const ativo = estado.ativo;

  async function carregar() {
    let p;
    try {
      p = await repos.personagens.porId(id);
      if (!p) throw new Error('Esse personagem não existe mais.');
    } catch (e) {
      if (ctx.viva) limpar(rol, aviso('Não deu para abrir', erroTexto(e), 'Tentar de novo', () => { limpar(rol, carregando()); carregar(); }));
      return;
    }
    if (!ctx.viva) return;
    if (abaEu && p.dono === sb.usuarioId) { estado.ativo = p; guardaAtivo.salvar(p); }
    const meu = p.dono === sb.usuarioId;
    const cor = corDoLado(p.lado);
    const posts = h('div', {});
    const contadores = h('div', { class: 'contadores-rede' });
    const botaoSeguir = h('span', {});
    const erroRede = h('div', { class: 'erro' });
    const fas = h('div', { class: 'fas-perfil' });
    // 1.15: divindade aparece só como o deus, sem dizer quem joga.
    const deus = deusDe(p.id);
    const silenciei = () => estado.silenciadas.has(p.id);
    const erroDivino = h('div', { class: 'erro' });
    const botaoSilenciar = h('span', {});
    const desenharSilenciar = () => limpar(botaoSilenciar, deus && !meu && ativo ? h('button', {
      type: 'button', class: 'botao contorno',
      texto: silenciei() ? '⚡ Voltar a receber raios' : `🔇 Silenciar raios de ${p.nome}`,
      onclick: async (e) => {
        e.currentTarget.disabled = true;
        try {
          if (silenciei()) { await repos.divindades.tirarSilencio(p.id); estado.silenciadas.delete(p.id); } else {
            await repos.divindades.silenciar(p.id); estado.silenciadas.add(p.id);
          }
          erroDivino.textContent = '';
          tocar('pop');
        } catch (er) { erroDivino.textContent = erroTexto(er); }
        desenharSilenciar();
      },
    }) : null);
    desenharSilenciar();
    limpar(rol,
      h('div', { class: 'perfil-topo' },
        h('div', { class: 'capa-chale', style: { backgroundImage: `url(img/${temaChale(p).fundo}.webp)` } }),
        h('div', { class: 'faixa', style: { background: `radial-gradient(ellipse at 50% 30%, ${comAlfa(cor, 0.6)}, ${comAlfa(cor, 0.15)} 55%, transparent 80%)` } }),
        h('div', { class: 'miolo' },
          h('div', { class: `avatar-entrando${deus ? ' eletrico' : ''}`, style: deus ? { borderRadius: '50%' } : null }, avatar(p.foto_url, p.nome, p.lado, 120)),
          h('h2', { texto: p.nome }),
          deus ? h('div', { style: { marginTop: '4px' } }, seloDivindade()) : null,
          h('div', { class: 'suave', texto: deus ? tituloDivindade(deus) : descricaoProgenitor(p.progenitor, p.chale) }),
          h('div', { style: { marginTop: '6px' } }, seloLado(p.lado)),
          deus && meu ? h('div', { class: 'pequeno', style: { marginTop: '6px', color: 'var(--raio)' }, texto: 'Você joga com uma divindade: lance raios nos posts e nas conversas.' }) : null,
          p.jogador && !deus ? h('div', { class: 'suave pequeno', style: { marginTop: '6px' }, texto: `Jogado por ${p.jogador}` }) : null,
          fas,
          meu || estado.mestre ? dracmasNoPerfil(imersao, p.id) : null,
          p.bio ? h('div', { class: 'bio', texto: p.bio }) : null,
          contadores,
          h('div', { class: 'botoes' },
            botaoSeguir,
            meu || estado.mestre ? h('button', { type: 'button', class: 'botao contorno', onclick: () => ir(`personagem/editar/${p.id}`) }, icone('lapis'), 'Editar') : null,
            !meu && ativo ? h('button', { type: 'button', class: 'botao mar', onclick: () => ir(`chat/${p.id}`) }, icone('email'), 'Mensagem de Íris') : null),
          erroRede,
          meu ? h('div', { class: 'botoes', style: { marginTop: '10px' } },
            h('button', { type: 'button', class: 'botao contorno', texto: '⭐ Árvore de habilidades', onclick: () => { tocar('clique'); ir(`arvore/${p.id}`); } })) : null,
          meu ? h('div', { class: 'botoes', style: { marginTop: '10px' } },
            h('button', { type: 'button', class: 'botao contorno', texto: '✨ Ver meu símbolo na câmera', onclick: () => { tocar('clique'); ir(`simbolo/${p.id}`); } })) : null,
          meu ? h('div', { class: 'botoes', style: { marginTop: '10px' } },
            h('button', { type: 'button', class: 'botao contorno', texto: 'Carteirinha de campista', onclick: () => { tocar('clique'); abrirCarteirinha(async () => ({
              p,
              contagem: await repos.rede.contagem(p.id).catch(() => null),
              popularidade: await repos.missoes.perfil(p.id).catch(() => null),
              deusTitulo: deus ? tituloDivindade(deus) : null,
            })); } })) : null,
          deus && !meu && ativo ? h('div', { class: 'botoes', style: { marginTop: '10px' } }, botaoSilenciar) : null,
          erroDivino,
          meu ? cartaoTitular(ctx, p) : null,
          estado.mestre && !meu ? h('div', { class: 'botoes', style: { marginTop: '10px' } },
            h('button', { type: 'button', class: 'botao contorno', onclick: () => trocarSenha(p) }, icone('cadeado'), 'Trocar senha')) : null,
          abaEu ? [
            h('div', { class: 'botoes', style: { marginTop: '10px' } },
              h('button', { type: 'button', class: 'botao contorno', onclick: () => ir('escolher') }, icone('trocar'), 'Trocar personagem'),
              h('button', { type: 'button', class: 'botao contorno', onclick: () => sair() }, icone('sair'), 'Sair')),
            h('div', { class: 'painel-efeitos' },
              h('div', { class: 'rotulo', texto: 'Efeitos' }),
              interruptor('Efeitos sonoros', Preferencias.som, (v) => { Preferencias.som = v; if (v) tocar('pop'); }),
              navigator.vibrate ? interruptor('Vibração', Preferencias.vibracao, (v) => { Preferencias.vibracao = v; if (v) tremer(); }) : null,
              painelImersao()),
            h('div', { class: 'suave pequeno', style: { marginTop: '14px' }, texto: `Íris ${VERSAO} · versão para iPhone e navegador` }),
          ] : null)),
      h('div', { class: 'rotulo', style: { padding: '24px 20px 4px' }, texto: 'POSTS' }),
      posts,
      h('div', { style: { height: '32px' } }));
    listaPosts(ctx, { personagemId: id, onde: posts });
    rede(p, contadores, botaoSeguir, erroRede);
    fasNoPerfil(ctx, p.id, fas);
  }

  /** 1.13: seguidores, seguindo, RTs e o botão Seguir. Servidor sem a 1.13: não mostra nada. */
  async function rede(p, contadores, botaoSeguir, erroRede) {
    let c;
    try { c = await repos.rede.contagem(p.id); } catch (_) { return; }
    if (!ctx.viva) return;
    const desenharContadores = () => limpar(contadores,
      [[c.seguidores, Number(c.seguidores) === 1 ? 'seguidor' : 'seguidores'], [c.seguindo, 'seguindo'], [c.rts, Number(c.rts) === 1 ? 'RT' : 'RTs']]
        .map(([n, r]) => h('div', { class: 'contador-rede' }, h('b', { texto: String(n) }), h('span', { class: 'suave pequeno', texto: r }))));
    desenharContadores();
    if (!ativo || ativo.id === p.id) return;
    let sigo;
    try { sigo = await repos.rede.segue(ativo.id, p.id); } catch (_) { return; }
    let ocupado = false;
    const desenharBotao = () => limpar(botaoSeguir, h('button', {
      type: 'button', class: sigo ? 'botao contorno' : 'botao', texto: sigo ? 'Seguindo' : 'Seguir', disabled: ocupado,
      onclick: async () => {
        ocupado = true; desenharBotao();
        try {
          if (sigo) await repos.rede.deixarDeSeguir(ativo.id, p.id); else await repos.rede.seguir(ativo.id, p.id);
          c = { ...c, seguidores: Math.max(0, Number(c.seguidores) + (sigo ? -1 : 1)) };
          sigo = !sigo;
          erroRede.textContent = '';
          tocar('pop');
          desenharContadores();
        } catch (e) { erroRede.textContent = erroTexto(e); }
        ocupado = false; desenharBotao();
      },
    }));
    if (ctx.viva) desenharBotao();
  }
  carregar();
}

/** Só para o mestre: cria uma senha nova para a conta de quem joga com o personagem. */
function trocarSenha(p) {
  const quem = p.jogador && p.jogador.trim() ? p.jogador : `quem joga com ${p.nome}`;
  const c = campo({ rotulo: 'Senha nova (mínimo 8)', attrs: { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false } });
  const msg = h('div', { class: 'erro' });
  const corpo = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('div', { texto: `Cria uma senha nova para a conta de ${quem}. Vale para todos os personagens dessa conta.` }),
    c.el, msg);
  let ocupado = false;
  const fechar = dialogo({
    titulo: 'Trocar senha', conteudo: corpo,
    acoes: [
      { texto: 'Cancelar' },
      {
        texto: 'Trocar', manter: true,
        aoClicar: async () => {
          if (ocupado) return;
          const nova = c.entrada.value.trim();
          if (nova.length < 8) { msg.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
          ocupado = true; msg.textContent = 'Aguarde...';
          try {
            await repos.sistema.trocarSenhaDe(p.id, nova);
            fechar();
            dialogo({
              titulo: 'Senha trocada',
              conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
                h('div', { style: { color: CORES.texto }, texto: `A senha nova da conta de ${quem} é:` }),
                h('div', { class: 'senha-pronta', texto: nova }),
                h('div', { texto: 'Passe para o jogador. A senha antiga não funciona mais.' })),
              acoes: [{ texto: 'Pronto' }],
            });
          } catch (e) { msg.textContent = erroTexto(e); }
          ocupado = false;
        },
      },
    ],
  });
}

// ---------------------------------------------------------------- Novo post

function telaNovoPost(ctx, missaoId = null) {
  const ativo = estado.ativo;
  let imagem = null; let video = null; let urlPrevia = null; let ocupado = false;
  // 1.14: post feito para uma missão. Depois de publicar, entrega a missão sozinho.
  let missao = null;
  const caixaMissao = h('div', { style: { marginTop: '12px' } });
  const texto = h('textarea', { class: 'texto-livre', maxlength: 2000, placeholder: 'O que está acontecendo no acampamento?' });
  const contador = h('div', { class: 'rotulo', style: { marginTop: '12px' }, texto: '0/2000' });
  const previa = h('div', {});
  const msgErro = h('div', { class: 'erro', style: { marginTop: '12px' } });
  const postar = h('button', { type: 'button', class: 'botao', style: { marginRight: '4px' }, texto: 'Postar', disabled: true, onclick: () => enviar() });
  const botoes = h('div', { style: { display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap' } });

  const raiz = h('div', { class: 'tela' },
    barraTopo({ titulo: missaoId ? 'Post da missão' : 'Novo status', fechar: () => voltar('feed'), direita: postar }),
    h('div', { class: 'rolagem' }, h('div', { style: { padding: '16px' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        avatar(ativo.foto_url, ativo.nome, ativo.lado, 44),
        h('div', {}, h('div', { class: 'nome', texto: ativo.nome }), h('div', { class: 'suave pequeno', texto: 'postando como este personagem' }))),
      caixaMissao, texto, previa, botoes,
      h('div', { class: 'suave pequeno', style: { marginTop: '6px' }, texto: 'Vídeos curtos, até 15 MB. Palavras de teor sexual são bloqueadas.' }),
      msgErro, contador)));
  limpar(app, raiz);

  const pode = () => !ocupado && (texto.value.trim() || imagem || video);
  function atualizar() {
    contador.textContent = `${texto.value.length}/2000`;
    postar.disabled = !pode();
    postar.textContent = ocupado ? 'Enviando...' : 'Postar';
    if (urlPrevia) URL.revokeObjectURL(urlPrevia);
    urlPrevia = null;
    const tirar = (fn) => h('button', { type: 'button', class: 'botao-icone', 'aria-label': 'Tirar', onclick: fn }, icone('fechar'));
    if (imagem) {
      urlPrevia = URL.createObjectURL(imagem);
      limpar(previa, h('div', { class: 'previa-imagem' }, h('img', { src: urlPrevia, alt: '' }), tirar(() => { imagem = null; atualizar(); })));
    } else if (video) {
      urlPrevia = URL.createObjectURL(video);
      limpar(previa, h('div', { class: 'previa-imagem' }, h('video', { src: `${urlPrevia}#t=0.1`, playsinline: true, controls: true, preload: 'metadata' }), tirar(() => { video = null; atualizar(); })));
    } else limpar(previa);
    limpar(botoes,
      h('button', { type: 'button', class: 'botao contorno', onclick: escolherFoto }, icone('imagem'), imagem ? 'Trocar foto' : 'Foto'),
      h('button', { type: 'button', class: 'botao contorno', onclick: escolherVideo }, icone('play'), video ? 'Trocar vídeo' : 'Vídeo'));
  }
  texto.addEventListener('input', () => { contador.textContent = `${texto.value.length}/2000`; postar.disabled = !pode(); });

  async function escolherFoto() {
    const arq = await escolherArquivo('image/*');
    if (!arq) return;
    msgErro.textContent = '';
    try { imagem = await prepararImagem(arq); video = null; } catch (e) { msgErro.textContent = erroTexto(e); }
    atualizar();
  }
  async function escolherVideo() {
    const arq = await escolherArquivo('video/*');
    if (!arq) return;
    msgErro.textContent = '';
    if (arq.size > LIMITE_BYTES) { msgErro.textContent = 'Esse vídeo passa de 15 MB. Escolha um vídeo mais curto.'; return; }
    if (!normalizarTipo(arq.type || 'video/quicktime')) { msgErro.textContent = 'Esse tipo de vídeo não é aceito. Use MP4 ou MOV.'; return; }
    video = arq; imagem = null;
    atualizar();
  }
  async function enviar() {
    if (!pode()) return;
    const problema = missao ? problemaNoPost(missao, texto.value, !!imagem, !!video) : null;
    if (problema) { tocar('erro'); msgErro.textContent = problema; return; }
    ocupado = true; msgErro.textContent = ''; atualizar();
    try {
      const url = imagem ? await repos.midia.enviar(imagem, 'image/jpeg') : null;
      const urlVideo = video ? await repos.midia.enviar(video, video.type || 'video/quicktime') : null;
      const criado = await repos.posts.publicar(ativo.id, texto.value, url, urlVideo);
      tocar('postar');
      estado.versaoFeed += 1;
      if (!missao) { voltar('feed'); return; }
      try {
        const e = await repos.missoes.entregar(ativo.id, missao.id, criado && criado.id ? criado.id : null);
        tocar(e && e.subiu ? 'critico' : 'pop');
        celebrar(e, missao.titulo, () => voltar('feed'), missao.dificuldade);
      } catch (e) {
        // O post já saiu. A missão pode ser entregue depois na aba Missões.
        missao = null; limpar(caixaMissao);
        texto.value = ''; imagem = null; video = null;
        ocupado = false;
        if (ctx.viva) {
          atualizar();
          msgErro.textContent = `Seu post foi publicado, mas a missão não foi entregue: ${erroTexto(e)} Dá para entregar depois na aba Missões, com "Usar meu último post".`;
        }
      }
    } catch (e) {
      tocar('erro');
      ocupado = false;
      if (ctx.viva) { atualizar(); msgErro.textContent = erroTexto(e); }
    }
  }
  ctx.aoSair(() => { if (urlPrevia) URL.revokeObjectURL(urlPrevia); });
  atualizar();
  crescer(texto, 99999);
  if (missaoId) {
    repos.missoes.lista(ativo.id).then((l) => {
      missao = l.find((x) => x.id === missaoId) || null;
      if (ctx.viva && missao) limpar(caixaMissao, cartaoMissaoNoPost(missao));
    }).catch(() => {});
  }
}

// ---------------------------------------------------------------- Post e comentários

function telaPost(ctx, id) {
  const ativo = estado.ativo;
  let post = null; let comentarios = []; let nomes = []; let lista = []; let enviando = false;
  let missaoDoPost = null; let torcida = []; let raiosDoPost = []; let jaTrovejou = false;
  const rol = h('div', { class: 'rolagem' });
  const sugestoes = h('div', { class: 'sugestoes' });
  const entrada = h('textarea', { rows: 1, maxlength: 1000, placeholder: `Comentar como ${ativo.nome} (use @ para marcar)` });
  const enviar = h('button', { type: 'button', class: 'botao-icone', 'aria-label': 'Enviar', onclick: () => comentar() }, icone('enviar'));
  const barra = h('div', { class: 'barra-comentar', hidden: true }, sugestoes,
    h('div', { class: 'barra-envio' }, avatar(ativo.foto_url, ativo.nome, ativo.lado, 32), entrada, enviar));
  limpar(app, h('div', { class: 'tela' }, barraTopo({ titulo: 'Post', voltar: () => voltar('feed') }), rol, barra));
  limpar(rol, carregando());
  crescer(entrada, 110);

  ctx.campistas().then((l) => { lista = l; nomes = l.map((p) => p.nome); if (post) desenhar(); });

  function atualizarEnvio() {
    const tem = entrada.value.trim().length > 0;
    enviar.disabled = enviando || !tem;
    enviar.style.color = tem ? CORES.ouro : CORES.textoSuave;
    const cursor = entrada.selectionStart;
    const cons = entrada.selectionStart === entrada.selectionEnd ? Marcacoes.consulta(entrada.value, cursor) : null;
    let sug = cons ? Marcacoes.sugestoes(lista, cons.termo) : [];
    if (sug.length && sug.every((s) => s.nome.toLowerCase() === cons.termo.trim().toLowerCase())) sug = [];
    limpar(sugestoes, sug.map((s) => h('button', {
      type: 'button', class: 'sugestao',
      onpointerdown: (e) => e.preventDefault(),
      onclick: () => {
        const [t, c] = Marcacoes.inserir(entrada.value, cons, cursor, s.nome);
        if (t.length > 1000) return;
        entrada.value = t;
        entrada.focus();
        entrada.setSelectionRange(c, c);
        entrada.dispatchEvent(new Event('input'));
      },
    }, avatar(s.foto_url, s.nome, s.lado, 28), h('span', { texto: s.nome }))));
  }
  ['input', 'keyup', 'click', 'selectionchange'].forEach((ev) => entrada.addEventListener(ev, atualizarEnvio));

  async function carregar() {
    try {
      const p = await repos.posts.porId(id);
      if (!p) throw new Error('Esse post foi apagado.');
      post = p;
      comentarios = await repos.posts.comentarios(id);
      try {
        missaoDoPost = (await repos.missoes.posts([id]))[id] || null;
        torcida = missaoDoPost ? await repos.missoes.comentarios(id) : [];
      } catch (_) { /* sem missões: segue igual */ }
      try { raiosDoPost = (await repos.divindades.raiosDosPosts([id]))[id] || []; } catch (_) { /* sem raios */ }
      if (ctx.viva) {
        barra.hidden = false; desenhar(); atualizarEnvio();
        // Meu post levou raio de uma divindade que não silenciei: ele cai ao abrir.
        if (!jaTrovejou && post.dono === sb.usuarioId && raiosDoPost.some((d) => !estado.silenciadas.has(d))) {
          jaTrovejou = true;
          trovao(rol.querySelector('.post'));
        }
      }
    } catch (e) {
      if (ctx.viva) { if (post) avisoRapido(erroTexto(e)); else limpar(rol, aviso('Não deu para abrir', erroTexto(e))); }
    }
  }

  const videosDoPost = new Map();
  function desenhar() {
    const podeApagar = (dono) => dono === sb.usuarioId || estado.mestre;
    limpar(rol,
      cartaoPost(post, {
        videos: videosDoPost, chaveVideo: post.id,
        euId: ativo.id, podeApagar: podeApagar(post.dono),
        aoReagir: reagir, aoAbrir: null,
        aoPerfil: () => ir(`perfil/${post.personagem_id}`),
        aoApagar: async () => {
          try { await repos.posts.excluir(post.id); estado.versaoFeed += 1; voltar('feed'); } catch (e) { avisoRapido(erroTexto(e)); }
        },
        missao: missaoDoPost,
        raios: raiosDoPost,
        aoRaio: async (cartao) => {
          try {
            await repos.divindades.raioNoPost(ativo.id, post.id);
            trovao(cartao);
            raiosDoPost = [...raiosDoPost, ativo.id];
            estado.versaoFeed += 1;
            desenhar();
          } catch (e) { tocar('erro'); avisoRapido(erroTexto(e)); }
        },
      }),
      h('div', { class: 'rotulo', style: { padding: '10px 20px' }, texto: comentarios.length || torcida.length ? 'COMENTÁRIOS' : 'Nenhum comentário ainda.' }),
      torcida.map(comentarioTorcida),
      comentarios.map((c) => {
        const a = c.personagem || {};
        return h('div', { class: 'comentario' },
          avatar(a.foto_url, a.nome || '?', a.lado || '', 34, () => ir(`perfil/${c.personagem_id}`)),
          h('div', { class: 'bolha' },
            h('div', { class: 'topo' },
              h('span', { class: 'nome cortar', texto: a.nome || 'Campista' }),
              h('span', { class: 'suave pequeno', texto: tempoRelativo(c.criado_em) })),
            h('div', { class: 'texto' }, textoComMarcacoes(c.texto, nomes))),
          podeApagar(c.dono) ? h('button', {
            type: 'button', class: 'botao-icone pequeno suave', 'aria-label': 'Apagar comentário',
            onclick: async () => {
              try { await repos.posts.excluirComentario(c.id); estado.versaoFeed += 1; carregar(); } catch (e) { avisoRapido(erroTexto(e)); }
            },
          }, icone('lixo')) : null);
      }),
      h('div', { style: { height: '16px' } }));
  }

  async function reagir(emoji) {
    const antes = reacaoDe(post, ativo.id);
    const original = post;
    post = comReacao(post, ativo.id, antes === emoji ? null : emoji);
    desenhar();
    estado.versaoFeed += 1;
    try { await repos.posts.reagir(post.id, ativo.id, emoji, antes); } catch (e) { post = original; desenhar(); avisoRapido(erroTexto(e)); }
  }

  async function comentar() {
    const t = entrada.value;
    if (!t.trim() || enviando) return;
    enviando = true; atualizarEnvio();
    try {
      await repos.posts.comentar(id, ativo.id, t);
      tocar('envio');
      entrada.value = '';
      entrada.dispatchEvent(new Event('input'));
      estado.versaoFeed += 1;
      await carregar();
      rol.scrollTo({ top: rol.scrollHeight, behavior: 'smooth' });
    } catch (e) { tocar('erro'); avisoRapido(erroTexto(e)); }
    enviando = false;
    if (ctx.viva) atualizarEnvio();
  }

  carregar();
}

// ---------------------------------------------------------------- Novidades com o app aberto

let ultimaOlhada = new Date().toISOString();
const vistas = new Set();

/** 1.43: grupo com os avisos ligados mostra o recado de mensagem nova enquanto o site está aberto. */
const avisadas = new Map();
async function olharGrupos() {
  const eu = estado.ativo;
  if (!sb.sessao || document.hidden || !eu || !(grupos.lista[eu.id] || []).some((g) => g.dentro && !g.silenciado)) return;
  const r = rota();
  let l;
  try { l = await grupos.meus(eu.id); } catch (_) { return; }
  for (const g of l) {
    if (!g.dentro || g.silenciado || !g.nao_lidas || g.ultimo_de === eu.id || g.ultimo_tipo === 'sistema') continue;
    if (avisadas.get(g.id) === g.ultimo_em || ['mensagens', 'grupo'].includes(r[0]) || (r[0] === 'chat' && r[1] === g.id)) continue;
    avisadas.set(g.id, g.ultimo_em);
    avisoRapido(`${g.ultimo_nome ? `${g.ultimo_nome} em ` : ''}${g.nome}: ${g.nao_lidas === 1 ? '1 mensagem nova' : `${g.nao_lidas} mensagens novas`}`, () => ir(`chat/${g.id}`));
  }
}

async function olharNovidades() {
  if (!sb.sessao || document.hidden) return;
  olharGrupos();
  const desde = ultimaOlhada;
  let lista;
  try { lista = await repos.sistema.novidades(desde); } catch (_) { return; }
  if (!lista.length) return;
  ultimaOlhada = lista.reduce((m, n) => (n.criado_em > m ? n.criado_em : m), desde);
  const r = rota();
  const novas = lista.filter((n) => {
    const k = `${n.tipo}|${n.id}|${n.de_id}|${n.criado_em}`;
    if (vistas.has(k)) return false;
    vistas.add(k);
    if (n.tipo === 'mensagem' && r[0] === 'chat' && r[1] === n.de_id && estado.ativo && estado.ativo.id === n.alvo) return false;
    if (n.tipo === 'mensagem' && r[0] === 'mensagens') return false;
    return true;
  });
  const n = novas[0];
  if (!n) return;
  let texto;
  if (n.tipo === 'mensagem') texto = `${n.de_nome}${n.alvo_nome ? ` para ${n.alvo_nome}` : ''}: ${n.texto}`;
  else if (n.tipo === 'comentario') texto = `${n.de_nome} comentou no post de ${n.alvo_nome}: ${n.texto}`;
  else texto = `${n.de_nome} reagiu ${n.texto} ao post de ${n.alvo_nome}`;
  if (novas.length > 1) texto += ` (+${novas.length - 1})`;
  avisoRapido(texto, async () => {
    if (n.tipo === 'mensagem') {
      if (estado.ativo && n.alvo !== estado.ativo.id) {
        try {
          const p = await repos.personagens.porId(n.alvo);
          if (p && p.dono === sb.usuarioId) definirAtivo(p);
        } catch (_) { /* fica no atual */ }
      }
      ir(`chat/${n.de_id}`);
    } else ir(`post/${n.id}`);
  });
}

// ---------------------------------------------------------------- Dica de instalar no iPhone

function dicaInstalar() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado = navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  if (!ios || instalado) return;
  try { if (localStorage.getItem('iris.dica') === '1') return; } catch (_) { /* segue */ }
  const dica = h('div', { class: 'dica-instalar', role: 'note' },
    h('div', {}, 'Para ter o Íris como app: toque em ', h('b', {}, icone('compartilhar', 'compartilhar'), ' Compartilhar'),
      ' e depois em ', h('b', { texto: 'Adicionar à Tela de Início' }), '.'),
    h('button', {
      type: 'button', class: 'botao-icone', 'aria-label': 'Fechar dica',
      onclick: () => { dica.remove(); try { localStorage.setItem('iris.dica', '1'); } catch (_) { /* nada */ } },
    }, icone('fechar')));
  document.body.append(dica);
}

// ---------------------------------------------------------------- Teclado do iPhone

function acompanharTeclado() {
  const vv = window.visualViewport;
  if (!vv) return;
  const ajustar = () => {
    app.style.height = `${vv.height}px`;
    app.style.top = `${vv.offsetTop}px`;
  };
  vv.addEventListener('resize', ajustar);
  vv.addEventListener('scroll', ajustar);
  ajustar();
}

// ---------------------------------------------------------------- Início

sb.aoMudarSessao((s) => {
  if (!s) {
    definirAtivo(null);
    estado.mestre = false;
    if (rota()[0] !== 'entrar') ir('entrar', true);
  }
});

window.addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof SessaoExpirada) { e.preventDefault(); avisoRapido(e.reason.message); }
});

async function iniciar() {
  ceuDoAcampamento(); // 1.16: céu no horário de Brasília
  acompanharTeclado();
  if (sb.sessao) {
    await conferirMestre();
    // Confere se o personagem guardado ainda é deste jogador.
    if (estado.ativo) {
      try {
        const p = await repos.personagens.porId(estado.ativo.id);
        if (p && p.dono === sb.usuarioId) definirAtivo(p); else definirAtivo(null);
      } catch (_) { /* sem internet: segue com o que tinha */ }
    }
    estado.autoEscolhaFeita = true;
  }
  mostrar();
  dicaInstalar();
  setInterval(olharNovidades, 30_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) olharNovidades(); });
  iniciarCronos({ sb, repos, estado });
  iniciarImersao({ sb, imersao });
}

iniciar();
