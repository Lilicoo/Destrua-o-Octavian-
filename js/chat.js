// Conversa (mensagem de Íris): texto, foto, áudio, figurinhas, dados, resposta, copiar e risquinhos de lida.

import { mensagemAmigavel, Dados, Resposta, ehRaio } from './api.js?v=135';
import { verVideo,
  h, limpar, icone, botaoIcone, avatar, carregando, aviso, horaSo, diaDe, duracaoCurta, verImagem,
  avisoRapido, crescer, escolherArquivo, prepararImagem, recorteQuadrado, aoSegurar, copiarTexto, menuAcoes,
  confirmar, dialogo, CORES,
} from './ui.js?v=135';
import { tocar, tremer, textoRico, rascunho, guardarRascunho, trovao } from './efeitos.js?v=135';
import {
  ehIris, vestirConversa, efeitoIris, moedaComSaldo, CUSTO_IRIS, textoDracmas, erroImersao, tocar as tocarImersao,
} from './imersao.js?v=135';

const MAX_SEGUNDOS = 300;

export function telaChat(app, ctx, outroId) {
  const { repos, estado, imersao } = ctx;
  const ativo = estado.ativo;
  let tema = null; // 1.16: chalé de quem está do outro lado
  let saldo = null;
  let outro = null;
  let mensagens = null;
  let enviando = false;
  let painel = null; // 'figurinhas' | 'dados' | null
  let figurinhas = null;
  let respondendo = null;
  let gravacao = null;
  const elementos = new Map(); // id -> { el, tique }
  const novasAqui = new Set(); // mensagens que chegaram com a conversa aberta (animam e tocam som)
  let primeiraNaoLida = null;
  let novasAbaixo = 0;
  const chaveRascunho = `${ativo.id}:${outroId}`;

  // 1.15: raios das divindades.
  const divindades = () => estado.divindades || {};
  const silenciou = (id) => !!(estado.silenciadas && estado.silenciadas.has(id));
  const souDivindade = () => !!divindades()[ativo.id] && outroId !== ativo.id;
  const raioQueCai = (m) => ehRaio(m) && m.para === ativo.id && !silenciou(m.de);

  const autorDe = (m) => (m.de === ativo.id ? ativo.nome : (outro ? outro.nome : ''));

  // ------------------------------------------------------------ Estrutura
  const tituloTopo = h('div', { class: 'titulo-chat toque', onclick: () => { if (outro) ctx.ir(`perfil/${outroId}`); } },
    h('div', { class: 'nomes' }, h('div', { class: 'nome cortar', texto: '...' }), h('div', { class: 'suave pequeno cortar', texto: `como ${ativo.nome}` })));
  const topo = h('header', { class: 'barra-topo alta' }, botaoIcone('voltar', 'Voltar', () => ctx.voltar('mensagens')), tituloTopo);
  const rol = h('div', { class: 'rolagem' });
  const lista = h('div', { class: 'mensagens' });
  rol.append(lista);
  const descerBotao = h('button', {
    type: 'button', class: 'descer-chat', hidden: true, 'aria-label': 'Ir para a última mensagem',
    onclick: () => { tocar('clique'); descer(true); },
  }, '↓', h('span', { class: 'contador-descer', hidden: true }));
  const areaRol = h('div', { class: 'area-com-fab' }, rol, descerBotao);
  const areaPainel = h('div', {});
  const areaResposta = h('div', {});
  const barra = h('div', { class: 'barra-envio chat' });
  const progresso = h('div', { class: 'progresso', hidden: true });
  const rodape = h('div', { class: 'rodape-chat' }, areaPainel, areaResposta, barra, progresso);
  // 1.16: saldo de dracmas no topo.
  const saldoEl = h('div', { class: 'saldo-topo', hidden: true });
  topo.append(saldoEl);
  async function carregarSaldo() {
    try { saldo = await imersao.saldo(ativo.id); } catch (_) { saldo = null; }
    if (!ctx.viva) return;
    saldoEl.hidden = saldo == null;
    if (saldo != null) limpar(saldoEl, moedaComSaldo(saldo));
    desenharBarra();
  }
  const telaEl = h('div', { class: 'tela' }, topo, areaRol, rodape);
  limpar(app, telaEl);
  limpar(lista, carregando());

  const texto = h('textarea', { rows: 1, maxlength: 2000, placeholder: 'Mensagem de Íris...', class: 'cheio' });
  texto.value = rascunho(chaveRascunho);
  const ajustarTexto = crescer(texto, 130);
  let esperaRascunho = null;
  texto.addEventListener('input', () => {
    desenharBarra();
    clearTimeout(esperaRascunho);
    esperaRascunho = setTimeout(() => guardarRascunho(chaveRascunho, texto.value), 400);
  });
  ctx.aoSair(() => { clearTimeout(esperaRascunho); guardarRascunho(chaveRascunho, texto.value); });

  const pertoDoFim = () => rol.scrollHeight - rol.scrollTop - rol.clientHeight < 160;
  const descer = (suave = false) => requestAnimationFrame(() => rol.scrollTo({ top: rol.scrollHeight, behavior: suave ? 'smooth' : 'auto' }));
  function mostrarDescer() {
    const longe = !pertoDoFim();
    if (!longe) novasAbaixo = 0;
    descerBotao.hidden = !longe;
    const cont = descerBotao.lastChild;
    cont.hidden = novasAbaixo <= 0;
    cont.textContent = novasAbaixo > 99 ? '99+' : String(novasAbaixo);
  }
  rol.addEventListener('scroll', mostrarDescer, { passive: true });

  // ------------------------------------------------------------ Balões
  function separador(dia) {
    return h('div', { class: 'separador-dia' }, h('span', { texto: dia.charAt(0).toUpperCase() + dia.slice(1) }));
  }

  function horaELeitura(m, minha) {
    const tique = minha ? h('span', { class: `tique${m.lida ? ' lida' : ''}`, texto: m.lida ? ' ✓✓' : ' ✓' }) : null;
    return { el: h('div', { class: 'hora' }, horaSo(m.criado_em), tique), tique };
  }

  function citacao(c, minha) {
    return h('div', { class: `citacao${minha ? ' minha' : ''}` },
      h('div', { class: 'autor-citacao cortar', texto: c.autor }),
      h('div', { class: 'trecho cortar', texto: c.trecho }));
  }

  function separadorNovas() {
    return h('div', { class: 'separador-novas' }, h('span', { texto: 'Mensagens novas' }));
  }

  function cartaoDado(r, nova) {
    const d20 = r.pedido.quantidade === 1 && r.pedido.faces === 20;
    const critico = d20 && r.resultados[0] === 20;
    const falha = d20 && r.resultados[0] === 1;
    const b = r.pedido.bonus;
    const bonus = b > 0 ? ` + ${b}` : b < 0 ? ` - ${-b}` : '';
    const totalEl = h('div', { class: `total${critico ? ' critico' : falha ? ' falha' : ''}`, texto: String(Dados.total(r)) });
    const cartao = h('div', { class: `cartao-dado${critico ? ' brilho-critico' : falha ? ' brilho-falha' : ''}` },
      h('div', { class: 'quem-rolou', texto: `🎲 rolou ${Dados.nome(r.pedido)}` }),
      totalEl,
      r.resultados.length > 1 || b !== 0 ? h('div', { class: 'parcelas', texto: r.resultados.join(' + ') + bonus }) : null,
      critico ? h('div', { class: 'aviso-dado critico', texto: 'ACERTO CRÍTICO' }) : null,
      falha ? h('div', { class: 'aviso-dado falha', texto: 'FALHA CRÍTICA' }) : null);
    if (nova) {
      // O dado gira e os números trocam antes de mostrar o resultado.
      const final = totalEl.textContent;
      const maximo = Math.max(2, r.pedido.quantidade * r.pedido.faces + r.pedido.bonus);
      const minimo = r.pedido.quantidade + r.pedido.bonus;
      cartao.classList.add('girando-dado');
      tocar('dado');
      tremer();
      const troca = setInterval(() => { totalEl.textContent = String(minimo + Math.floor(Math.random() * Math.max(1, maximo - minimo + 1))); }, 70);
      setTimeout(() => {
        clearInterval(troca);
        totalEl.textContent = final;
        cartao.classList.remove('girando-dado');
        cartao.classList.add('pousou');
        if (critico) { tocar('critico'); tremer(true); } else if (falha) { tocar('falha'); tremer(true); }
      }, 900);
    }
    return cartao;
  }

  let tocandoAgora = null; // um áudio por vez, como no app

  /** Vídeo que veio do app Android (antes o balão ficava só com a hora). Só baixa quando tocar. */
  function videoMsg(url) {
    const capa = h('button', { type: 'button', class: 'video-capa video-msg', 'aria-label': 'Assistir ao vídeo' },
      h('span', { class: 'video-capa-play' }, icone('play')), h('span', { class: 'pequeno', texto: 'Vídeo' }));
    capa.addEventListener('click', (e) => { e.stopPropagation(); verVideo(url); });
    return capa;
  }

  function playerAudio(url, duracao, cor) {
    let audio = null;
    const botao = h('button', { type: 'button', class: 'play-audio', style: { background: cor }, 'aria-label': 'Tocar áudio' }, icone('play'));
    const barraP = h('div', { class: 'barra-audio' }, h('div', { class: 'cheio-audio', style: { background: cor } }));
    const tempo = h('span', { class: 'tempo-audio', texto: duracaoCurta(duracao || 0) });
    const mostrarTocando = (sim) => { limpar(botao, icone(sim ? 'pausa' : 'play')); };
    botao.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!audio) {
        audio = new Audio(url);
        audio.preload = 'auto';
        audio.addEventListener('timeupdate', () => {
          const tot = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (duracao || 0);
          barraP.firstChild.style.width = `${tot ? Math.min(100, (audio.currentTime / tot) * 100) : 0}%`;
          tempo.textContent = duracaoCurta(audio.currentTime);
        });
        audio.addEventListener('ended', () => { mostrarTocando(false); barraP.firstChild.style.width = '0%'; tempo.textContent = duracaoCurta(duracao || 0); });
        audio.addEventListener('pause', () => mostrarTocando(false));
        audio.addEventListener('error', () => { mostrarTocando(false); avisoRapido('Não deu para tocar esse áudio neste aparelho.'); });
        ctx.aoSair(() => { audio.pause(); audio.src = ''; });
      }
      if (audio.paused) {
        if (tocandoAgora && tocandoAgora !== audio) tocandoAgora.pause();
        tocandoAgora = audio;
        audio.play().then(() => mostrarTocando(true)).catch(() => avisoRapido('Não deu para tocar esse áudio neste aparelho.'));
      } else { audio.pause(); mostrarTocando(false); }
    });
    return h('div', { class: 'player-audio' }, botao, barraP, tempo);
  }

  function balao(m) {
    const minha = m.de === ativo.id;
    const hl = horaELeitura(m, minha);
    let el;
    if (m.tipo === 'figurinha' && m.midia_url) {
      el = h('div', { class: `balao-linha${minha ? ' minha' : ''}` },
        h('div', { class: 'figurinha-msg' }, h('img', { src: m.midia_url, alt: 'Figurinha', loading: 'lazy' }), hl.el));
      aoSegurar(el.querySelector('img'), () => acoes(m));
    } else {
      const c = Resposta.ler(m.texto);
      const corpo = c ? c.corpo : (m.texto || '');
      const rolagem = m.tipo === 'texto' ? Dados.interpretar(corpo) : null;
      const caixa = h('div', { class: `balao${ehRaio(m) ? ' raio' : ''}${ehIris(m) ? ' iris' : ''}` },
        ehRaio(m) ? h('div', { class: 'rotulo-raio', texto: '⚡ Raio' }) : null,
        ehIris(m) ? h('div', { class: 'rotulo-iris', texto: '🌈 Mensagem de Íris' }) : null,
        c ? citacao(c, minha) : null,
        m.tipo === 'foto' && m.midia_url ? h('img', {
          class: 'foto-msg', src: m.midia_url, alt: 'Foto', loading: 'lazy',
          onclick: (e) => { e.stopPropagation(); verImagem(m.midia_url); },
        }) : null,
        m.tipo === 'video' && m.midia_url ? videoMsg(m.midia_url) : null,
        m.tipo === 'audio' && m.midia_url ? playerAudio(m.midia_url, m.duracao, minha ? CORES.ouro : CORES.mar) : null,
        rolagem ? cartaoDado(rolagem, novasAqui.has(m.id)) : (corpo.trim() ? h('div', { class: 'texto-msg' }, textoRico(corpo)) : null),
        hl.el);
      caixa.addEventListener('click', () => acoes(m));
      aoSegurar(caixa, () => acoes(m));
      el = h('div', { class: `balao-linha${minha ? ' minha' : ''}` }, caixa);
    }
    if (novasAqui.has(m.id)) el.classList.add('chegando');
    elementos.set(m.id, { el, tique: hl.tique });
    return el;
  }

  function acoes(m) {
    const c = Resposta.ler(m.texto);
    const corpo = c ? c.corpo : (m.texto || '');
    const podeGuardar = m.tipo === 'figurinha' && m.midia_url && m.de !== ativo.id;
    menuAcoes(Resposta.resumo(m).slice(0, 90), [
      { texto: 'Responder', aoClicar: () => { respondendo = m; desenharResposta(); texto.focus(); } },
      corpo.trim() ? { texto: 'Copiar texto', aoClicar: async () => { avisoRapido(await copiarTexto(corpo) ? 'Texto copiado.' : 'Não deu para copiar.'); } } : null,
      podeGuardar ? { texto: 'Guardar figurinha', aoClicar: () => guardarFigurinha(m.midia_url) } : null,
    ]);
  }

  function guardarFigurinha(url) {
    dialogo({
      titulo: 'Guardar figurinha?',
      conteudo: h('img', { src: url, alt: '', style: { width: '120px', height: '120px', objectFit: 'contain' } }),
      acoes: [
        { texto: 'Cancelar' },
        { texto: 'Guardar', aoClicar: async () => { try { await repos.figurinhas.guardar(url); figurinhas = null; avisoRapido('Figurinha guardada.'); } catch (e) { avisoRapido(mensagemAmigavel(e)); } } },
      ],
    });
  }

  function desenharTudo() {
    elementos.clear();
    if (!mensagens.length) {
      limpar(lista, aviso('Jogue um dracma na fonte', 'Diga "Ó Íris, deusa do arco-íris, aceite minha oferenda" e mande a primeira mensagem.'));
      return;
    }
    limpar(lista);
    let diaAnterior = '';
    for (const m of mensagens) {
      const dia = diaDe(m.criado_em);
      if (dia && dia !== diaAnterior) lista.append(separador(dia));
      diaAnterior = dia;
      if (primeiraNaoLida && m.id === primeiraNaoLida) lista.append(separadorNovas());
      lista.append(balao(m));
    }
  }

  function juntar(novas) {
    if (!novas.length) return;
    const ids = new Set(mensagens.map((m) => m.id));
    const reais = novas.filter((m) => !ids.has(m.id));
    if (!reais.length) return;
    const estavaPerto = pertoDoFim();
    const vazio = !mensagens.length;
    reais.forEach((m) => novasAqui.add(m.id));
    const chegou = reais.filter((m) => m.de !== ativo.id);
    if (chegou.some(ehIris)) efeitoIris(); // 1.16
    if (chegou.some(raioQueCai)) trovao();
    else if (chegou.some((m) => !(m.tipo === 'texto' && Dados.interpretar((Resposta.ler(m.texto) || {}).corpo || m.texto || '')))) { tocar('chegada'); tremer(); }
    mensagens = mensagens.concat(reais).sort((a, b) => (a.criado_em < b.criado_em ? -1 : 1));
    if (vazio) desenharTudo();
    else {
      let diaAnterior = diaDe(mensagens[mensagens.length - reais.length - 1].criado_em);
      for (const m of reais) {
        const dia = diaDe(m.criado_em);
        if (dia && dia !== diaAnterior) lista.append(separador(dia));
        diaAnterior = dia;
        lista.append(balao(m));
      }
    }
    if (estavaPerto || reais.some((m) => m.de === ativo.id)) descer(true);
    else { novasAbaixo += chegou.length; mostrarDescer(); }
  }

  // ------------------------------------------------------------ Envio
  async function mandar(tipo, { textoMsg = '', duracao = null, limparCampo = false, preparar = null } = {}) {
    if (enviando) return;
    enviando = true; desenharBarra();
    try {
      const url = preparar ? await preparar() : null;
      const m = await repos.mensagens.enviar(ativo.id, outroId, textoMsg, tipo, url, duracao);
      if (!(tipo === 'texto' && Dados.interpretar((Resposta.ler(textoMsg) || {}).corpo || textoMsg))) tocar('envio');
      if (limparCampo) { texto.value = ''; ajustarTexto(); guardarRascunho(chaveRascunho, ''); }
      if (tipo === 'texto') { respondendo = null; desenharResposta(); }
      if (mensagens == null) mensagens = [];
      juntar([m]);
    } catch (e) {
      tocar('erro');
      avisoRapido(mensagemAmigavel(e));
    }
    enviando = false;
    if (ctx.viva) desenharBarra();
  }

  /** 1.15: a divindade lança um raio na conversa, com o texto digitado se houver. */
  async function lancarRaio() {
    if (enviando) return;
    enviando = true; desenharBarra();
    try {
      await repos.divindades.raioNoChat(ativo.id, outroId, texto.value);
      texto.value = ''; ajustarTexto(); guardarRascunho(chaveRascunho, '');
      if (mensagens == null) mensagens = [];
      const ultima = mensagens.length ? mensagens[mensagens.length - 1].criado_em : '1970-01-01T00:00:00Z';
      juntar(await repos.mensagens.novas(ativo.id, outroId, ultima));
      trovao();
    } catch (e) {
      tocar('erro');
      avisoRapido(mensagemAmigavel(e));
    }
    enviando = false;
    if (ctx.viva) desenharBarra();
  }

  /** 1.16: Mensagem de Íris paga com dracmas (o mestre não paga). */
  function perguntarIris() {
    const t = texto.value.trim();
    if (!t || enviando) return;
    const preco = estado.mestre ? 'O mestre não paga.' : `Custa ${textoDracmas(CUSTO_IRIS)}${saldo != null ? `, e você tem ${textoDracmas(saldo)}` : ''}.`;
    confirmar('Enviar como Mensagem de Íris?', `Ela chega envolta em névoa e arco-íris. ${preco}`, 'Enviar', mandarIris, false);
  }

  async function mandarIris() {
    const t = texto.value.trim();
    if (!t || enviando) return;
    enviando = true; desenharBarra();
    try {
      await imersao.iris(ativo.id, outroId, t);
      texto.value = ''; ajustarTexto(); guardarRascunho(chaveRascunho, '');
      if (mensagens == null) mensagens = [];
      const ultima = mensagens.length ? mensagens[mensagens.length - 1].criado_em : '1970-01-01T00:00:00Z';
      juntar(await repos.mensagens.novas(ativo.id, outroId, ultima));
      efeitoIris();
      if (!estado.mestre) setTimeout(() => tocarImersao('moeda'), 500);
      carregarSaldo();
    } catch (e) {
      tocar('erro');
      avisoRapido(erroImersao(e));
    }
    enviando = false;
    if (ctx.viva) desenharBarra();
  }

  function comResposta(corpo) {
    if (!respondendo) return corpo;
    return Resposta.montar(autorDe(respondendo), Resposta.resumo(respondendo), corpo).slice(0, 2000);
  }

  function enviarTexto() {
    const t = texto.value.trim();
    if (!t) return;
    const pedido = Dados.comando(t);
    const corpo = pedido ? Dados.texto(Dados.rolar(pedido)) : t;
    mandar('texto', { textoMsg: comResposta(corpo), limparCampo: true });
  }

  function rolar(p) { mandar('texto', { textoMsg: comResposta(Dados.texto(Dados.rolar(p))) }); }

  async function mandarFoto() {
    const arq = await escolherArquivo('image/*');
    if (!arq) return;
    mandar('foto', { preparar: async () => repos.midia.enviar(await prepararImagem(arq), 'image/jpeg') });
  }

  // ------------------------------------------------------------ Áudio
  function tipoGravacao() {
    if (typeof MediaRecorder === 'undefined') return null;
    const opcoes = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    return opcoes.find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  }

  async function comecarGravacao() {
    const tipo = tipoGravacao();
    if (tipo == null || !navigator.mediaDevices) { avisoRapido('Este navegador não grava áudio. Atualize o iPhone ou use o Safari.'); return; }
    let fluxo;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (_) {
      avisoRapido('Sem permissão do microfone não dá para gravar áudio.');
      return;
    }
    const gravador = tipo ? new MediaRecorder(fluxo, { mimeType: tipo }) : new MediaRecorder(fluxo);
    const partes = [];
    const g = { gravador, fluxo, partes, inicio: Date.now(), segundos: 0, timer: null, pronto: null, parado: false };
    g.pronto = new Promise((resolver) => { gravador.addEventListener('stop', resolver); });
    gravador.addEventListener('dataavailable', (e) => { if (e.data && e.data.size) partes.push(e.data); });
    gravador.start(250);
    g.timer = setInterval(() => {
      g.segundos = Math.floor((Date.now() - g.inicio) / 1000);
      if (g.segundos >= MAX_SEGUNDOS) { g.segundos = MAX_SEGUNDOS; pararGravador(g); }
      desenharBarra();
    }, 250);
    gravacao = g;
    tocar('gravar'); tremer();
    painel = null; desenharPainel();
    desenharBarra();
  }

  function pararGravador(g) {
    if (g.parado) return;
    g.parado = true;
    clearInterval(g.timer);
    try { if (g.gravador.state !== 'inactive') g.gravador.stop(); } catch (_) { /* já parou */ }
    g.fluxo.getTracks().forEach((t) => t.stop());
  }

  async function terminarGravacao(enviar) {
    const g = gravacao;
    if (!g) return;
    gravacao = null;
    tocar('gravar'); tremer();
    const duracao = Math.max(1, Math.min(MAX_SEGUNDOS, Math.round((Date.now() - g.inicio) / 1000), g.parado ? MAX_SEGUNDOS : Infinity));
    pararGravador(g);
    desenharBarra();
    if (!enviar) return;
    await g.pronto;
    const tipo = (g.gravador.mimeType || g.partes[0]?.type || 'audio/mp4');
    const blob = new Blob(g.partes, { type: tipo.split(';')[0] });
    if (!blob.size) { avisoRapido('O áudio ficou vazio. Tente gravar de novo.'); return; }
    mandar('audio', { duracao, preparar: () => repos.midia.enviar(blob, blob.type) });
  }
  ctx.aoSair(() => { if (gravacao) { pararGravador(gravacao); gravacao = null; } });

  // ------------------------------------------------------------ Painéis
  async function criarFigurinha() {
    const arq = await escolherArquivo('image/*');
    if (!arq) return;
    try {
      const blob = await recorteQuadrado(arq, 512, true);
      const url = await repos.midia.enviar(blob, blob.type);
      await repos.figurinhas.guardar(url);
      figurinhas = await repos.figurinhas.minhas();
      desenharPainel();
    } catch (e) { avisoRapido(mensagemAmigavel(e)); }
  }

  async function desenharPainel() {
    if (painel === 'figurinhas') {
      const grade = h('div', { class: 'grade-figurinhas' });
      limpar(areaPainel, h('div', { class: 'painel-figurinhas' },
        h('div', { class: 'cabeca-painel' },
          h('span', { class: 'rotulo', texto: 'Suas figurinhas' }),
          h('button', { type: 'button', class: 'botao texto', texto: '+ Criar da galeria', onclick: criarFigurinha })),
        grade));
      if (figurinhas == null) {
        limpar(grade, carregando(true));
        try { figurinhas = await repos.figurinhas.minhas(); } catch (e) { figurinhas = []; avisoRapido(mensagemAmigavel(e)); }
        if (painel !== 'figurinhas' || !ctx.viva) return;
      }
      if (!figurinhas.length) {
        limpar(grade, h('div', { class: 'suave', style: { padding: '12px', gridColumn: '1 / -1' }, texto: 'Crie uma figurinha com uma foto da galeria. Segure uma figurinha recebida para guardar.' }));
        return;
      }
      limpar(grade, figurinhas.map((f) => {
        const img = h('img', {
          src: f.url, alt: 'Figurinha', loading: 'lazy',
          onclick: () => { painel = null; desenharPainel(); desenharBarra(); mandar('figurinha', { preparar: async () => f.url }); },
        });
        aoSegurar(img, () => confirmar('Tirar esta figurinha?', '', 'Tirar', async () => {
          try { await repos.figurinhas.apagar(f.id); } catch (_) { /* some da lista mesmo assim */ }
          figurinhas = figurinhas.filter((x) => x.id !== f.id);
          desenharPainel();
        }));
        return img;
      }));
    } else if (painel === 'dados') {
      let quantidade = 1; let faces = 20; let bonus = 0;
      const corpo = h('div', { class: 'painel-dados' });
      const desenharDados = () => {
        const pedido = { quantidade, faces, bonus };
        const contador = (rotulo, valor, menos, mais) => h('div', { class: 'contador-dado' },
          h('div', { class: 'rotulo', texto: rotulo }),
          h('div', { class: 'linha-contador' },
            h('button', { type: 'button', texto: '−', 'aria-label': `Menos ${rotulo}`, onclick: () => { menos(); desenharDados(); } }),
            h('b', { texto: rotulo === 'Bônus' && valor > 0 ? `+${valor}` : String(valor) }),
            h('button', { type: 'button', texto: '+', 'aria-label': `Mais ${rotulo}`, onclick: () => { mais(); desenharDados(); } })));
        limpar(corpo,
          h('div', { class: 'rotulo', texto: 'Rolar dados' }),
          h('div', { class: 'faces' }, Dados.faces.map((f) => h('button', {
            type: 'button', class: `face${f === faces ? ' escolhida' : ''}`, texto: `d${f}`, onclick: () => { faces = f; desenharDados(); },
          }))),
          h('div', { class: 'linha-dados' },
            contador('Dados', quantidade, () => { quantidade = Math.max(1, quantidade - 1); }, () => { quantidade = Math.min(20, quantidade + 1); }),
            contador('Bônus', bonus, () => { bonus = Math.max(-99, bonus - 1); }, () => { bonus = Math.min(99, bonus + 1); }),
            h('button', {
              type: 'button', class: 'botao rolar', texto: `Rolar ${Dados.nome(pedido)}`,
              onclick: () => { painel = null; desenharPainel(); desenharBarra(); rolar(pedido); },
            })));
      };
      desenharDados();
      limpar(areaPainel, corpo);
    } else limpar(areaPainel);
  }

  function desenharResposta() {
    if (!respondendo || gravacao) { limpar(areaResposta); return; }
    limpar(areaResposta, h('div', { class: 'respondendo' },
      h('div', { class: 'faixa-resposta' }),
      h('div', { class: 'nomes' },
        h('div', { class: 'rotulo', style: { color: CORES.ouro }, texto: `Respondendo a ${autorDe(respondendo)}` }),
        h('div', { class: 'suave pequeno cortar', texto: Resposta.resumo(respondendo) })),
      botaoIcone('fechar', 'Cancelar resposta', () => { respondendo = null; desenharResposta(); }, 'suave')));
  }

  const btnFig = h('button', {
    type: 'button', class: 'botao-icone', 'aria-label': 'Figurinhas',
    onclick: () => { painel = painel === 'figurinhas' ? null : 'figurinhas'; desenharPainel(); desenharBarra(); },
  }, icone('rosto'));
  const btnFoto = h('button', { type: 'button', class: 'botao-icone suave', 'aria-label': 'Mandar foto', onclick: mandarFoto }, icone('maisCirculo'));
  const btnDado = h('button', {
    type: 'button', class: 'botao-icone dado', 'aria-label': 'Rolar dados',
    onclick: () => { painel = painel === 'dados' ? null : 'dados'; desenharPainel(); desenharBarra(); },
  }, '🎲');
  const btnEnviar = h('button', { type: 'button', class: 'botao-enviar pronto', 'aria-label': 'Enviar', onpointerdown: (e) => e.preventDefault(), onclick: enviarTexto }, icone('enviar'));
  const btnMic = h('button', { type: 'button', class: 'botao-enviar microfone', 'aria-label': 'Gravar áudio', onclick: comecarGravacao }, '🎤');
  const btnRaio = h('button', { type: 'button', class: 'botao-raio', 'aria-label': 'Lançar raio', hidden: true, onclick: lancarRaio }, '⚡');
  const btnIris = h('button', { type: 'button', class: 'botao-iris', 'aria-label': 'Mensagem de Íris', title: 'Mensagem de Íris', hidden: true, onclick: perguntarIris }, '🌈');
  const linhaNormal = h('div', { class: 'linha-envio' }, btnFig, btnRaio, btnFoto, btnDado, texto, btnIris, btnEnviar, btnMic);
  const textoGravando = h('span', {});
  const linhaGravando = h('div', { class: 'linha-envio', hidden: true },
    h('button', { type: 'button', class: 'botao perigo', texto: 'Cancelar', onclick: () => terminarGravacao(false) }),
    h('div', { class: 'gravando' }, h('span', { class: 'ponto-gravando' }), textoGravando),
    h('button', { type: 'button', class: 'botao-enviar pronto', 'aria-label': 'Enviar áudio', onclick: () => terminarGravacao(true) }, icone('enviar')));
  barra.append(linhaNormal, linhaGravando);

  function desenharBarra() {
    progresso.hidden = !enviando;
    linhaNormal.hidden = !!gravacao;
    linhaGravando.hidden = !gravacao;
    if (gravacao) {
      textoGravando.textContent = `Gravando ${duracaoCurta(gravacao.segundos)} / ${duracaoCurta(MAX_SEGUNDOS)}`;
      limpar(areaResposta);
      return;
    }
    const temTexto = texto.value.trim().length > 0;
    btnFig.style.color = painel === 'figurinhas' ? CORES.ouro : CORES.textoSuave;
    btnDado.classList.toggle('ativo', painel === 'dados');
    btnFoto.hidden = temTexto;
    btnDado.hidden = temTexto;
    btnEnviar.hidden = !temTexto;
    btnMic.hidden = temTexto;
    btnRaio.hidden = !souDivindade();
    btnIris.hidden = !(temTexto && outroId !== ativo.id && imersao.disponivel && (saldo != null || estado.mestre));
    [btnFoto, btnDado, btnEnviar, btnMic, btnRaio, btnIris].forEach((b) => { b.disabled = enviando; });
    desenharResposta();
  }

  // ------------------------------------------------------------ Carregar e acompanhar
  async function carregar() {
    try {
      outro = await repos.personagens.porId(outroId);
      if (!ctx.viva) return;
      if (outro) {
        const divino = !!divindades()[outroId];
        limpar(tituloTopo, h('div', { class: divino ? 'eletrico' : '', style: { borderRadius: '50%' } }, avatar(outro.foto_url, outro.nome, outro.lado, 36)),
          h('div', { class: 'nomes' },
            h('div', { class: 'nome-com-selo' }, h('div', { class: 'nome cortar', texto: outro.nome }),
              divino ? h('span', { class: 'selo-divindade', texto: '⚡ Divindade' }) : null),
            h('div', { class: 'suave pequeno cortar', texto: `${(tema = vestirConversa(ctx, telaEl, outro)).nome} · como ${ativo.nome}`, style: { color: 'var(--cor-chale-clara)' } })));
      }
      mensagens = await repos.mensagens.historico(ativo.id, outroId);
      if (!ctx.viva) return;
      const naoLida = mensagens.find((m) => m.para === ativo.id && !m.lida);
      primeiraNaoLida = naoLida ? naoLida.id : null;
      desenharTudo();
      desenharBarra();
      // Raio que chegou com a conversa fechada: cai ao abrir.
      if (mensagens.some((m) => raioQueCai(m) && !m.lida)) setTimeout(() => { if (ctx.viva) trovao(); }, 300);
      // 1.16: Mensagem de Íris que chegou com a conversa fechada aparece em névoa ao abrir.
      if (mensagens.some((m) => ehIris(m) && m.para === ativo.id && !m.lida)) setTimeout(() => { if (ctx.viva) efeitoIris(); }, 400);
      const marca = lista.querySelector('.separador-novas');
      if (marca) requestAnimationFrame(() => { rol.scrollTop = Math.max(0, rol.scrollTop + marca.getBoundingClientRect().top - rol.getBoundingClientRect().top - 60); mostrarDescer(); });
      else descer();
      try { await repos.mensagens.marcarLidas(ativo.id, outroId); } catch (_) { /* tenta depois */ }
    } catch (e) {
      if (ctx.viva && mensagens == null) limpar(lista, aviso('Não deu para abrir a conversa', mensagemAmigavel(e)));
    }
  }

  let ciclo = 0;
  ctx.repetir(3000, async () => {
    if (mensagens == null) return;
    const ultima = mensagens.length ? mensagens[mensagens.length - 1].criado_em : '1970-01-01T00:00:00Z';
    const novas = await repos.mensagens.novas(ativo.id, outroId, ultima);
    if (!ctx.viva) return;
    if (novas.length) {
      juntar(novas);
      if (novas.some((m) => m.para === ativo.id)) { try { await repos.mensagens.marcarLidas(ativo.id, outroId); } catch (_) { /* depois */ } }
    }
    ciclo += 1;
    if (ciclo % 2 === 1) {
      const pendentes = mensagens.filter((m) => m.de === ativo.id && !m.lida).slice(-60).map((m) => m.id);
      if (pendentes.length) {
        const lidas = await repos.mensagens.jaLidas(pendentes);
        if (!ctx.viva || !lidas.size) return;
        mensagens = mensagens.map((m) => (lidas.has(m.id) ? { ...m, lida: true } : m));
        lidas.forEach((id) => {
          const e = elementos.get(id);
          if (e && e.tique) { e.tique.textContent = ' ✓✓'; e.tique.classList.add('lida'); }
        });
      }
    }
  });

  desenharBarra();
  carregar();
  carregarSaldo();
}
