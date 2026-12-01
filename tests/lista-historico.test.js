// Testes da lista ligada e do histórico encadeado por hashes.
const { criarListaLigada } = require('../src/estruturas/lista-ligada');
const { criarHistorico, HASH_INICIAL } = require('../src/historico/historico');
const { jsonCanonico } = require('../src/util/json-canonico');

const l = criarListaLigada();
console.assert(l.tamanho() === 0 && l.primeiro() === null, 'lista nova vazia');
l.adicionar('a'); l.adicionar('b'); l.adicionar('c');
console.assert(l.tamanho() === 3, 'tamanho 3');
console.assert(JSON.stringify(l.paraArray()) === '["a","b","c"]', 'ordem de inserção');
console.assert(l.primeiro().proximo.valor === 'b', 'encadeamento');
console.assert(l.ultimo().valor === 'c' && l.ultimo().proximo === null, 'cauda correta');
console.assert(l.buscarNo((v) => v === 'b').valor === 'b', 'busca de nó');
console.assert(l.buscarNo((v) => v === 'z') === null, 'busca inexistente devolve null');

// JSON canônico (recursivo): mesma informação, mesma serialização.
console.assert(jsonCanonico({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } }) === jsonCanonico({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }), 'ordem das chaves não importa');

function cadeia() {
  const h = criarHistorico();
  h.registrar('negociacao_aprovada', 'P1', '2025-01-01', { precoUnitCentavos: 10000, descontoPct: 5 });
  h.registrar('pedido_registrado', 'P1', '2025-01-02', { quantidade: 1000 });
  h.registrar('faturamento', 'P1', '2025-01-10', { totalCentavos: 10750000 });
  h.registrar('pedido_registrado', 'P2', '2025-01-03', { quantidade: 10 });
  h.fixarAncora();
  return h;
}

const h = cadeia();
console.assert(h.tamanho() === 4, 'quatro registros');
console.assert(h.pagina(0, 1)[0].hashAnterior === HASH_INICIAL, 'primeiro aponta para o hash inicial');
console.assert(h.pagina(1, 1)[0].hashAnterior === h.pagina(0, 1)[0].hash, 'segundo aponta para o primeiro');
console.assert(/^[0-9a-f]{64}$/.test(h.ultimo().hash), 'hash SHA-256 em hexadecimal');
console.assert(h.verificarTudo().valido === true, 'cadeia válida aprovada');
console.assert(h.verificarPedido('P1').valido === true && h.verificarPedido('P1').verificados === 3, 'verificação recursiva do pedido');
console.assert(cadeia().ultimo().hash === h.ultimo().hash, 'hashes determinísticos');

// Alteração simples do preço negociado: detectada.
h.simularAlteracao(0, 'simples');
let v = h.verificarTudo();
console.assert(v.valido === false && v.falhas[0].motivo === 'conteudo_alterado' && v.falhas[0].indice === 0, 'alteração simples detectada');
console.assert(h.verificarPedido('P1').valido === false, 'verificação recursiva detecta alteração');
console.assert(h.verificarPedido('P2').valido === true, 'outro pedido continua íntegro');
h.restaurar();
console.assert(h.verificarTudo().valido === true, 'restauração devolve a integridade');

// Alteração com recálculo do hash do registro: vínculo quebrado.
h.simularAlteracao(1, 'recalcular_registro');
v = h.verificarTudo();
console.assert(v.valido === false && v.falhas.some((f) => f.motivo === 'vinculo_quebrado'), 'recálculo isolado quebra o vínculo');
h.restaurar();

// Reescrita completa: só a âncora denuncia (limitação documentada).
h.simularAlteracao(1, 'reescrever_cadeia');
v = h.verificarTudo();
console.assert(v.valido === false && v.ancoraConfere === false && v.falhas.length === 1, 'reescrita completa detectada pela âncora');
h.restaurar();
console.assert(h.verificarTudo().valido === true, 'restaurada após reescrita');

// Regressão: campo numérico pequeno (versão 1) também precisa ser alterado de fato.
const pequeno = criarHistorico();
pequeno.registrar('negociacao_aprovada', 'P9', '2025-01-01', { versao: 1, descontoPct: 0 });
pequeno.registrar('pedido_registrado', 'P9', '2025-01-02', { quantidade: 5 });
pequeno.fixarAncora();
['simples', 'recalcular_registro', 'reescrever_cadeia'].forEach((modo) => {
  pequeno.simularAlteracao(0, modo);
  console.assert(pequeno.verificarTudo().valido === false, 'alteração em campo pequeno detectada: ' + modo);
  pequeno.restaurar();
});
