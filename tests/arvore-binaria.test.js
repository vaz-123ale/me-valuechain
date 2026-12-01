// Testes da árvore binária de busca (extra do enunciado).
const { criarArvoreBinaria } = require('../src/estruturas/arvore-binaria');

const a = criarArvoreBinaria();
console.assert(a.tamanho() === 0 && a.altura() === 0 && a.menor() === undefined, 'árvore vazia');
console.assert(a.buscarFaixa(0, 100).length === 0, 'faixa em árvore vazia');

[50, 30, 70, 20, 40, 60, 80, 40].forEach((v, i) => a.inserir(v, 'item' + i));
console.assert(a.tamanho() === 8, 'conta inclusive chaves repetidas');
console.assert(a.altura() === 3, 'altura de uma árvore balanceada de 7 chaves');
console.assert(a.menor() === 20 && a.maior() === 80, 'menor e maior chave');

const ordem = [];
a.emOrdem((item, chave) => ordem.push(chave));
console.assert(ordem.join() === '20,30,40,40,50,60,70,80', 'percurso em ordem é crescente');

const desc = [];
a.emOrdemDecrescente((item, chave) => { desc.push(chave); return desc.length < 3; });
console.assert(desc.join() === '80,70,60', 'percurso decrescente com parada antecipada');

const faixa = a.buscarFaixa(35, 65).map((i) => i).sort();
console.assert(faixa.length === 4 && faixa.indexOf('item4') !== -1 && faixa.indexOf('item7') !== -1, 'faixa [35, 65] inclui as duas chaves 40, 50 e 60');
console.assert(a.buscarFaixa(40, 40).length === 2, 'faixa de um único valor com repetição');
console.assert(a.buscarFaixa(81, 1000).length === 0 && a.buscarFaixa(undefined, 20).length === 1, 'faixas nas bordas e abertas');

// Árvore degenerada (chaves ordenadas) continua correta, só mais alta.
const d = criarArvoreBinaria();
for (let i = 1; i <= 50; i++) d.inserir(i, i);
console.assert(d.altura() === 50 && d.buscarFaixa(10, 12).length === 3, 'inserção ordenada degenera mas mantém o resultado');

// Comparação com filtro em array para valores aleatórios.
const valores = Array.from({ length: 2000 }, (_, i) => (i * 7919) % 10007);
const b = criarArvoreBinaria();
valores.forEach((v) => b.inserir(v, v));
const esperado = valores.filter((v) => v >= 3000 && v <= 4000).sort((x, y) => x - y).join();
console.assert(b.buscarFaixa(3000, 4000).sort((x, y) => x - y).join() === esperado, 'mesmo resultado que filter no array');
