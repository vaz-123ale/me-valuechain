// Autenticação: senhas com scrypt + sal (módulo crypto), sessões em token
// assinado (HMAC-SHA256), bloqueio temporário após tentativas falhas.
// Sem dependências externas.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { lerJson, salvarJson, DIR_ESTADO, NA_VERCEL } = require('../sistema');

const ARQ_USUARIOS = path.join(DIR_ESTADO, 'usuarios.json');
const ARQ_SEGREDO = path.join(DIR_ESTADO, 'segredo-sessao');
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

// Segredo que assina os tokens de sessão.
// 1) VC_SEGREDO (variável de ambiente), se existir;
// 2) na Vercel, sem a variável: derivado do projeto, igual em todas as instâncias
//    (lá o cadastro fica desligado e só existe a conta de demonstração, cuja senha é pública);
// 3) localmente: aleatório, gerado uma vez e guardado em data/estado.
function obterSegredo() {
  if (process.env.VC_SEGREDO) return process.env.VC_SEGREDO;
  if (NA_VERCEL) return crypto.createHash('sha256').update('me-valuechain|' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'demo')).digest('hex');
  try { return fs.readFileSync(ARQ_SEGREDO, 'utf8').trim(); } catch (e) { /* ainda não existe */ }
  const novo = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(DIR_ESTADO, { recursive: true });
  fs.writeFileSync(ARQ_SEGREDO, novo, { mode: 0o600 });
  return novo;
}

function criarAuth() {
  const usuarios = new Map(lerJson(ARQ_USUARIOS, []).map((u) => [u.email, u]));
  const encerradas = new Set(); // tokens de quem saiu antes de expirar
  const tentativas = new Map();
  const segredo = obterSegredo();

  function salvar() { salvarJson(ARQ_USUARIOS, Array.from(usuarios.values())); }

  function assinar(conteudo) { return crypto.createHmac('sha256', segredo).update(conteudo).digest('base64url'); }

  function cadastrar(nome, email, senha, sigla, interno) {
    if (NA_VERCEL && !interno) return { ok: false, erro: 'Na versão online use a conta de demonstração (botão "Preencher automaticamente"). O cadastro funciona ao rodar localmente.' };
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

  if (!usuarios.has(USUARIO_DEMO.email)) cadastrar(USUARIO_DEMO.nome, USUARIO_DEMO.email, USUARIO_DEMO.senha, USUARIO_DEMO.sigla, true);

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
    // Token = dados.assinatura; dados = e-mail, validade e um valor aleatório.
    const dados = Buffer.from(JSON.stringify({ e: u.email, x: agora + DURACAO_SESSAO_MS, n: crypto.randomBytes(8).toString('hex') })).toString('base64url');
    return { ok: true, token: dados + '.' + assinar(dados), usuario: publico(u), maxAge: DURACAO_SESSAO_MS / 1000 };
  }

  function validar(token) {
    if (!token || encerradas.has(token)) return null;
    const [dados, assinatura] = String(token).split('.');
    if (!dados || !assinatura) return null;
    const esperada = Buffer.from(assinar(dados));
    const recebida = Buffer.from(assinatura);
    if (esperada.length !== recebida.length || !crypto.timingSafeEqual(esperada, recebida)) return null;
    let s;
    try { s = JSON.parse(Buffer.from(dados, 'base64url').toString('utf8')); } catch (e) { return null; }
    if (!s || s.x < Date.now()) return null;
    const u = usuarios.get(s.e);
    return u ? publico(u) : null;
  }

  function sair(token) { if (token) encerradas.add(token); }

  return { cadastrar, entrar, validar, sair, USUARIO_DEMO };
}

module.exports = { criarAuth };
