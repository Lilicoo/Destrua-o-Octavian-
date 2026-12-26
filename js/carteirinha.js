// Íris 1.40: a carteirinha de campista, uma imagem para mandar no WhatsApp (mesma do app Android).
// Usa só o que já aparece no perfil, nunca o nome de quem joga.

import { h, dialogo, avisoRapido, iniciais, descricaoProgenitor, carregando, limpar } from './ui.js?v=145';

const LARGURA = 1080; const ALTURA = 1350; const OURO = '#D9AA4F';
const SERIFA = 'Georgia, "Times New Roman", serif';
const SANS = '-apple-system, BlinkMacSystemFont, Roboto, "Segoe UI", Helvetica, Arial, sans-serif';

function carregarFoto(url) {
  if (!url) return Promise.resolve(null);
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function escrever(g, texto, x, y, tamanho, fonte, cor, max, peso = '400') {
  let t = String(texto);
  let s = tamanho;
  const usar = () => { g.font = `${peso} ${s}px ${fonte}`; };
  usar();
  while (g.measureText(t).width > max && s > 28) { s -= 2; usar(); }
  while (g.measureText(t).width > max && t.length > 4) t = `${t.slice(0, -2).trimEnd()}…`;
  g.fillStyle = cor; g.textAlign = 'center'; g.fillText(t, x, y);
}

/** Só a foto e as letras, sem enfeite desenhado. */
export async function desenharCarteirinha({ p, contagem, popularidade, deusTitulo }) {
  const tela = h('canvas', { width: LARGURA, height: ALTURA });
  const g = tela.getContext('2d');
  const meio = LARGURA / 2;
  g.fillStyle = '#111317'; g.fillRect(0, 0, LARGURA, ALTURA);
  escrever(g, 'Acampamento Meio-Sangue', meio, 118, 54, SERIFA, '#FFFFFF', 960, '700');

  // A foto, quadrada, como num retrato. Sem foto, as iniciais.
  const lado = 660; const topo = 176; const x0 = meio - lado / 2;
  const foto = await carregarFoto(p.foto_url);
  if (foto && foto.width && foto.height) {
    const menor = Math.min(foto.width, foto.height);
    g.drawImage(foto, (foto.width - menor) / 2, (foto.height - menor) / 2, menor, menor, x0, topo, lado, lado);
  } else {
    escrever(g, iniciais(p.nome), meio, topo + lado / 2 + 90, 260, SERIFA, '#9CA3AF', 600, '700');
  }

  escrever(g, p.nome, meio, 940, 78, SERIFA, '#FFFFFF', 960, '700');
  escrever(g, deusTitulo || descricaoProgenitor(p.progenitor, p.chale), meio, 1000, 38, SANS, '#9CA3AF', 940);
  const corLado = p.lado === 'Olimpo' ? OURO : p.lado === 'Héresis' ? '#E0707C' : '#9CA3AF';
  escrever(g, p.lado || 'Indeciso', meio, 1052, 36, SANS, corLado, 600, '700');

  const numeros = [];
  if (contagem) {
    numeros.push([contagem.seguidores, Number(contagem.seguidores) === 1 ? 'seguidor' : 'seguidores']);
    numeros.push([contagem.seguindo, 'seguindo']);
  }
  if (popularidade) {
    numeros.push([popularidade.fas, Number(popularidade.fas) === 1 ? 'fã' : 'fãs']);
    numeros.push([popularidade.cumpridas, Number(popularidade.cumpridas) === 1 ? 'missão' : 'missões']);
  }
  if (numeros.length) {
    const fatia = (LARGURA - 180) / numeros.length;
    numeros.forEach(([n, rotulo], i) => {
      const x = 90 + fatia * i + fatia / 2;
      escrever(g, Number(n) >= 10000 ? `${Math.floor(Number(n) / 1000)} mil` : String(n), x, 1152, 56, SANS, '#FFFFFF', fatia - 16, '700');
      escrever(g, rotulo, x, 1194, 30, SANS, '#9CA3AF', fatia - 16);
    });
  }
  if (popularidade && popularidade.titulo) escrever(g, `Nível ${popularidade.nivel}: ${popularidade.titulo}`, meio, 1256, 32, SANS, '#9CA3AF', 920);
  escrever(g, 'Feita no Íris', meio, 1314, 26, SANS, 'rgba(255,255,255,.5)', 600);
  return tela;
}

const paraPng = (tela) => new Promise((ok) => tela.toBlob(ok, 'image/png'));

export function abrirCarteirinha(dadosDe) {
  const area = h('div', { class: 'carteirinha-area' }, carregando());
  let arquivo = null;
  let endereco = null;
  const compartilhar = h('button', { type: 'button', class: 'botao', texto: 'Compartilhar', disabled: true });
  dialogo({
    titulo: 'Carteirinha de campista',
    conteudo: h('div', {}, area, h('div', { class: 'botoes', style: { marginTop: '12px' } }, compartilhar)),
    acoes: [{ texto: 'Fechar' }],
    aoFechar: () => { if (endereco) URL.revokeObjectURL(endereco); },
  });
  const baixar = () => {
    const a = h('a', { href: endereco, download: 'carteirinha.png' });
    document.body.append(a); a.click(); a.remove();
  };
  compartilhar.addEventListener('click', async () => {
    try {
      if (arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] })) await navigator.share({ files: [arquivo] });
      else baixar();
    } catch (e) {
      if (e && e.name !== 'AbortError') avisoRapido('Não deu para compartilhar. Segure a imagem para salvar.');
    }
  });
  (async () => {
    try {
      const tela = await desenharCarteirinha(await dadosDe());
      const png = await paraPng(tela);
      arquivo = new File([png], 'carteirinha.png', { type: 'image/png' });
      endereco = URL.createObjectURL(png);
      limpar(area, h('img', { src: endereco, alt: 'Sua carteirinha de campista', class: 'carteirinha' }));
      compartilhar.disabled = false;
    } catch (_) {
      limpar(area, h('p', { class: 'suave', texto: 'Não deu para montar a carteirinha. Tente de novo.' }));
    }
  })();
}
