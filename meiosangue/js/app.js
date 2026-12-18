import { DEUSES, PERGUNTAS } from './dados.js?v=7';
import { calcular } from './calculo.js?v=7';

const $ = s => document.querySelector(s);
const CHAVE = 'msab-teste-v1';
const TERMO = { m: 'Filho', f: 'Filha', n: 'Filhe' };
const RECLAMADO = { m: 'Reclamado', f: 'Reclamada', n: 'Reclamade' };
const simb = d => d.arte.startsWith('simbolos/');

let estado = carregar() || { nome: '', genero: 'n', atual: 0, respostas: Array(PERGUNTAS.length).fill(undefined), fim: false };

function carregar() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } }
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {} }
function cores(el, d) { el.style.setProperty('--x1', d.cores[0]); el.style.setProperty('--x2', d.cores[1]); }

/* ---------- abas ---------- */
function mostrar() {
  const id = (location.hash || '#inicio').slice(1);
  const alvo = document.getElementById(id) ? id : 'inicio';
  document.querySelectorAll('.tela').forEach(s => s.hidden = s.id !== alvo);
  document.querySelectorAll('.abas a').forEach(a => a.classList.toggle('ativa', a.dataset.aba === alvo));
  if (alvo !== 'teste') corFundo(null);
  if (alvo === 'teste') telaTeste();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', mostrar);

function corFundo(d) {
  const r = document.documentElement.style;
  r.setProperty('--c1', d ? d.cores[0] : '#9aa8ff');
  r.setProperty('--c2', d ? d.cores[1] : '#ff7ac6');
}

/* ---------- início e deuses ---------- */
function montarListas() {
  const frases = ['Alerta: semideus não reclamado detectado', 'Faça o teste', ...DEUSES.map(d => `Chalé ${d.chale} · ${d.nome}`), 'Meio-Sangue Alerta Brasil'];
  const linha = frases.join('  ✦  ') + '  ✦  ';
  $('#letreiro').textContent = linha + linha;
  const faixa = $('#faixa');
  faixa.innerHTML = '';
  for (const d of DEUSES) {
    const a = document.createElement('a');
    a.href = '#deuses'; a.className = 'mini-card' + (simb(d) ? ' simb' : '');
    cores(a, d);
    a.innerHTML = `<img src="${d.arte}" alt="${d.nome}" loading="lazy" width="132" height="176"><span>${d.nome}</span>`;
    faixa.append(a);
  }
  const grade = $('#grade');
  for (const d of DEUSES) {
    const c = document.createElement('article');
    c.className = 'deus' + (simb(d) ? ' simb' : '');
    cores(c, d);
    c.innerHTML = `<div class="im"><img src="${d.arte}" alt="${d.nome}" loading="lazy"></div>
      <div class="tx"><b>${d.nome}</b><small>Chalé ${d.chale}${d.romano !== d.nome ? ' · ' + d.romano : ''}</small><p>${d.filhos}</p></div>`;
    grade.append(c);
  }
}

/* ---------- teste ---------- */
function telaTeste() {
  const comecou = estado.respostas.some(r => r !== undefined) || estado.iniciado;
  $('#inicioTeste').hidden = comecou || estado.fim;
  $('#quiz').hidden = !comecou || estado.fim;
  $('#resultado').hidden = !estado.fim;
  if (estado.fim) mostrarResultado();
  else if (comecou) desenharPergunta(false);
  else {
    $('#nome').value = estado.nome || '';
    marcarGenero();
  }
}

function marcarGenero() {
  document.querySelectorAll('#genero button').forEach(b => b.setAttribute('aria-checked', b.dataset.g === estado.genero));
}
$('#genero').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  estado.genero = b.dataset.g; marcarGenero(); salvar();
});
$('#comecar').addEventListener('click', () => {
  estado.nome = $('#nome').value.trim(); estado.iniciado = true; estado.atual = 0; salvar(); telaTeste();
});

function desenharPergunta(animar = true) {
  const i = estado.atual;
  const [texto, ops] = PERGUNTAS[i];
  $('#contador').textContent = String(i + 1).padStart(2, '0') + '/' + PERGUNTAS.length;
  $('#barra').style.width = (100 * i / PERGUNTAS.length) + '%';
  $('#textoPergunta').textContent = texto;
  const r = estado.respostas[i];
  const box = $('#opcoes'); box.innerHTML = '';
  ops.forEach(([t], k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'opcao' + (r === k ? ' marcada' : '');
    b.innerHTML = `<span>${'ABCD'[k]}</span>`; b.append(t);
    b.onclick = () => responder(k, b);
    box.append(b);
  });
  const outro = r && typeof r === 'object';
  $('#botaoOutro').classList.toggle('marcada', !!outro);
  $('#escrever').hidden = !outro;
  $('#textoOutro').value = outro ? r.outro : '';
  $('#voltar').style.visibility = i ? 'visible' : 'hidden';
  if (animar) { const c = $('#cartaoPergunta'); c.classList.remove('troca'); void c.offsetWidth; c.classList.add('troca'); }
}

function responder(valor, botao) {
  estado.respostas[estado.atual] = valor;
  salvar();
  if (botao) { botao.classList.add('marcada'); }
  setTimeout(avancar, botao ? 220 : 0);
}

function avancar() {
  if (estado.atual < PERGUNTAS.length - 1) { estado.atual++; salvar(); desenharPergunta(); window.scrollTo(0, 0); }
  else { estado.fim = true; salvar(); telaTeste(); }
}

$('#botaoOutro').addEventListener('click', () => { $('#escrever').hidden = false; $('#textoOutro').focus(); });
$('#confirmarOutro').addEventListener('click', () => {
  const t = $('#textoOutro').value.trim();
  if (!t) { $('#textoOutro').focus(); return; }
  responder({ outro: t });
});
addEventListener('keydown', e => {
  if ($('#quiz').hidden || $('#teste').hidden || e.target.matches('input,textarea')) return;
  const k = '1234'.indexOf(e.key) + 1 || 'abcd'.indexOf(e.key.toLowerCase()) + 1;
  if (k) { const b = $('#opcoes').children[k - 1]; if (b) b.click(); }
});
$('#voltar').addEventListener('click', () => { if (estado.atual > 0) { estado.atual--; salvar(); desenharPergunta(); } });
$('#pular').addEventListener('click', () => { estado.respostas[estado.atual] = null; salvar(); avancar(); });

/* ---------- resultado ---------- */
function mostrarResultado() {
  const { lista, usadas } = calcular(estado.respostas.map(r => r === undefined ? null : r));
  const box = $('#resultado');
  if (usadas < 8) {
    box.innerHTML = `<div class="cartao entrada"><h2>Faltaram respostas</h2><p class="sub">Você respondeu poucas perguntas para o cálculo ser confiável. Responda pelo menos 8.</p><button class="botao grande" id="refazer">Refazer o teste</button></div>`;
    $('#refazer').onclick = refazer; return;
  }
  const top = lista[0], d = top.deus;
  corFundo(d);
  const quem = TERMO[estado.genero] || 'Filhe';
  box.innerHTML = `
  <article class="res">
    <div class="res-arte${simb(d) ? ' simb' : ''}"><div class="res-topo"><span>Chalé ${d.chale}</span><span>MSAB</span></div><img src="${d.arte}" alt="${d.nome}"><span class="carimbo">${RECLAMADO[estado.genero] || 'Reclamade'}!</span></div>
    <div class="res-corpo">
      <small>${estado.nome ? esc(estado.nome) + ', ' : ''}${quem.toLowerCase()} de</small>
      <h2>${d.nome}</h2>
      <p class="tit">${d.titulo}${d.romano !== d.nome ? ' · forma romana: ' + d.romano : ''}</p>
      <div class="afin"><b>${top.pct}%</b><span>de afinidade em ${usadas} respostas</span></div>
      <p class="leit">${d.leitura}</p>
      <div class="irmaos"><b>Seus irmãos nos livros e na série</b>${d.filhos}</div>
      <div class="outros"><h3>Outras afinidades</h3>
        ${lista.slice(1, 4).map(x => `<div class="linha-af" style="--x1:${x.deus.cores[0]}"><span>${x.deus.nome}</span><div><i style="width:${x.pct}%;background:${x.deus.cores[0]}"></i></div><em>${x.pct}%</em></div>`).join('')}
      </div>
      <div class="res-botoes">
        <button class="botao" id="baixar">Baixar card</button>
        <button class="botao claro" id="compartilhar">Compartilhar</button>
        <button class="botao claro largo" id="refazer">Refazer o teste</button>
      </div>
      <p class="credito">${credito(d)}</p>
    </div>
  </article>`;
  cores(box.querySelector('.res'), d);
  $('#refazer').onclick = refazer;
  $('#baixar').onclick = () => gerarCard(d, top.pct).then(b => baixar(b, d));
  if (location.search.includes('vercard')) gerarCard(d, top.pct).then(b => { const i = new Image(); i.src = URL.createObjectURL(b); i.style.cssText = 'width:100%;margin-top:20px;border:2px solid #141414'; box.append(i); });
  $('#compartilhar').onclick = () => compartilhar(d, top.pct);
  $('#compartilhar').hidden = !navigator.share;
}

function credito(d) {
  if (d.id === 'zeus') return 'Arte: Read Riordan (Disney Hyperion).';
  if (!simb(d)) return 'Arte: Viktoria Ridzel (Viria), arte oficial do site de Rick Riordan.';
  return 'Símbolo: Meio-Sangue Alerta Brasil.';
}

function refazer() {
  estado = { nome: estado.nome, genero: estado.genero, atual: 0, respostas: Array(PERGUNTAS.length).fill(undefined), fim: false };
  salvar(); corFundo(null); telaTeste(); window.scrollTo(0, 0);
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- card para baixar ---------- */
function carregarImg(src) {
  return new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
}

async function gerarCard(d, pct) {
  await document.fonts.ready;
  const W = 1080, H = 1350, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const TINTA = '#141414', PAPEL = '#f4eee3', LARANJA = '#ff5b1f';
  g.fillStyle = PAPEL; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(20,20,20,.08)';
  for (let y = 7; y < H; y += 20) for (let x = 7; x < W; x += 20) g.fillRect(x, y, 2, 2);

  // faixa de alerta no topo
  g.fillStyle = TINTA; g.fillRect(0, 0, W, 96);
  g.fillStyle = '#ff2b2b'; g.beginPath(); g.arc(70, 48, 13, 0, 7); g.fill();
  g.fillStyle = '#fffdf8'; g.font = '900 34px Unbounded'; g.textBaseline = 'middle';
  g.fillText('MEIO-SANGUE', 100, 50);
  const lm = g.measureText('MEIO-SANGUE ').width;
  g.fillStyle = LARANJA; g.fillText('ALERTA BRASIL', 100 + lm, 50);
  g.textBaseline = 'alphabetic';

  // carta
  const x = 80, y = 150, w = 920, h = 1080;
  g.fillStyle = TINTA; caminho(g, x + 16, y + 16, w, h, 30); g.fill();
  g.fillStyle = '#fffdf8'; caminho(g, x, y, w, h, 30); g.fill();
  const ah = 640;
  g.save(); caminho(g, x, y, w, h, 30); g.clip();
  g.beginPath(); g.rect(x, y, w, ah); g.clip();
  g.fillStyle = d.cores[0]; g.fillRect(x, y, w, ah);
  const img = await carregarImg(d.arte);
  if (simb(d)) {
    g.drawImage(img, x + (w - 500) / 2, y + (ah - 500) / 2, 500, 500);
  } else {
    const esc = Math.max(w / img.width, ah / img.height);
    const iw = img.width * esc, ih = img.height * esc;
    g.drawImage(img, x + (w - iw) / 2, y, iw, ih);
  }
  g.restore();
  g.fillStyle = TINTA; g.fillRect(x, y + ah, w, 7);
  g.lineWidth = 8; g.strokeStyle = TINTA; caminho(g, x, y, w, h, 30); g.stroke();

  // etiqueta do chalé
  g.font = '900 28px Unbounded';
  const et = 'CHALÉ ' + d.chale, ew = g.measureText(et).width + 36;
  g.fillStyle = TINTA; g.fillRect(x + 28, y + 28, ew, 54);
  g.fillStyle = '#fffdf8'; g.fillText(et, x + 46, y + 66);

  // carimbo
  const carimbo = (RECLAMADO[estado.genero] || 'Reclamade').toUpperCase() + '!';
  g.save(); g.translate(x + w - 60, y + ah + 4); g.rotate(-0.1);
  g.font = '900 40px Unbounded';
  const cw = g.measureText(carimbo).width + 48;
  g.fillStyle = TINTA; g.fillRect(-cw + 8, -38, cw, 80);
  g.fillStyle = LARANJA; g.fillRect(-cw, -46, cw, 80);
  g.lineWidth = 6; g.strokeRect(-cw, -46, cw, 80);
  g.fillStyle = TINTA; g.fillText(carimbo, -cw + 24, 8);
  g.restore();

  const quem = (TERMO[estado.genero] || 'Filhe') + ' de';
  const tx = x + 50;
  g.fillStyle = '#5d574e'; g.font = '800 34px Manrope';
  g.fillText(((estado.nome ? estado.nome + ', ' : '') + quem.toLowerCase()).toUpperCase(), tx, y + ah + 100);
  g.fillStyle = TINTA; g.font = '900 120px Unbounded';
  ajustar(g, d.nome.toUpperCase(), tx - 6, y + ah + 225, w - 100, 120);
  g.fillStyle = '#5d574e'; g.font = '800 36px Manrope';
  g.fillText(d.titulo, tx, y + ah + 285);

  g.font = '900 64px Unbounded';
  const pw = g.measureText(pct + '%').width + 40;
  g.fillStyle = d.cores[0]; caminho(g, tx, y + ah + 320, pw, 90, 16); g.fill();
  g.lineWidth = 6; g.strokeStyle = TINTA; g.stroke();
  g.fillStyle = TINTA; g.fillText(pct + '%', tx + 20, y + ah + 389);
  g.font = '800 34px Manrope'; g.fillStyle = TINTA;
  g.fillText('de afinidade divina', tx + pw + 24, y + ah + 378);

  g.fillStyle = TINTA; g.font = '800 26px Manrope';
  g.fillText('Faça o teste: ' + location.host + location.pathname.replace(/index\.html$/, ''), 80, H - 50);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}

function ajustar(g, t, x, y, max, tam) {
  while (g.measureText(t).width > max && tam > 50) { tam -= 6; g.font = `900 ${tam}px Unbounded`; }
  g.fillText(t, x, y);
}

function caminho(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function baixar(blob, d) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `parente-divino-${d.id}.png`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function compartilhar(d, pct) {
  const texto = `Meu parente divino é ${d.nome} (${pct}% de afinidade). Faça o teste da Meio-Sangue Alerta Brasil:`;
  const url = location.href.split('#')[0];
  try {
    const blob = await gerarCard(d, pct);
    const arq = new File([blob], `parente-divino-${d.id}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [arq] })) await navigator.share({ files: [arq], text: texto + ' ' + url });
    else await navigator.share({ text: texto, url });
  } catch {}
}

montarListas();
mostrar();
