// Íris · New Gen 1.14 — missões de popularidade.
// O servidor decide o prêmio, a torcida (deuses e elenco) e quando cada curtida chega.
// Aqui só chamamos as funções missoes_* e desenhamos. A torcida só curte, elogia e segue:
// nunca decide romance, lado, dano ou desfecho de ninguém.

import {
  mensagemAmigavel, temaMissao, iconeMissao, EXIGE_MISSAO, estrelas, quemCurtiu, numeroCurto, progressoNivel, fraseNovidade,
} from './api.js?v=143';
import {
  h, limpar, avatar, carregando, aviso, dialogo, confirmar, tempoRelativo,
} from './ui.js?v=143';
import { tocar, tremer } from './efeitos.js?v=143';
import { premioMissao, textoDracmas, tocar as tocarImersao } from './imersao.js?v=143';

const ABAS = [
  ['disponiveis', 'Disponíveis'],
  ['andamento', 'Em andamento'],
  ['cumpridas', 'Cumpridas'],
  ['ranking', 'Ranking'],
  ['torcida', 'Torcida'],
];

/** Aba Missões: placar de fãs, missões e ranking. */
export function abaMissoes(ctx, area) {
  const ativo = ctx.estado.ativo;
  const repos = ctx.repos;
  const rol = h('div', { class: 'rolagem' });
  area.append(rol);
  const placar = h('div', {});
  const corpo = h('div', {});
  let aba = ctx.estado.abaMissoes || 'disponiveis';
  let missoes = null; let erro = null; let ocupado = null; let aviso2 = '';
  let ranking = null; let novidades = null; let pop = null;

  limpar(rol, placar, corpo, h('div', { style: { height: '32px' } }));
  limpar(corpo, carregando());

  async function carregar() {
    try {
      missoes = await repos.missoes.lista(ativo.id);
      erro = null;
    } catch (e) { erro = mensagemAmigavel(e); }
    if (ctx.viva) desenhar();
  }
  async function placarAgora() {
    try { pop = await repos.missoes.perfil(ativo.id); } catch (_) { /* tenta depois */ }
    if (ctx.viva) limpar(placar, cartaoPopularidade(pop, ativo.nome));
  }
  async function extras() {
    try {
      if (aba === 'ranking') ranking = await repos.missoes.ranking();
      if (aba === 'torcida') novidades = await repos.missoes.novidades(ativo.id);
    } catch (e) { aviso2 = mensagemAmigavel(e); }
    if (ctx.viva) desenhar();
  }

  function agir(m, fn) {
    ocupado = m.id; aviso2 = ''; desenhar();
    (async () => {
      try { await fn(); await carregar(); placarAgora(); } catch (e) { tocar('erro'); aviso2 = mensagemAmigavel(e); }
      ocupado = null;
      if (ctx.viva) desenhar();
    })();
  }

  function desenhar() {
    if (repos.missoes.disponivel === false) {
      limpar(placar);
      limpar(corpo, aviso('As missões ainda não chegaram', 'O mestre ainda está preparando o servidor para a 1.14. Tente de novo daqui a pouco.',
        'Tentar de novo', () => { repos.missoes.disponivel = null; limpar(corpo, carregando()); carregar(); placarAgora(); }));
      return;
    }
    if (!missoes) {
      limpar(corpo, erro ? aviso('Não deu para abrir', erro, 'Tentar de novo', () => { limpar(corpo, carregando()); carregar(); }) : carregando());
      return;
    }
    const disp = missoes.filter((m) => m.status === 'livre' && m.ativa);
    const and = missoes.filter((m) => m.status === 'aceita');
    const cump = missoes.filter((m) => m.status === 'entregue').sort((a, b) => String(b.entregue_em).localeCompare(String(a.entregue_em)));
    const contagem = { disponiveis: disp.length, andamento: and.length, cumpridas: cump.length };
    const chips = h('div', { class: 'chips', style: { padding: '8px 12px' } }, ABAS.map(([id, rotulo]) => h('button', {
      type: 'button', class: `chip${aba === id ? ' ativo' : ''}`,
      texto: contagem[id] ? `${rotulo} (${contagem[id]})` : rotulo,
      style: aba === id ? { background: 'rgba(232,184,74,.25)', color: 'var(--ouro)' } : null,
      onclick: () => {
        if (aba === id) return;
        tocar('clique'); aba = id; ctx.estado.abaMissoes = id; aviso2 = '';
        desenhar();
        if (id === 'ranking' || id === 'torcida') extras();
      },
    })));
    let lista;
    if (aba === 'disponiveis') {
      lista = disp.length ? [
        h('div', { class: 'suave pequeno', style: { padding: '0 16px 6px' }, texto: 'Aceite até 3 missões de cada vez. Depois faça o post e entregue para ganhar fãs.' }),
        disp.map((m) => cartaoMissao(m, false, h('button', {
          type: 'button', class: 'botao', disabled: !!ocupado, texto: ocupado === m.id ? 'Aceitando...' : 'Aceitar',
          onclick: () => agir(m, async () => {
            await repos.missoes.aceitar(ativo.id, m.id);
            tocar('pop'); tremer();
            aba = 'andamento'; ctx.estado.abaMissoes = aba;
          }),
        }))),
      ] : vazio('Você já pegou todas as missões que estão abertas. O mestre pode criar novas a qualquer hora.');
    } else if (aba === 'andamento') {
      lista = and.length ? and.map((m) => cartaoMissao(m, false, h('div', { class: 'acoes-missao' },
        h('button', { type: 'button', class: 'botao', disabled: !!ocupado, texto: 'Fazer o post da missão', onclick: () => ctx.ir(`post/missao/${m.id}`) }),
        h('div', { class: 'linha-botoes' },
          h('button', {
            type: 'button', class: 'botao contorno', disabled: !!ocupado, texto: ocupado === m.id ? 'Entregando...' : 'Usar meu último post',
            onclick: () => agir(m, async () => {
              const e = await repos.missoes.entregar(ativo.id, m.id);
              tocar(e && e.subiu ? 'critico' : 'pop');
              ctx.estado.versaoFeed += 1;
              celebrar(e, m.titulo, null, m.dificuldade);
            }),
          }),
          h('button', {
            type: 'button', class: 'botao texto', disabled: !!ocupado, texto: 'Desistir',
            onclick: () => confirmar('Desistir da missão?', `"${m.titulo}" volta para as disponíveis e você pode aceitar de novo depois.`, 'Desistir',
              () => agir(m, () => repos.missoes.desistir(ativo.id, m.id))),
          })),
        m.aceita_em ? h('div', { class: 'suave pequeno', texto: `Aceita ${tempoRelativo(m.aceita_em)}. Vale um post feito depois disso.` }) : null)))
        : vazio('Nenhuma missão em andamento. Escolha uma em Disponíveis.');
    } else if (aba === 'cumpridas') {
      lista = cump.length ? cump.map((m) => {
        const c = cartaoMissao(m, true, h('div', {
          class: 'pequeno ouro-texto',
          texto: `+${numeroCurto(m.fas)} fãs · ❤ ${numeroCurto(m.curtidas)} da torcida${m.entregue_em ? ` · ${tempoRelativo(m.entregue_em)}` : ''}`,
        }));
        if (m.post_id) { c.classList.add('toque'); c.addEventListener('click', () => ctx.ir(`post/${m.post_id}`)); }
        return c;
      }) : vazio('Você ainda não cumpriu nenhuma missão. A primeira é a mais fácil!');
    } else if (aba === 'ranking') {
      lista = ranking == null ? carregando(true) : ranking.length ? ranking.map((l, i) => linhaRanking(i + 1, l, l.personagem_id === ativo.id, () => ctx.ir(`perfil/${l.personagem_id}`)))
        : vazio('Ninguém cumpriu missão ainda. Seja o primeiro do ranking!');
    } else {
      lista = novidades == null ? carregando(true) : novidades.length ? novidades.map((v) => linhaNovidade(v, v.post_id ? () => ctx.ir(`post/${v.post_id}`) : null))
        : vazio('Quando você entregar uma missão, os deuses e o elenco vão curtir, comentar e seguir você. Aparece tudo aqui.');
    }
    limpar(corpo,
      ctx.estado.mestre ? h('div', { class: 'suave pequeno', style: { padding: '4px 16px' }, texto: 'Mestre: crie e edite missões pelo app Android (Painel das missões).' }) : null,
      chips,
      aviso2 ? h('div', { class: 'erro', style: { padding: '4px 16px' }, texto: aviso2 }) : null,
      lista);
  }

  if (aba === 'ranking' || aba === 'torcida') extras();
  carregar();
  // Os fãs chegam aos poucos: atualiza o placar de tempos em tempos.
  ctx.repetir(60_000, placarAgora, true);
}

function vazio(texto) {
  return h('div', { class: 'suave centro', style: { padding: '28px' }, texto });
}

export function cartaoPopularidade(pop, nome) {
  if (!pop) {
    return h('div', { class: 'cartao-pop' },
      h('div', { class: 'suave', texto: `Popularidade de ${nome}` }),
      h('div', { class: 'suave pequeno', texto: 'Carregando...' }));
  }
  const faltam = pop.proximo == null ? null : Math.max(0, pop.proximo - pop.fas);
  return h('div', { class: 'cartao-pop' },
    h('div', { class: 'linha' },
      h('div', { class: 'nivel', texto: String(pop.nivel) }),
      h('div', { class: 'meio' },
        h('div', { class: 'suave pequeno', texto: `Nível ${pop.nivel}` }),
        h('div', { class: 'titulo-nivel', texto: pop.titulo })),
      h('div', { class: 'fas' },
        h('b', { texto: numeroCurto(pop.fas) }),
        h('div', { class: 'suave pequeno', texto: Number(pop.fas) === 1 ? 'fã' : 'fãs' }))),
    h('div', { class: 'barra' }, h('div', { class: 'cheia', style: { width: `${Math.max(2, Math.round(progressoNivel(pop) * 100))}%` } })),
    h('div', { class: 'suave pequeno', texto: faltam == null ? 'Nível máximo! Você é um ícone dos deuses.' : `Faltam ${numeroCurto(faltam)} fãs para o nível ${pop.nivel + 1}` }),
    pop.fas_chegando > 0 ? h('div', { class: 'pequeno info', texto: `+${numeroCurto(pop.fas_chegando)} fãs ainda chegando das últimas missões` }) : null,
    h('div', { class: 'suave pequeno', texto: `${pop.cumpridas} cumpridas · ${pop.em_andamento} em andamento` }));
}

function pedidos(m, curto) {
  const l = [];
  if (m.exige && m.exige !== 'texto') l.push(EXIGE_MISSAO[m.exige] || '');
  if (m.min_texto > 0) l.push(curto ? `texto com ${m.min_texto}+ letras` : `pelo menos ${m.min_texto} letras`);
  return l.filter(Boolean);
}

function cartaoMissao(m, compacto, rodape) {
  const [rotulo] = temaMissao(m.tema);
  const pede = pedidos(m, true);
  return h('div', { class: 'post cartao-missao' },
    h('div', { class: 'autor' },
      h('div', { class: 'emoji-missao', texto: iconeMissao(m) }),
      h('div', { class: 'nomes' },
        h('div', { class: 'nome', texto: m.titulo }),
        h('div', { class: 'suave pequeno', texto: `${rotulo} · ${estrelas(m.dificuldade)} · +${textoDracmas(premioMissao(m.dificuldade))}${m.prazo ? ' · ⚡ por tempo limitado' : ''}` }))),
    compacto ? null : [
      m.descricao ? h('div', { class: 'corpo', texto: m.descricao }) : null,
      m.dica ? h('div', { class: 'suave pequeno', style: { marginTop: '6px' }, texto: `💡 ${m.dica}` }) : null,
      h('div', { class: 'pequeno ouro-texto', style: { marginTop: '6px' }, texto: `Prêmio: ${m.fas_min} a ${m.fas_max} fãs${pede.length ? ` · ${pede.join(' · ')}` : ''}` }),
    ],
    h('div', { style: { marginTop: '10px' } }, rodape));
}

/** Resumo da missão em cima do campo de texto do novo post. */
export function cartaoMissaoNoPost(m) {
  const pede = pedidos(m, false);
  return h('div', { class: 'missao-no-post' },
    h('div', { class: 'ouro-texto', style: { fontWeight: '600' }, texto: `${iconeMissao(m)} Missão: ${m.titulo}` }),
    m.descricao ? h('div', { class: 'pequeno', style: { marginTop: '4px' }, texto: m.descricao }) : null,
    m.dica ? h('div', { class: 'suave pequeno', style: { marginTop: '4px' }, texto: `💡 ${m.dica}` }) : null,
    pede.length ? h('div', { class: 'suave pequeno', style: { marginTop: '4px' }, texto: pede.join(' · ') }) : null,
    h('div', { class: 'pequeno info', style: { marginTop: '4px' }, texto: 'Quando você postar, a missão é entregue e a torcida começa a chegar.' }));
}

/** Festa depois de entregar uma missão. */
export function celebrar(e, titulo, aoFechar, dificuldade = null) {
  if (!e) return;
  if (dificuldade != null) setTimeout(() => tocarImersao('moeda'), 600);
  dialogo({
    conteudo: h('div', { class: 'celebracao' },
      h('div', { class: 'grande', texto: e.subiu ? '🏆' : '🎉' }),
      h('h3', { texto: 'Missão cumprida!' }),
      titulo ? h('div', { class: 'suave', texto: titulo }) : null,
      h('div', { class: 'premio', texto: `+${numeroCurto(e.fas)} fãs` }),
      h('div', { texto: `❤ ${numeroCurto(e.curtidas)} curtidas da torcida` }),
      dificuldade != null ? h('div', { class: 'premio-dracmas' }, h('img', { src: 'img/dracma.webp', alt: '' }), `+${textoDracmas(premioMissao(dificuldade))}`) : null,
      h('div', { class: 'suave pequeno', style: { marginTop: '8px' }, texto: 'Os fãs e as curtidas chegam aos poucos nas próximas horas. Deuses e personagens do elenco vão curtir e comentar.' }),
      e.subiu ? h('div', { class: 'info', style: { marginTop: '10px', fontWeight: '600' }, texto: `Você subiu para o nível ${e.nivel}: ${e.titulo}!` }) : null),
    acoes: [{ texto: 'Oba!', classe: 'texto' }],
    aoFechar,
  });
}

function linhaRanking(pos, l, eu, aoTocar) {
  const medalha = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : String(pos);
  return h('button', { type: 'button', class: `linha-campista linha-ranking${eu ? ' eu' : ''}`, onclick: aoTocar },
    h('span', { class: 'posicao', texto: medalha }),
    avatar(l.foto_url, l.nome, l.lado, 40),
    h('div', { class: 'nomes' },
      h('div', { class: 'nome cortar', texto: l.nome }),
      h('div', { class: 'suave pequeno cortar', texto: `Nível ${l.nivel} · ${l.titulo}` })),
    h('div', { class: 'fas' }, h('b', { class: 'ouro-texto', texto: numeroCurto(l.fas) }), h('div', { class: 'suave pequeno', texto: 'fãs' })));
}

function linhaNovidade(v, aoTocar) {
  const icone = v.tipo === 'seguiu' ? '⭐' : v.tipo === 'comentario' ? '💬' : '❤';
  return h('div', { class: `linha-novidade${aoTocar ? ' toque' : ''}`, onclick: aoTocar },
    h('span', { class: 'icone-novidade', texto: icone }),
    h('div', { class: 'nomes' },
      h('div', { texto: fraseNovidade(v) }),
      h('div', { class: 'suave pequeno', texto: tempoRelativo(v.em) + (v.missao ? ` · ${v.emoji || ''} ${v.missao}` : '') })));
}

/** Selo no post do feed: "🎥 Missão: Vlog da última missão". */
export function seloMissao(mp) {
  return h('div', { class: 'selo-missao cortar', texto: `${iconeMissao(mp)} Missão: ${mp.missao}` });
}

/** Quantos fãs curtiram e quem da torcida. */
export function linhaTorcida(mp) {
  if (!(mp.curtidas > 0) && !(mp.total_bots > 0)) return null;
  const quem = quemCurtiu(mp);
  return h('div', { class: 'suave pequeno linha-torcida', texto: `❤ ${numeroCurto(mp.curtidas)} fãs curtiram${quem ? ` · ${quem}` : ''}` });
}

/** Comentário automático da torcida, com selo para ninguém confundir com jogador. */
export function comentarioTorcida(c) {
  return h('div', { class: 'comentario' },
    avatar(null, c.nome, '', 34),
    h('div', { class: 'bolha torcida' },
      h('div', { class: 'topo' },
        h('span', { class: 'nome cortar', texto: c.nome }),
        h('span', { class: 'selo-auto', texto: 'resposta automática' })),
      h('div', { class: 'texto', texto: c.texto }),
      h('div', { class: 'suave pequeno', texto: tempoRelativo(c.em) })));
}

/** Fãs, nível e quem da torcida segue, no perfil. Some se o servidor não tem missões. */
export async function fasNoPerfil(ctx, id, onde) {
  let p;
  try { p = await ctx.repos.missoes.perfil(id); } catch (_) { return; }
  if (!ctx.viva || !p || (!(p.fas > 0) && !(p.cumpridas > 0))) return;
  const seguem = p.seguem || [];
  const nomes = seguem.slice(0, 3);
  const resto = seguem.length - nomes.length;
  limpar(onde,
    h('div', { class: 'selo-missao', style: { marginTop: '10px' }, texto: `⭐ Nível ${p.nivel} · ${p.titulo} · ${numeroCurto(p.fas)} fãs` }),
    nomes.length ? h('div', { class: 'suave pequeno', style: { marginTop: '4px' }, texto: `Seguido por ${nomes.join(', ')}${resto > 0 ? ` e mais ${resto}` : ''}` }) : null);
}

