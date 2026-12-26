// 1.43: a tela que abre ao tocar no nome do grupo (foto, regras, membros, mídias e configurações).

import { mensagemAmigavel, normalizarBusca } from './api.js?v=145';
import {
  h, limpar, icone, botaoIcone, avatar, carregando, aviso, verImagem, verVideo, avisoRapido, escolherArquivo, recorteQuadrado, confirmar, dialogo, menuAcoes, crescer,
} from './ui.js?v=145';
import { textoRico } from './efeitos.js?v=145';
import { contagem, PARA_SEMPRE } from './grupo.js?v=145';

const DATA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function telaDadosGrupo(app, ctx, grupoId) {
  const { grupos, repos, estado } = ctx;
  const eu = estado.ativo;
  const guardado = estado.grupoAberto && estado.grupoAberto.id === grupoId && estado.grupoAberto.eu === eu.id ? estado.grupoAberto.dados : null;
  let d = guardado;
  let aba = 'membros';
  let midias = null;
  let busca = '';
  const voltar = () => ctx.voltar(`chat/${grupoId}`);
  const rol = h('div', { class: 'rolagem zp-dados' });
  const topo = h('header', { class: 'barra-topo' });
  limpar(app, h('div', { class: 'tela zap' }, topo, rol));

  async function carregar() {
    if (d) desenhar(); else { limpar(topo, botaoIcone('voltar', 'Voltar', voltar)); limpar(rol, carregando()); }
    try {
      d = await grupos.dados(eu.id, grupoId);
      if (estado.grupoAberto) estado.grupoAberto.dados = d;
      if (ctx.viva) desenhar();
    } catch (e) { if (ctx.viva && !d) limpar(rol, aviso('Não deu para abrir', mensagemAmigavel(e), 'Tentar de novo', carregar)); }
  }
  async function fazer(fn, recado) {
    try { await fn(); if (recado) avisoRapido(recado); if (ctx.viva) await carregar(); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
  }

  const dentroDoGrupo = () => d.membros.filter((m) => !m.fora);
  function silenciar() {
    if (d.silenciado) { fazer(() => grupos.silenciar(eu.id, grupoId, null), 'Avisos ligados.'); return; }
    const por = (ate) => fazer(() => grupos.silenciar(eu.id, grupoId, ate), 'Grupo silenciado.');
    menuAcoes('Silenciar avisos', [
      { texto: '8 horas', aoClicar: () => por(Date.now() + 8 * 3_600_000) },
      { texto: '1 semana', aoClicar: () => por(Date.now() + 7 * 86_400_000) },
      { texto: 'Sempre', aoClicar: () => por(PARA_SEMPRE) },
    ]);
  }
  function sair() {
    confirmar('Sair do grupo?', `${eu.nome} deixa de receber as cenas daqui. Dá para voltar quando quiser.`, 'Sair', async () => {
      try { await grupos.sair(eu.id, grupoId); estado.grupoAberto = null; await grupos.meus(eu.id); voltar(); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
    });
  }

  function editar() {
    let foto = null; let previa = null;
    const nome = h('input', { type: 'text', maxlength: 100, class: 'zp-entrada', 'aria-label': 'Nome do grupo' }); nome.value = d.nome;
    const desc = h('textarea', { rows: 4, maxlength: 2000, class: 'zp-entrada', 'aria-label': 'Descrição' }); desc.value = d.descricao || '';
    crescer(desc, 240);
    const caixaFoto = h('div', { class: 'zp-foto-editar' });
    const mostrar = () => limpar(caixaFoto, avatar(previa || d.foto, d.nome, null, 88), h('span', { class: 'zp-mais', texto: 'Trocar foto' }));
    mostrar();
    caixaFoto.addEventListener('click', async () => {
      const arq = await escolherArquivo('image/*');
      if (!arq) return;
      try { foto = await recorteQuadrado(arq, 640); previa = URL.createObjectURL(foto); mostrar(); } catch (e) { avisoRapido(mensagemAmigavel(e)); }
    });
    const fechar = dialogo({
      titulo: 'Editar grupo', conteudo: h('div', { class: 'zp-editar' }, caixaFoto, nome, desc),
      acoes: [{ texto: 'Cancelar' }, { texto: 'Salvar', manter: true, aoClicar: () => {
        fazer(async () => {
          const url = foto ? await repos.midia.enviar(foto, foto.type || 'image/jpeg') : null;
          await grupos.mudar(eu.id, grupoId, { nome: nome.value.trim() || null, descricao: desc.value.trim(), foto: url });
          fechar();
        }, 'Grupo atualizado.');
      } }],
    });
  }

  function adicionar() {
    const achados = h('div', { class: 'zp-achados' }, carregando(true));
    const campo = h('input', { type: 'search', class: 'zp-entrada', placeholder: 'Buscar personagem', autocomplete: 'off' });
    const fechar = dialogo({ titulo: 'Adicionar membros', conteudo: h('div', {}, campo, achados), acoes: [{ texto: 'Fechar' }] });
    const ja = new Set(dentroDoGrupo().map((m) => m.id));
    let todos = [];
    const mostrar = () => {
      const t = normalizarBusca(campo.value);
      const l = todos.filter((p) => !ja.has(p.id) && (!t || normalizarBusca(p.nome).includes(t))).slice(0, 40);
      limpar(achados, l.length ? l.map((p) => h('button', { type: 'button', class: 'zp-pessoa', onclick: () => { fechar(); fazer(() => grupos.adicionar(eu.id, grupoId, p.id), `${p.nome} entrou no grupo.`); } },
        avatar(p.foto_url, p.nome, p.lado, 40), h('div', { class: 'nomes cortar', texto: p.nome })))
        : h('div', { class: 'zp-suave', style: { padding: '12px 0' }, texto: t ? 'Ninguém com esse nome fora do grupo.' : 'Todo mundo já está no grupo.' }));
    };
    campo.addEventListener('input', mostrar);
    ctx.campistas().then((l) => { todos = l; mostrar(); });
  }

  function tocarMembro(m) {
    if (m.id === eu.id) { ctx.ir(`perfil/${m.id}`); return; }
    menuAcoes(m.nome, [
      { texto: 'Mandar mensagem', aoClicar: () => ctx.ir(`chat/${m.id}`) },
      { texto: 'Ver perfil', aoClicar: () => ctx.ir(`perfil/${m.id}`) },
      d.admin && !m.admin ? { texto: 'Remover do grupo', cor: '#F2766B', aoClicar: () => confirmar(`Remover ${m.nome}?`, 'Só um admin pode adicionar de novo.', 'Remover', () => fazer(() => grupos.remover(eu.id, grupoId, m.id), `${m.nome} saiu do grupo.`)) } : null,
    ]);
  }

  function desenharMembros(area) {
    const lista = h('div', {});
    const entrada = h('input', { type: 'search', class: 'zp-entrada', placeholder: 'Buscar membro', autocomplete: 'off', hidden: !busca });
    entrada.value = busca;
    const total = dentroDoGrupo();
    const mostrar = () => {
      const t = normalizarBusca(busca);
      const l = total.filter((m) => !t || normalizarBusca(m.nome).includes(t)).sort((a, b) => (a.id === eu.id ? -1 : b.id === eu.id ? 1 : (b.admin ? 1 : 0) - (a.admin ? 1 : 0)));
      limpar(lista, l.map((m) => h('button', { type: 'button', class: 'zp-pessoa', onclick: () => tocarMembro(m) },
        avatar(m.foto_url, m.nome, m.lado, 44),
        h('div', { class: 'nomes' }, h('div', { class: 'cortar', texto: m.id === eu.id ? 'Você' : m.nome }),
          h('div', { class: 'cortar zp-suave', texto: [m.id === eu.id ? m.nome : null, m.progenitor && m.progenitor !== 'Indefinido' ? m.progenitor : null, m.chale ? `Chalé ${m.chale}` : null].filter(Boolean).join(' · ') })),
        m.admin ? h('span', { class: 'zp-admin', texto: 'Admin' }) : null)));
      if (!l.length) limpar(lista, h('div', { class: 'zp-suave', style: { padding: '16px' }, texto: 'Ninguém com esse nome.' }));
    };
    entrada.addEventListener('input', () => { busca = entrada.value; mostrar(); });
    limpar(area,
      h('div', { class: 'zp-contagem' }, h('span', { texto: contagem(total.length) }),
        botaoIcone('busca', 'Buscar membro', () => { entrada.hidden = !entrada.hidden; if (entrada.hidden) { busca = ''; entrada.value = ''; mostrar(); } else entrada.focus(); })),
      h('div', { class: 'zp-lado' }, entrada),
      d.admin ? h('button', { type: 'button', class: 'zp-pessoa', onclick: adicionar }, h('span', { class: 'zp-redondo' }, icone('mais')), h('div', { class: 'nomes', texto: 'Adicionar membros' })) : null,
      lista);
    mostrar();
  }

  async function desenharMidias(area) {
    if (!midias) {
      limpar(area, carregando(true));
      try { midias = await grupos.midias(grupoId); } catch (e) { if (ctx.viva && aba === 'midias') limpar(area, aviso('Não deu para carregar', mensagemAmigavel(e), 'Tentar de novo', () => desenharMidias(area))); return; }
      if (!ctx.viva || aba !== 'midias') return;
    }
    const l = midias.filter((m) => m.midia_url && !m.apagada_em);
    limpar(area, l.length ? h('div', { class: 'zp-grade' }, l.map((m) => (m.tipo === 'video'
      ? h('button', { type: 'button', class: 'zp-video', onclick: () => verVideo(m.midia_url) }, icone('play'))
      : h('img', { src: m.midia_url, alt: 'Foto', loading: 'lazy', onclick: () => verImagem(m.midia_url) }))))
      : h('div', { class: 'zp-suave', style: { padding: '24px 16px', textAlign: 'center' }, texto: 'As fotos e os vídeos mandados no grupo aparecem aqui.' }));
  }

  function desenharConfig(area) {
    const item = (ic, texto, detalhe, fn, mau) => h('button', { type: 'button', class: `zp-item${mau ? ' mau' : ''}`, onclick: fn }, icone(ic),
      h('div', { class: 'nomes' }, h('div', { texto }), detalhe ? h('div', { class: 'zp-suave', texto: detalhe }) : null));
    limpar(area,
      item(d.silenciado ? 'mudo' : 'sino', d.silenciado ? 'Ligar os avisos' : 'Silenciar avisos', d.silenciado ? 'O grupo está silenciado' : 'Você recebe avisos deste grupo', silenciar),
      d.admin ? item('lapis', 'Editar grupo', 'Nome, foto e regras', editar) : null,
      item('sair', 'Sair do grupo', 'Dá para voltar quando quiser', sair, true));
  }

  function desenhar() {
    const topoRol = rol.scrollTop;
    limpar(topo, botaoIcone('voltar', 'Voltar', voltar), h('div', { class: 'titulo' }), d.admin ? botaoIcone('lapis', 'Editar grupo', editar) : null);
    const botao = (ic, texto, fn) => h('button', { type: 'button', onclick: fn }, icone(ic), h('span', { texto }));
    const area = h('div', { class: 'zp-aba' });
    const quando = new Date(d.criado_em);
    const abas = h('div', { class: 'zp-abas', role: 'tablist' }, [['membros', 'Membros'], ['midias', 'Mídias'], ['config', 'Configurações']].map(([id, t]) => h('button', {
      type: 'button', role: 'tab', class: id === aba ? 'sim' : '', texto: t, onclick: (e) => {
        aba = id; [...abas.children].forEach((x) => x.classList.toggle('sim', x === e.currentTarget)); abrirAba();
      },
    })));
    const abrirAba = () => { if (aba === 'membros') desenharMembros(area); else if (aba === 'midias') desenharMidias(area); else desenharConfig(area); };
    limpar(rol,
      h('div', { class: 'zp-cabecalho' },
        avatar(d.foto, d.nome, null, 128, d.foto ? () => verImagem(d.foto) : null),
        h('h2', { texto: d.nome }), h('div', { class: 'zp-suave', texto: `Grupo · ${contagem(dentroDoGrupo().length)}` }),
        h('div', { class: 'zp-atalhos' },
          botao('busca', 'Pesquisar', () => { estado.buscarNoGrupo = true; voltar(); }),
          botao(d.silenciado ? 'mudo' : 'sino', d.silenciado ? 'Silenciado' : 'Avisos', silenciar),
          d.admin ? botao('mais', 'Adicionar', adicionar) : botao('sair', 'Sair', sair))),
      h('div', { class: 'zp-regras' },
        d.descricao ? h('div', { class: 'zp-descricao' }, textoRico(d.descricao)) : d.admin ? h('button', { type: 'button', class: 'zp-mais', texto: 'Adicionar descrição', onclick: editar }) : null,
        h('div', { class: 'zp-suave', texto: `Criado por ${d.criado_por_mim ? 'você' : (d.criado_por_nome || 'um campista')}, ${Number.isNaN(quando.getTime()) ? '' : DATA.format(quando).replace(',', '')}` })),
      abas, area);
    abrirAba();
    rol.scrollTop = topoRol;
  }

  carregar();
}
