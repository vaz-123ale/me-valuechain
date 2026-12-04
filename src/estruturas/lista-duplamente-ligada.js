// EXTRA do enunciado: lista DUPLAMENTE ligada, feita do zero (funções e objetos, sem classes).
// Cada nó aponta para o anterior e para o próximo, permitindo percorrer nos dois sentidos.
// Usada como livro-razão de cada nó da blockchain: navegar bloco a bloco para trás e para frente.

function criarListaDuplamenteLigada() {
  let cabeca = null;
  let cauda = null;
  let tamanho = 0;

  // O(1): insere no fim.
  function adicionar(valor) {
    const no = { valor: valor, anterior: cauda, proximo: null };
    if (cauda === null) cabeca = no;
    else cauda.proximo = no;
    cauda = no;
    tamanho++;
    return no;
  }

  // O(1): remove do fim (usado ao desfazer/ressincronizar).
  function removerUltimo() {
    if (cauda === null) return undefined;
    const valor = cauda.valor;
    cauda = cauda.anterior;
    if (cauda === null) cabeca = null;
    else cauda.proximo = null;
    tamanho--;
    return valor;
  }

  // O(n): percorre do início ao fim.
  function percorrer(fn) {
    let atual = cabeca;
    let i = 0;
    while (atual !== null) { fn(atual.valor, i, atual); atual = atual.proximo; i++; }
  }

  // O(n): percorre do fim ao início (o que a lista simples não consegue).
  function percorrerDoFim(fn) {
    let atual = cauda;
    let i = tamanho - 1;
    while (atual !== null) { fn(atual.valor, i, atual); atual = atual.anterior; i--; }
  }

  // O(min(i, n−i)): começa pela ponta mais próxima do índice.
  function noNaPosicao(indice) {
    if (!Number.isInteger(indice) || indice < 0 || indice >= tamanho) return null; // NaN ou fração não viram a cauda
    if (indice < tamanho / 2) {
      let atual = cabeca;
      for (let i = 0; i < indice; i++) atual = atual.proximo;
      return atual;
    }
    let atual = cauda;
    for (let i = tamanho - 1; i > indice; i--) atual = atual.anterior;
    return atual;
  }

  function paraArray() {
    const itens = [];
    percorrer(function (v) { itens.push(v); });
    return itens;
  }

  return {
    adicionar, removerUltimo, percorrer, percorrerDoFim, noNaPosicao, paraArray,
    primeiro: function () { return cabeca; },
    ultimo: function () { return cauda; },
    tamanho: function () { return tamanho; },
  };
}

module.exports = { criarListaDuplamenteLigada };
