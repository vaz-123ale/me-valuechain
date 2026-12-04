// Testes da lista duplamente ligada, da árvore de Merkle e da blockchain permissionada.
const { criarListaDuplamenteLigada } = require('../src/estruturas/lista-duplamente-ligada');
const { calcularRaiz, gerarProva, verificarProva, sha256 } = require('../src/blockchain/merkle');
const { identidadesEfemeras, assinar, conferirAssinatura } = require('../src/blockchain/identidades');
const { criarRede } = require('../src/blockchain/blockchain');

// Lista duplamente ligada
const l = criarListaDuplamenteLigada();
console.assert(l.tamanho() === 0 && l.removerUltimo() === undefined, 'lista dupla vazia');
['a', 'b', 'c', 'd'].forEach((x) => l.adicionar(x));
const ida = [], volta = [];
l.percorrer((v) => ida.push(v));
l.percorrerDoFim((v) => volta.push(v));
console.assert(ida.join('') === 'abcd' && volta.join('') === 'dcba', 'percorre nos dois sentidos');
console.assert(l.noNaPosicao(1).valor === 'b' && l.noNaPosicao(3).valor === 'd' && l.noNaPosicao(9) === null, 'acesso por posição pelas duas pontas');
console.assert(l.noNaPosicao(2).anterior.valor === 'b' && l.noNaPosicao(2).proximo.valor === 'd', 'ponteiros anterior e próximo');
console.assert(l.removerUltimo() === 'd' && l.ultimo().proximo === null && l.tamanho() === 3, 'remove do fim');
l.removerUltimo(); l.removerUltimo(); l.removerUltimo();
console.assert(l.primeiro() === null && l.ultimo() === null, 'esvazia corretamente');

// Merkle (recursivo)
const folhas = ['t1', 't2', 't3', 't4', 't5'].map(sha256);
const raiz = calcularRaiz(folhas);
console.assert(calcularRaiz([folhas[0]]) === folhas[0], 'caso-base: uma folha é a raiz');
console.assert(raiz === calcularRaiz(folhas.slice()), 'raiz determinística');
console.assert(raiz !== calcularRaiz([folhas[0], folhas[1], folhas[2], folhas[3], sha256('outra')]), 'mudar uma folha muda a raiz');
for (let i = 0; i < folhas.length; i++) console.assert(verificarProva(folhas[i], gerarProva(folhas, i), raiz), 'prova de inclusão válida para a folha ' + i);
console.assert(!verificarProva(sha256('intrusa'), gerarProva(folhas, 2), raiz), 'folha intrusa não passa na prova');

// Assinaturas
const ids = identidadesEfemeras();
const h = sha256('bloco');
const sig = assinar(ids.get('no-me'), h);
console.assert(conferirAssinatura(ids.get('no-me'), h, sig), 'assinatura confere com a chave certa');
console.assert(!conferirAssinatura(ids.get('no-auditoria'), h, sig), 'assinatura não confere com outra chave');
console.assert(!conferirAssinatura(ids.get('no-me'), sha256('outro'), sig), 'assinatura não serve para outro conteúdo');

// Rede
const rede = criarRede(ids, { tamanhoBloco: 4 });
rede.criarGenese();
for (let i = 1; i <= 10; i++) rede.submeter('no-me', 'registro_pedido', 'P' + i, '2025-01-0' + (i % 9 + 1), { valor: i * 100 });
const fechados = rede.fecharTudo(false);
console.assert(fechados.length === 3 && fechados.every((b) => b.aceito && b.aprovados === 4), '10 transações em 3 blocos, todos com 4 votos');
let v = rede.verificarRede(true);
console.assert(v.valida && v.nos.every((n) => n.altura === 3), 'rede íntegra e nós na mesma altura');
console.assert(new Set(fechados.map((b) => b.validador)).size === 3, 'validador muda a cada bloco (rodízio)');

const p = rede.prova('P6');
console.assert(p && p[0].valida && p[0].assinaturaValida, 'prova de inclusão de um pedido');
console.assert(rede.prova('NAO-EXISTE') === null, 'pedido inexistente não tem prova');

rede.adulterar('no-fornecedores', 2, 'conteudo');
v = rede.verificarRede(false);
console.assert(!v.valida && v.temQuorum && v.divergentes.join() === 'no-fornecedores', 'adulteração simples isola o nó');
rede.ressincronizar('no-fornecedores');
console.assert(rede.verificarRede(true).valida, 'ressincronização restaura a rede');

rede.adulterar('no-comprador', 1, 'refazer');
v = rede.verificarRede(false);
const falha = v.nos.find((n) => n.no === 'no-comprador').falhas[0];
console.assert(!v.valida && /assinatura do validador/.test(falha.motivo), 'refazer hashes não engana: falta a chave privada');
rede.ressincronizar('no-comprador');

['fora_da_vez', 'assinatura_falsa', 'transacao_adulterada'].forEach((tipo) => {
  const r = rede.tentarBlocoMalicioso(tipo);
  console.assert(!r.aceito && r.aprovados === 0, 'bloco malicioso recusado: ' + tipo);
});
console.assert(rede.verificarRede(false).valida && rede.estado().participantes[0].altura === 3, 'blocos recusados não entram');

let recusou = false;
try { rede.submeter('no-intruso', 'x', 'P1', '2025-01-01', {}); } catch (e) { recusou = true; }
console.assert(recusou, 'participante não autorizado não submete transação');

// Revisão com IA (Codex): posição inválida não pode devolver a cauda.
console.assert(l.noNaPosicao(NaN) === null && l.noNaPosicao(1.5) === null && l.noNaPosicao('x') === null, 'posição inválida devolve null');
