// Lista ligada simples feita do zero (funções e objetos, sem classes).
// Usada como base do histórico verificável: cada nó aponta para o próximo.

function criarListaLigada() {
  let cabeca = null;
  let cauda = null;
  let tamanho = 0;

  // O(1): insere no fim graças ao ponteiro de cauda. Devolve o nó criado.
  function adicionar(valor) {
    const no = { valor: valor, proximo: null };
    if (cauda === null) cabeca = no;
    else cauda.proximo = no;
    cauda = no;
    tamanho++;
    return no;
  }

  // O(n): percorre do início ao fim chamando fn(valor, indice, no).
  function percorrer(fn) {
    let atual = cabeca;
    let i = 0;
    while (atual !== null) {
      fn(atual.valor, i, atual);
      atual = atual.proximo;
      i++;
    }
  }

  // O(n): primeiro nó cujo valor satisfaz o critério.
  function buscarNo(criterio) {
    let atual = cabeca;
    while (atual !== null) {
      if (criterio(atual.valor)) return atual;
      atual = atual.proximo;
    }
    return null;
  }

  function paraArray() {
    const itens = [];
    percorrer(function (v) { itens.push(v); });
    return itens;
  }

  return {
    adicionar,
    percorrer,
    buscarNo,
    paraArray,
    primeiro: function () { return cabeca; },
    ultimo: function () { return cauda; },
    tamanho: function () { return tamanho; },
  };
}

module.exports = { criarListaLigada };
