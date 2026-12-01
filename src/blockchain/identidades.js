// Identidades dos participantes da rede permissionada: pares de chaves Ed25519
// (módulo crypto). A chave privada assina; a pública permite que qualquer nó
// confira a assinatura. As chaves ficam em data/estado/ (fora do Git).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PARTICIPANTES = [
  { id: 'no-comprador', nome: 'Empresa compradora', papel: 'Compras e financeiro do cliente' },
  { id: 'no-fornecedores', nome: 'Rede de fornecedores', papel: 'Representa os fornecedores' },
  { id: 'no-auditoria', nome: 'Auditoria independente', papel: 'Registra as decisões de análise' },
  { id: 'no-me', nome: 'Mercado Eletrônico', papel: 'Operador da plataforma' },
];

function carregarIdentidades(arquivo) {
  let salvas = {};
  try { salvas = JSON.parse(fs.readFileSync(arquivo, 'utf8')); } catch (e) { salvas = {}; }
  let mudou = false;
  const ids = new Map();
  PARTICIPANTES.forEach((p) => {
    if (!salvas[p.id]) {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
      salvas[p.id] = {
        publica: publicKey.export({ type: 'spki', format: 'pem' }),
        privada: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      };
      mudou = true;
    }
    ids.set(p.id, Object.assign({}, p, {
      chavePublica: crypto.createPublicKey(salvas[p.id].publica),
      chavePrivada: crypto.createPrivateKey(salvas[p.id].privada),
      chavePublicaPem: salvas[p.id].publica,
    }));
  });
  if (mudou && arquivo) {
    fs.mkdirSync(path.dirname(arquivo), { recursive: true });
    fs.writeFileSync(arquivo, JSON.stringify(salvas), { mode: 0o600 });
  }
  return ids;
}

// Identidades efêmeras (testes e benchmark): nada é gravado em disco.
function identidadesEfemeras() { return carregarIdentidades(null); }

function assinar(identidade, hashHex) {
  return crypto.sign(null, Buffer.from(hashHex, 'hex'), identidade.chavePrivada).toString('base64');
}

function conferirAssinatura(identidade, hashHex, assinaturaB64) {
  try { return crypto.verify(null, Buffer.from(hashHex, 'hex'), identidade.chavePublica, Buffer.from(assinaturaB64, 'base64')); } catch (e) { return false; }
}

module.exports = { PARTICIPANTES, carregarIdentidades, identidadesEfemeras, assinar, conferirAssinatura };
