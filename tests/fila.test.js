// Testes da fila feita do zero (requisito do enunciado). Silenciosos quando passam.
// A MESMA bateria roda contra a versão com funções (obrigatória) e a versão com class (extra).
const { criarFila } = require('../src/estruturas/fila');
const { criarFilaClasse, FilaClasse } = require('../src/estruturas/fila-classe');

function testarFila(criarFila, nome) {
  const f = criarFila();
  console.assert(f.estaVazia() === true, '[' + nome + '] fila nova deve estar vazia');
  console.assert(f.tamanho() === 0, '[' + nome + '] tamanho inicial 0');
  console.assert(f.desenfileirar() === undefined, '[' + nome + '] remover de fila vazia devolve undefined');
  console.assert(f.espiar() === undefined, '[' + nome + '] espiar fila vazia devolve undefined');

  console.assert(f.enfileirar('A') === 1, '[' + nome + '] enfileirar devolve novo tamanho');
  f.enfileirar('B');
  f.enfileirar('C');
  console.assert(f.tamanho() === 3, '[' + nome + '] tamanho 3 após três inserções');
  console.assert(f.espiar() === 'A', '[' + nome + '] espiar mostra o primeiro');
  console.assert(f.tamanho() === 3, '[' + nome + '] espiar não remove');
  console.assert(f.desenfileirar() === 'A', '[' + nome + '] FIFO: sai A');
  console.assert(f.desenfileirar() === 'B', '[' + nome + '] FIFO: sai B');
  f.enfileirar('D');
  console.assert(JSON.stringify(f.paraArray()) === '["C","D"]', '[' + nome + '] ordem preservada após intercalar');
  console.assert(f.desenfileirar() === 'C', '[' + nome + '] FIFO: sai C');
  console.assert(f.desenfileirar() === 'D', '[' + nome + '] FIFO: sai D');
  console.assert(f.estaVazia() && f.tamanho() === 0, '[' + nome + '] vazia após remover tudo');
  console.assert(f.desenfileirar() === undefined, '[' + nome + '] continua segura depois de esvaziar');

  // Reutilização após esvaziar (fim deve ter sido zerado corretamente).
  f.enfileirar(1); f.enfileirar(2);
  console.assert(f.desenfileirar() === 1 && f.tamanho() === 1, '[' + nome + '] reutilizável após esvaziar');

  // removerOnde: meio, início e fim.
  const g = criarFila();
  [1, 2, 3, 4].forEach((x) => g.enfileirar(x));
  console.assert(g.removerOnde((x) => x === 2) === 2, '[' + nome + '] remove do meio');
  console.assert(g.removerOnde((x) => x === 1) === 1, '[' + nome + '] remove do início');
  console.assert(g.removerOnde((x) => x === 4) === 4, '[' + nome + '] remove do fim');
  g.enfileirar(5);
  console.assert(JSON.stringify(g.paraArray()) === '[3,5]', '[' + nome + '] fim atualizado após remover o último');
  console.assert(g.removerOnde((x) => x === 99) === undefined, '[' + nome + '] remover inexistente devolve undefined');

  // Volume: 100 mil itens mantêm a ordem.
  const h = criarFila();
  for (let i = 0; i < 100000; i++) h.enfileirar(i);
  let ok = true;
  for (let i = 0; i < 100000; i++) if (h.desenfileirar() !== i) { ok = false; break; }
  console.assert(ok && h.estaVazia(), '[' + nome + '] ordem FIFO preservada em 100 mil itens');
}

testarFila(criarFila, 'funções');
testarFila(criarFilaClasse, 'class');

// Específico da versão com class: estado realmente privado e métodos compartilhados.
const f1 = new FilaClasse(), f2 = new FilaClasse();
f1.enfileirar('x');
console.assert(f1.inicio === undefined && Object.keys(f1).length === 0, '[class] campos privados não ficam expostos');
console.assert(f1.enfileirar === f2.enfileirar, '[class] métodos compartilhados pelo protótipo');
console.assert(criarFila().enfileirar !== criarFila().enfileirar, '[funções] cada fila cria suas próprias funções (closure)');
