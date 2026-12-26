// Íris 1.40: o topo do Feed, igual ao app: uma pintura de museu em domínio público, o crédito do
// pintor e a saudação embaixo, sem nada desenhado por cima. Sem pintura, o topo fica sem nada.

import { h } from './ui.js?v=145';
import { agoraBrasilia } from './imersao.js?v=145';

/** { arquivo: 'img/pintura-feed.webp', credito: '...' } quando a imagem estiver em img/. */
const PINTURA = null;

const COMPROMISSOS = [
  [420, 'Café no pavilhão às 7h'], [720, 'Almoço no pavilhão ao meio-dia'], [1110, 'Fim dos treinos às 18h30'],
  [1200, 'Fogueira às 20h'], [1320, 'Toque de recolher às 22h'],
];
const saudacao = (hora) => (hora >= 5 && hora <= 11 ? 'Bom dia' : hora >= 12 && hora <= 17 ? 'Boa tarde' : 'Boa noite');
const proximo = (m) => (COMPROMISSOS.find(([quando]) => quando > m) || [0, 'Todos nos chalés até o amanhecer'])[1];
const porAqui = (total) => (total <= 0 ? '' : total === 1 ? '1 campista por aí' : `${total} campistas por aí`);

/** O quadro do topo, ou null enquanto não houver pintura. [dados] devolve { nome, lugares }. */
export function topoDoFeed(dados) {
  if (!PINTURA) return null;
  const titulo = h('div', { class: 'topo-saudacao' });
  const frase = h('div', { class: 'topo-frase' });
  const el = h('div', { class: 'topo-pintura' },
    h('img', { src: PINTURA.arquivo, alt: PINTURA.credito }),
    h('div', { class: 'topo-credito', texto: PINTURA.credito }),
    titulo, frase);
  el.atualizar = () => {
    const { nome, lugares } = dados();
    const br = agoraBrasilia();
    const total = (lugares || []).reduce((s, x) => s + (x.presentes || 0), 0);
    titulo.textContent = `${saudacao(br.hora)}, ${String(nome || '').trim().split(/\s+/)[0].slice(0, 18)}`;
    frase.textContent = [proximo(br.hora * 60 + br.minuto), porAqui(total)].filter(Boolean).join('. ');
  };
  el.atualizar();
  return el;
}
