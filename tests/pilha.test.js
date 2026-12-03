// Testes da pilha feita do zero (src/estruturas/pilha.js). Silenciosos quando passam.
const { criarPilha } = require('../src/estruturas/pilha');

// ---------- Pilha nova ----------
const p = criarPilha();
console.assert(p.estaVazia() === true, 'pilha nova deve estar vazia');
console.assert(p.tamanho() === 0, 'tamanho inicial 0');
console.assert(p.desempilhar() === undefined, 'desempilhar pilha vazia devolve undefined');
console.assert(p.espiar() === undefined, 'espiar pilha vazia devolve undefined');
console.assert(p.tamanho() === 0, 'desempilhar pilha vazia não deixa o tamanho negativo');

// ---------- Ordem LIFO ----------
console.assert(p.empilhar('A') === 1, 'empilhar devolve o novo tamanho');
p.empilhar('B');
p.empilhar('C');
console.assert(p.tamanho() === 3, 'tamanho 3 após três inserções');
console.assert(p.estaVazia() === false, 'pilha com itens não está vazia');
console.assert(p.espiar() === 'C', 'espiar mostra o último que entrou');
console.assert(p.topo() === 'C', 'topo() é o mesmo que espiar()');
console.assert(p.tamanho() === 3, 'espiar não remove');
console.assert(JSON.stringify(p.paraArray()) === '["C","B","A"]', 'paraArray vai do topo para o fundo');
console.assert(p.tamanho() === 3, 'paraArray não altera a pilha');
console.assert(p.desempilhar() === 'C', 'LIFO: sai C primeiro');
console.assert(p.desempilhar() === 'B', 'LIFO: depois sai B');
p.empilhar('D');
console.assert(p.espiar() === 'D', 'item empilhado depois de desempilhar vira o topo');
console.assert(p.desempilhar() === 'D', 'LIFO: sai D');
console.assert(p.desempilhar() === 'A', 'LIFO: sai A por último');
console.assert(p.estaVazia() && p.tamanho() === 0, 'vazia após remover tudo');
console.assert(p.desempilhar() === undefined, 'continua segura depois de esvaziar');

// ---------- Reutilização depois de esvaziar ----------
p.empilhar(1); p.empilhar(2);
console.assert(p.desempilhar() === 2 && p.tamanho() === 1, 'reutilizável após esvaziar');

// ---------- Valores "falsos" também são guardados ----------
// Só a pilha vazia devolve undefined; 0, '' e null são itens válidos.
const q = criarPilha();
q.empilhar(0); q.empilhar(''); q.empilhar(null);
console.assert(q.desempilhar() === null, 'null é desempilhado como valor');
console.assert(q.desempilhar() === '', 'string vazia é desempilhada como valor');
console.assert(q.desempilhar() === 0, 'zero é desempilhado como valor');
console.assert(q.estaVazia(), 'vazia depois dos valores falsos');

// ---------- Uso como "desfazer": guarda a decisão e o estado anterior ----------
const decisoes = criarPilha();
decisoes.empilhar({ ocorrenciaId: 'P1:frete_indevido', de: 'em_analise', para: 'confirmada' });
decisoes.empilhar({ ocorrenciaId: 'P2:preco_divergente', de: 'em_analise', para: 'descartada' });
const ultima = decisoes.desempilhar();
console.assert(ultima.ocorrenciaId === 'P2:preco_divergente' && ultima.de === 'em_analise', 'desfazer pega a decisão mais recente e o estado de antes');
console.assert(decisoes.espiar().ocorrenciaId === 'P1:frete_indevido', 'a decisão anterior fica pronta para o próximo desfazer');

// ---------- Pilhas independentes ----------
const a = criarPilha(), b = criarPilha();
a.empilhar('x');
console.assert(b.estaVazia() && a.tamanho() === 1, 'cada pilha tem o seu próprio estado (closure)');
console.assert(typeof a.topo === 'function' && a.abaixo === undefined, 'os nós internos não ficam expostos: topo é uma função, não o nó');

// ---------- Volume: 100 mil itens saem na ordem inversa ----------
const v = criarPilha();
for (let i = 0; i < 100000; i++) v.empilhar(i);
let ok = true;
for (let i = 99999; i >= 0; i--) if (v.desempilhar() !== i) { ok = false; break; }
console.assert(ok && v.estaVazia(), 'ordem LIFO preservada em 100 mil itens');
