// Cálculo do resultado do teste.
// Cada opção dá pontos (1 a 3) a alguns deuses. Para não favorecer quem aparece em
// mais perguntas, a pontuação de cada deus é dividida pelo máximo que ele poderia
// ter feito nas perguntas respondidas. Um pequeno amortecedor (K) evita que um deus
// que apareceu pouco chegue a 100% por acaso.
import { DEUSES, PERGUNTAS, PALAVRAS } from './dados.js?v=7';

export const K = 10;

export function pesos(str) {
  const o = {};
  for (const p of str.split(' ')) { const [id, w] = p.split(':'); o[id] = +w; }
  return o;
}

const OPCOES = PERGUNTAS.map(([, ops]) => ops.map(([, w]) => pesos(w)));
const MAXIMOS = OPCOES.map(ops => {
  const m = {};
  for (const o of ops) for (const id in o) m[id] = Math.max(m[id] || 0, o[id]);
  return m;
});

export function normalizar(t) {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Lê o texto livre e devolve pesos (no máximo 2 deuses, 2 pontos cada)
export function lerTexto(texto) {
  const t = ' ' + normalizar(texto).replace(/[^a-z\s]/g, ' ') + ' ';
  const achados = [];
  for (const id in PALAVRAS) {
    let n = 0;
    for (const raiz of PALAVRAS[id]) if (t.includes(' ' + raiz)) n++;
    if (n) achados.push([id, n]);
  }
  achados.sort((a, b) => b[1] - a[1]);
  const o = {};
  for (const [id] of achados.slice(0, 2)) o[id] = 2;
  return o;
}

// respostas: array do tamanho das perguntas; cada item é um índice (0..3),
// { outro: 'texto' } ou null (pulada)
export function calcular(respostas) {
  const bruto = {}, max = {};
  for (const d of DEUSES) { bruto[d.id] = 0; max[d.id] = 0; }
  let usadas = 0;
  respostas.forEach((r, i) => {
    if (r == null) return;
    const ganho = typeof r === 'number' ? OPCOES[i][r] : lerTexto(r.outro || '');
    if (!Object.keys(ganho).length) return; // texto sem pista: a pergunta não conta
    usadas++;
    for (const id in ganho) bruto[id] += ganho[id];
    const m = MAXIMOS[i];
    for (const d of DEUSES) max[d.id] += Math.max(m[d.id] || 0, ganho[d.id] || 0);
  });
  const lista = DEUSES.map(d => {
    const nota = (bruto[d.id]) / (max[d.id] + K);
    return { deus: d, bruto: bruto[d.id], max: max[d.id], nota };
  });
  lista.sort((a, b) => b.nota - a.nota || b.bruto / (b.max || 1) - a.bruto / (a.max || 1) || b.bruto - a.bruto);
  // Afinidade em %: o líder mostra a parte dos pontos possíveis que fez; os outros
  // usam a mesma escala da nota, para a ordem dos números seguir a ordem do ranking
  const topo = lista[0].nota || 1;
  const escala = 100 * (lista[0].max + K) / Math.max(1, lista[0].max);
  for (const x of lista) x.pct = Math.round(Math.min(99, x.nota * escala));
  return { lista, usadas, topo };
}
