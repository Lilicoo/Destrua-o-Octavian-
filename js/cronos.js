// "Invasão" de Cronos: igual ao app Android (Cronos.kt). Toma a tela inteira com o cronômetro até o fim
// marcado no servidor (tabela evento). O mestre passa direto, e desligar o evento no servidor libera todo mundo
// em até 30 segundos.

const PADRAO = { ativo: true, fim: '2026-12-11T10:00:00+00:00' };
const NORMAL = { titulo: 'CRONOS', frase: 'A era dos semideuses chegou ao fim', frase_final: 'O tempo acabou.' };
const LINHAS = [
  '> conexão interceptada',
  '> rompendo a proteção do Olimpo...',
  '> Íris: CONTROLE PERDIDO',
  '> acesso dos semideuses: REVOGADO',
  '> o Senhor do Tempo despertou',
];
const TOTAL_TERMINAL = LINHAS.reduce((t, l) => t + l.length + 1, 0);
const DOZE_HORAS = 12 * 3_600_000;

/** Número pseudo-aleatório repetível (para o tremor ser o mesmo no mesmo quadro). */
function sorteio(semente) {
  let s = (semente >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

function msDe(iso) {
  const t = Date.parse(String(iso || '').trim().replace(' ', 'T'));
  return Number.isNaN(t) ? null : t;
}

function dataFim(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `em ${p(d.getDate())}/${p(d.getMonth() + 1)} às ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Texto com separação de cores (vermelho e ciano) e tremida. */
function textoGlitch(classe) {
  const caixa = el('div', `glitch ${classe}`);
  const verm = el('div', 'camada-g vermelho');
  const ciano = el('div', 'camada-g ciano');
  const ouro = el('div', 'camada-g ouro');
  caixa.append(verm, ciano, ouro);
  return {
    el: caixa,
    texto(t) { if (ouro.textContent !== t) { verm.textContent = t; ciano.textContent = t; ouro.textContent = t; } },
    mexer(forca, quadro) {
      const r = sorteio(quadro * 31 + ouro.textContent.length + 7);
      const dx = (r() - 0.5) * 10 * forca + 1.5;
      const dy = (r() - 0.5) * 4 * forca;
      const corte = forca > 0.8 && r() < 0.5;
      verm.style.transform = `translate(${dx}px, ${dy}px)`;
      ciano.style.transform = `translate(${-dx}px, ${-dy}px)`;
      ouro.style.transform = corte ? `translateX(${dx * 2}px)` : '';
    },
  };
}

function mostrador() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 310 310');
  svg.setAttribute('class', 'mostrador-svg');
  const c = 155; const raio = 150;
  const add = (tag, attrs) => { const e = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); return e; };
  add('circle', { cx: c, cy: c, r: raio, fill: 'none', stroke: 'rgba(242,193,78,.18)', 'stroke-width': 5 });
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * 2 * Math.PI - Math.PI / 2;
    const forte = i % 5 === 0;
    const dentro = raio - (forte ? 13 : 7);
    add('line', {
      x1: c + Math.cos(ang) * dentro, y1: c + Math.sin(ang) * dentro,
      x2: c + Math.cos(ang) * (raio - 2), y2: c + Math.sin(ang) * (raio - 2),
      stroke: `rgba(242,193,78,${forte ? 0.9 : 0.4})`, 'stroke-width': forte ? 2.5 : 1,
    });
  }
  const circ = 2 * Math.PI * raio;
  const arco = add('circle', {
    cx: c, cy: c, r: raio, fill: 'none', stroke: '#F2C14E', 'stroke-width': 3, 'stroke-linecap': 'round',
    'stroke-dasharray': `0 ${circ}`, transform: `rotate(-90 ${c} ${c})`,
  });
  const ponteiro = add('line', { x1: c, y1: c, x2: c, y2: c - (raio - 17), stroke: '#FF2A3D', 'stroke-width': 2, 'stroke-linecap': 'round' });
  add('circle', { cx: c, cy: c, r: 4.5, fill: '#FF2A3D' });

  const caixa = el('div', 'mostrador');
  const miolo = el('div', 'miolo-mostrador');
  const numeros = textoGlitch('numeros');
  miolo.append(numeros.el, el('div', 'legenda-mostrador', 'HORAS   MIN   SEG'));
  caixa.append(svg, miolo);
  return {
    el: caixa,
    atualizar(fim, agora, restanteSeg, forca, quadro) {
      const hh = Math.floor(restanteSeg / 3600);
      const mm = Math.floor((restanteSeg % 3600) / 60);
      const ss = restanteSeg % 60;
      const p = (n) => String(n).padStart(2, '0');
      numeros.texto(`${p(hh)}:${p(mm)}:${p(ss)}`);
      numeros.mexer(forca, quadro + 11);
      const frac = (Math.max(0, fim - agora) % 60_000) / 60_000;
      arco.setAttribute('stroke-dasharray', `${circ * frac} ${circ}`);
      const ang = frac * 2 * Math.PI - Math.PI / 2;
      ponteiro.setAttribute('x2', c + Math.cos(ang) * (raio - 17));
      ponteiro.setAttribute('y2', c + Math.sin(ang) * (raio - 17));
    },
  };
}

/** Tic-tac a cada segundo, só onde o iPhone deixa respeitar o modo silencioso. */
function criarTicTac() {
  let sons = null;
  const pode = () => 'audioSession' in navigator;
  return {
    tocar(segundo) {
      if (!pode()) return;
      try {
        navigator.audioSession.type = 'ambient';
        if (!sons) sons = [new Audio('sons/cronos_tic.wav'), new Audio('sons/cronos_tac.wav')];
        const s = sons[segundo % 2 === 0 ? 0 : 1];
        s.currentTime = 0;
        s.play().catch(() => {});
      } catch (_) { /* sem som */ }
    },
  };
}

export function iniciarCronos({ sb, repos, estado }) {
  let evento = null;
  let mestre = null;
  let mestreDe = undefined;
  let liberado = false;
  let tela = null;

  async function olharEvento() {
    try {
      const e = await repos.sistema.evento();
      evento = e ? { ...NORMAL, ...e } : { ativo: false };
    } catch (_) {
      if (evento == null) evento = { ...NORMAL, ...PADRAO };
    }
  }

  async function olharMestre() {
    const uid = sb.usuarioId || null;
    if (uid === mestreDe) return;
    mestreDe = uid;
    mestre = null;
    if (!uid) { mestre = false; return; }
    const r = await repos.sistema.ehMestre();
    if (mestreDe === uid) mestre = r;
    if (r) estado.mestre = true;
  }

  const passoServidor = async () => {
    await Promise.all([olharEvento(), olharMestre()]);
    setTimeout(passoServidor, 30_000);
  };
  passoServidor();
  // Quem entra ou sai da conta muda a resposta do mestre.
  setInterval(() => { if ((sb.usuarioId || null) !== mestreDe) olharMestre(); }, 1000);

  function deveMostrar(agora) {
    if (!evento || !evento.ativo || mestre !== false || liberado) return null;
    const fim = msDe(evento.fim);
    if (fim == null || agora > fim + DOZE_HORAS) return null;
    return fim;
  }

  setInterval(() => {
    const agora = Date.now();
    const fim = deveMostrar(agora);
    if (fim == null) { if (tela) { tela.remover(); tela = null; } return; }
    if (!tela) tela = montarTela(() => { liberado = true; });
    tela.quadro(evento, fim, agora);
  }, 70);
}

function montarTela(aoEntrar) {
  const fundo = el('div', 'cronos');
  fundo.setAttribute('role', 'alertdialog');
  fundo.setAttribute('aria-label', 'Cronos');
  const bloquear = (e) => { if (!e.target.closest('.cronos-rolar')) e.preventDefault(); };
  fundo.addEventListener('touchmove', bloquear, { passive: false });
  const conteudo = el('div', 'cronos-rolar');
  const coluna = el('div', 'cronos-coluna');
  conteudo.append(coluna);
  const terminal = el('div', 'cronos-terminal');
  const linhas = LINHAS.map((l) => {
    const d = el('div', l.includes('PERDIDO') || l.includes('REVOGADO') ? 'alerta' : '');
    terminal.append(d);
    return d;
  });
  const resto = el('div', 'cronos-resto');
  resto.hidden = true;
  const titulo = textoGlitch('titulo-cronos');
  const relogio = mostrador();
  const frase = textoGlitch('frase-cronos');
  const quando = el('div', 'quando-cronos');
  const final = textoGlitch('final-cronos');
  const entrar = el('button', 'entrar-cronos', 'ENTRAR');
  entrar.type = 'button';
  entrar.addEventListener('click', aoEntrar);
  const parteAntes = el('div', 'parte-cronos');
  parteAntes.append(relogio.el, frase.el, quando);
  const parteDepois = el('div', 'parte-cronos');
  parteDepois.append(final.el, entrar);
  const rodape = el('div', 'rodape-cronos');
  resto.append(titulo.el, parteAntes, parteDepois, rodape);
  coluna.append(terminal, resto);
  const interferencia = el('div', 'interferencia');
  const faixas = el('div', 'faixas');
  fundo.append(conteudo, interferencia, faixas);
  document.body.append(fundo);
  document.activeElement?.blur?.();

  const ticTac = criarTicTac();
  let quadro = 0;
  let pico = 0;
  let digitado = 0;
  let proximaLetra = 0;
  let ultimoSegundo = null;
  const rr = sorteio(Date.now() & 0xffffffff);

  return {
    remover() { fundo.remove(); },
    quadro(e, fim, agora) {
      quadro += 1;
      const p = rr();
      pico = p < 0.04 ? 1 : p < 0.19 ? 0.45 : pico * 0.6;
      const acabou = agora >= fim;
      const restanteSeg = Math.ceil(Math.max(0, fim - agora) / 1000);
      const forca = Math.min(1, (acabou ? 0.25 : 0.12) + pico);
      const r = sorteio(quadro * 7919);
      coluna.style.transform = `translate(${(r() - 0.5) * 18 * forca}px, ${(r() - 0.5) * 10 * forca}px)`;
      fundo.classList.toggle('clarao', pico > 0.9);

      // Terminal letra por letra.
      while (digitado < TOTAL_TERMINAL && agora >= proximaLetra) {
        digitado += 1;
        proximaLetra = (proximaLetra || agora) + (rr() < 0.08 ? 220 : 28);
        if (proximaLetra < agora - 300) proximaLetra = agora;
      }
      let sobra = digitado;
      LINHAS.forEach((l, i) => {
        if (sobra <= 0) { linhas[i].textContent = ''; return; }
        const parte = l.slice(0, sobra);
        sobra -= l.length + 1;
        linhas[i].textContent = parte + (sobra <= 0 && quadro % 6 < 3 ? '█' : '');
      });
      const pronto = digitado >= TOTAL_TERMINAL;
      resto.hidden = !pronto;
      if (!pronto) return;

      titulo.texto(String(e.titulo || NORMAL.titulo).toUpperCase());
      titulo.mexer(forca, quadro);
      parteAntes.hidden = acabou;
      parteDepois.hidden = !acabou;
      if (!acabou) {
        relogio.atualizar(fim, agora, restanteSeg, forca, quadro);
        frase.texto(e.frase || NORMAL.frase);
        frase.mexer(forca * 0.7, quadro + 3);
        const q = `O tempo de vocês acaba ${dataFim(fim)}.`;
        if (quando.textContent !== q) quando.textContent = q;
        if (restanteSeg !== ultimoSegundo) { ultimoSegundo = restanteSeg; ticTac.tocar(restanteSeg); }
      } else {
        final.texto(e.frase_final || NORMAL.frase_final);
        final.mexer(forca, quadro + 5);
      }
      rodape.textContent = `> o Íris agora pertence a Cronos${Math.floor(agora / 500) % 2 === 0 ? '_' : ' '}`;

      // Faixas de interferência.
      const rf = sorteio(quadro * 104729);
      const n = Math.floor(forca * 6);
      const cores = ['242,193,78', '255,42,61', '0,229,255'];
      const partes = [];
      for (let i = 0; i < n; i++) {
        const y = rf() * 100;
        const alt = 4 + rf() * 30;
        const cor = cores[rf() < 0.5 ? 0 : rf() < 0.5 ? 1 : 2];
        const a = (0.08 + 0.18 * rf()).toFixed(2);
        partes.push(`linear-gradient(rgba(${cor},${a}),rgba(${cor},${a})) 0 ${y.toFixed(1)}% / 100% ${alt.toFixed(0)}px no-repeat`);
      }
      faixas.style.background = partes.join(',') || 'none';
    },
  };
}
