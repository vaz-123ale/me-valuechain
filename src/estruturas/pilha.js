// Pilha (LIFO — o último a entrar é o primeiro a sair) feita do zero,
// com funções e objetos, sem classes, no mesmo padrão da fila.js.
// Uso planejado: guardar as decisões do analista para o botão
// "Desfazer última decisão" — a decisão mais recente é a primeira a ser desfeita.
//
// Cada nó guarda { valor, abaixo }: o valor e o nó que está logo embaixo dele.
// Mantemos só o ponteiro do topo. Empilhar e desempilhar mexem apenas no topo,
// por isso custam O(1), sem precisar percorrer a pilha.

function criarNo(valor, abaixo) {
  return { valor: valor, abaixo: abaixo };
}

function criarPilha() {
  let topo = null;
  let tamanho = 0;

  // O(1): o novo nó entra em cima do topo atual e passa a ser o topo.
  // Devolve o novo tamanho (mesmo comportamento de fila.enfileirar).
  function empilhar(valor) {
    topo = criarNo(valor, topo);
    tamanho++;
    return tamanho;
  }

  // O(1): remove e devolve o item do topo. Pilha vazia devolve undefined.
  function desempilhar() {
    if (topo === null) return undefined;
    const valor = topo.valor;
    topo = topo.abaixo;
    tamanho--;
    return valor;
  }

  // O(1): consulta o item do topo sem remover.
  function espiar() {
    return topo === null ? undefined : topo.valor;
  }

  // O(1)
  function estaVazia() {
    return tamanho === 0;
  }

  // O(1): o tamanho é guardado num contador, não é preciso contar os nós.
  function obterTamanho() {
    return tamanho;
  }

  // O(n): cópia para array do TOPO para o FUNDO, útil para exibir sem alterar a pilha.
  function paraArray() {
    const itens = [];
    let atual = topo;
    while (atual !== null) {
      itens.push(atual.valor);
      atual = atual.abaixo;
    }
    return itens;
  }

  return {
    empilhar,
    desempilhar,
    espiar,
    topo: espiar, // nome alternativo citado na tarefa: topo() faz o mesmo que espiar()
    estaVazia,
    tamanho: obterTamanho,
    paraArray,
  };
}

module.exports = { criarPilha };
