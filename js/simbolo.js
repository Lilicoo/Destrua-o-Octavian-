// Íris 1.18 (web): símbolo divino na câmera da frente.
// O rosto é achado no próprio aparelho (MediaPipe, copiado em vendor/) e o símbolo
// do pai ou mãe divino(a) do personagem brilha sobre a cabeça. Nenhuma imagem é
// guardada nem enviada: a câmera só serve para saber onde desenhar o símbolo.

import { DEUSES, INDEFINIDO } from './api.js?v=145';
import { h, limpar, botaoIcone, carregando } from './ui.js?v=145';
import { tocar } from './imersao.js?v=145';

// ---------------------------------------------------------------- Símbolos

/** chave -> [nome do símbolo, cor da aura]. Mesmo desenho do app Android 1.18. */
export const SIMBOLOS = {
  zeus: ['raio', '#7E9CFF'],
  hera: ['pena de pavão', '#C9A24A'],
  poseidon: ['tridente', '#1FC8A8'],
  demeter: ['espiga de trigo', '#D6A556'],
  ares: ['lança', '#E0401A'],
  atena: ['coruja', '#B8B8A0'],
  apolo: ['sol', '#FFB347'],
  artemis: ['lua crescente e flecha', '#9FB2E8'],
  hefesto: ['bigorna e martelo', '#FF6A10'],
  afrodite: ['concha e pérola', '#FF6F9E'],
  hermes: ['caduceu', '#FFCF5A'],
  dionisio: ['cacho de uva', '#B3264F'],
  hades: ['bidente', '#2FD0A8'],
  iris: ['arco-íris', '#8AB4E8'],
  hipnos: ['papoula', '#8A7CB8'],
  nemesis: ['balança', '#C03030'],
  nice: ['coroa de louros', '#FFC24A'],
  hebe: ['taça', '#86C48A'],
  tique: ['cornucópia', '#E8A530'],
  hecate: ['tochas cruzadas', '#7A4AC8'],
  hestia: ['chama da lareira', '#FF8A30'],
  persefone: ['romã', '#D04A7A'],
  eolo: ['ventos', '#7AD0E8'],
  nix: ['estrelas da noite', '#5A4AD0'],
  morfeu: ['olho adormecido', '#8A7CD8'],
  eros: ['flecha do amor', '#FF5A80'],
  pa: ['flauta de Pã', '#7AB850'],
  tanatos: ['ampulheta alada', '#6A6A90'],
  despina: ['floco de neve', '#9AD8FF'],
  eris: ['maçã dourada', '#E0B030'],
  zagreu: ['chifres em chamas', '#E03A2A'],
  asclepio: ['bastão de Asclépio', '#40C890'],
  zefiro: ['pena ao vento', '#8AE0C8'],
  eter: ['estrela radiante', '#C8E8FF'],
  selene: ['lua cheia', '#C8D4F0'],
  asteria: ['estrela cadente', '#A98CFF'],
  nezha: ['roda de fogo', '#FF5020'],
  thor: ['Mjölnir', '#5AA0FF'],
  vidar: ['bota de Vidar', '#6A9A6A'],
  bellona: ['espada e escudo', '#C83A3A'],
  chien: ['trigrama do céu', '#E8C060'],
};

/** "Ártemis" -> "artemis", "Ch'ien" -> "chien", "Pã" -> "pa". */
export function chaveDeus(deus) {
  return String(deus || '').trim().toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
}

/** Símbolo do deus pelo nome, ou null (Indefinido ou deus sem arte). */
export function simboloDe(deus) {
  if (!deus || !String(deus).trim() || deus === INDEFINIDO) return null;
  const chave = chaveDeus(deus);
  const s = SIMBOLOS[chave];
  if (!s) return null;
  const bonito = (DEUSES.find((d) => chaveDeus(d.nome) === chave) || {}).nome || String(deus).trim();
  return { chave, deus: bonito, nome: s[0], aura: s[1], arte: `img/simbolos/${chave}.webp` };
}

/** A divindade jogável usa o próprio símbolo; senão, o do pai ou mãe divino(a). */
export function simboloDoPersonagem(p, divindade = null) {
  return simboloDe(divindade) || simboloDe(p && p.progenitor);
}

// ---------------------------------------------------------------- Posição

/**
 * Centro do símbolo acima da cabeça, seguindo a inclinação do rosto.
 * r: { esquerda, topo, direita, base, olhoA, olhoB } em pixels da tela.
 * O quadro do MediaPipe vai mais ou menos da sobrancelha ao queixo,
 * então o alto da cabeça fica um pouco mais longe que no Android.
 */
export function sobreACabeca(r) {
  const largura = r.direita - r.esquerda;
  const altura = r.base - r.topo;
  const cx = (r.esquerda + r.direita) / 2;
  const cy = (r.topo + r.base) / 2;
  let ang = 0;
  const a = r.olhoA;
  const b = r.olhoB;
  if (a && b && Math.hypot(b.x - a.x, b.y - a.y) > largura * 0.1) {
    const [e, d] = a.x <= b.x ? [a, b] : [b, a];
    ang = Math.atan2(d.y - e.y, d.x - e.x);
    if (Math.abs(ang * 180 / Math.PI) > 60) ang = 0; // leitura errada dos olhos
  }
  const tam = largura * 0.95;
  const dist = altura * 0.5 + altura * 0.5 + tam * 0.5;
  return {
    x: cx + Math.sin(ang) * dist,
    y: cy - Math.cos(ang) * dist,
    tamanho: tam,
    angulo: ang * 180 / Math.PI,
  };
}

/** Suaviza a posição para o símbolo não tremer; pulo grande vai direto. */
export function criarSuavizador(forca = 0.35) {
  let atual = null;
  return {
    get atual() { return atual; },
    passo(nova) {
      const velha = atual;
      if (!nova) return velha;
      if (!velha || Math.hypot(nova.x - velha.x, nova.y - velha.y) > velha.tamanho * 1.5) {
        atual = nova;
        return nova;
      }
      let dAng = nova.angulo - velha.angulo;
      while (dAng > 180) dAng -= 360;
      while (dAng < -180) dAng += 360;
      atual = {
        x: velha.x + (nova.x - velha.x) * forca,
        y: velha.y + (nova.y - velha.y) * forca,
        tamanho: velha.tamanho + (nova.tamanho - velha.tamanho) * forca,
        angulo: velha.angulo + dAng * forca,
      };
      return atual;
    },
    esquecer() { atual = null; },
  };
}

/**
 * Converte uma detecção do MediaPipe (coordenadas de 0 a 1 do vídeo) para pixels
 * da tela, com o vídeo cobrindo a tela (object-fit: cover) e espelhado como um espelho.
 */
export function rostoNaTela(det, vw, vh, cw, ch, espelhar = true) {
  const bb = det && det.boundingBox;
  if (!bb || !vw || !vh) return null;
  const escala = Math.max(cw / vw, ch / vh);
  const dx = (cw - vw * escala) / 2;
  const dy = (ch - vh * escala) / 2;
  const px = (nx) => {
    const x = nx * vw * escala + dx;
    return espelhar ? cw - x : x;
  };
  const py = (ny) => ny * vh * escala + dy;
  const x1 = px(bb.xCenter - bb.width / 2);
  const x2 = px(bb.xCenter + bb.width / 2);
  const ponto = (l) => (l ? { x: px(l.x), y: py(l.y) } : null);
  const marcas = det.landmarks || [];
  return {
    esquerda: Math.min(x1, x2),
    direita: Math.max(x1, x2),
    topo: py(bb.yCenter - bb.height / 2),
    base: py(bb.yCenter + bb.height / 2),
    olhoA: ponto(marcas[0]),
    olhoB: ponto(marcas[1]),
  };
}

/** O maior rosto da imagem (quem está mais perto da câmera). */
export function principal(rostos) {
  let melhor = null;
  let area = -1;
  for (const r of rostos) {
    const a = (r.direita - r.esquerda) * (r.base - r.topo);
    if (a > area) { area = a; melhor = r; }
  }
  return melhor;
}

// ---------------------------------------------------------------- Detector

// Dois reconhecedores de rosto do Google (MediaPipe), copiados em vendor/ para não
// depender de outro site. Tenta o mais novo (com placa de vídeo, depois sem) e,
// se o aparelho não aguentar, o mais antigo. Os dois rodam só no aparelho.
const NOVO = 'vendor/mediapipe-tasks-vision/';
const ANTIGO = 'vendor/mediapipe-face-detection/';
let detector = null; // um só para o site todo: baixar o modelo uma vez basta
let preparando = null;

function carregarScript(src) {
  return new Promise((ok, falhou) => {
    if (window.FaceDetection) { ok(); return; }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => falhou(new Error('script'));
    document.head.append(s);
  });
}

function comPrazo(promessa, ms) {
  return Promise.race([promessa, new Promise((_, falhou) => setTimeout(() => falhou(new Error('prazo')), ms))]);
}

/** Converte a resposta do reconhecedor novo para o formato do antigo (de 0 a 1). */
export function deteccaoNova(d, vw, vh) {
  const b = d && d.boundingBox;
  if (!b || !vw || !vh) return null;
  return {
    boundingBox: {
      xCenter: (b.originX + b.width / 2) / vw,
      yCenter: (b.originY + b.height / 2) / vh,
      width: b.width / vw,
      height: b.height / vh,
    },
    landmarks: (d.keypoints || []).map((k) => ({ x: k.x, y: k.y })),
  };
}

async function detectorNovo(delegate) {
  const base = new URL(NOVO, document.baseURI).href;
  const { FilesetResolver, FaceDetector } = await import('../vendor/mediapipe-tasks-vision/vision_bundle.mjs');
  const arquivos = await FilesetResolver.forVisionTasks(`${base}wasm`);
  const fd = await FaceDetector.createFromOptions(arquivos, {
    baseOptions: { modelAssetPath: `${base}blaze_face_short_range.tflite`, delegate },
    runningMode: 'VIDEO',
    minDetectionConfidence: 0.5,
  });
  let ultimo = 0;
  return {
    nome: `novo-${delegate}`,
    async detectar(video) {
      let t = performance.now();
      if (t <= ultimo) t = ultimo + 1;
      ultimo = t;
      const r = fd.detectForVideo(video, t);
      return (r.detections || []).map((d) => deteccaoNova(d, video.videoWidth, video.videoHeight)).filter(Boolean);
    },
  };
}

async function detectorAntigo() {
  const base = new URL(ANTIGO, document.baseURI).href;
  // O reconhecedor antigo abre janelas de alerta quando falha; o Íris não usa alerta, então fica em silêncio.
  window.alert = (m) => { try { console.warn('[reconhecedor de rosto]', m); } catch (_) { /* nada */ } };
  await carregarScript(`${base}face_detection.js`);
  if (!window.FaceDetection) throw new Error('sem detector');
  const fd = new window.FaceDetection({ locateFile: (arquivo) => base + arquivo });
  fd.setOptions({ model: 'short', minDetectionConfidence: 0.5, selfieMode: false });
  let ultimo = [];
  fd.onResults((r) => { ultimo = r.detections || []; });
  await comPrazo(fd.initialize(), 60_000);
  return {
    nome: 'antigo',
    async detectar(video) {
      ultimo = [];
      await fd.send({ image: video });
      return ultimo;
    },
  };
}

/** Testa o reconhecedor num quadro de verdade antes de usar. */
async function testar(d, video) {
  await comPrazo(d.detectar(video), 15_000);
  return d;
}

async function prepararDetector(video) {
  if (detector) return detector;
  if (preparando) return preparando;
  preparando = (async () => {
    const tentativas = [() => detectorNovo('GPU'), () => detectorNovo('CPU'), () => detectorAntigo()];
    let erro = null;
    for (const criar of tentativas) {
      try {
        const d = await comPrazo(criar(), 60_000);
        detector = await testar(d, video);
        return detector;
      } catch (e) { erro = e; }
    }
    throw erro || new Error('sem detector');
  })();
  try { return await preparando; } finally { preparando = null; }
}

// ---------------------------------------------------------------- Tela

const PRIVACIDADE = 'A imagem da câmera fica só no seu celular. O Íris não tira foto, não grava e não envia nada.';

const INCOMPATIVEL = {
  sem_camera: ['Este navegador não deixa usar a câmera',
    'Abra o Íris direto no Safari (ou no Chrome) para ver o símbolo. Navegadores dentro de outros apps, como o do Instagram, às vezes bloqueiam a câmera.'],
  sem_frontal: ['Não achamos a câmera da frente', 'O símbolo precisa da câmera da frente para achar o seu rosto.'],
  camera_nao_abriu: ['A câmera não abriu', 'Pode ser que outro app esteja usando a câmera agora. Feche os outros apps e tente de novo.'],
  rosto_nao_funciona: ['Este aparelho não conseguiu achar rostos',
    'O reconhecimento de rosto não funcionou neste navegador. Atualizar o iPhone (ou o navegador) costuma resolver. Você ainda pode ver o símbolo parado no alto da tela.'],
};

const COMO_PERMITIR = 'No iPhone: toque em "aA" na barra de endereço, depois em Ajustes do Site, e deixe a Câmera em Permitir. '
  + 'Também dá em Ajustes > Apps > Safari > Câmera. Depois toque em Tentar de novo.';

/**
 * Tela do símbolo. ctx vem do app (ctx.aoSair, ctx.viva, ctx.voltar).
 * opcoes: { personagem, divindade }.
 */
export function telaSimbolo(app, ctx, { personagem, divindade }) {
  const simbolo = simboloDoPersonagem(personagem, divindade);
  const topo = h('header', { class: 'barra-topo simbolo-topo' },
    botaoIcone('voltar', 'Voltar', () => ctx.voltar('feed')),
    h('div', { class: 'titulo', texto: 'Símbolo divino' }),
    h('div', { class: 'lado-vazio' }));
  const miolo = h('div', { class: 'simbolo-miolo' });
  limpar(app, h('div', { class: 'tela tela-simbolo' }, topo, miolo));

  if (!simbolo) {
    const quem = (personagem && personagem.nome) || 'Este personagem';
    limpar(miolo, explicacao('✨', `${quem} ainda não tem um símbolo`,
      'O símbolo aparece quando o personagem tem um pai ou mãe divino(a) definido. Quando o mestre definir, é só voltar aqui.'));
    return;
  }

  let parar = () => {};
  ctx.aoSair(() => parar());

  const incompativel = (tipo, extra = null) => {
    parar();
    const [titulo, texto] = INCOMPATIVEL[tipo];
    limpar(miolo, explicacao('📷', titulo, texto,
      h('div', { class: 'suave pequeno', texto: 'O resto do Íris continua funcionando normalmente.' }),
      extra));
  };

  const temCamera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  if (!temCamera || !window.isSecureContext) { incompativel('sem_camera'); return; }

  const pedir = () => limpar(miolo, explicacao(imagemSimbolo(simbolo), `Símbolo de ${simbolo.deus}`,
    'O Íris vai abrir a câmera da frente para pôr o símbolo brilhando sobre a sua cabeça.',
    h('div', { class: 'suave pequeno', texto: PRIVACIDADE }),
    h('button', { type: 'button', class: 'botao', texto: '✨ Abrir a câmera', onclick: () => abrir(false) })));

  const negado = () => limpar(miolo, explicacao('🔒', 'A câmera está bloqueada para o Íris',
    COMO_PERMITIR,
    h('div', { class: 'suave pequeno', texto: PRIVACIDADE }),
    h('button', { type: 'button', class: 'botao', texto: 'Tentar de novo', onclick: () => abrir(false) })));

  async function abrir(semRosto) {
    parar();
    limpar(miolo, carregando());
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (e) {
      if (!ctx.viva) return;
      const n = e && e.name;
      if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') negado();
      else if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') incompativel('sem_frontal');
      else incompativel('camera_nao_abriu', botaoTentar());
      return;
    }
    if (!ctx.viva) { stream.getTracks().forEach((t) => t.stop()); return; }
    parar = cena(miolo, ctx, simbolo, personagem, stream, semRosto, (tipo) => {
      incompativel(tipo, tipo === 'rosto_nao_funciona'
        ? h('div', { class: 'botoes' },
          h('button', { type: 'button', class: 'botao', texto: '✨ Ver o símbolo sem achar o rosto', onclick: () => abrir(true) }))
        : botaoTentar());
    }, () => limpar(miolo, explicacao('✨', 'A câmera foi pausada',
      'Ela desliga quando você sai desta tela, para nada ficar ligado sem você ver.',
      h('button', { type: 'button', class: 'botao', texto: '✨ Abrir a câmera de novo', onclick: () => abrir(semRosto) }))));
  }

  const botaoTentar = () => h('div', { class: 'botoes' },
    h('button', { type: 'button', class: 'botao contorno', texto: 'Tentar de novo', onclick: () => abrir(false) }));

  // Se a câmera já foi liberada antes, abre direto; senão explica primeiro.
  const consulta = navigator.permissions && navigator.permissions.query
    ? navigator.permissions.query({ name: 'camera' }).then((s) => s.state).catch(() => 'prompt')
    : Promise.resolve('prompt');
  consulta.then((estadoCam) => {
    if (!ctx.viva) return;
    if (estadoCam === 'granted') abrir(false); else pedir();
  });
}

function explicacao(icone, titulo, texto, ...extras) {
  return h('div', { class: 'simbolo-explica' },
    typeof icone === 'string' ? h('div', { class: 'simbolo-icone', texto: icone }) : icone,
    h('h2', { texto: titulo }),
    h('p', { class: 'suave', texto }),
    ...extras);
}

function imagemSimbolo(s) {
  return h('img', { class: 'simbolo-previa', src: s.arte, alt: `Símbolo de ${s.deus}`, decoding: 'async' });
}

/** Câmera + símbolo. Devolve a função que desliga tudo. */
function cena(miolo, ctx, simbolo, personagem, stream, semRosto, aoFalhar, aoPausar) {
  const video = h('video', { class: 'simbolo-video', autoplay: true, muted: true, playsinline: true });
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.muted = true;
  video.srcObject = stream;
  const tela = h('canvas', { class: 'simbolo-canvas' });
  const dica = h('div', { class: 'simbolo-dica', texto: semRosto ? 'Fique no centro da tela, com a cabeça logo abaixo do símbolo.' : 'Preparando a magia…' });
  const legenda = h('div', { class: 'simbolo-legenda' },
    h('div', { class: 'simbolo-nome', texto: (personagem && personagem.nome) || '' }),
    h('div', { class: 'simbolo-de', texto: `Símbolo de ${simbolo.deus} · ${simbolo.nome}` }),
    h('div', { class: 'simbolo-privado', texto: 'A câmera fica só no seu celular. Nada é gravado nem enviado.' }));
  const palco = h('div', { class: 'simbolo-palco' }, video, tela, dica, legenda);
  limpar(miolo, palco);

  const arte = new Image();
  arte.decoding = 'async';
  arte.src = simbolo.arte;

  let vivo = true;
  let quadro = 0;
  let travaTela = null;
  const suave = criarSuavizador(0.35);
  let semVer = 0; // resultados seguidos sem rosto
  let falhas = 0; // erros seguidos do detector
  let entrouEm = 0; // quando o símbolo apareceu pela primeira vez
  let visivel = 0; // 0..1, some e volta devagar
  let prontoEm = 0; // quando o primeiro quadro foi mandado ao detector
  let recebeu = false; // algum resultado já voltou do detector
  const fagulhas = [];
  let ultimo = performance.now();

  try {
    if (navigator.wakeLock && navigator.wakeLock.request) {
      navigator.wakeLock.request('screen').then((t) => { if (vivo) travaTela = t; else t.release().catch(() => {}); }).catch(() => {});
    }
  } catch (_) { /* sem trava */ }

  const g = tela.getContext('2d');
  const medir = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(tela.clientWidth * dpr));
    const hh = Math.max(1, Math.round(tela.clientHeight * dpr));
    if (tela.width !== w || tela.height !== hh) { tela.width = w; tela.height = hh; }
    return dpr;
  };

  const primeiraVez = () => {
    if (entrouEm) return;
    entrouEm = performance.now();
    tocar(simbolo.chave === 'zeus' || simbolo.chave === 'thor' ? 'trovao' : 'iris');
  };

  // Sem achar o rosto: símbolo parado no alto, no meio da tela.
  const poseFixa = () => {
    const w = tela.width; const hh = tela.height;
    const tam = Math.min(w, hh) * 0.42;
    return { x: w / 2, y: hh * 0.2 + tam * 0.25, tamanho: tam, angulo: 0 };
  };

  const aoResultado = (deteccoes) => {
    if (!vivo) return;
    falhas = 0;
    recebeu = true;
    const dpr = medir();
    const rostos = deteccoes
      .map((d) => rostoNaTela(d, video.videoWidth, video.videoHeight, tela.width / dpr, tela.height / dpr, true))
      .filter(Boolean);
    const rosto = principal(rostos);
    if (rosto) {
      semVer = 0;
      const p = sobreACabeca(rosto);
      suave.passo({ x: p.x * dpr, y: p.y * dpr, tamanho: p.tamanho * dpr, angulo: p.angulo });
      primeiraVez();
      dica.hidden = true;
    } else {
      semVer += 1;
      if (semVer > 12) { dica.hidden = false; dica.textContent = 'Mostre o rosto para a câmera.'; }
      if (semVer > 45) suave.esquecer();
    }
  };

  let enviando = false;
  async function detectar() {
    if (!vivo || semRosto || !detector || enviando) return;
    if (video.readyState < 2 || !video.videoWidth) return;
    enviando = true;
    if (!prontoEm) prontoEm = performance.now();
    try {
      aoResultado(await detector.detectar(video));
    } catch (_) {
      falhas += 1;
      if (falhas > 30 && vivo) { desligar(); aoFalhar('rosto_nao_funciona'); }
    } finally {
      enviando = false;
    }
  }

  function desenhar(agora) {
    if (!vivo) return;
    quadro = requestAnimationFrame(desenhar);
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    medir();
    const w = tela.width; const hh = tela.height;
    g.clearRect(0, 0, w, hh);
    detectar();
    if (prontoEm && !recebeu && agora - prontoEm > 15000) { desligar(); aoFalhar('rosto_nao_funciona'); return; }

    const pose = semRosto ? poseFixa() : suave.atual;
    const alvo = pose && (semRosto || semVer <= 12) ? 1 : 0;
    visivel += (alvo - visivel) * Math.min(1, dt * 6);
    if (!pose || visivel < 0.01) { atualizarFagulhas(dt, null); desenharFagulhas(); return; }

    const t = (agora - entrouEm) / 1000;
    const entrada = Math.min(1, (agora - entrouEm) / 1400);
    const facil = 1 - Math.pow(1 - entrada, 3);
    const respira = 1 + 0.04 * Math.sin((agora / 2400) * Math.PI * 2);
    const escala = (1.6 - 0.6 * facil) * respira;
    const desce = (1 - facil) * -pose.tamanho * 1.2;
    const tam = pose.tamanho * escala;
    const x = pose.x;
    const y = pose.y + desce;
    const alfa = visivel * Math.min(1, entrada * 2.5);

    g.save();
    g.globalCompositeOperation = 'lighter';
    // Coluna de luz descendo do céu até o símbolo.
    const col = g.createLinearGradient(0, 0, 0, y);
    col.addColorStop(0, comAlfa(simbolo.aura, 0));
    col.addColorStop(1, comAlfa(simbolo.aura, 0.28 * alfa));
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - tam * 0.12, 0); g.lineTo(x + tam * 0.12, 0);
    g.lineTo(x + tam * 0.38, y); g.lineTo(x - tam * 0.38, y);
    g.closePath(); g.fill();
    // Halo redondo.
    const halo = g.createRadialGradient(x, y, 0, x, y, tam * 0.95);
    halo.addColorStop(0, comAlfa(simbolo.aura, 0.55 * alfa));
    halo.addColorStop(0.45, comAlfa(simbolo.aura, 0.22 * alfa));
    halo.addColorStop(1, comAlfa(simbolo.aura, 0));
    g.fillStyle = halo;
    g.fillRect(x - tam, y - tam, tam * 2, tam * 2);
    g.restore();

    if (arte.complete && arte.naturalWidth) {
      g.save();
      g.translate(x, y);
      g.rotate(pose.angulo * Math.PI / 180);
      g.globalAlpha = alfa;
      g.drawImage(arte, -tam / 2, -tam / 2, tam, tam);
      // Segunda passada somando luz: brilho que pulsa.
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alfa * (0.25 + 0.2 * Math.sin(t * 2.6));
      g.drawImage(arte, -tam / 2, -tam / 2, tam, tam);
      g.restore();
    }

    // Clarão branco da chegada.
    if (entrada < 1) {
      const fl = Math.max(0, 1 - entrada * 2.2) * visivel;
      if (fl > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const c = g.createRadialGradient(x, y, 0, x, y, Math.max(w, hh));
        c.addColorStop(0, `rgba(255,255,255,${0.85 * fl})`);
        c.addColorStop(0.4, `rgba(255,255,255,${0.25 * fl})`);
        c.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = c;
        g.fillRect(0, 0, w, hh);
        g.restore();
      }
    }

    atualizarFagulhas(dt, { x, y, tam, alfa });
    desenharFagulhas();
  }

  function atualizarFagulhas(dt, fonte) {
    if (fonte && fonte.alfa > 0.3 && fagulhas.length < 60 && Math.random() < dt * 40) {
      const ang = Math.random() * Math.PI * 2;
      const raio = fonte.tam * (0.2 + Math.random() * 0.3);
      fagulhas.push({
        x: fonte.x + Math.cos(ang) * raio,
        y: fonte.y + Math.sin(ang) * raio * 0.6,
        vx: (Math.random() - 0.5) * fonte.tam * 0.2,
        vy: -fonte.tam * (0.25 + Math.random() * 0.45),
        vida: 0,
        dura: 0.9 + Math.random() * 1.1,
        r: fonte.tam * (0.012 + Math.random() * 0.02),
      });
    }
    for (let i = fagulhas.length - 1; i >= 0; i -= 1) {
      const f = fagulhas[i];
      f.vida += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.vida >= f.dura) fagulhas.splice(i, 1);
    }
  }

  function desenharFagulhas() {
    if (!fagulhas.length) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const f of fagulhas) {
      const a = Math.sin((f.vida / f.dura) * Math.PI) * visivel;
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3);
      gr.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
      gr.addColorStop(0.35, comAlfa(simbolo.aura, 0.7 * a));
      gr.addColorStop(1, comAlfa(simbolo.aura, 0));
      g.fillStyle = gr;
      g.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6);
    }
    g.restore();
  }

  function desligar() {
    if (!vivo) return;
    vivo = false;
    cancelAnimationFrame(quadro);
    stream.getTracks().forEach((tr) => { try { tr.stop(); } catch (_) { /* nada */ } });
    video.srcObject = null;
    if (travaTela) travaTela.release().catch(() => {});
  }

  // Ao sair do app (trocar de aba, bloquear a tela) a câmera desliga; ao voltar, um toque liga de novo.
  const aoEsconder = () => {
    if (document.hidden && vivo) { desligar(); aoPausar(); }
  };
  document.addEventListener('visibilitychange', aoEsconder);

  video.play().catch(() => {});
  quadro = requestAnimationFrame(desenhar);

  if (semRosto) {
    primeiraVez();
  } else {
    const comecou = performance.now();
    const comImagem = () => new Promise((ok) => {
      if (video.readyState >= 2 && video.videoWidth) { ok(); return; }
      video.addEventListener('loadeddata', () => ok(), { once: true });
    });
    comImagem().then(() => prepararDetector(video)).then(() => {
      if (!vivo) return;
      dica.textContent = 'Procurando seu rosto…';
      dica.hidden = false;
    }).catch(() => {
      if (!vivo) return;
      desligar();
      aoFalhar('rosto_nao_funciona');
    });
    // Se o modelo demorar muito para baixar, avisa que ainda está carregando.
    setTimeout(() => {
      if (vivo && !detector && performance.now() - comecou > 7000) dica.textContent = 'Preparando a magia… (só da primeira vez demora mais)';
    }, 8000);
  }

  return () => {
    document.removeEventListener('visibilitychange', aoEsconder);
    desligar();
  };
}

/** "#RRGGBB" + alfa -> "rgba(...)". */
export function comAlfa(hex, a) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const al = Math.max(0, Math.min(1, a));
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${al.toFixed(3)})`;
}
