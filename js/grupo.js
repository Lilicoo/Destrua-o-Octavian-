// 1.43: o grupo das cenas. Conversa, dados do grupo e a Marina apresentando, no jeito do WhatsApp.
// Mesmas funções do servidor que o app Android usa (supabase/atualizacao-1.43.sql).

import { ErroServidor, mensagemAmigavel, Dados, Resposta, Marcacoes } from './api.js?v=143';
import {
  h, limpar, icone, botaoIcone, avatar, carregando, aviso, horaSo, diaDe, tempoRelativo, duracaoCurta, verImagem, verVideo,
  avisoRapido, crescer, escolherArquivo, prepararImagem, recorteQuadrado, aoSegurar, copiarTexto, confirmar, dialogo,
} from './ui.js?v=143';
import { tocar, tremer, textoRico, rascunho, guardarRascunho } from './efeitos.js?v=143';

const PREFIXO = '00000000-0000-4000-8000-';
export const ehGrupo = (id) => String(id || '').startsWith(PREFIXO);
const LIMITE = 6000;
const PAGINA = 60;
const MAXIMO = 300; // mensagens na tela; passou disso, as antigas saem (e voltam ao subir)
const MAX_SEGUNDOS = 300;
export const PARA_SEMPRE = 253402300799000;
const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const COLUNAS = 'id,de,para:grupo,texto,tipo,midia_url,duracao,criado_em,editada_em,apagada_em,alterada_em,encaminhada,reacoes';
const CORES_NOMES = ['#E98AA4', '#7CC5F0', '#F2B36B', '#86D39A', '#C3A1F0', '#F08F7A', '#6FD3C7', '#E6CF6A', '#9DB4F5', '#E79BD8', '#B9D47A', '#D9A98C'];

/** A mesma cor de nome que aparece no app Android. */
function corDoNome(id) {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (Math.imul(n, 31) + id.charCodeAt(i)) | 0;
  return CORES_NOMES[((n % 12) + 12) % 12];
}
const primeiroNome = (nome) => {
  const p = String(nome || '').trim().split(/\s+/);
  return p.find((x) => /[\p{L}\p{N}]/u.test(x)) || p[0] || '';
};
export const contagem = (n) => (n === 1 ? '1 membro' : `${n} membros`);
const semMarca = (t) => { const c = Resposta.ler(t); return c ? c.corpo : (t || ''); };

// ====================================================================== Servidor

export function criarGrupos(sb) {
  const g = {
    disponivel: true,
    lista: {}, // personagem -> última lista (se uma consulta falhar, o grupo não some da tela)
    async meus(eu) {
      if (!g.disponivel) return [];
      try {
        const l = await sb.rpc('meus_grupos', { p_eu: eu });
        g.lista[eu] = Array.isArray(l) ? l : [];
      } catch (e) {
        // Servidor sem a 1.43: o site segue só com as conversas de sempre.
        if (e instanceof ErroServidor && ['PGRST202', '42883'].includes(e.codigo || '')) { g.disponivel = false; return []; }
        if (!g.lista[eu]) throw e;
      }
      return g.lista[eu];
    },
    dados: (eu, grupo) => sb.rpc('grupo_dados', { p_eu: eu, p_grupo: grupo }),
    pulso: (eu, grupo, { desde = null, alteradas = null, acao = null, lendo = false } = {}) => sb.rpc('grupo_pulso', {
      p_eu: eu, p_grupo: grupo, p_desde: desde, p_alteradas: alteradas, p_acao: acao, p_lendo: lendo, p_mostrar_visto: null,
    }),
    async historico(grupo, antesDe = null, limite = PAGINA) {
      const p = [['select', COLUNAS], ['grupo', `eq.${grupo}`], ['order', 'criado_em.desc'], ['limit', String(limite)]];
      if (antesDe) p.push(['criado_em', `lt.${antesDe}`]);
      return (await sb.get('grupo_mensagens', p)).reverse();
    },
    midias: (grupo) => sb.get('grupo_mensagens', [['select', COLUNAS], ['grupo', `eq.${grupo}`],
      ['tipo', 'in.(foto,video)'], ['order', 'criado_em.desc'], ['limit', '90']]),
    buscar(grupo, termo) {
      const t = termo.trim().replace(/[,()*%\\]/g, ' ').trim();
      return sb.get('grupo_mensagens', [['select', COLUNAS], ['grupo', `eq.${grupo}`], ['texto', `ilike.*${t}*`],
        ['tipo', 'neq.sistema'], ['order', 'criado_em.desc'], ['limit', '50']]);
    },
    enviar(eu, grupo, texto, tipo = 'texto', midia = null, duracao = null) {
      const c = { p_eu: eu, p_grupo: grupo, p_texto: texto.trim(), p_tipo: tipo };
      if (midia) c.p_midia = midia;
      if (duracao != null) c.p_duracao = duracao;
      return sb.rpc('grupo_enviar', c);
    },
    reagir: (eu, m, emoji) => sb.rpc('grupo_reagir', { p_eu: eu, p_mensagem: m, p_emoji: emoji }),
    editar: (eu, m, texto) => sb.rpc('grupo_editar', { p_eu: eu, p_mensagem: m, p_texto: texto.trim() }),
    apagar: (eu, m) => sb.rpc('grupo_apagar', { p_eu: eu, p_mensagem: m }),
    quemLeu: (eu, m) => sb.rpc('grupo_quem_leu', { p_eu: eu, p_mensagem: m }),
    silenciar: (eu, grupo, ate) => sb.rpc('grupo_silenciar', { p_eu: eu, p_grupo: grupo, p_ate: ate }),
    sair: (eu, grupo) => sb.rpc('grupo_sair', { p_eu: eu, p_grupo: grupo }),
    voltar: (eu, grupo) => sb.rpc('grupo_voltar', { p_eu: eu, p_grupo: grupo }),
    apresentado: (grupo) => sb.rpc('grupo_apresentado', { p_grupo: grupo }),
    adicionar: (eu, grupo, quem) => sb.rpc('grupo_adicionar', { p_eu: eu, p_grupo: grupo, p_quem: quem }),
    remover: (eu, grupo, quem) => sb.rpc('grupo_remover', { p_eu: eu, p_grupo: grupo, p_quem: quem }),
    mudar: (eu, grupo, { nome = null, descricao = null, foto = null }) => sb.rpc('grupo_mudar', {
      p_eu: eu, p_grupo: grupo, p_nome: nome, p_descricao: descricao, p_foto: foto,
    }),
    /** Não lidas que contam no selo da aba: grupo silenciado não conta, como no WhatsApp. */
    naoLidas: (l) => l.reduce((t, x) => t + (x.dentro && !x.silenciado ? (x.nao_lidas || 0) : 0), 0),
  };
  return g;
}

// ====================================================================== Lista de conversas

function resumoLista(g, eu) {
  if (!g.dentro) return 'Você saiu do grupo';
  if (g.digitando) return `${primeiroNome(g.digitando)} está digitando…`;
  if (!g.ultimo_tipo) return 'Toque para entrar na cena';
  if (g.ultimo_apagada) return g.ultimo_de === eu ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada';
  const r = Resposta.resumo({ tipo: g.ultimo_tipo, texto: g.ultimo_texto }).replace(/\s+/g, ' ');
  if (g.ultimo_tipo === 'sistema') return g.ultimo_de === eu && g.ultimo_nome && r.startsWith(`${g.ultimo_nome} `) ? `Você${r.slice(g.ultimo_nome.length)}` : r;
  if (g.ultimo_de === eu) return `Você: ${r}`;
  return g.ultimo_nome ? `${primeiroNome(g.ultimo_nome)}: ${r}` : r;
}

/** A linha do grupo na lista de conversas. */
export function linhaDoGrupo(g, eu, aoAbrir) {
  const novas = g.dentro ? (g.nao_lidas || 0) : 0;
  return h('button', { type: 'button', class: 'conversa', onclick: aoAbrir },
    avatar(g.foto, g.nome, null, 52),
    h('div', { class: 'nomes' },
      h('div', { class: 'cortar', style: { fontWeight: novas ? '700' : '600' }, texto: g.nome }),
      h('div', { class: `cortar${g.digitando && g.dentro ? ' zp-digitando' : novas ? '' : ' suave'}`, texto: resumoLista(g, eu) })),
    h('div', { class: 'lado-dir' },
      g.ultimo_em ? h('span', { class: 'suave pequeno', texto: tempoRelativo(g.ultimo_em) }) : null,
      h('div', { class: 'zp-selos' },
        g.silenciado ? h('span', { class: 'zp-mudo', 'aria-label': 'Silenciado' }, icone('mudo')) : null,
        novas ? h('span', { class: `bolinha${g.silenciado ? ' zp-calada' : ''}`, texto: novas > 99 ? '99+' : String(novas) }) : null)));
}

// ====================================================================== Texto do balão (*negrito*, _itálico_...)

const FORMATO = /(^|[\s([{"'“‘—–-])([*_~])(\S(?:[^\n]*?\S)?)\2(?=$|[\s.,;:!?…)\]}"'”’—–-])/u;
const CLASSE = { '*': 'zp-n', _: 'zp-i', '~': 'zp-r' };

function formatar(texto, nomes) {
  const frag = document.createDocumentFragment();
  let resto = texto;
  let m;
  while ((m = FORMATO.exec(resto))) {
    const a = m.index + m[1].length;
    if (a) frag.append(textoRico(resto.slice(0, a), Marcacoes.trechos(resto.slice(0, a), nomes)));
    frag.append(h('span', { class: CLASSE[m[2]] }, formatar(m[3], nomes)));
    resto = resto.slice(a + m[3].length + 2);
  }
  if (resto) frag.append(textoRico(resto, Marcacoes.trechos(resto, nomes)));
  return frag;
}

// ====================================================================== Marina

export function falasDaMarina(nomeDoGrupo, meuNome) {
  return [
    `Oi, ${primeiroNome(meuNome)}! Este é o nosso grupo novo: ${nomeDoGrupo}. É aqui que as cenas vão acontecer.`,
    'Funciona igualzinho ao WhatsApp: dá pra responder, reagir, mandar foto, áudio e figurinha. A diferença é que aqui você é o seu personagem.',
    'Todo mundo já entrou. O grupo vem silenciado, então seu celular não vai ficar apitando. Se quiser os avisos, toque no nome do grupo e ligue.',
    'Não quer participar? Sem problema: toque no nome do grupo e escolha "Sair do grupo". Dá pra voltar quando quiser.',
    'Agora vai lá. A próxima cena é sua!',
  ];
}

/** A caixa de diálogo dos jogos, com a mesma foto da Marina. */
function marinaFala(ctx, raiz, fotoUrl, falas, aoFim) {
  let i = 0; let letras = 0; let timer = null;
  const texto = h('div', { class: 'arv-fala' });
  const seta = h('div', { class: 'arv-seta' });
  const caixa = h('div', { class: 'arv-marina', role: 'button', tabindex: '0' },
    h('div', { class: 'arv-retrato' }, fotoUrl ? h('img', { src: fotoUrl, alt: 'Marina' }) : h('span', { texto: 'M' })),
    h('div', { class: 'arv-marina-corpo' }, h('div', { class: 'arv-marina-nome', texto: 'MARINA' }), texto), seta);
  const fundo = h('div', { class: 'zp-marina' }, caixa);
  const pronta = () => { clearInterval(timer); texto.textContent = falas[i]; letras = falas[i].length; seta.textContent = i < falas.length - 1 ? '▼ toque para continuar' : '▼ toque para fechar'; };
  function passo() {
    letras = 0; seta.textContent = ''; clearInterval(timer);
    timer = setInterval(() => { letras += 1; texto.textContent = falas[i].slice(0, letras); if (letras >= falas[i].length) pronta(); }, 22);
  }
  fundo.addEventListener('click', () => {
    if (letras < falas[i].length) pronta();
    else if (i < falas.length - 1) { i += 1; passo(); } else { clearInterval(timer); fundo.remove(); aoFim(); }
  });
  ctx.aoSair(() => clearInterval(timer));
  raiz.append(fundo);
  passo();
}

// ====================================================================== Conversa

export function telaGrupo(app, ctx, grupoId) {
  const { grupos, repos, estado } = ctx;
  const eu = estado.ativo;
  const guardado = estado.grupoAberto && estado.grupoAberto.id === grupoId && estado.grupoAberto.eu === eu.id ? estado.grupoAberto : null;
  let mensagens = guardado ? guardado.mensagens : null;
  let dados = guardado ? guardado.dados : null;
  let dentro = true;
  let membros = new Map();
  let nomes = [];
  let acabou = false; // chegou na primeira mensagem do grupo
  let buscandoAntigas = false;
  let novasDesde = null; // hora da última que eu tinha lido: a faixa "mensagens novas" fica depois dela
  let abaixo = 0;
  let respondendo = null;
  let editando = null;
  let painel = null;
  let figurinhas = null;
  let gravacao = null;
  let enviando = 0;
  let alteradas = guardado ? guardado.alteradas : null;
  let digitouEm = 0;
  let ultimaVida = Date.now();
  const nos = new Map(); // id -> { el, chave }
  const chaveRascunho = `${eu.id}:${grupoId}`;

  function usarDados(d) {
    dados = d;
    membros = new Map(d.membros.map((m) => [m.id, m]));
    nomes = d.membros.map((m) => m.nome);
  }
  if (dados) usarDados(dados);
  const autor = (m) => membros.get(m.de) || { nome: 'Alguém', foto_url: null, lado: null };
  const guardar = () => { estado.grupoAberto = { id: grupoId, eu: eu.id, mensagens: mensagens ? mensagens.slice(-120) : null, dados, alteradas }; };

  // ------------------------------------------------------------ Estrutura
  const fotoTopo = h('div', {});
  const nomeTopo = h('div', { class: 'zp-nome cortar', texto: 'Grupo' });
  const linhaTopo = h('div', { class: 'zp-linha cortar', texto: ' ' });
  const topo = h('header', { class: 'barra-topo alta' },
    botaoIcone('voltar', 'Voltar', () => ctx.voltar('mensagens')),
    h('button', { type: 'button', class: 'zp-titulo', 'aria-label': 'Dados do grupo', onclick: () => { if (dentro) ctx.ir(`grupo/${grupoId}`); } },
      fotoTopo, h('div', { class: 'nomes' }, nomeTopo, linhaTopo)),
    botaoIcone('busca', 'Pesquisar', () => abrirBusca()));
  const caixaBusca = h('div', { class: 'zp-busca', hidden: true });
  const lista = h('div', { class: 'zp-lista' });
  const rol = h('div', { class: 'rolagem zp-rol' }, lista);
  const cont = h('span', { class: 'contador-descer', hidden: true });
  const btnDescer = h('button', { type: 'button', class: 'zp-descer', hidden: true, 'aria-label': 'Ir para a última mensagem', onclick: () => descer(true) }, icone('baixo'), cont);
  const sugestoes = h('div', { class: 'zp-sugestoes', hidden: true });
  const areaPainel = h('div', {});
  const areaResposta = h('div', {});
  const barra = h('div', { class: 'zp-barra' });
  const pe = h('div', { class: 'zp-pe' }, sugestoes, areaResposta, barra, areaPainel);
  const tela = h('div', { class: 'tela zap' }, topo, caixaBusca, h('div', { class: 'area-com-fab' }, rol, btnDescer), pe);
  limpar(app, tela);

  function desenharTopo(digitando = []) {
    const r = (grupos.lista[eu.id] || []).find((g) => g.id === grupoId);
    const nome = (dados && dados.nome) || (r && r.nome) || 'Grupo';
    limpar(fotoTopo, avatar((dados && dados.foto) || (r && r.foto), nome, null, 40));
    nomeTopo.textContent = nome;
    linhaTopo.classList.toggle('zp-digitando', dentro && digitando.length > 0);
    if (!dentro) linhaTopo.textContent = 'Você saiu do grupo';
    else if (digitando.length) {
      const g = digitando[0].acao === 'gravando';
      linhaTopo.textContent = digitando.length === 1 ? `${primeiroNome(digitando[0].nome)} está ${g ? 'gravando áudio' : 'digitando'}…`
        : digitando.length === 2 ? `${primeiroNome(digitando[0].nome)} e ${primeiroNome(digitando[1].nome)} estão digitando…`
          : `${digitando.length > 3 ? 'Várias pessoas' : `${digitando.length} pessoas`} estão digitando…`;
    } else {
      linhaTopo.textContent = dados
        ? [...dados.membros.filter((m) => !m.fora && m.id !== eu.id).slice(0, 25).map((m) => primeiroNome(m.nome)), 'Você'].join(', ')
        : 'toque para ver os dados do grupo';
    }
  }

  // ------------------------------------------------------------ Rolagem
  const noFim = () => rol.scrollHeight - rol.scrollTop - rol.clientHeight < 140;
  let grudado = true; // estava no fim: continua no fim quando entra mensagem ou carrega uma foto
  function descer(suave = false) {
    grudado = true;
    rol.scrollTo({ top: rol.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
  }
  function mostrarDescer() {
    const longe = !noFim();
    if (!longe) abaixo = 0;
    btnDescer.hidden = !longe;
    cont.hidden = abaixo <= 0;
    cont.textContent = abaixo > 99 ? '99+' : String(abaixo);
  }
  rol.addEventListener('scroll', () => { grudado = noFim(); mostrarDescer(); if (rol.scrollTop < 500) antigas(); }, { passive: true });
  lista.addEventListener('load', () => { if (grudado) descer(); }, true);
  const aoMudarTamanho = () => { if (grudado) descer(); };
  if (typeof ResizeObserver !== 'undefined') { const o = new ResizeObserver(aoMudarTamanho); o.observe(rol); ctx.aoSair(() => o.disconnect()); }

  // ------------------------------------------------------------ Balões
  function cartaoDado(r) {
    const d20 = r.pedido.quantidade === 1 && r.pedido.faces === 20;
    const b = r.pedido.bonus;
    return h('div', { class: 'zp-dado' },
      h('div', { class: 'zp-suave', texto: `🎲 rolou ${Dados.nome(r.pedido)}` }),
      h('div', { class: `zp-total${d20 && r.resultados[0] === 20 ? ' bom' : d20 && r.resultados[0] === 1 ? ' mau' : ''}`, texto: String(Dados.total(r)) }),
      r.resultados.length > 1 || b ? h('div', { class: 'zp-suave', texto: r.resultados.join(' + ') + (b > 0 ? ` + ${b}` : b < 0 ? ` - ${-b}` : '') }) : null,
      d20 && r.resultados[0] === 20 ? h('div', { class: 'zp-n bom', texto: 'Acerto crítico' }) : null,
      d20 && r.resultados[0] === 1 ? h('div', { class: 'zp-n mau', texto: 'Falha crítica' }) : null);
  }

  function chipReacoes(m) {
    const r = m.reacoes || {};
    const quem = Object.keys(r);
    if (!quem.length) return null;
    const vistos = [...new Set(Object.values(r))].slice(0, 4);
    return h('button', { type: 'button', class: 'zp-reacoes', 'aria-label': 'Reações', onclick: (e) => { e.stopPropagation(); verReacoes(m); } },
      vistos.join(''), quem.length > 1 ? h('span', { texto: ` ${quem.length}` }) : null);
  }

  function balao(m, primeira) {
    const minha = m.de === eu.id;
    const a = autor(m);
    const hora = h('span', { class: 'zp-hora' }, m.editada_em ? 'editada ' : '', horaSo(m.criado_em),
      minha ? h('span', { class: 'zp-tique', texto: m.pendente ? ' 🕓' : ' ✓' }) : null);
    const nome = !minha && primeira ? h('div', { class: 'zp-autor', style: { color: corDoNome(m.de) }, texto: a.nome, onclick: (e) => { e.stopPropagation(); ctx.ir(`perfil/${m.de}`); } }) : null;
    const c = m.apagada_em ? null : Resposta.ler(m.texto);
    const corpo = c ? c.corpo : (m.texto || '');
    let caixa;
    if (m.tipo === 'figurinha' && m.midia_url) {
      caixa = h('div', { class: 'zp-figurinha' }, nome, h('img', { src: m.midia_url, alt: 'Figurinha', width: 160, height: 160 }), hora);
    } else {
      const rolagem = m.tipo === 'texto' && !m.apagada_em ? Dados.interpretar(corpo) : null;
      const comprido = corpo.length > 900;
      const texto = (corpo.trim() || m.apagada_em) && !rolagem ? h('div', { class: `zp-texto${m.apagada_em ? ' zp-apagada' : ''}` }) : null;
      if (texto) {
        const por = (t) => limpar(texto, m.apagada_em ? (minha ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada') : formatar(t, nomes));
        if (comprido) {
          por(`${corpo.slice(0, 700).trimEnd()}…`);
          texto.append(h('button', { type: 'button', class: 'zp-mais', texto: 'Ler mais', onclick: (e) => { e.stopPropagation(); por(corpo); } }));
        } else por(corpo);
      }
      const soEmoji = texto && !c && !m.apagada_em && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s){1,12}$/u.test(corpo) && /\p{Extended_Pictographic}/u.test(corpo);
      if (soEmoji && [...corpo.trim()].length <= 6) texto.classList.add('zp-emojao');
      caixa = h('div', { class: `zp-balao${minha ? ' minha' : ''}${primeira ? ' ponta' : ''}${m.tipo === 'foto' || m.tipo === 'video' ? ' midia' : ''}` },
        nome,
        m.encaminhada ? h('div', { class: 'zp-suave zp-i', texto: 'Encaminhada' }) : null,
        c ? h('button', { type: 'button', class: 'zp-citacao', onclick: (e) => { e.stopPropagation(); irParaCitada(m, c); } },
          h('b', { class: 'cortar', texto: c.autor === eu.nome ? 'Você' : c.autor }), h('span', { class: 'cortar', texto: c.trecho })) : null,
        m.tipo === 'foto' && m.midia_url ? h('img', { class: 'zp-foto', src: m.midia_url, alt: 'Foto', onclick: (e) => { e.stopPropagation(); verImagem(m.midia_url); } }) : null,
        m.tipo === 'video' && m.midia_url ? h('button', { type: 'button', class: 'zp-video', onclick: (e) => { e.stopPropagation(); verVideo(m.midia_url); } }, icone('play'), 'Vídeo') : null,
        m.tipo === 'audio' && m.midia_url ? tocador(m.midia_url, m.duracao) : null,
        m.tipo === 'arquivo' && m.midia_url ? h('a', { class: 'link', href: m.midia_url, target: '_blank', rel: 'noopener noreferrer', texto: '📄 Documento' }) : null,
        rolagem ? cartaoDado(rolagem) : null, texto, hora);
    }
    const linha = h('div', { class: `zp-linha-msg${minha ? ' minha' : ''}${primeira ? ' primeira' : ''}` },
      minha ? null : h('div', { class: 'zp-foto-autor' }, primeira ? avatar(a.foto_url, a.nome, a.lado, 30, () => ctx.ir(`perfil/${m.de}`)) : null),
      h('div', { class: 'zp-coluna' }, caixa, chipReacoes(m)));
    if (!m.pendente && dentro) {
      aoSegurar(caixa, () => { tremer(); acoes(m); });
      if (!m.apagada_em) arrastarParaResponder(linha, () => responder(m));
    }
    return linha;
  }

  /** Arrasta o balão para a direita e responde, como no WhatsApp. */
  function arrastarParaResponder(el, fn) {
    let x0 = 0; let y0 = 0; let dx = 0; let valendo = null;
    el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; valendo = x0 < 24 ? false : null; }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (valendo === false) return;
      const x = e.touches[0].clientX - x0; const y = Math.abs(e.touches[0].clientY - y0);
      if (valendo === null && (Math.abs(x) > 12 || y > 12)) valendo = x > 0 && x > y * 1.6;
      if (valendo) { dx = Math.min(72, Math.max(0, x)); el.style.transform = `translateX(${dx}px)`; }
    }, { passive: true });
    const fim = () => {
      if (!valendo) return;
      el.style.transition = 'transform .15s'; el.style.transform = '';
      setTimeout(() => { el.style.transition = ''; }, 160);
      if (dx > 52) { tremer(); fn(); }
      valendo = null;
    };
    el.addEventListener('touchend', fim); el.addEventListener('touchcancel', fim);
  }

  let audioAtual = null;
  function tocador(url, duracao) {
    let audio = null;
    const cheio = h('i', {});
    const tempo = h('span', { class: 'zp-suave', texto: duracaoCurta(duracao || 0) });
    const botao = h('button', { type: 'button', class: 'zp-play', 'aria-label': 'Tocar áudio' }, icone('play'));
    const estadoBotao = (tocando) => limpar(botao, icone(tocando ? 'pausa' : 'play'));
    botao.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!audio) {
        audio = new Audio(url);
        audio.addEventListener('timeupdate', () => {
          const t = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (duracao || 0);
          cheio.style.width = `${t ? Math.min(100, (audio.currentTime / t) * 100) : 0}%`;
          tempo.textContent = duracaoCurta(audio.currentTime);
        });
        audio.addEventListener('ended', () => { cheio.style.width = '0'; tempo.textContent = duracaoCurta(duracao || 0); });
        audio.addEventListener('pause', () => estadoBotao(false));
        audio.addEventListener('error', () => { estadoBotao(false); avisoRapido('Não deu para tocar esse áudio neste aparelho.'); });
        ctx.aoSair(() => { audio.pause(); audio.src = ''; });
      }
      if (!audio.paused) { audio.pause(); return; }
      if (audioAtual && audioAtual !== audio) audioAtual.pause();
      audioAtual = audio;
      audio.play().then(() => estadoBotao(true)).catch(() => avisoRapido('Não deu para tocar esse áudio neste aparelho.'));
    });
    return h('div', { class: 'zp-audio' }, botao, h('div', { class: 'zp-trilho' }, cheio), tempo);
  }

  // ------------------------------------------------------------ Desenho: só refaz o que mudou
  function peca(id, chave, criar) {
    const n = nos.get(id);
    if (n && n.chave === chave) return n.el;
    const el = criar();
    nos.set(id, { el, chave });
    return el;
  }
  function desenhar() {
    if (!mensagens) return;
    if (!mensagens.length) { nos.clear(); limpar(lista, h('div', { class: 'zp-centro' }, h('span', { class: 'zp-chip', texto: 'Nenhuma cena ainda. Comece a primeira!' }))); return; }
    const ordem = [];
    let dia = ''; let antes = null; let faixa = false;
    for (const m of mensagens) {
      const d = diaDe(m.criado_em);
      if (d && d !== dia) {
        const t = d.charAt(0).toUpperCase() + d.slice(1);
        ordem.push(peca(`dia:${d}`, t, () => h('div', { class: 'zp-centro' }, h('span', { class: 'zp-chip', texto: t }))));
        antes = null;
      }
      dia = d;
      if (!faixa && novasDesde && m.criado_em > novasDesde && m.de !== eu.id && m.tipo !== 'sistema') {
        faixa = true; antes = null;
        const n = mensagens.filter((x) => x.criado_em > novasDesde && x.de !== eu.id && x.tipo !== 'sistema').length;
        ordem.push(peca('novas', String(n), () => h('div', { class: 'zp-centro zp-novas' }, h('span', { class: 'zp-chip', texto: n === 1 ? '1 mensagem nova' : `${n} mensagens novas` }))));
      }
      if (m.tipo === 'sistema') {
        const t = m.de === eu.id && m.texto.startsWith(`${eu.nome} `) ? `Você${m.texto.slice(eu.nome.length)}` : m.texto;
        ordem.push(peca(m.id, t, () => h('div', { class: 'zp-centro' }, h('span', { class: 'zp-chip', texto: t }))));
        antes = null;
        continue;
      }
      const primeira = antes !== m.de;
      const chave = `${primeira}|${m.pendente ? 1 : 0}|${m.editada_em || ''}|${m.apagada_em || ''}|${JSON.stringify(m.reacoes || {})}|${dentro}|${membros.size}`;
      ordem.push(peca(m.id, chave, () => balao(m, primeira)));
      antes = m.de;
    }
    let atual = lista.firstChild;
    for (const el of ordem) {
      if (el === atual) atual = atual.nextSibling; else lista.insertBefore(el, atual);
    }
    while (atual) { const p = atual.nextSibling; atual.remove(); atual = p; }
    if (nos.size > ordem.length + 60) { const usados = new Set(ordem); for (const [id, n] of nos) if (!usados.has(n.el)) nos.delete(id); }
  }

  /** Junta o que chegou, sem repetir, e mantém a leitura de quem está lendo mais em cima. */
  function juntar(novas, { rolar = false } = {}) {
    if (!novas.length || !mensagens) return;
    const por = new Map(mensagens.map((m) => [m.id, m]));
    let chegaram = 0;
    for (const m of novas) { if (!por.has(m.id) && m.de !== eu.id && m.tipo !== 'sistema') chegaram += 1; por.set(m.id, m); }
    mensagens = [...por.values()].sort((a, b) => (a.criado_em < b.criado_em ? -1 : a.criado_em > b.criado_em ? 1 : 0));
    const fim = rolar || grudado;
    if (fim && mensagens.length > MAXIMO) { mensagens = mensagens.slice(-200); acabou = false; }
    desenhar();
    if (fim) descer(true); else { abaixo += chegaram; mostrarDescer(); }
    guardar();
  }

  async function antigas() {
    if (buscandoAntigas || acabou || !mensagens || !mensagens.length) return false;
    buscandoAntigas = true;
    try {
      const l = await grupos.historico(grupoId, mensagens[0].criado_em);
      if (!ctx.viva) return false;
      if (l.length < PAGINA) acabou = true;
      if (l.length) {
        const alto = rol.scrollHeight - rol.scrollTop;
        const ids = new Set(mensagens.map((m) => m.id));
        mensagens = [...l.filter((m) => !ids.has(m.id)), ...mensagens];
        desenhar();
        rol.scrollTop = rol.scrollHeight - alto; // o texto que a pessoa lia não pula
      }
      return l.length > 0;
    } catch (_) { return false; } finally { buscandoAntigas = false; }
  }

  async function irPara(id) {
    for (let k = 0; k < 15 && !mensagens.some((m) => m.id === id); k++) if (!(await antigas())) break;
    const n = nos.get(id);
    if (!ctx.viva) return;
    if (!n || !n.el.isConnected) { avisoRapido('Essa mensagem não está mais na conversa.'); return; }
    grudado = false;
    n.el.scrollIntoView({ block: 'center' });
    n.el.classList.add('zp-destaque');
    setTimeout(() => n.el.classList.remove('zp-destaque'), 1600);
  }
  function irParaCitada(m, c) {
    const i = mensagens.indexOf(m);
    const limpo = c.trecho.replace(/…$/, '');
    for (let k = (i < 0 ? mensagens.findIndex((x) => x.id === m.id) : i) - 1; k >= 0; k--) {
      const x = mensagens[k];
      if (x.tipo !== 'sistema' && autor(x).nome.replace(/:/g, '').trim() === c.autor && Resposta.resumo(x).replace(/\s+/g, ' ').trim().startsWith(limpo)) { irPara(x.id); return; }
    }
    avisoRapido('Suba a conversa para achar a mensagem citada.');
  }

  // ------------------------------------------------------------ Ações da mensagem
  function mudarUma(id, partes) { mensagens = mensagens.map((m) => (m.id === id ? { ...m, ...partes } : m)); desenhar(); guardar(); }
  async function reagir(m, emoji) {
    const atual = (m.reacoes || {})[eu.id];
    const novo = atual === emoji ? null : emoji;
    const antes = m.reacoes || {};
    const r = { ...antes };
    if (novo) r[eu.id] = novo; else delete r[eu.id];
    mudarUma(m.id, { reacoes: r });
    try { mudarUma(m.id, { reacoes: await grupos.reagir(eu.id, m.id, novo) }); } catch (e) { mudarUma(m.id, { reacoes: antes }); avisoRapido(mensagemAmigavel(e)); }
  }
  function verReacoes(m) {
    let fechar = null;
    const linhas = Object.entries(m.reacoes || {}).sort(([a]) => (a === eu.id ? -1 : 1)).map(([id, emoji]) => {
      const p = membros.get(id) || { nome: 'Alguém' };
      return h('button', { type: 'button', class: 'zp-pessoa', onclick: () => { if (id === eu.id && dentro) { fechar(); reagir(m, emoji); } } },
        avatar(p.foto_url, p.nome, p.lado, 40),
        h('div', { class: 'nomes' }, h('div', { class: 'cortar', texto: id === eu.id ? 'Você' : p.nome }), id === eu.id && dentro ? h('div', { class: 'zp-suave', texto: 'Toque para tirar' }) : null),
        h('span', { style: { fontSize: '22px' }, texto: emoji }));
    });
    fechar = dialogo({ titulo: 'Reações', conteudo: h('div', {}, linhas), acoes: [{ texto: 'Fechar' }] });
  }
  function responder(m) { editando = null; respondendo = m; desenharResposta(); campo.focus(); }

  function acoes(m) {
    if (m.pendente) return;
    const minha = m.de === eu.id;
    const idade = Date.now() - new Date(m.criado_em).getTime();
    const corpo = m.apagada_em ? '' : semMarca(m.texto);
    let fechar = null;
    const op = (texto, fn, mau) => h('button', { type: 'button', class: `zp-opcao${mau ? ' mau' : ''}`, texto, onclick: () => { fechar(); fn(); } });
    const itens = m.apagada_em ? [] : [
      op('Responder', () => responder(m)),
      corpo.trim() ? op('Copiar', async () => avisoRapido(await copiarTexto(corpo) ? 'Texto copiado.' : 'Não deu para copiar.')) : null,
      minha && m.tipo === 'texto' && idade < 15 * 60_000 ? op('Editar', () => { respondendo = null; editando = m; campo.value = corpo; ajustar(); desenharResposta(); desenharBarra(); campo.focus(); }) : null,
      m.tipo === 'figurinha' && !minha ? op('Guardar figurinha', async () => { try { await repos.figurinhas.guardar(m.midia_url); figurinhas = null; avisoRapido('Figurinha guardada.'); } catch (e) { avisoRapido(mensagemAmigavel(e)); } }) : null,
      minha ? op('Quem leu', () => quemLeu(m)) : null,
      (minha && idade < 2 * 86_400_000) || (dados && dados.admin) ? op('Apagar para todos', () => confirmar('Apagar para todos?', 'A mensagem some para o grupo inteiro.', 'Apagar', async () => {
        try { const em = await grupos.apagar(eu.id, m.id); mudarUma(m.id, { tipo: 'texto', texto: '', midia_url: null, reacoes: {}, apagada_em: em || new Date().toISOString() }); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
      }), true) : null,
    ];
    if (!itens.length) return;
    const minhaReacao = (m.reacoes || {})[eu.id];
    fechar = dialogo({
      conteudo: h('div', { class: 'zp-acoes' },
        h('div', { class: 'zp-emojis' }, EMOJIS.map((e) => h('button', { type: 'button', class: minhaReacao === e ? 'sim' : '', texto: e, onclick: () => { fechar(); reagir(m, e); } }))),
        itens),
    });
  }
  async function quemLeu(m) {
    const caixa = h('div', {}, carregando(true));
    dialogo({ titulo: 'Quem leu', conteudo: caixa, acoes: [{ texto: 'Fechar' }] });
    try {
      const l = await grupos.quemLeu(eu.id, m.id);
      limpar(caixa, l.length ? l.map((p) => h('div', { class: 'zp-pessoa' }, avatar(p.foto_url, p.nome, p.lado, 40), h('div', { class: 'nomes cortar', texto: p.nome }))) : 'Ninguém leu ainda.');
    } catch (e) { limpar(caixa, mensagemAmigavel(e)); }
  }

  // ------------------------------------------------------------ Envio
  async function mandar(tipo, texto, { preparar = null, duracao = null } = {}) {
    const temp = { id: `p:${Date.now()}:${Math.random()}`, de: eu.id, texto, tipo: tipo === 'texto' ? 'texto' : 'texto', criado_em: new Date().toISOString(), reacoes: {}, pendente: true };
    if (tipo !== 'texto') temp.texto = { foto: '📷 Enviando foto…', audio: '🎤 Enviando áudio…', figurinha: 'Enviando figurinha…' }[tipo];
    if (mensagens) { mensagens = [...mensagens, temp]; desenhar(); descer(true); }
    enviando += 1; ultimaVida = Date.now();
    try {
      const url = preparar ? await preparar() : null;
      const m = await grupos.enviar(eu.id, grupoId, texto, tipo, url, duracao);
      tocar('envio');
      mensagens = (mensagens || []).filter((x) => x.id !== temp.id);
      if (ctx.viva) juntar([m], { rolar: true });
    } catch (e) {
      mensagens = (mensagens || []).filter((x) => x.id !== temp.id);
      if (ctx.viva) { desenhar(); if (tipo === 'texto' && !campo.value.trim()) { campo.value = semMarca(texto); ajustar(); desenharBarra(); } }
      tocar('erro');
      avisoRapido(mensagemAmigavel(e));
    }
    enviando -= 1;
  }
  const comResposta = (corpo) => (respondendo ? Resposta.montar(autor(respondendo).nome, respondendo.apagada_em ? 'Mensagem apagada' : Resposta.resumo(respondendo), corpo).slice(0, LIMITE) : corpo);

  async function enviarTexto() {
    const t = campo.value.trim();
    if (!t) return;
    if (editando) {
      const m = editando;
      const c = Resposta.ler(m.texto);
      const novo = c ? `${m.texto.slice(0, m.texto.indexOf('\n') + 1)}${t}` : t;
      editando = null; campo.value = ''; ajustar(); desenharResposta(); desenharBarra();
      try { const em = await grupos.editar(eu.id, m.id, novo); mudarUma(m.id, { texto: novo, editada_em: em || m.editada_em }); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
      return;
    }
    const pedido = Dados.comando(t);
    const corpo = comResposta(pedido ? Dados.texto(Dados.rolar(pedido)) : t);
    campo.value = ''; ajustar(); guardarRascunho(chaveRascunho, ''); respondendo = null; digitouEm = 0;
    limpar(sugestoes); sugestoes.hidden = true;
    desenharResposta(); desenharBarra();
    mandar('texto', corpo);
  }

  async function escolherFoto() {
    const arq = await escolherArquivo('image/*');
    if (!arq) return;
    let blob;
    try { blob = await prepararImagem(arq); } catch (e) { avisoRapido(mensagemAmigavel(e)); return; }
    const url = URL.createObjectURL(blob);
    const legenda = h('textarea', { rows: 1, maxlength: 1000, placeholder: 'Legenda', class: 'zp-legenda' });
    dialogo({
      conteudo: h('div', {}, h('img', { src: url, alt: '', class: 'zp-previa' }), legenda),
      aoFechar: () => setTimeout(() => URL.revokeObjectURL(url), 1000),
      acoes: [{ texto: 'Cancelar' }, { texto: 'Enviar', aoClicar: () => { mandar('foto', legenda.value, { preparar: () => repos.midia.enviar(blob, 'image/jpeg') }); } }],
    });
  }

  function abrirAnexos() {
    let fechar = null;
    const op = (texto, fn) => h('button', { type: 'button', class: 'zp-opcao', texto, onclick: () => { fechar(); fn(); } });
    fechar = dialogo({
      conteudo: h('div', { class: 'zp-acoes' }, op('Foto', escolherFoto), op('Figurinhas', () => { painel = 'figurinhas'; desenharPainel(); }),
        h('div', { class: 'zp-suave zp-rotulo', texto: 'Rolar um dado' }),
        h('div', { class: 'zp-faces' }, Dados.faces.map((f) => h('button', { type: 'button', texto: `d${f}`, onclick: () => {
          fechar(); const corpo = comResposta(Dados.texto(Dados.rolar({ quantidade: 1, faces: f, bonus: 0 }))); respondendo = null; desenharResposta(); mandar('texto', corpo);
        } })))),
    });
  }

  // ------------------------------------------------------------ Áudio
  async function gravar() {
    const opcoes = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) { avisoRapido('Este navegador não grava áudio. Atualize o iPhone ou use o Safari.'); return; }
    let fluxo;
    try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (_) { avisoRapido('Sem permissão do microfone não dá para gravar áudio.'); return; }
    const tipo = opcoes.find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    const rec = tipo ? new MediaRecorder(fluxo, { mimeType: tipo }) : new MediaRecorder(fluxo);
    const g = { rec, fluxo, partes: [], inicio: Date.now(), seg: 0, parado: false };
    g.pronto = new Promise((r) => { rec.addEventListener('stop', r); });
    rec.addEventListener('dataavailable', (e) => { if (e.data && e.data.size) g.partes.push(e.data); });
    rec.start(250);
    g.timer = setInterval(() => { g.seg = Math.min(MAX_SEGUNDOS, Math.floor((Date.now() - g.inicio) / 1000)); if (g.seg >= MAX_SEGUNDOS) parar(g); desenharBarra(); }, 250);
    gravacao = g; painel = null; desenharPainel(); tocar('gravar'); tremer(); desenharBarra();
  }
  function parar(g) {
    if (g.parado) return;
    g.parado = true; clearInterval(g.timer);
    try { if (g.rec.state !== 'inactive') g.rec.stop(); } catch (_) { /* já parou */ }
    g.fluxo.getTracks().forEach((t) => t.stop());
  }
  async function terminar(enviar) {
    const g = gravacao;
    if (!g) return;
    gravacao = null;
    const duracao = Math.max(1, Math.min(MAX_SEGUNDOS, Math.round((Date.now() - g.inicio) / 1000)));
    parar(g); desenharBarra();
    if (!enviar) return;
    await g.pronto;
    const blob = new Blob(g.partes, { type: (g.rec.mimeType || 'audio/mp4').split(';')[0] });
    if (!blob.size) { avisoRapido('O áudio ficou vazio. Tente gravar de novo.'); return; }
    mandar('audio', '', { duracao, preparar: () => repos.midia.enviar(blob, blob.type) });
  }
  ctx.aoSair(() => { if (gravacao) { parar(gravacao); gravacao = null; } });

  // ------------------------------------------------------------ Figurinhas
  async function desenharPainel() {
    if (painel !== 'figurinhas') { limpar(areaPainel); return; }
    const grade = h('div', { class: 'grade-figurinhas' }, carregando(true));
    limpar(areaPainel, h('div', { class: 'zp-painel' },
      h('div', { class: 'zp-cabeca' }, h('b', { texto: 'Suas figurinhas' }),
        h('button', { type: 'button', class: 'zp-mais', texto: 'Criar da galeria', onclick: async () => {
          const arq = await escolherArquivo('image/*');
          if (!arq) return;
          try { const b = await recorteQuadrado(arq, 512, true); await repos.figurinhas.guardar(await repos.midia.enviar(b, b.type)); figurinhas = null; desenharPainel(); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
        } }),
        botaoIcone('fechar', 'Fechar figurinhas', () => { painel = null; desenharPainel(); }, 'pequeno')),
      grade));
    try { if (!figurinhas) figurinhas = await repos.figurinhas.minhas(); } catch (e) { figurinhas = []; avisoRapido(mensagemAmigavel(e)); }
    if (painel !== 'figurinhas' || !ctx.viva) return;
    if (!figurinhas.length) limpar(grade, h('div', { class: 'zp-suave', style: { gridColumn: '1 / -1', padding: '12px' }, texto: 'Nenhuma figurinha ainda. Segure uma que você recebeu para guardar.' }));
    else limpar(grade, figurinhas.map((f) => h('img', { src: f.url, alt: 'Figurinha', loading: 'lazy', onclick: () => { painel = null; desenharPainel(); mandar('figurinha', '', { preparar: async () => f.url }); } })));
  }

  // ------------------------------------------------------------ Barra de baixo
  function desenharResposta() {
    const m = editando || respondendo;
    if (!m) { limpar(areaResposta); return; }
    limpar(areaResposta, h('div', { class: 'zp-respondendo' },
      h('div', { class: 'nomes' },
        h('b', { class: 'cortar', texto: editando ? 'Editar mensagem' : `Respondendo a ${m.de === eu.id ? 'você' : autor(m).nome}` }),
        h('div', { class: 'cortar zp-suave', texto: Resposta.resumo(m).replace(/\s+/g, ' ') })),
      botaoIcone('fechar', 'Cancelar', () => { if (editando) { campo.value = ''; ajustar(); } editando = null; respondendo = null; desenharResposta(); desenharBarra(); }, 'pequeno')));
  }
  const campo = h('textarea', { rows: 1, maxlength: LIMITE, placeholder: 'Mensagem', class: 'zp-campo', 'aria-label': 'Mensagem' });
  campo.value = rascunho(chaveRascunho);
  const ajustar = crescer(campo, 132);
  let esperaRascunho = null;
  campo.addEventListener('input', () => {
    if (campo.value.trim()) digitouEm = Date.now();
    desenharBarra(); sugerir();
    clearTimeout(esperaRascunho);
    esperaRascunho = setTimeout(() => { if (!editando) guardarRascunho(chaveRascunho, campo.value); }, 400);
  });
  campo.addEventListener('focus', () => { if (painel) { painel = null; desenharPainel(); } if (grudado) setTimeout(() => descer(), 250); });
  ctx.aoSair(() => { clearTimeout(esperaRascunho); if (!editando) guardarRascunho(chaveRascunho, campo.value); guardar(); });

  function sugerir() {
    const cursor = campo.selectionStart || 0;
    const c = campo.selectionStart === campo.selectionEnd ? Marcacoes.consulta(campo.value, cursor) : null;
    const l = c && dados ? Marcacoes.sugestoes(dados.membros.filter((m) => !m.fora && m.id !== eu.id), c.termo, 6) : [];
    if (l.length === 1 && c && l[0].nome.toLowerCase() === c.termo.trim().toLowerCase()) l.length = 0;
    sugestoes.hidden = !l.length;
    limpar(sugestoes, l.map((p) => h('button', {
      type: 'button', class: 'zp-pessoa', onpointerdown: (e) => e.preventDefault(),
      onclick: () => {
        const [t, pos] = Marcacoes.inserir(campo.value, c, cursor, p.nome);
        campo.value = t.slice(0, LIMITE); campo.focus(); campo.setSelectionRange(pos, pos); ajustar(); desenharBarra(); sugestoes.hidden = true;
      },
    }, avatar(p.foto_url, p.nome, p.lado, 32), h('div', { class: 'nomes cortar', texto: p.nome }))));
  }

  const segura = (e) => e.preventDefault(); // o teclado não fecha ao tocar no botão
  const btnFig = botaoIcone('rosto', 'Figurinhas', () => { painel = painel ? null : 'figurinhas'; desenharPainel(); });
  const btnClipe = botaoIcone('clipe', 'Anexar', abrirAnexos);
  const btnFoto = botaoIcone('camera', 'Mandar foto', escolherFoto);
  const btnMandar = h('button', { type: 'button', class: 'zp-mandar', onpointerdown: segura, onclick: () => (campo.value.trim() ? enviarTexto() : gravar()) });
  const linhaNormal = h('div', { class: 'zp-envio' }, h('div', { class: 'zp-caixa' }, btnFig, campo, btnClipe, btnFoto), btnMandar);
  const relogio = h('span', {});
  const linhaGravando = h('div', { class: 'zp-envio', hidden: true },
    h('div', { class: 'zp-caixa zp-gravando' }, botaoIcone('lixo', 'Cancelar gravação', () => terminar(false)), h('i', { class: 'ponto-gravando' }), relogio),
    h('button', { type: 'button', class: 'zp-mandar', 'aria-label': 'Enviar áudio', onclick: () => terminar(true) }, icone('enviar')));
  const foraDoGrupo = h('div', { class: 'zp-fora', hidden: true },
    h('div', { class: 'zp-suave', texto: 'Você não está neste grupo. As cenas novas não aparecem para você.' }),
    h('button', { type: 'button', class: 'zp-botao', texto: 'Voltar para o grupo', onclick: async (e) => {
      e.target.disabled = true;
      try { await grupos.voltar(eu.id, grupoId); dentro = true; mensagens = null; nos.clear(); avisoRapido('Você voltou. O grupo está silenciado.'); await carregar(); } catch (er) { avisoRapido(mensagemAmigavel(er)); }
      e.target.disabled = false;
    } }));
  barra.append(linhaNormal, linhaGravando, foraDoGrupo);
  let iconeDoBotao = '';
  function desenharBarra() {
    linhaNormal.hidden = !!gravacao || !dentro;
    linhaGravando.hidden = !gravacao;
    foraDoGrupo.hidden = dentro;
    if (gravacao) relogio.textContent = `${duracaoCurta(gravacao.seg)}  Gravando`;
    const tem = !!campo.value.trim();
    btnFoto.hidden = tem;
    const qual = editando ? 'certo' : tem ? 'enviar' : 'microfone';
    if (qual !== iconeDoBotao) { iconeDoBotao = qual; limpar(btnMandar, icone(qual)); btnMandar.setAttribute('aria-label', { certo: 'Salvar', enviar: 'Enviar', microfone: 'Gravar áudio' }[qual]); }
  }

  // ------------------------------------------------------------ Pesquisar
  function abrirBusca() {
    const entrada = h('input', { type: 'search', placeholder: 'Pesquisar no grupo', enterkeyhint: 'search', autocomplete: 'off' });
    const achados = h('div', { class: 'zp-achados' });
    let espera = null; let vez = 0;
    const fechar = () => { caixaBusca.hidden = true; limpar(caixaBusca); };
    entrada.addEventListener('input', () => {
      clearTimeout(espera);
      const t = entrada.value.trim();
      if (t.length < 2) { limpar(achados); return; }
      espera = setTimeout(async () => {
        const minhaVez = ++vez;
        limpar(achados, carregando(true));
        try {
          const l = await grupos.buscar(grupoId, t);
          if (minhaVez !== vez) return;
          limpar(achados, l.length ? l.filter((m) => !m.apagada_em).map((m) => h('button', { type: 'button', class: 'zp-achado', onclick: () => { fechar(); irPara(m.id); } },
            h('div', { class: 'zp-suave', texto: `${m.de === eu.id ? 'Você' : autor(m).nome} · ${diaDe(m.criado_em)}, ${horaSo(m.criado_em)}` }),
            h('div', { class: 'zp-duas', texto: semMarca(m.texto) }))) : h('div', { class: 'zp-suave', style: { padding: '16px' }, texto: 'Nada com essas palavras.' }));
        } catch (e) { limpar(achados, mensagemAmigavel(e)); }
      }, 350);
    });
    caixaBusca.hidden = false;
    limpar(caixaBusca, h('div', { class: 'zp-busca-linha' }, botaoIcone('voltar', 'Fechar pesquisa', fechar), entrada), achados);
    entrada.focus();
  }
  if (estado.buscarNoGrupo) { estado.buscarNoGrupo = false; setTimeout(abrirBusca, 50); }

  // ------------------------------------------------------------ Carregar e acompanhar
  const maior = (l, campoHora, base) => l.reduce((x, m) => (m[campoHora] && (!x || m[campoHora] > x) ? m[campoHora] : x), base);

  async function carregar() {
    const primeiraVez = !mensagens;
    if (primeiraVez) limpar(lista, carregando()); else { desenhar(); descer(); }
    desenharTopo(); desenharBarra();
    try {
      const resumo = (await grupos.meus(eu.id)).find((g) => g.id === grupoId);
      if (!ctx.viva) return;
      if (!resumo) { limpar(lista, aviso('Não achei esse grupo', grupos.disponivel ? 'Ele pode ter sido apagado.' : 'O grupo ainda não abriu. Volte daqui a pouco.')); pe.hidden = true; return; }
      dentro = !!resumo.dentro;
      if (!dentro) {
        // Fora do grupo o servidor não entrega a lista de membros: os nomes vêm dos campistas.
        const [h1, todos] = await Promise.all([grupos.historico(grupoId), membros.size ? [] : ctx.campistas()]);
        if (!ctx.viva) return;
        if (todos.length) { membros = new Map(todos.map((p) => [p.id, p])); nomes = todos.map((p) => p.nome); }
        mensagens = h1; acabou = h1.length < PAGINA;
        nos.clear(); limpar(lista); desenhar(); descer(); desenharTopo(); desenharBarra();
        return;
      }
      const [d, h1, p] = await Promise.all([grupos.dados(eu.id, grupoId), grupos.historico(grupoId), grupos.pulso(eu.id, grupoId, { lendo: true })]);
      if (!ctx.viva) return;
      usarDados(d);
      acabou = h1.length < PAGINA;
      novasDesde = p.lido_ate;
      const pendentes = (mensagens || []).filter((m) => m.pendente);
      mensagens = [...h1, ...pendentes];
      alteradas = maior(h1, 'alterada_em', maior(h1, 'criado_em', null));
      nos.clear(); limpar(lista); desenhar(); desenharTopo(p.digitando); desenharBarra(); guardar();
      const faixa = nos.get('novas');
      if (faixa && faixa.el.isConnected) { rol.scrollTop = Math.max(0, faixa.el.offsetTop - 60); grudado = noFim(); mostrarDescer(); } else descer();
      if (resumo.apresentar && !estado.marinaExplicou) {
        estado.marinaExplicou = true;
        marinaFala(ctx, tela, d.marina_foto, falasDaMarina(d.nome, eu.nome), () => {});
        grupos.apresentado(grupoId).catch(() => { /* aparece de novo na próxima */ });
      }
    } catch (e) {
      if (ctx.viva && primeiraVez) limpar(lista, aviso('Não deu para abrir o grupo', mensagemAmigavel(e), 'Tentar de novo', carregar));
    }
  }

  // Um pedido só a cada 3 segundos (6 quando o grupo está parado): o que chegou, o que mudou e quem digita.
  let ciclo = 0;
  ctx.repetir(3000, async () => {
    ciclo += 1;
    if (!mensagens || !dentro || !dados) return;
    const acao = gravacao ? 'gravando' : Date.now() - digitouEm < 4000 ? 'digitando' : null;
    if (!acao && ciclo % 2 && Date.now() - ultimaVida > 60_000) return;
    const reais = mensagens.filter((m) => !m.pendente);
    const desde = reais.length ? reais[reais.length - 1].criado_em : '1970-01-01T00:00:00Z';
    let p;
    try { p = await grupos.pulso(eu.id, grupoId, { desde, alteradas, acao, lendo: true }); } catch (e) {
      if (e instanceof ErroServidor && /iris_grupo/i.test(e.message || '')) { dentro = false; desenhar(); desenharTopo(); desenharBarra(); }
      return;
    }
    if (!ctx.viva) return;
    desenharTopo(p.digitando);
    if (p.novas.length || p.alteradas.length || p.digitando.length) ultimaVida = Date.now();
    if (p.alteradas.length) {
      const por = new Map(p.alteradas.map((m) => [m.id, m]));
      mensagens = mensagens.map((m) => (por.has(m.id) ? por.get(m.id) : m));
      alteradas = maior(p.alteradas, 'alterada_em', alteradas);
      desenhar(); guardar();
    }
    if (p.novas.length) {
      if (p.novas.some((m) => !membros.has(m.de))) { try { usarDados(await grupos.dados(eu.id, grupoId)); } catch (_) { /* depois */ } }
      if (!dados.silenciado && p.novas.some((m) => m.de !== eu.id && m.tipo !== 'sistema')) tocar('chegada');
      juntar(p.novas);
    }
  });

  carregar();
}
