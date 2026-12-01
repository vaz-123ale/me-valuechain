// Testes da fila feita do zero (requisito do enunciado). Silenciosos quando passam.
const { criarFila } = require('../src/estruturas/fila');

const f = criarFila();
console.assert(f.estaVazia() === true, 'fila nova deve estar vazia');
console.assert(f.tamanho() === 0, 'tamanho inicial 0');
console.assert(f.desenfileirar() === undefined, 'remover de fila vazia devolve undefined');
console.assert(f.espiar() === undefined, 'espiar fila vazia devolve undefined');

console.assert(f.enfileirar('A') === 1, 'enfileirar devolve novo tamanho');
f.enfileirar('B');
f.enfileirar('C');
console.assert(f.tamanho() === 3, 'tamanho 3 após três inserções');
console.assert(f.espiar() === 'A', 'espiar mostra o primeiro');
console.assert(f.tamanho() === 3, 'espiar não remove');
console.assert(f.desenfileirar() === 'A', 'FIFO: sai A');
console.assert(f.desenfileirar() === 'B', 'FIFO: sai B');
f.enfileirar('D');
console.assert(JSON.stringify(f.paraArray()) === '["C","D"]', 'ordem preservada após intercalar');
console.assert(f.desenfileirar() === 'C', 'FIFO: sai C');
console.assert(f.desenfileirar() === 'D', 'FIFO: sai D');
console.assert(f.estaVazia() && f.tamanho() === 0, 'vazia após remover tudo');
console.assert(f.desenfileirar() === undefined, 'continua segura depois de esvaziar');

// Reutilização após esvaziar (fim deve ter sido zerado corretamente).
f.enfileirar(1); f.enfileirar(2);
console.assert(f.desenfileirar() === 1 && f.tamanho() === 1, 'reutilizável após esvaziar');

// removerOnde: meio, início e fim.
const g = criarFila();
[1, 2, 3, 4].forEach((x) => g.enfileirar(x));
console.assert(g.removerOnde((x) => x === 2) === 2, 'remove do meio');
console.assert(g.removerOnde((x) => x === 1) === 1, 'remove do início');
console.assert(g.removerOnde((x) => x === 4) === 4, 'remove do fim');
g.enfileirar(5);
console.assert(JSON.stringify(g.paraArray()) === '[3,5]', 'fim atualizado após remover o último');
console.assert(g.removerOnde((x) => x === 99) === undefined, 'remover inexistente devolve undefined');

// Volume: 100 mil itens mantêm a ordem.
const h = criarFila();
for (let i = 0; i < 100000; i++) h.enfileirar(i);
let ok = true;
for (let i = 0; i < 100000; i++) if (h.desenfileirar() !== i) { ok = false; break; }
console.assert(ok && h.estaVazia(), 'ordem FIFO preservada em 100 mil itens');
