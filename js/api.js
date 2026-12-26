// Íris · New Gen — cliente do Supabase (login, tabelas e fotos).
// Mesmo servidor e mesmas chamadas do app Android (core/SupabaseClient.kt e Repositorios.kt).

export class ErroServidor extends Error {
  constructor(status, codigo, mensagem) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}
export class ConfirmeEmail extends Error {
  constructor() { super('Conta criada! Confirme o e-mail que o servidor enviou e depois entre.'); }
}
export class SessaoExpirada extends Error {
  constructor() { super('Sua sessão expirou. Entre de novo.'); }
}
export class SemConexao extends Error {
  constructor() { super('Sem conexão com o servidor. Confira sua internet.'); }
}

/** Texto curto em português para mostrar ao jogador. */
export function mensagemAmigavel(e) {
  if (!e) return 'Algo deu errado.';
  if (e instanceof ConfirmeEmail || e instanceof SessaoExpirada || e instanceof SemConexao) return e.message;
  if (e instanceof ErroServidor) {
    const m = (e.message || '').toLowerCase();
    const c = e.codigo || '';
    if (m.includes('iris_elenco')) {
      const i = m.indexOf('iris_elenco:');
      return i >= 0 ? e.message.slice(i + 'iris_elenco:'.length).trim() : 'Esse contato não está disponível.';
    }
    if (m.includes('iris_divindade')) {
      const i = m.indexOf('iris_divindade:');
      return i >= 0 ? e.message.slice(i + 'iris_divindade:'.length).trim() : 'Não deu certo.';
    }
    if (m.includes('iris_missao')) {
      const i = m.indexOf('iris_missao:');
      return i >= 0 ? e.message.slice(i + 'iris_missao:'.length).trim() : 'Não deu certo.';
    }
    for (const pref of ['iris_dracma', 'iris_evento', 'iris_lugar', 'iris_quiron']) { // 1.16
      const i = m.indexOf(`${pref}:`);
      if (i >= 0) return e.message.slice(i + pref.length + 1).trim();
    }
    if (m.includes('iris_grupo')) { // 1.43
      const i = m.indexOf('iris_grupo:');
      return i >= 0 ? e.message.slice(i + 'iris_grupo:'.length).trim() : 'Não deu certo.';
    }
    if (m.includes('iris_mestre')) return 'Só o mestre pode fazer isso.';
    if (m.includes('iris_devagar')) return 'Calma! Muitas ações seguidas. Espere um minuto e tente de novo.';
    if (m.includes('seguidores_nao_a_si')) return 'Não dá para seguir a si mesmo.';
    if (c === '23505') return 'Isso já foi feito.';
    if (m.includes('iris_proibido')) return 'Esse texto tem palavra que não é permitida no Íris. Troque e tente de novo.';
    if (m.includes('iris_so_mestre')) return 'Só o mestre pode trocar a senha de outra conta.';
    if (m.includes('iris_senha_curta')) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (m.includes('iris_senha_longa')) return 'A senha pode ter no máximo 72 caracteres.';
    if (m.includes('iris_sem_conta')) return 'Não achei a conta desse personagem.';
    if (m.includes('iris_link')) return 'Só dá para usar fotos, vídeos e áudios enviados pelo próprio app.';
    if (c === 'invalid_credentials' || m.includes('invalid login')) return 'E-mail ou senha incorretos.';
    if (c === 'user_already_exists' || c === 'email_exists' || m.includes('already registered')) return 'Já existe uma conta com esse e-mail.';
    if (c === 'weak_password' || m.includes('password should be')) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (c === 'email_not_confirmed' || m.includes('not confirmed')) return 'Confirme seu e-mail antes de entrar.';
    if (c === 'validation_failed' || m.includes('invalid format') || m.includes('unable to validate email')) return 'Esse e-mail não parece válido.';
    if (c.startsWith('over_') || e.status === 429) return 'Muitas tentativas. Espere alguns minutos.';
    if (c === 'signup_disabled') return 'O servidor não está aceitando novas contas.';
    if (c === '42501' || m.includes('row-level security') || e.status === 403) return 'Você não tem permissão para isso.';
    if (c === '23514') return 'Algum campo ficou vazio ou grande demais.';
    if (c === 'PGRST205' || c === '42P01' || c === 'PGRST202') return 'O servidor ainda não foi preparado. Rode o arquivo servidor.sql no Supabase.';
    if (m.includes('payload too large') || m.includes('exceeded the maximum') || e.status === 413) return 'O arquivo é grande demais. O limite é 15 MB.';
    if (m.includes('mime type') || m.includes('invalid_mime')) return 'Esse tipo de arquivo não é aceito.';
    if (e.status >= 500) return 'O servidor teve um problema. Tente de novo daqui a pouco.';
    return e.message || 'Algo deu errado.';
  }
  return e.message || 'Algo deu errado.';
}

const agoraSeg = () => Math.floor(Date.now() / 1000);

export class Supabase {
  /**
   * @param {{url: string, chave: string, guarda?: {carregar(): any, salvar(s: any): void}, fetch?: Function, agora?: () => number}} o
   */
  constructor({ url, chave, guarda, fetch: f, agora }) {
    this.base = String(url).trim().replace(/\/+$/, '');
    this.chave = String(chave).trim();
    this.guarda = guarda || { carregar: () => null, salvar: () => {} };
    this._fetch = f || ((...a) => fetch(...a));
    this.agora = agora || agoraSeg;
    this.sessao = this.guarda.carregar() || null;
    this.ouvintes = new Set();
    this._renovando = null;
  }

  get usuarioId() { return this.sessao ? this.sessao.user_id : null; }

  aoMudarSessao(fn) { this.ouvintes.add(fn); return () => this.ouvintes.delete(fn); }

  _gravar(s) {
    this.sessao = s;
    this.guarda.salvar(s);
    this.ouvintes.forEach((fn) => { try { fn(s); } catch (_) { /* nada */ } });
    return s;
  }

  // ------------------------------------------------------------ Auth

  async criarConta(email, senha) {
    const obj = await this._enviar(`${this.base}/auth/v1/signup`, {
      method: 'POST', headers: this._cabecalhos(null, true),
      body: JSON.stringify({ email: email.trim(), password: senha }),
    });
    if (!obj || !obj.access_token) throw new ConfirmeEmail();
    return this._gravar(this._lerSessao(obj));
  }

  async entrar(email, senha) {
    const obj = await this._enviar(`${this.base}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: this._cabecalhos(null, true),
      body: JSON.stringify({ email: email.trim(), password: senha }),
    });
    return this._gravar(this._lerSessao(obj));
  }

  async sair() {
    const s = this.sessao;
    this._gravar(null);
    if (s) {
      try {
        // Sai só deste aparelho (o padrão do servidor derrubaria a conta em todos).
        await this._enviar(`${this.base}/auth/v1/logout?scope=local`, {
          method: 'POST', headers: { apikey: this.chave, Authorization: `Bearer ${s.access_token}` },
        });
      } catch (_) { /* tanto faz */ }
    }
  }

  async _renovar(antiga) {
    if (this._renovando) return this._renovando;
    this._renovando = (async () => {
      // Outra aba pode já ter renovado: lê o que está guardado antes de pedir de novo.
      const salvo = this.guarda.carregar();
      if (salvo && salvo.access_token !== antiga.access_token) this.sessao = salvo;
      const atual = this.sessao;
      if (atual && atual.access_token !== antiga.access_token) return atual;
      try {
        const obj = await this._enviar(`${this.base}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST', headers: this._cabecalhos(null, true),
          body: JSON.stringify({ refresh_token: antiga.refresh_token }),
        });
        return this._gravar(this._lerSessao(obj));
      } catch (e) {
        // Servidor ocupado (408/429) não é sessão inválida: não desloga por isso.
        if (e instanceof ErroServidor && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) {
          this._gravar(null);
          throw new SessaoExpirada();
        }
        throw e;
      }
    })();
    try { return await this._renovando; } finally { this._renovando = null; }
  }

  _lerSessao(obj) {
    const user = obj.user || {};
    if (!user.id) throw new Error('Resposta sem usuário');
    const expira = obj.expires_at || (this.agora() + (obj.expires_in || 3600));
    return {
      access_token: obj.access_token,
      refresh_token: obj.refresh_token,
      expires_at: expira,
      user_id: user.id,
      email: user.email || null,
    };
  }

  async _sessaoValida() {
    const s = this.sessao;
    if (!s) return null;
    return (s.expires_at - this.agora() < 60) ? this._renovar(s) : s;
  }

  // ------------------------------------------------------------ REST

  urlTabela(tabela, params = []) {
    const q = new URLSearchParams();
    params.forEach(([k, v]) => q.append(k, v));
    const qs = q.toString();
    return `${this.base}/rest/v1/${tabela}${qs ? `?${qs}` : ''}`;
  }

  get(tabela, params) {
    return this._comAuth((s) => [this.urlTabela(tabela, params), { method: 'GET', headers: this._cabecalhos(s) }]);
  }

  post(tabela, corpo, prefer = 'return=representation') {
    return this._comAuth((s) => [this.urlTabela(tabela), {
      method: 'POST', headers: { ...this._cabecalhos(s, true), Prefer: prefer }, body: JSON.stringify(corpo),
    }]);
  }

  patch(tabela, params, corpo) {
    return this._comAuth((s) => [this.urlTabela(tabela, params), {
      method: 'PATCH', headers: { ...this._cabecalhos(s, true), Prefer: 'return=representation' }, body: JSON.stringify(corpo),
    }]);
  }

  delete(tabela, params) {
    return this._comAuth((s) => [this.urlTabela(tabela, params), { method: 'DELETE', headers: this._cabecalhos(s) }]);
  }

  rpc(funcao, corpo = {}) {
    return this._comAuth((s) => [`${this.base}/rest/v1/rpc/${funcao}`, {
      method: 'POST', headers: this._cabecalhos(s, true), body: JSON.stringify(corpo),
    }]);
  }

  // ------------------------------------------------------------ Storage

  urlPublica(bucket, caminho) { return `${this.base}/storage/v1/object/public/${bucket}/${caminho}`; }

  async enviarArquivo(bucket, caminho, blob, tipo) {
    await this._comAuth((s) => [`${this.base}/storage/v1/object/${bucket}/${caminho}`, {
      method: 'POST',
      headers: { ...this._cabecalhos(s), 'Content-Type': tipo, 'cache-control': 'max-age=31536000' },
      body: blob,
    }]);
    return this.urlPublica(bucket, caminho);
  }

  // ------------------------------------------------------------ Base

  _cabecalhos(sessao, json = false) {
    const h = { apikey: this.chave };
    const token = sessao ? sessao.access_token : (this.chave.startsWith('eyJ') ? this.chave : null);
    if (token) h.Authorization = `Bearer ${token}`;
    if (json) h['Content-Type'] = 'application/json';
    return h;
  }

  async _comAuth(montar) {
    const s = await this._sessaoValida();
    try {
      return await this._enviar(...montar(s));
    } catch (e) {
      if (e instanceof ErroServidor && e.status === 401 && s) {
        const nova = await this._renovar(s);
        return this._enviar(...montar(nova));
      }
      throw e;
    }
  }

  async _enviar(url, opcoes) {
    let r;
    try {
      r = await this._fetch(url, opcoes);
    } catch (_) {
      throw new SemConexao();
    }
    const texto = await r.text();
    if (!r.ok) throw erroDe(r.status, texto);
    if (!texto) return null;
    try { return JSON.parse(texto); } catch (_) { return texto; }
  }
}

function erroDe(status, corpo) {
  let obj = null;
  try { obj = JSON.parse(corpo); } catch (_) { /* não é JSON */ }
  if (!obj || typeof obj !== 'object') return new ErroServidor(status, null, corpo || `Erro ${status}`);
  const campo = (n) => (typeof obj[n] === 'string' ? obj[n] : null);
  const codigo = campo('error_code') || campo('code') || campo('error');
  const msg = campo('msg') || campo('message') || campo('error_description') || campo('error') || `Erro ${status}`;
  return new ErroServidor(status, codigo, msg);
}


// ====================================================================== Dados

export const LADOS = ['Olimpo', 'Héresis', 'Indeciso'];
export const INDEFINIDO = 'Indefinido';
export const EMOJIS = ['❤️', '😂', '😮', '😢', '😡', '🔥', '⚡', '👍'];

/** Pais divinos e o chalé tradicional de cada um (igual ao app Android 1.10). */
export const DEUSES = [
  ['Zeus', 1], ['Hera', 2], ['Poseidon', 3], ['Deméter', 4], ['Ares', 5], ['Atena', 6], ['Apolo', 7],
  ['Ártemis', 8], ['Hefesto', 9], ['Afrodite', 10], ['Hermes', 11], ['Dionísio', 12], ['Hades', 13],
  ['Íris', 14], ['Hipnos', 15], ['Nêmesis', 16], ['Nice', 17], ['Hebe', 18], ['Tique', 19], ['Hécate', 20],
  ['Héstia', null], ['Perséfone', null], ['Éolo', null], ['Nix', null], ['Morfeu', null], ['Eros', null],
  ['Pã', null], ['Tânatos', null], ['Despina', null], ['Éris', null], ['Zagreu', null], ['Asclépio', null],
  ['Zéfiro', null], ['Éter', null], ['Selene', null], ['Astéria', null], ['Nezha', null], ['Thor', null], ['Vidar', null],
  ['Bellona', null], ["Ch'ien", null], [INDEFINIDO, 11],
].map(([nome, chale]) => ({ nome, chale }));

const RESUMO = 'id,nome,foto_url,progenitor,lado';
const SELECAO_POST = `*,personagem:personagens!posts_personagem_fk(${RESUMO}),`
  + 'reacoes(emoji,personagem_id),comentarios!comentarios_post_fk(count)';
// 1.13: quem deu RT em cada post. Servidor sem a 1.13 continua funcionando sem RT.
const SELECAO_POST_REDE = `${SELECAO_POST},reposts!reposts_post_fk(personagem_id)`;

export const totalRts = (p) => (p.reposts || []).length;
export const rtDe = (p, id) => !!id && (p.reposts || []).some((r) => r.personagem_id === id);
/** Chave única na lista: o mesmo post pode aparecer sozinho e como RT de alguém. */
export const chaveLista = (p) => (p.rtPor ? `rt:${p.rtPor.id}:${p.id}` : p.id);
/** Momento que ordena o feed: o do RT, quando é um RT. */
export const momento = (p) => p.rtEm || p.criado_em;

/** Junta posts e RTs pela hora, mais novos primeiro, e corta em [limite]. */
export function juntarFeed(posts, rts, limite) {
  const vistos = new Set();
  return [...posts, ...rts]
    .sort((a, b) => (momento(a) < momento(b) ? 1 : momento(a) > momento(b) ? -1 : 0))
    .filter((p) => { const k = chaveLista(p); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .slice(0, limite);
}

const semRede = (e) => e instanceof ErroServidor
  && ['PGRST200', 'PGRST205', '42P01'].includes(e.codigo || '') && /repost/i.test(e.message || '');

/** Busca sem acento e sem maiúscula, igual ao campo "busca" do servidor. */
export const normalizarBusca = (t) => String(t || '').toLowerCase().normalize('NFD')
  .replace(/\p{M}+/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const ELENCO_PERCY = 'percy-jackson';
export const ATALHOS_ELENCO = ['O que aconteceu?', 'Decreto', 'Roma', 'HÉRESIS', 'Minha carta', 'Conselho', 'Phýsis', 'Mais'];
export const ATALHOS_PERCY = ['Oi', 'Quem sou eu?', 'Qual é minha missão?', 'HÉRESIS', 'Fofoca', 'Mais', 'Conselho'];
export const atalhosDe = (c) => (c && c.chave === ELENCO_PERCY ? ATALHOS_PERCY : ATALHOS_ELENCO);

/** Filtra contatos por texto, categoria, acampamento e panteão. Vazio = sem filtro. */
export function filtrarContatos(lista, { busca = '', categoria = '', acampamento = '', panteao = '' } = {}) {
  const termos = normalizarBusca(busca).split(' ').filter(Boolean);
  return lista.filter((c) => (!categoria || c.categoria === categoria)
    && (!acampamento || c.acampamento === acampamento)
    && (!panteao || c.panteao === panteao)
    && termos.every((t) => ` ${c.busca || normalizarBusca(c.nome)} `.includes(t)));
}

export const totalComentarios = (p) => (p.comentarios && p.comentarios[0] ? p.comentarios[0].count : 0);
export const reacaoDe = (p, id) => ((p.reacoes || []).find((r) => r.personagem_id === id) || {}).emoji || null;
export function resumoReacoes(p) {
  const c = new Map();
  (p.reacoes || []).forEach((r) => c.set(r.emoji, (c.get(r.emoji) || 0) + 1));
  return [...c.entries()].sort((a, b) => b[1] - a[1]);
}

/** Tipos aceitos pelo servidor, com a extensão de cada um (igual ao MidiaRepo do Android). */
const EXTENSOES = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/webm': 'webm',
};
export const LIMITE_BYTES = 15 * 1024 * 1024;

export function normalizarTipo(tipo) {
  const t = String(tipo || '').toLowerCase().split(';')[0].trim();
  const certo = ({
    'image/jpg': 'image/jpeg', 'audio/m4a': 'audio/mp4', 'audio/x-m4a': 'audio/mp4', 'audio/mp4a-latm': 'audio/mp4',
    'audio/3gpp': 'video/3gpp', 'audio/mp3': 'audio/mpeg',
  })[t] || t;
  return EXTENSOES[certo] ? certo : null;
}

function uuid() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export function criarRepos(sb) {
  const personagens = {
    async meus() {
      const uid = sb.usuarioId;
      if (!uid) return [];
      return sb.get('personagens', [['select', '*'], ['dono', `eq.${uid}`], ['order', 'criado_em.asc']]);
    },
    async todos(lado = null, busca = '') {
      const p = [['select', '*'], ['order', 'nome.asc'], ['limit', '500']];
      if (lado) p.push(['lado', `eq.${lado}`]);
      const termo = busca.trim().replace(/[,()*%]/g, ' ').trim();
      if (termo) p.push(['nome', `ilike.*${termo}*`]);
      return sb.get('personagens', p);
    },
    async porId(id) {
      const l = await sb.get('personagens', [['select', '*'], ['id', `eq.${id}`]]);
      return l[0] || null;
    },
    async criar(dados) { return (await sb.post('personagens', dados))[0]; },
    async atualizar(id, dados) {
      const l = await sb.patch('personagens', [['id', `eq.${id}`]], dados);
      if (!l || !l[0]) throw new ErroServidor(403, '42501', 'row-level security');
      return l[0];
    },
    async excluir(id) { await sb.delete('personagens', [['id', `eq.${id}`]]); },
  };

  let temRede = true;
  async function comRede(fn) {
    if (!temRede) return fn(false);
    try { return await fn(true); } catch (e) {
      if (!semRede(e)) throw e;
      temRede = false;
      return fn(false);
    }
  }

  const posts = {
    /**
     * Posts e RTs, do mais novo para o mais antigo. antesDe é o momento do último item.
     * personagemId: só os de um personagem. deQuem: só os de quem está na lista (aba Seguindo).
     */
    async feed({ antesDe = null, personagemId = null, limite = 30, deQuem = null } = {}) {
      if (deQuem && !deQuem.length) return [];
      const filtro = personagemId ? ['personagem_id', `eq.${personagemId}`]
        : deQuem ? ['personagem_id', `in.(${deQuem.slice(0, 300).join(',')})`] : null;
      return comRede(async (rede) => {
        const p = [['select', rede ? SELECAO_POST_REDE : SELECAO_POST], ['order', 'criado_em.desc'], ['limit', String(limite)]];
        if (antesDe) p.push(['criado_em', `lt.${antesDe}`]);
        if (filtro) p.push(filtro);
        const lista = await sb.get('posts', p);
        if (!rede) return lista;
        const r = [
          ['select', `personagem_id,criado_em,quem:personagens!reposts_personagem_fk(${RESUMO}),post:posts!reposts_post_fk(${SELECAO_POST_REDE})`],
          ['order', 'criado_em.desc'], ['limit', String(limite)],
        ];
        if (antesDe) r.push(['criado_em', `lt.${antesDe}`]);
        if (filtro) r.push(filtro);
        const rts = (await sb.get('reposts', r)).filter((x) => x.post)
          .map((x) => ({ ...x.post, rtPor: x.quem || { id: x.personagem_id, nome: 'Campista' }, rtEm: x.criado_em }));
        return juntarFeed(lista, rts, limite);
      });
    },
    async porId(id) {
      return comRede(async (rede) => {
        const l = await sb.get('posts', [['select', rede ? SELECAO_POST_REDE : SELECAO_POST], ['id', `eq.${id}`]]);
        return l[0] || null;
      });
    },
    /** Dá RT como personagemId; se já tinha dado, desfaz. Devolve se ficou com RT. */
    async alternarRt(postId, personagemId, tinha) {
      if (tinha) {
        await sb.delete('reposts', [['post_id', `eq.${postId}`], ['personagem_id', `eq.${personagemId}`]]);
        return false;
      }
      await sb._comAuth((s) => [sb.urlTabela('reposts', [['on_conflict', 'post_id,personagem_id']]), {
        method: 'POST', headers: { ...sb._cabecalhos(s, true), Prefer: 'return=minimal,resolution=ignore-duplicates' },
        body: JSON.stringify({ post_id: postId, personagem_id: personagemId }),
      }]);
      return true;
    },
    async publicar(personagemId, texto, imagemUrl, videoUrl) {
      const corpo = { personagem_id: personagemId, texto: texto.trim() };
      if (imagemUrl) corpo.imagem_url = imagemUrl;
      if (videoUrl) corpo.video_url = videoUrl;
      return (await sb.post('posts', corpo))[0];
    },
    async excluir(id) { await sb.delete('posts', [['id', `eq.${id}`]]); },
    /** Mesmo jeito do Android: mesmo emoji tira, outro troca, nenhum cria. */
    async reagir(postId, personagemId, emoji, atual) {
      const alvo = [['post_id', `eq.${postId}`], ['personagem_id', `eq.${personagemId}`]];
      if (atual === emoji) {
        await sb.delete('reacoes', alvo);
        try { await sb.delete('curtidas', alvo); } catch (_) { /* tabela antiga */ }
        return null;
      }
      if (!atual) {
        await sb.post('reacoes', { post_id: postId, personagem_id: personagemId, emoji }, 'return=minimal');
        return emoji;
      }
      await sb.patch('reacoes', alvo, { emoji });
      return emoji;
    },
    async comentarios(postId) {
      return sb.get('comentarios', [
        ['select', `*,personagem:personagens!comentarios_personagem_fk(${RESUMO})`],
        ['post_id', `eq.${postId}`], ['order', 'criado_em.asc'],
      ]);
    },
    async comentar(postId, personagemId, texto) {
      await sb.post('comentarios', { post_id: postId, personagem_id: personagemId, texto: texto.trim() }, 'return=minimal');
    },
    async excluirComentario(id) { await sb.delete('comentarios', [['id', `eq.${id}`]]); },
  };

  const entre = (a, b) => ['or', `(and(de.eq.${a},para.eq.${b}),and(de.eq.${b},para.eq.${a}))`];

  const mensagens = {
    async conversas(meu) { return (await sb.rpc('minhas_conversas', { p_personagem: meu })) || []; },
    async historico(eu, outro, limite = 150) {
      const l = await sb.get('mensagens', [['select', '*'], entre(eu, outro), ['order', 'criado_em.desc'], ['limit', String(limite)]]);
      return l.reverse();
    },
    async novas(eu, outro, depoisDe) {
      return sb.get('mensagens', [['select', '*'], entre(eu, outro), ['criado_em', `gt.${depoisDe}`], ['order', 'criado_em.asc']]);
    },
    async enviar(de, para, texto, tipo = 'texto', midiaUrl = null, duracao = null) {
      const corpo = { de, para, texto: String(texto || '').trim() };
      if (tipo !== 'texto') corpo.tipo = tipo;
      if (midiaUrl) corpo.midia_url = midiaUrl;
      if (duracao != null) corpo.duracao = duracao;
      return (await sb.post('mensagens', corpo))[0];
    },
    async jaLidas(ids) {
      if (!ids.length) return new Set();
      const l = await sb.get('mensagens', [['select', 'id'], ['id', `in.(${ids.slice(0, 60).join(',')})`], ['lida', 'eq.true']]);
      return new Set(l.map((x) => x.id));
    },
    async marcarLidas(eu, outro) { await sb.rpc('marcar_lidas', { p_eu: eu, p_outro: outro }); },
  };

  const midia = {
    /** Envia um arquivo para a pasta do jogador e devolve o link público. */
    async enviar(blob, tipo) {
      const uid = sb.usuarioId;
      if (!uid) throw new SessaoExpirada();
      if (blob.size > LIMITE_BYTES) throw new Error('O arquivo é grande demais. O limite é 15 MB.');
      const certo = normalizarTipo(tipo || blob.type);
      if (!certo) throw new Error('Esse tipo de arquivo não é aceito. Use foto JPG ou PNG, vídeo MP4 ou MOV, ou áudio M4A.');
      return sb.enviarArquivo('midia', `${uid}/${uuid()}.${EXTENSOES[certo]}`, blob, certo);
    },
  };

  const figurinhas = {
    async minhas() { return sb.get('figurinhas', [['select', 'id,url'], ['order', 'criado_em.desc'], ['limit', '300']]); },
    async guardar(url) {
      await sb._comAuth((s) => [`${sb.urlTabela('figurinhas', [['on_conflict', 'dono,url']])}`, {
        method: 'POST', headers: { ...sb._cabecalhos(s, true), Prefer: 'return=minimal,resolution=ignore-duplicates' },
        body: JSON.stringify({ url }),
      }]);
    },
    async apagar(id) { await sb.delete('figurinhas', [['id', `eq.${id}`]]); },
  };

  const sistema = {
    async ehMestre() {
      try { return (await sb.rpc('eh_mestre', {})) === true; } catch (_) { return false; }
    },
    async evento() {
      const l = await sb.get('evento', [['select', '*'], ['limit', '1']]);
      return l[0] || null;
    },
    async trocarSenhaDe(personagemId, novaSenha) {
      await sb.rpc('trocar_senha_jogador', { p_personagem: personagemId, p_senha: novaSenha });
    },
    async novidades(desde) { return (await sb.rpc('minhas_novidades', { p_desde: desde })) || []; },
  };

  const rede = {
    async seguindo(personagem) {
      return (await sb.get('seguidores', [['select', 'seguido'], ['seguidor', `eq.${personagem}`], ['limit', '1000']])).map((x) => x.seguido);
    },
    async segue(eu, outro) {
      return (await sb.get('seguidores', [['select', 'seguido'], ['seguidor', `eq.${eu}`], ['seguido', `eq.${outro}`]])).length > 0;
    },
    async seguir(eu, outro) {
      await sb._comAuth((s) => [sb.urlTabela('seguidores', [['on_conflict', 'seguidor,seguido']]), {
        method: 'POST', headers: { ...sb._cabecalhos(s, true), Prefer: 'return=minimal,resolution=ignore-duplicates' },
        body: JSON.stringify({ seguidor: eu, seguido: outro }),
      }]);
    },
    async deixarDeSeguir(eu, outro) {
      await sb.delete('seguidores', [['seguidor', `eq.${eu}`], ['seguido', `eq.${outro}`]]);
    },
    async contagem(personagem) {
      const l = (await sb.rpc('contagem_rede', { p_personagem: personagem })) || [];
      return l[0] || { seguidores: 0, seguindo: 0, rts: 0 };
    },
  };

  // 1.13: deuses e elenco. Tudo decidido no servidor; aqui só chama as funções.
  const elenco = {
    async contatos(personagem) { return (await sb.rpc('elenco_contatos', { p_personagem: personagem })) || []; },
    async conversa(personagem, contato, limite = 200) {
      return (await sb.rpc('elenco_conversa', { p_personagem: personagem, p_contato: contato, p_limite: limite })) || [];
    },
    async enviar(personagem, contato, texto, cliente = uuid()) {
      return (await sb.rpc('elenco_enviar', { p_personagem: personagem, p_contato: contato, p_texto: texto, p_cliente: cliente })) || [];
    },
    async meuContato(personagem) {
      const l = (await sb.rpc('elenco_meu_contato', { p_personagem: personagem })) || [];
      return l[0] || null;
    },
    async autorizar(personagem, sim) { await sb.rpc('elenco_autorizar', { p_personagem: personagem, p_sim: sim }); },
    async conversasTitular(personagem) { return (await sb.rpc('elenco_conversas_titular', { p_personagem: personagem })) || []; },
    async conversaTitular(personagem, conversa) {
      return (await sb.rpc('elenco_conversa_titular', { p_personagem: personagem, p_conversa: conversa })) || [];
    },
    async assumir(personagem, conversa, texto) {
      await sb.rpc('elenco_assumir', { p_personagem: personagem, p_conversa: conversa, p_texto: texto });
    },
  };

  // 1.14: missões de popularidade. Se o servidor ainda não tem, o feed e o perfil seguem iguais.
  const semMissoes = (e) => e instanceof ErroServidor && ['PGRST202', 'PGRST205', '42883', '42P01'].includes(e.codigo || '');
  const missoes = {
    disponivel: null,
    async _tentar(fn) {
      try { const r = await fn(); missoes.disponivel = true; return r; } catch (e) {
        if (semMissoes(e)) missoes.disponivel = false;
        throw e;
      }
    },
    async lista(personagem) { return missoes._tentar(async () => (await sb.rpc('missoes_lista', { p_personagem: personagem })) || []); },
    async aceitar(personagem, missao) { await missoes._tentar(() => sb.rpc('missoes_aceitar', { p_personagem: personagem, p_missao: missao })); },
    async desistir(personagem, missao) { await missoes._tentar(() => sb.rpc('missoes_desistir', { p_personagem: personagem, p_missao: missao })); },
    async entregar(personagem, missao, post = null) {
      return missoes._tentar(async () => ((await sb.rpc('missoes_entregar', { p_personagem: personagem, p_missao: missao, p_post: post })) || [])[0] || null);
    },
    /** Missão de cada post, por id. Vazio se o servidor não tem missões. */
    async posts(ids) {
      const unicos = [...new Set(ids)];
      if (!unicos.length || missoes.disponivel === false) return {};
      try {
        const l = (await sb.rpc('missoes_posts', { p_posts: unicos })) || [];
        missoes.disponivel = true;
        return Object.fromEntries(l.map((x) => [x.post_id, x]));
      } catch (e) { if (semMissoes(e)) { missoes.disponivel = false; return {}; } throw e; }
    },
    async comentarios(post) {
      if (missoes.disponivel === false) return [];
      try { return (await sb.rpc('missoes_comentarios', { p_post: post })) || []; } catch (e) {
        if (semMissoes(e)) { missoes.disponivel = false; return []; }
        throw e;
      }
    },
    async perfil(personagem) {
      if (missoes.disponivel === false) return null;
      try {
        const l = (await sb.rpc('missoes_perfil', { p_personagem: personagem })) || [];
        missoes.disponivel = true;
        return l[0] || null;
      } catch (e) { if (semMissoes(e)) { missoes.disponivel = false; return null; } throw e; }
    },
    async ranking(limite = 30) { return missoes._tentar(async () => (await sb.rpc('missoes_ranking', { p_limite: limite })) || []); },
    async novidades(personagem) { return missoes._tentar(async () => (await sb.rpc('missoes_novidades', { p_personagem: personagem })) || []); },
  };

  // 1.15: divindade jogável (Zeus). Raio é só efeito: não apaga nem muda nada.
  // Se o servidor ainda não tem, tudo volta vazio e o site segue igual.
  const semDivindades = (e) => e instanceof ErroServidor && ['PGRST200', 'PGRST202', 'PGRST205', '42883', '42P01'].includes(e.codigo || '');
  const divindades = {
    disponivel: null,
    /** { personagem_id: deus } de todas as divindades. */
    async todas() {
      if (divindades.disponivel === false) return {};
      try {
        const l = (await sb.get('divindades', [['select', 'personagem_id,deus']])) || [];
        divindades.disponivel = true;
        return Object.fromEntries(l.map((x) => [x.personagem_id, x.deus]));
      } catch (e) { if (semDivindades(e)) { divindades.disponivel = false; return {}; } throw e; }
    },
    /** Divindades que eu silenciei. */
    async silenciadas() {
      if (divindades.disponivel === false) return new Set();
      try { return new Set(((await sb.get('raios_silenciados', [['select', 'divindade']])) || []).map((x) => x.divindade)); } catch (e) {
        if (semDivindades(e)) return new Set();
        throw e;
      }
    },
    async silenciar(divindade) {
      await sb._comAuth((s) => [sb.urlTabela('raios_silenciados', [['on_conflict', 'dono,divindade']]), {
        method: 'POST', headers: { ...sb._cabecalhos(s, true), Prefer: 'return=minimal,resolution=ignore-duplicates' },
        body: JSON.stringify({ divindade }),
      }]);
    },
    async tirarSilencio(divindade) { await sb.delete('raios_silenciados', [['divindade', `eq.${divindade}`]]); },
    /** { post_id: [de, de, ...] } dos raios desses posts. */
    async raiosDosPosts(ids) {
      const unicos = [...new Set(ids)].slice(0, 100);
      if (!unicos.length || divindades.disponivel === false) return {};
      try {
        const l = (await sb.get('raios', [['select', 'post_id,de'], ['post_id', `in.(${unicos.join(',')})`], ['limit', '1000']])) || [];
        const r = {};
        l.forEach((x) => { (r[x.post_id] = r[x.post_id] || []).push(x.de); });
        return r;
      } catch (e) { if (semDivindades(e)) { divindades.disponivel = false; return {}; } throw e; }
    },
    /** Lança um raio no post. Devolve quantos raios essa divindade já lançou nele (1 a 3). */
    async raioNoPost(de, post) { return Number(await sb.rpc('divindade_raio_post', { p_de: de, p_post: post })) || 1; },
    /** Lança um raio no chat. Texto vazio usa a frase padrão. Devolve o id da mensagem. */
    async raioNoChat(de, para, texto = null) {
      const t = (texto || '').trim();
      return sb.rpc('divindade_raio_chat', { p_de: de, p_para: para, p_texto: t || null });
    },
  };

  return { personagens, posts, mensagens, midia, figurinhas, sistema, rede, elenco, missoes, divindades };
}

export { uuid };

// ====================================================================== Divindades (1.15)

export const TITULO_DIVINDADE = { zeus: 'Rei dos deuses · Senhor do Olimpo' };
export const tituloDivindade = (deus) => TITULO_DIVINDADE[deus] || 'Divindade';
export const ehRaio = (m) => !!m && m.efeito === 'raio';

// ====================================================================== Missões (1.14)

export const TEMAS_MISSAO = {
  vlog: ['Vlog', '🎥'], 'um-dia': ['Um dia fazendo...', '☀️'], desafio: ['Desafio', '🔥'], bastidores: ['Bastidores', '🎬'],
  tutorial: ['Tutorial', '📚'], foto: ['Foto', '📸'], entrevista: ['Entrevista', '🎤'], relampago: ['Relâmpago', '⚡'],
};
export const temaMissao = (t) => TEMAS_MISSAO[t] || TEMAS_MISSAO.desafio;
export const iconeMissao = (m) => (m && m.emoji) || temaMissao(m && m.tema)[1];
export const EXIGE_MISSAO = { texto: 'Só texto já vale', foto: 'Precisa de foto', video: 'Precisa de vídeo', midia: 'Precisa de foto ou vídeo' };
export const estrelas = (d) => { const n = Math.min(3, Math.max(1, Number(d) || 1)); return '★'.repeat(n) + '☆'.repeat(3 - n); };

/** Confere o post antes de mandar, igual ao Android. */
export function problemaNoPost(m, texto, temFoto, temVideo) {
  if (m.exige === 'foto' && !temFoto) return 'Essa missão pede uma foto no post.';
  if (m.exige === 'video' && !temVideo) return 'Essa missão pede um vídeo no post.';
  if (m.exige === 'midia' && !temFoto && !temVideo) return 'Essa missão pede uma foto ou um vídeo no post.';
  if (String(texto || '').trim().length < (m.min_texto || 0)) return `Escreva pelo menos ${m.min_texto} letras no post dessa missão.`;
  return null;
}

/** "Hermes, Percy Jackson e mais 3" */
export function quemCurtiu(mp) {
  const nomes = (mp.bots || []).slice(0, 2);
  const resto = (mp.total_bots || 0) - nomes.length;
  if (!nomes.length) return '';
  if (resto > 0) return `${nomes.join(', ')} e mais ${resto}`;
  return nomes.length === 2 ? `${nomes[0]} e ${nomes[1]}` : nomes[0];
}

/** Número curto: 1500 vira "1,5 mil". */
export function numeroCurto(n) {
  n = Number(n) || 0;
  const fmt = (v, s) => `${(Math.round(v * 10) / 10).toString().replace('.', ',')} ${s}`;
  if (n >= 1_000_000) return fmt(n / 1_000_000, 'mi');
  if (n >= 10_000) return `${Math.floor(n / 1000)} mil`;
  if (n >= 1000) return fmt(n / 1000, 'mil');
  return String(n);
}

/** De 0 a 1, quanto do nível atual já foi. */
export function progressoNivel(p) {
  if (!p || p.proximo == null || p.proximo <= p.piso) return 1;
  return Math.min(1, Math.max(0, (p.fas - p.piso) / (p.proximo - p.piso)));
}

export function fraseNovidade(v) {
  if (v.tipo === 'seguiu') return `${v.nome} começou a seguir você`;
  if (v.tipo === 'comentario') return `${v.nome} comentou: ${v.texto || ''}`;
  return `${v.nome} curtiu seu post${v.missao ? ` da missão ${v.missao}` : ''}`;
}

// ====================================================================== Chat (dados, respostas, marcações)

export const Dados = {
  PREFIXO: '🎲 ',
  faces: [4, 6, 8, 10, 12, 20, 100],
  nome(p) { return `${p.quantidade}d${p.faces}${p.bonus > 0 ? `+${p.bonus}` : p.bonus < 0 ? `${p.bonus}` : ''}`; },
  ler(texto) {
    const m = /^\s*(\d{0,2})\s*[dD]\s*(\d{1,3})\s*(?:([+-])\s*(\d{1,3}))?\s*$/.exec(texto);
    if (!m) return null;
    const quantidade = parseInt(m[1] || '1', 10);
    const faces = parseInt(m[2], 10);
    let bonus = m[4] ? parseInt(m[4], 10) : 0;
    if (m[3] === '-') bonus = -bonus;
    if (quantidade < 1 || quantidade > 20 || faces < 2 || faces > 100) return null;
    return { quantidade, faces, bonus };
  },
  comando(texto) {
    const t = texto.trim();
    const pre = ['/rolar ', '/dado ', '/r '].find((x) => t.toLowerCase().startsWith(x));
    return pre ? Dados.ler(t.slice(pre.length)) : null;
  },
  rolar(p) {
    const r = new Uint32Array(p.quantidade);
    crypto.getRandomValues(r);
    return { pedido: p, resultados: [...r].map((n) => (n % p.faces) + 1) };
  },
  total(r) { return r.resultados.reduce((a, b) => a + b, 0) + r.pedido.bonus; },
  texto(r) {
    const b = r.pedido.bonus;
    const bonus = b > 0 ? ` +${b}` : b < 0 ? ` ${b}` : '';
    return `${Dados.PREFIXO}${Dados.nome(r.pedido)}: [${r.resultados.join(', ')}]${bonus} = ${Dados.total(r)}`;
  },
  interpretar(texto) {
    const m = /^🎲 (\d{1,2})d(\d{1,3})([+-]\d{1,3})?: \[([\d, ]+)\] ?([+-] ?\d{1,3})? = (-?\d+)$/u.exec(texto.trim());
    if (!m) return null;
    const pedido = { quantidade: +m[1], faces: +m[2], bonus: m[3] ? parseInt(m[3], 10) : 0 };
    const res = m[4].split(',').map((x) => parseInt(x.trim(), 10)).filter((x) => !Number.isNaN(x));
    if (res.length !== pedido.quantidade || res.some((x) => x < 1 || x > pedido.faces)) return null;
    const r = { pedido, resultados: res };
    return Dados.total(r) === parseInt(m[6], 10) ? r : null;
  },
};

export const Resposta = {
  MARCA: '↪ ',
  montar(autor, trechoOriginal, corpo) {
    const limpo = trechoOriginal.split('\n').filter((l) => !l.startsWith(Resposta.MARCA)).join(' ').replace(/\s+/g, ' ').trim();
    const trecho = limpo.length > 80 ? `${limpo.slice(0, 79).trimEnd()}…` : limpo;
    const nome = autor.replace(/:/g, '').replace(/\n/g, ' ').trim();
    return `${Resposta.MARCA}${nome}: ${trecho}\n${corpo.trim()}`;
  },
  ler(texto) {
    if (!texto || !texto.startsWith(Resposta.MARCA)) return null;
    const q = texto.indexOf('\n');
    if (q < 0) return null;
    const linha = texto.slice(Resposta.MARCA.length, q);
    const d = linha.indexOf(': ');
    if (d <= 0) return null;
    const corpo = texto.slice(q + 1);
    if (!corpo.trim()) return null;
    return { autor: linha.slice(0, d), trecho: linha.slice(d + 2), corpo };
  },
  resumo(m) {
    const c = Resposta.ler(m.texto);
    const corpo = c ? c.corpo : (m.texto || '');
    if (m.tipo === 'foto') return corpo.trim() ? `📷 ${corpo}` : '📷 Foto';
    if (m.tipo === 'audio') return '🎤 Áudio';
    if (m.tipo === 'video') return corpo.trim() ? `🎬 ${corpo}` : '🎬 Vídeo';
    if (m.tipo === 'figurinha') return 'Figurinha';
    return corpo;
  },
};

const simples = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
const ehLetraOuNumero = (ch) => /[\p{L}\p{N}]/u.test(ch);

export const Marcacoes = {
  consulta(texto, cursor) {
    if (cursor < 1 || cursor > texto.length) return null;
    for (let i = cursor - 1; i >= 0 && cursor - i <= 31; i--) {
      const c = texto[i];
      if (c === '\n') return null;
      if (c === '@') {
        if (i > 0 && !/\s/.test(texto[i - 1])) return null;
        const termo = texto.slice(i + 1, cursor);
        if (termo.startsWith(' ') || termo.endsWith('  ')) return null;
        return { inicio: i, termo };
      }
    }
    return null;
  },
  inserir(texto, consulta, cursor, nome) {
    const antes = texto.slice(0, consulta.inicio);
    const depois = texto.slice(cursor).replace(/^ +/, '');
    const marcado = `@${nome} `;
    return [antes + marcado + depois, antes.length + marcado.length];
  },
  sugestoes(itens, termo, limite = 5) {
    const t = simples(termo.trim());
    const comecam = itens.filter((p) => simples(p.nome).startsWith(t));
    const contem = itens.filter((p) => { const n = simples(p.nome); return !n.startsWith(t) && n.includes(t); });
    return [...comecam, ...contem].slice(0, limite);
  },
  trechos(texto, nomes) {
    const ordenados = [...new Set(nomes.filter((n) => n && n.trim()))].sort((a, b) => b.length - a.length);
    const achados = [];
    let i = 0;
    while (i < texto.length) {
      if (texto[i] === '@' && (i === 0 || /\s/.test(texto[i - 1]) || !ehLetraOuNumero(texto[i - 1]))) {
        const nome = ordenados.find((n) => {
          const fim = i + 1 + n.length;
          return fim <= texto.length && texto.slice(i + 1, fim).toLowerCase() === n.toLowerCase()
            && (fim === texto.length || !(ehLetraOuNumero(texto[fim]) || texto[fim] === '_'));
        });
        if (nome) { achados.push([i, i + 1 + nome.length]); i += 1 + nome.length; continue; }
      }
      i++;
    }
    return achados;
  },
};
