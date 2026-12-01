// EXTRA do enunciado: árvore binária de busca (BST), feita do zero com funções e objetos.
// Chave = valor em centavos. Cada nó guarda todos os itens com a mesma chave.
// Usada para filtrar ocorrências por FAIXA DE VALOR e percorrer por impacto.
// Inserção, busca de faixa e percursos são RECURSIVOS.
// Custo médio O(log n) por inserção; no pior caso (chaves já ordenadas) a árvore
// degenera em lista e vira O(n) — aqui as chaves chegam fora de ordem.

function criarArvoreBinaria() {
  let raiz = null;
  let tamanho = 0;

  function novoNo(chave, item) { return { chave, itens: [item], esquerda: null, direita: null }; }

  // Inserção recursiva. Caso-base: posição vazia recebe o novo nó.
  function inserirEm(no, chave, item) {
    if (no === null) return novoNo(chave, item);
    if (chave < no.chave) no.esquerda = inserirEm(no.esquerda, chave, item);
    else if (chave > no.chave) no.direita = inserirEm(no.direita, chave, item);
    else no.itens.push(item);
    return no;
  }

  function inserir(chave, item) {
    raiz = inserirEm(raiz, chave, item);
    tamanho++;
  }

  // Busca de faixa [min, max] com poda: só desce para o lado que pode ter resultados.
  function faixaEm(no, min, max, saida) {
    if (no === null) return saida;
    if (min < no.chave) faixaEm(no.esquerda, min, max, saida);
    if (min <= no.chave && no.chave <= max) no.itens.forEach((i) => saida.push(i));
    if (no.chave < max) faixaEm(no.direita, min, max, saida);
    return saida;
  }

  function buscarFaixa(min, max) {
    return faixaEm(raiz, min === undefined ? -Infinity : min, max === undefined ? Infinity : max, []);
  }

  // Percurso em ordem (crescente): esquerda, nó, direita.
  function emOrdemEm(no, fn) {
    if (no === null) return;
    emOrdemEm(no.esquerda, fn);
    no.itens.forEach((i) => fn(i, no.chave));
    emOrdemEm(no.direita, fn);
  }

  // Percurso decrescente com parada antecipada: fn devolve false para parar.
  function decrescenteEm(no, fn) {
    if (no === null) return true;
    if (!decrescenteEm(no.direita, fn)) return false;
    for (const i of no.itens) if (fn(i, no.chave) === false) return false;
    return decrescenteEm(no.esquerda, fn);
  }

  function alturaEm(no) {
    if (no === null) return 0;
    return 1 + Math.max(alturaEm(no.esquerda), alturaEm(no.direita));
  }

  function extremo(lado) {
    let no = raiz;
    if (!no) return undefined;
    while (no[lado]) no = no[lado];
    return no.chave;
  }

  return {
    inserir, buscarFaixa,
    emOrdem: (fn) => emOrdemEm(raiz, fn),
    emOrdemDecrescente: (fn) => { decrescenteEm(raiz, fn); },
    altura: () => alturaEm(raiz),
    tamanho: () => tamanho,
    menor: () => extremo('esquerda'),
    maior: () => extremo('direita'),
  };
}

module.exports = { criarArvoreBinaria };
