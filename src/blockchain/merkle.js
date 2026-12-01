// Árvore de Merkle com RECURSÃO.
// A raiz resume todas as transações de um bloco em um único hash: mudar
// qualquer transação muda a raiz. A "prova de inclusão" mostra que uma
// transação está no bloco usando só log2(n) hashes.
const crypto = require('crypto');

function sha256(texto) {
  return crypto.createHash('sha256').update(texto).digest('hex');
}

// Caso-base: um único hash é a raiz. Passo: combina pares e sobe um nível.
// Número ímpar de nós: o último é duplicado (convenção do Bitcoin).
function calcularRaiz(hashes) {
  if (hashes.length === 0) return sha256('');
  if (hashes.length === 1) return hashes[0];
  const nivel = [];
  for (let i = 0; i < hashes.length; i += 2) {
    const esquerda = hashes[i];
    const direita = i + 1 < hashes.length ? hashes[i + 1] : hashes[i];
    nivel.push(sha256(esquerda + direita));
  }
  return calcularRaiz(nivel);
}

// Prova de inclusão (recursiva): lista de irmãos do caminho até a raiz.
function gerarProva(hashes, indice, caminho) {
  caminho = caminho || [];
  if (hashes.length <= 1) return caminho;
  const ehDireita = indice % 2 === 1;
  const irmao = ehDireita ? indice - 1 : (indice + 1 < hashes.length ? indice + 1 : indice);
  caminho.push({ hash: hashes[irmao], lado: ehDireita ? 'esquerda' : 'direita' });
  const nivel = [];
  for (let i = 0; i < hashes.length; i += 2) nivel.push(sha256(hashes[i] + (i + 1 < hashes.length ? hashes[i + 1] : hashes[i])));
  return gerarProva(nivel, Math.floor(indice / 2), caminho);
}

// Refaz o caminho a partir da folha e compara com a raiz.
function verificarProva(folha, prova, raiz) {
  const calculada = prova.reduce((atual, passo) => (passo.lado === 'esquerda' ? sha256(passo.hash + atual) : sha256(atual + passo.hash)), folha);
  return calculada === raiz;
}

module.exports = { calcularRaiz, gerarProva, verificarProva, sha256 };
