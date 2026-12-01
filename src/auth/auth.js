// Autenticação: senhas com scrypt + sal (módulo crypto), sessões em Map,
// bloqueio temporário após tentativas falhas. Sem dependências externas.
const crypto = require('crypto');
const path = require('path');
const { lerJson, salvarJson, RAIZ } = require('../sistema');

const ARQ_USUARIOS = path.join(RAIZ, 'data', 'estado', 'usuarios.json');
const DURACAO_SESSAO_MS = 8 * 60 * 60 * 1000;
const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 60 * 1000;

const USUARIO_DEMO = { email: 'auditor@valuechain.local', senha: 'ValueChain@2026', nome: 'Mercado Eletrônico', sigla: 'ME' };

function gerarHash(senha, sal) {
  return crypto.scryptSync(senha, sal, 64).toString('hex');
}

function siglaDe(nome) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function criarAuth() {
  const usuarios = new Map(lerJson(ARQ_USUARIOS, []).map((u) => [u.email, u]));
  const sessoes = new Map();
  const tentativas = new Map();

  function salvar() { salvarJson(ARQ_USUARIOS, Array.from(usuarios.values())); }

  function cadastrar(nome, email, senha, sigla) {
    email = String(email || '').trim().toLowerCase();
    nome = String(nome || '').trim();
    if (!nome || nome.length > 80) return { ok: false, erro: 'Informe seu nome.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, erro: 'E-mail inválido.' };
    if (String(senha || '').length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      return { ok: false, erro: 'A senha precisa de ao menos 8 caracteres, com letras e números.' };
    }
    if (usuarios.has(email)) return { ok: false, erro: 'Já existe uma conta com este e-mail.' };
    const sal = crypto.randomBytes(16).toString('hex');
    const u = { email, nome, sigla: sigla || siglaDe(nome), sal, hash: gerarHash(senha, sal), criadoEm: new Date().toISOString() };
    usuarios.set(email, u);
    salvar();
    return { ok: true, usuario: publico(u) };
  }

  if (!usuarios.has(USUARIO_DEMO.email)) cadastrar(USUARIO_DEMO.nome, USUARIO_DEMO.email, USUARIO_DEMO.senha, USUARIO_DEMO.sigla);

  function publico(u) { return { email: u.email, nome: u.nome, sigla: u.sigla }; }

  function entrar(email, senha, ip) {
    const agora = Date.now();
    const t = tentativas.get(ip) || { falhas: 0, ate: 0 };
    if (t.ate > agora) return { ok: false, erro: `Muitas tentativas. Aguarde ${Math.ceil((t.ate - agora) / 1000)} s.`, status: 429 };
    const u = usuarios.get(String(email || '').trim().toLowerCase());
    const hash = u ? gerarHash(String(senha || ''), u.sal) : gerarHash(String(senha || ''), 'x');
    const confere = u && crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(u.hash, 'hex'));
    if (!confere) {
      t.falhas++;
      if (t.falhas >= MAX_TENTATIVAS) { t.falhas = 0; t.ate = agora + BLOQUEIO_MS; }
      tentativas.set(ip, t);
      return { ok: false, erro: 'E-mail ou senha incorretos.', status: 401 };
    }
    tentativas.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    sessoes.set(token, { email: u.email, expira: agora + DURACAO_SESSAO_MS });
    return { ok: true, token, usuario: publico(u), maxAge: DURACAO_SESSAO_MS / 1000 };
  }

  function validar(token) {
    const s = token && sessoes.get(token);
    if (!s) return null;
    if (s.expira < Date.now()) { sessoes.delete(token); return null; }
    const u = usuarios.get(s.email);
    return u ? publico(u) : null;
  }

  function sair(token) { sessoes.delete(token); }

  return { cadastrar, entrar, validar, sair, USUARIO_DEMO };
}

module.exports = { criarAuth };
