// Fila (FIFO) implementada do zero com funções e objetos, sem classes.
// Cada nó guarda { valor, proximo }. Mantemos ponteiros para início e fim,
// por isso enfileirar e desenfileirar custam O(1) (Array.shift custaria O(n)).

function criarNo(valor) {
  return { valor: valor, proximo: null };
}

function criarFila() {
  let inicio = null;
  let fim = null;
  let tamanho = 0;

  // O(1): o novo nó entra no fim.
  function enfileirar(valor) {
    const no = criarNo(valor);
    if (fim === null) {
      inicio = no;
    } else {
      fim.proximo = no;
    }
    fim = no;
    tamanho++;
    return tamanho;
  }

  // O(1): sai o nó do início. Fila vazia devolve undefined.
  function desenfileirar() {
    if (inicio === null) return undefined;
    const valor = inicio.valor;
    inicio = inicio.proximo;
    if (inicio === null) fim = null;
    tamanho--;
    return valor;
  }

  // O(1): consulta o primeiro sem remover.
  function espiar() {
    return inicio === null ? undefined : inicio.valor;
  }

  function estaVazia() {
    return tamanho === 0;
  }

  function obterTamanho() {
    return tamanho;
  }

  // O(n): cópia para array, útil para exibir a fila sem alterá-la.
  function paraArray() {
    const itens = [];
    let atual = inicio;
    while (atual !== null) {
      itens.push(atual.valor);
      atual = atual.proximo;
    }
    return itens;
  }

  // O(n): remove o primeiro item que satisfaz o critério (ex.: ocorrência
  // descartada antes de ser analisada). Devolve o valor removido ou undefined.
  function removerOnde(criterio) {
    let anterior = null;
    let atual = inicio;
    while (atual !== null) {
      if (criterio(atual.valor)) {
        if (anterior === null) inicio = atual.proximo;
        else anterior.proximo = atual.proximo;
        if (atual === fim) fim = anterior;
        tamanho--;
        return atual.valor;
      }
      anterior = atual;
      atual = atual.proximo;
    }
    return undefined;
  }

  return {
    enfileirar,
    desenfileirar,
    espiar,
    estaVazia,
    tamanho: obterTamanho,
    paraArray,
    removerOnde,
  };
}

module.exports = { criarFila };
