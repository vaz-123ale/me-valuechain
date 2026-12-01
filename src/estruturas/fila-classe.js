// EXTRA do enunciado: a mesma fila FIFO reescrita com `class`.
// A versão obrigatória (src/estruturas/fila.js) usa funções e objetos (closure).
// As duas têm a mesma interface e passam exatamente nos mesmos testes.
//
// Comparação:
//  • closure: o estado (inicio, fim, tamanho) fica escondido no escopo da função;
//  • class: o estado fica em campos privados (#), e os métodos vivem no protótipo,
//    compartilhados por todas as filas (cada fila de closure cria suas funções).

class NoFila {
  constructor(valor) {
    this.valor = valor;
    this.proximo = null;
  }
}

class FilaClasse {
  #inicio = null;
  #fim = null;
  #tamanho = 0;

  enfileirar(valor) {
    const no = new NoFila(valor);
    if (this.#fim === null) this.#inicio = no;
    else this.#fim.proximo = no;
    this.#fim = no;
    this.#tamanho++;
    return this.#tamanho;
  }

  desenfileirar() {
    if (this.#inicio === null) return undefined;
    const valor = this.#inicio.valor;
    this.#inicio = this.#inicio.proximo;
    if (this.#inicio === null) this.#fim = null;
    this.#tamanho--;
    return valor;
  }

  espiar() { return this.#inicio === null ? undefined : this.#inicio.valor; }

  estaVazia() { return this.#tamanho === 0; }

  tamanho() { return this.#tamanho; }

  paraArray() {
    const itens = [];
    for (let atual = this.#inicio; atual !== null; atual = atual.proximo) itens.push(atual.valor);
    return itens;
  }

  removerOnde(criterio) {
    let anterior = null;
    for (let atual = this.#inicio; atual !== null; anterior = atual, atual = atual.proximo) {
      if (criterio(atual.valor)) {
        if (anterior === null) this.#inicio = atual.proximo;
        else anterior.proximo = atual.proximo;
        if (atual === this.#fim) this.#fim = anterior;
        this.#tamanho--;
        return atual.valor;
      }
    }
    return undefined;
  }
}

// Mesma forma de criação da versão com funções, para trocar uma pela outra.
function criarFilaClasse() { return new FilaClasse(); }

module.exports = { FilaClasse, criarFilaClasse };
