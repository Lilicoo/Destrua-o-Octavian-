// Íris · New Gen 1.13 — deuses e elenco que respondem sozinhos.
// Tudo é decidido no servidor (quem aparece, o que responde, cartas e acontecimentos).
// Aqui só chamamos as funções elenco_* e desenhamos a conversa.

import {
  mensagemAmigavel, filtrarContatos, atalhosDe, ELENCO_PERCY, uuid,
} from './api.js?v=145';
import {
  h, limpar, icone, botaoIcone, avatar, carregando, aviso, horaSo, avisoRapido, crescer, dialogo, CORES,
} from './ui.js?v=145';
import { tocar, textoRico, interruptor } from './efeitos.js?v=145';

const imagemDe = (c) => (c && c.chave === ELENCO_PERCY ? 'img/percy.webp' : null);

export function seloAutomatico() {
  return h('span', { class: 'selo-auto', texto: 'resposta automática' });
}

/** Cartão no topo das conversas que abre os contatos automáticos. */
export function cartaoContatosAutomaticos(aoAbrir) {
  return h('button', { type: 'button', class: 'cartao-elenco', onclick: aoAbrir },
    h('span', { class: 'raio', texto: '⚡' }),
    h('div', { class: 'nomes' },
      h('div', { class: 'nome', texto: 'Deuses e elenco' }),
      h('div', { class: 'suave pequeno', texto: 'Converse com os deuses, o Percy e o elenco do RPG' })),
    seloAutomatico());
}

// ---------------------------------------------------------------- Lista

export function telaElenco(app, ctx) {
  const { repos, estado } = ctx;
  const ativo = estado.ativo;
  const f = { busca: '', categoria: '', acampamento: '', panteao: '' };
  let contatos = null;

  const entrada = h('input', { type: 'search', placeholder: 'Buscar por nome', enterkeyhint: 'search', autocomplete: 'off' });
  const filtros = h('div', {});
  const rol = h('div', { class: 'rolagem' });
  const conteudo = h('div', {});
  rol.append(conteudo);
  const topo = h('header', { class: 'barra-topo' },
    botaoIcone('voltar', 'Voltar', () => ctx.voltar('mensagens')),
    h('div', { class: 'titulo', texto: 'Deuses e elenco' }));
  limpar(app, h('div', { class: 'tela' }, topo, h('label', { class: 'busca' }, icone('busca'), entrada), filtros, rol));
  limpar(conteudo, carregando());

  const linhaChips = (opcoes, atual, aoEscolher) => h('div', { class: 'chips' }, opcoes.map(([valor, rotulo]) => h('button', {
    type: 'button', class: `chip${valor === atual ? ' ativo' : ''}`, texto: rotulo,
    style: valor === atual ? { background: 'rgba(232,184,74,.25)', color: CORES.ouro } : null,
    onclick: () => { tocar('clique'); aoEscolher(valor); desenhar(); },
  })));

  function desenhar() {
    if (!ctx.viva || !contatos) return;
    const acamps = [...new Set(contatos.map((c) => c.acampamento).filter(Boolean))].sort();
    const pants = [...new Set(contatos.map((c) => c.panteao).filter(Boolean))].sort();
    limpar(filtros,
      linhaChips([['', 'Todos'], ['Divindade', 'Divindades'], ['Personagem', 'Personagens']], f.categoria, (v) => { f.categoria = v; }),
      acamps.length > 1 ? linhaChips([['', 'Todo acampamento'], ...acamps.map((a) => [a, a])], f.acampamento, (v) => { f.acampamento = v; }) : null,
      pants.length > 1 ? linhaChips([['', 'Todo panteão'], ...pants.map((a) => [a, a])], f.panteao, (v) => { f.panteao = v; }) : null);
    if (!contatos.length) {
      limpar(conteudo, aviso('Nenhum contato liberado ainda', 'O mestre libera os contatos aos poucos. Volte mais tarde.'));
      return;
    }
    const lista = filtrarContatos(contatos, f);
    if (!lista.length) { limpar(conteudo, h('div', { class: 'suave centro', style: { padding: '24px' }, texto: 'Ninguém com esse nome.' })); return; }
    limpar(conteudo, h('div', { class: 'lista', style: { padding: '8px 12px 80px', gap: '8px' } }, lista.map((c) => {
      const sub = c.ultimo_texto != null
        ? (c.ultimo_autor === 'jogador' ? 'Você: ' : '') + c.ultimo_texto
        : [c.origem, c.panteao, c.acampamento].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ');
      return h('button', { type: 'button', class: 'linha-campista', onclick: () => ctx.ir(`elenco/${encodeURIComponent(c.chave)}`) },
        avatar(imagemDe(c), c.nome, '', 48),
        h('div', { class: 'nomes' },
          h('div', { class: 'nome cortar', texto: c.nome + (c.tem_carta ? '  ✉️' : '') }),
          h('div', { class: 'suave pequeno cortar', texto: sub }),
          seloAutomatico()));
    })));
  }

  entrada.addEventListener('input', () => { f.busca = entrada.value; desenhar(); });

  async function carregar() {
    try {
      contatos = await repos.elenco.contatos(ativo.id);
      desenhar();
    } catch (e) {
      if (ctx.viva) limpar(conteudo, aviso('Não deu para carregar', mensagemAmigavel(e), 'Tentar de novo', carregar));
    }
  }
  carregar();
}

// ---------------------------------------------------------------- Conversa

export function telaElencoChat(app, ctx, chave) {
  const { repos, estado } = ctx;
  const ativo = estado.ativo;
  let contato = null;
  let falas = null;
  let enviando = false;
  let pendente = null; // { texto, cliente }: reenviar o mesmo texto não gera resposta dobrada

  const nomeTopo = h('div', { class: 'nome cortar', texto: '...' });
  const fotoTopo = h('span', {});
  const topo = h('header', { class: 'barra-topo alta' },
    botaoIcone('voltar', 'Voltar', () => ctx.voltar('elenco')),
    h('div', { class: 'titulo-chat' }, fotoTopo, h('div', { class: 'nomes' }, nomeTopo, seloAutomatico())));
  const rol = h('div', { class: 'rolagem' });
  const lista = h('div', { class: 'mensagens' });
  rol.append(lista);
  const atalhos = h('div', { class: 'chips atalhos-elenco' });
  const erroLinha = h('div', { class: 'erro', style: { padding: '0 14px' } });
  const texto = h('textarea', { rows: 1, maxlength: 600, placeholder: 'Mensagem', class: 'cheio' });
  crescer(texto, 130);
  const btnEnviar = h('button', {
    type: 'button', class: 'botao-enviar pronto', 'aria-label': 'Enviar',
    onpointerdown: (e) => e.preventDefault(), onclick: () => mandar(texto.value),
  }, icone('enviar'));
  const barra = h('div', { class: 'barra-envio chat' }, h('div', { class: 'linha-envio' }, texto, btnEnviar));
  limpar(app, h('div', { class: 'tela' }, topo, h('div', { class: 'area-com-fab' }, rol), h('div', { class: 'rodape-chat' }, erroLinha, atalhos, barra)));
  limpar(lista, carregando());

  function balao(f) {
    const minha = f.autor === 'jogador';
    const rotulo = minha ? null
      : f.autor === 'titular' ? 'Em pessoa'
        : f.tipo === 'Rumor' ? '🗣️ Rumor'
          : f.tipo === 'Correspondência' ? '✉️ Correspondência' : null;
    const classe = `balao${f.tipo === 'Rumor' && !minha ? ' rumor' : ''}${f.autor === 'titular' ? ' em-pessoa' : ''}`;
    return h('div', { class: `balao-linha${minha ? ' minha' : ''}` },
      h('div', { class: classe },
        rotulo ? h('div', { class: 'rotulo-fala', texto: rotulo }) : null,
        h('div', { class: 'texto-msg' }, textoRico(f.texto)),
        h('div', { class: 'hora', texto: horaSo(f.criado_em) })));
  }

  function desenhar() {
    if (!ctx.viva) return;
    if (!falas) return;
    limpar(lista,
      !falas.length ? h('div', { class: 'suave', style: { padding: '12px' }, texto: 'Este contato responde sozinho, com falas escritas pela mesa. Escolha um atalho abaixo ou escreva.' }) : null,
      falas.map(balao));
    rol.scrollTop = rol.scrollHeight;
  }

  function desenharAtalhos() {
    limpar(atalhos, contato ? atalhosDe(contato).map((a) => h('button', {
      type: 'button', class: 'chip atalho', texto: a, disabled: enviando,
      onclick: () => mandar(a),
    })) : null);
    btnEnviar.disabled = enviando || !contato;
  }

  async function mandar(bruto) {
    const t = String(bruto || '').trim();
    if (!t || enviando || !contato) return;
    const cliente = pendente && pendente.texto === t ? pendente.cliente : uuid();
    pendente = { texto: t, cliente };
    enviando = true;
    erroLinha.textContent = '';
    desenharAtalhos();
    tocar('envio');
    const antes = falas || [];
    falas = [...antes, { id: `local-${cliente}`, autor: 'jogador', tipo: 'texto', texto: t, criado_em: new Date().toISOString() }];
    if (texto.value.trim() === t) texto.value = '';
    desenhar();
    try {
      const novas = await repos.elenco.enviar(ativo.id, chave, t, cliente);
      const ids = new Set(novas.map((x) => x.id));
      falas = antes.filter((x) => !ids.has(x.id)).concat(novas);
      pendente = null;
      if (novas.some((x) => x.autor !== 'jogador')) tocar('chegada');
    } catch (e) {
      falas = antes;
      if (!texto.value.trim()) texto.value = t;
      erroLinha.textContent = mensagemAmigavel(e);
    }
    enviando = false;
    desenhar();
    desenharAtalhos();
  }

  texto.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); mandar(texto.value); }
  });

  (async () => {
    try {
      contato = (await repos.elenco.contatos(ativo.id)).find((c) => c.chave === chave) || null;
      if (!ctx.viva) return;
      if (!contato) { limpar(lista, aviso('Não deu para abrir', 'Esse contato não está disponível para este personagem.')); desenharAtalhos(); return; }
      nomeTopo.textContent = contato.nome;
      limpar(fotoTopo, avatar(imagemDe(contato), contato.nome, '', 38));
      falas = await repos.elenco.conversa(ativo.id, chave);
      desenhar();
      desenharAtalhos();
    } catch (e) {
      if (ctx.viva) limpar(lista, aviso('Não deu para abrir', mensagemAmigavel(e)));
    }
  })();
}

// ---------------------------------------------------------------- Titular

/** Aparece no próprio perfil quando o mestre ligou a ficha a um contato automático. */
export function cartaoTitular(ctx, p) {
  const { repos } = ctx;
  const caixa = h('div', {});
  (async () => {
    let m;
    try { m = await repos.elenco.meuContato(p.id); } catch (_) { return; }
    if (!m || !ctx.viva) return;
    const desc = h('div', { class: 'suave pequeno' });
    const descrever = () => {
      desc.textContent = m.autoriza
        ? `Outros campistas podem conversar com a versão automática de ${m.nome}.`
        : `Ninguém conversa com a versão automática de ${m.nome} até você autorizar.`;
    };
    descrever();
    limpar(caixa, h('div', { class: 'painel-efeitos cartao-titular' },
      h('div', { class: 'rotulo', texto: 'Seu contato automático' }),
      interruptor('Autorizar conversas', m.autoriza, async (v) => {
        try { await repos.elenco.autorizar(p.id, v); m.autoriza = v; descrever(); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
      }),
      desc,
      !m.liberado ? h('div', { class: 'suave pequeno', texto: 'O mestre ainda não liberou este contato.' }) : null,
      Number(m.conversas) > 0 ? h('button', {
        type: 'button', class: 'botao contorno', style: { marginTop: '8px' }, texto: `Ver conversas (${m.conversas})`,
        onclick: () => conversasTitular(ctx, p.id),
      }) : null));
  })();
  return caixa;
}

function conversasTitular(ctx, personagemId) {
  const { repos } = ctx;
  const corpo = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '60vh', overflowY: 'auto' } }, carregando(true));
  const fechar = dialogo({ titulo: 'Conversas com seu contato', conteudo: corpo, acoes: [{ texto: 'Fechar' }] });

  async function lista() {
    try {
      const cs = await repos.elenco.conversasTitular(personagemId);
      limpar(corpo, cs.length ? cs.map((c) => h('button', { type: 'button', class: 'conversa', onclick: () => abrir(c) },
        avatar(c.outro_foto, c.outro_nome, '', 36),
        h('div', { class: 'nomes' },
          h('div', { class: 'cortar', texto: c.outro_nome }),
          h('div', { class: 'suave pequeno cortar', texto: c.ultimo_texto || '' })))) : h('div', { class: 'suave', texto: 'Nenhuma conversa ainda.' }));
    } catch (e) { limpar(corpo, h('div', { class: 'erro', texto: mensagemAmigavel(e) })); }
  }

  async function abrir(c) {
    limpar(corpo, carregando(true));
    try {
      const atual = (await repos.elenco.conversasTitular(personagemId)).find((x) => x.conversa === c.conversa) || c;
      const fs = await repos.elenco.conversaTitular(personagemId, c.conversa);
      const caixaTexto = h('textarea', { rows: 2, maxlength: 600, placeholder: 'Responder em pessoa', class: 'cheio' });
      const acao = async (t) => {
        try { await repos.elenco.assumir(personagemId, c.conversa, t); abrir(c); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
      };
      limpar(corpo,
        h('button', { type: 'button', class: 'botao texto', texto: '← Voltar', onclick: lista }),
        h('div', { class: 'nome', texto: atual.outro_nome }),
        fs.map((f) => h('div', { class: 'pequeno', texto: `${f.autor === 'jogador' ? atual.outro_nome : f.autor === 'titular' ? 'Você' : 'Automático'}: ${f.texto}` })),
        h('div', { class: 'suave pequeno', texto: atual.humano_ate
          ? 'Você está respondendo em pessoa. O automático volta em até 6 horas ou quando você devolver.'
          : 'Ao responder em pessoa, o automático fica quieto nesta conversa por 6 horas.' }),
        caixaTexto,
        h('div', { class: 'botoes' },
          h('button', { type: 'button', class: 'botao', texto: 'Enviar', onclick: () => { const t = caixaTexto.value.trim(); if (t) acao(t); } }),
          atual.humano_ate ? h('button', { type: 'button', class: 'botao contorno', texto: 'Devolver ao automático', onclick: () => acao('') }) : null));
    } catch (e) { limpar(corpo, h('div', { class: 'erro', texto: mensagemAmigavel(e) })); }
  }
  lista();
  return fechar;
}
