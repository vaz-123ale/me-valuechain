// Testes de casos de borda: regra "nota antes do pedido", período, paginação e agrupamento por mês.
const { auditarPedido } = require('../src/auditoria/auditoria');
const { indexarPorId } = require('../src/indice/contratos');
const { gerarBase, calcularTotalFatura } = require('../src/dados/gerador');
const { avaliarDeteccao } = require('../src/relatorio/metricas');
const { auditarBase } = require('../src/auditoria/auditoria');
const { criarIndices } = require('../src/indice/contratos');
const { paginar, dataValida, normalizarPeriodo, filtrarPorPeriodo, ocorrenciasPorMes } = require('../src/ocorrencias/consulta');

// ---------- Regra: nota emitida antes do pedido ----------
const contrato = { id: 'C1', versoes: [{ versao: 1, inicio: '2025-01-01', precoUnit: 10000, descontoPct: 0, freteCentavos: 0 }] };
const indices = { contratos: indexarPorId([contrato]) };
function pedidoComNota(dataNota, extra) {
  const total = calcularTotalFatura(10, 10000, 0, 0);
  return Object.assign({
    id: 'PB', fonte: 'sintetico', contratoId: 'C1', fornecedorId: 'F1', dataPedido: '2025-03-10', quantidade: 10,
    recebimentos: [{ id: 'R1', quantidade: 10, data: '2025-03-12' }],
    faturas: [{ id: 'NF1', recebimentoRef: 'R1', quantidade: 10, precoUnit: 10000, descontoPct: 0, freteCentavos: 0, total, data: dataNota }],
    pagamentos: [], excecoes: [],
  }, extra || {});
}
const cats = (p) => auditarPedido(p, indices).ocorrencias.map((o) => o.categoria);

console.assert(cats(pedidoComNota('2025-03-09')).includes('nota_antes_pedido'), 'nota um dia antes do pedido é sinalizada');
console.assert(!cats(pedidoComNota('2025-03-10')).includes('nota_antes_pedido'), 'nota no MESMO dia do pedido não é sinalizada');
console.assert(!cats(pedidoComNota('2025-03-11')).includes('nota_antes_pedido'), 'nota depois do pedido não é sinalizada');
console.assert(!cats(pedidoComNota(undefined)).includes('nota_antes_pedido'), 'nota sem data não quebra nem é sinalizada');
console.assert(!cats(pedidoComNota('')).includes('nota_antes_pedido'), 'data vazia não é sinalizada');
console.assert(cats(pedidoComNota('2025-03-09T23:59:00.000Z')).includes('nota_antes_pedido'), 'data com hora também é comparada pelo dia');
console.assert(!cats(pedidoComNota('2025-03-10T00:00:00.000Z')).includes('nota_antes_pedido'), 'data com hora no mesmo dia não é sinalizada');
console.assert(cats(pedidoComNota('2024-12-31')).includes('nota_antes_pedido'), 'nota do ano anterior (virada de ano) é sinalizada');

const semTotal = pedidoComNota('2025-03-01'); delete semTotal.faturas[0].total;
console.assert(!cats(semTotal).includes('nota_antes_pedido'), 'fatura sem total não gera ocorrência com valor indefinido');

const rAntes = auditarPedido(pedidoComNota('2025-03-05'), indices);
const oAntes = rAntes.ocorrencias.find((o) => o.categoria === 'nota_antes_pedido');
console.assert(oAntes && oAntes.valorCentavos === 100000, 'valor da ocorrência é o total da nota (R$ 1.000,00)');
console.assert(oAntes && oAntes.evidencia.indexOf('2025-03-05') !== -1 && oAntes.evidencia.indexOf('2025-03-10') !== -1, 'evidência cita a data da nota e a do pedido');
console.assert(rAntes.ocorrencias.length === 1, 'nota antes do pedido não gera outras divergências em pedido conforme');

// Fatura reprocessada (mesmo id) com data anterior: conta uma vez só.
const reproc = pedidoComNota('2025-03-05');
reproc.faturas.push(Object.assign({}, reproc.faturas[0]));
console.assert(auditarPedido(reproc, indices).ocorrencias.filter((o) => o.categoria === 'nota_antes_pedido').length === 1, 'reprocessada não duplica a ocorrência');

// Entrega parcial: só a nota anterior ao pedido é sinalizada.
const parcial = pedidoComNota('2025-03-11');
parcial.recebimentos.push({ id: 'R2', quantidade: 0, data: '2025-03-20' });
parcial.faturas.push({ id: 'NF2', recebimentoRef: 'R2', quantidade: 0, precoUnit: 10000, descontoPct: 0, freteCentavos: 0, total: 0, data: '2025-03-05' });
console.assert(!cats(parcial).includes('nota_antes_pedido'), 'nota anterior com valor zero (<= tolerância) é ignorada');

// ---------- Gerador e gabarito ----------
const base = gerarBase(1000, 123);
const insercoes = base.gabarito.erros.filter((e) => e.categoria === 'nota_antes_pedido');
console.assert(insercoes.length === 5, '50 por 10 mil pedidos => 5 em 1.000');
const porId = new Map(base.dados.pedidos.map((p) => [p.id, p]));
console.assert(insercoes.every((e) => { const p = porId.get(e.pedidoId); return p.faturas[0].data < p.dataPedido; }), 'todo caso do gabarito tem nota anterior ao pedido');
const conformes = base.dados.pedidos.filter((p) => !insercoes.some((e) => e.pedidoId === p.id));
console.assert(conformes.every((p) => p.faturas.every((f) => f.data >= p.dataPedido)), 'nenhum outro pedido (inclusive exceções legítimas) tem nota anterior ao pedido');

const idx = criarIndices(base.dados);
const aud = auditarBase(base.dados, idx);
const av = avaliarDeteccao(aud.ocorrencias, base.gabarito);
console.assert(av.fp === 0 && av.fn === 0, 'auditoria encontra todos os erros inseridos, sem falso positivo (' + av.fp + ' FP, ' + av.fn + ' FN)');
console.assert(base.dados.pedidos.length === 1000, 'tamanho da base preservado');
const pequena = gerarBase(10, 7);
console.assert(pequena.gabarito.erros.filter((e) => e.categoria === 'nota_antes_pedido').length === 0 || pequena.gabarito.erros.every((e) => e.pedidoId), 'base muito pequena não quebra (contagem arredondada)');

// ---------- Paginação ----------
const lista = Array.from({ length: 23 }, (_, i) => i + 1);
let pg = paginar(lista, 1, 10);
console.assert(pg.itens.length === 10 && pg.paginas === 3 && pg.total === 23, 'paginação básica');
pg = paginar(lista, 3, 10);
console.assert(pg.itens.length === 3 && pg.itens[0] === 21, 'última página parcial');
pg = paginar(lista, 99, 10);
console.assert(pg.itens.length === 0 && pg.pagina === 99 && pg.paginas === 3, 'página além do total devolve lista vazia, sem erro');
pg = paginar(lista, 0, 10);
console.assert(pg.pagina === 1, 'página 0 vira 1');
pg = paginar(lista, -4, 10);
console.assert(pg.pagina === 1, 'página negativa vira 1');
pg = paginar(lista, 'abc', 10);
console.assert(pg.pagina === 1, 'página não numérica vira 1');
pg = paginar(lista, 1.7, 10);
console.assert(pg.pagina === 1, 'página fracionária é arredondada para baixo');
console.assert(paginar(lista, 1, 1).porPagina === 5, 'itens por página abaixo de 5 sobe para 5');
console.assert(paginar(lista, 1, 5000).porPagina === 200, 'itens por página acima de 200 cai para 200');
console.assert(paginar(lista, 1, 'x').porPagina === 20, 'itens por página inválido usa o padrão 20');
console.assert(paginar(lista, 1, undefined).porPagina === 20, 'itens por página ausente usa o padrão 20');
console.assert(paginar(lista, 1, 0).porPagina === 20, 'itens por página zero usa o padrão 20');
console.assert(paginar(lista, 1, 10.9).porPagina === 10, 'itens por página fracionário é arredondado para baixo');
pg = paginar([], 1, 10);
console.assert(pg.total === 0 && pg.paginas === 1 && pg.itens.length === 0, 'lista vazia tem 1 página vazia');
pg = paginar(lista, 1, 23);
console.assert(pg.paginas === 1 && pg.itens.length === 23, 'exatamente uma página cheia');
console.assert(paginar(Array.from({ length: 20 }, (_, i) => i), 2, 10).paginas === 2, 'múltiplo exato não cria página extra vazia');
[10, 15, 25, 50, 100].forEach((n) => console.assert(paginar(lista, 1, n).porPagina === n, 'opção de ' + n + ' itens por página é respeitada'));

// ---------- Período ----------
console.assert(dataValida('2025-02-28') && dataValida('2024-02-29'), 'datas reais (inclusive 29/02 de ano bissexto)');
console.assert(!dataValida('2025-02-29') && !dataValida('2025-02-30') && !dataValida('2025-13-01') && !dataValida('2025-00-10'), 'datas impossíveis são rejeitadas');
console.assert(!dataValida('01/03/2025') && !dataValida('2025-3-1') && !dataValida('') && !dataValida(null) && !dataValida(20250301), 'formato fora de AAAA-MM-DD é rejeitado');

let per = normalizarPeriodo('', '');
console.assert(per.inicio === null && per.fim === null && !per.erro, 'sem período = sem limite');
per = normalizarPeriodo(undefined, undefined);
console.assert(per.inicio === null && per.fim === null, 'ausente = sem limite');
per = normalizarPeriodo('2025-03-01', '');
console.assert(per.inicio === '2025-03-01' && per.fim === null, 'só início');
per = normalizarPeriodo('', '2025-03-31');
console.assert(per.inicio === null && per.fim === '2025-03-31', 'só fim');
per = normalizarPeriodo('2025-03-10', '2025-03-10');
console.assert(!per.erro, 'início igual ao fim é válido (um único dia)');
console.assert(normalizarPeriodo('2025-04-01', '2025-03-01').erro, 'início depois do fim é erro');
console.assert(normalizarPeriodo('2025-02-30', '').erro, 'início impossível é erro');
console.assert(normalizarPeriodo('', 'banana').erro, 'fim inválido é erro');

const ocs = [
  { id: 'a', detectadaEm: '2025-02-28' }, { id: 'b', detectadaEm: '2025-03-01' }, { id: 'c', detectadaEm: '2025-03-15' },
  { id: 'd', detectadaEm: '2025-03-31' }, { id: 'e', detectadaEm: '2025-04-01' }, { id: 'f' }, { id: 'g', detectadaEm: '2025-03-31T22:00:00.000Z' },
];
const ids = (l) => l.map((o) => o.id).join('');
console.assert(ids(filtrarPorPeriodo(ocs, null, null)) === 'abcdefg', 'sem limites devolve tudo, até sem data');
console.assert(ids(filtrarPorPeriodo(ocs, '2025-03-01', '2025-03-31')) === 'bcdg', 'limites inclusivos (dia 1 e dia 31 entram) e sem data fica de fora');
console.assert(ids(filtrarPorPeriodo(ocs, '2025-03-15', '2025-03-15')) === 'c', 'período de um único dia');
console.assert(ids(filtrarPorPeriodo(ocs, '2025-04-01', null)) === 'e', 'só início');
console.assert(ids(filtrarPorPeriodo(ocs, null, '2025-02-28')) === 'a', 'só fim');
console.assert(ids(filtrarPorPeriodo(ocs, '2026-01-01', '2026-12-31')) === '', 'período sem ocorrências devolve lista vazia');
console.assert(filtrarPorPeriodo([], '2025-01-01', '2025-12-31').length === 0, 'lista vazia continua vazia');

// ---------- Ocorrências por mês ----------
let pm = ocorrenciasPorMes([]);
console.assert(pm.meses.length === 0 && pm.semData === 0, 'sem ocorrências: gráfico vazio');
pm = ocorrenciasPorMes([{ detectadaEm: '2025-01-10', valorCentavos: 100 }, { detectadaEm: '2025-01-31', valorCentavos: 50 }, { detectadaEm: '2025-04-02', valorCentavos: 10 }]);
console.assert(pm.meses.map((m) => m.mes).join() === '2025-01,2025-02,2025-03,2025-04', 'meses intermediários sem ocorrência aparecem');
console.assert(pm.meses[0].qtd === 2 && pm.meses[0].valorCentavos === 150 && pm.meses[1].qtd === 0 && pm.meses[3].qtd === 1, 'contagem e valor por mês');
pm = ocorrenciasPorMes([{ detectadaEm: '2025-12-31', valorCentavos: 1 }, { detectadaEm: '2026-01-01', valorCentavos: 1 }]);
console.assert(pm.meses.map((m) => m.mes).join() === '2025-12,2026-01', 'virada de ano em ordem cronológica');
pm = ocorrenciasPorMes([{ detectadaEm: '2026-01-05', valorCentavos: 1 }, { detectadaEm: '2025-11-05', valorCentavos: 1 }]);
console.assert(pm.meses.map((m) => m.mes).join() === '2025-11,2025-12,2026-01', 'entrada fora de ordem é ordenada');
pm = ocorrenciasPorMes([{ detectadaEm: '2025-05-05', valorCentavos: 1 }, { valorCentavos: 1 }, { detectadaEm: 'ontem', valorCentavos: 1 }, { detectadaEm: '2025-02-30', valorCentavos: 1 }]);
console.assert(pm.semData === 3 && pm.meses.length === 1, 'ocorrências sem data válida são contadas à parte');
pm = ocorrenciasPorMes([{ detectadaEm: '2025-05-05T23:59:59.000Z', valorCentavos: 1 }]);
console.assert(pm.meses.length === 1 && pm.meses[0].mes === '2025-05', 'data com hora entra no mês certo');
pm = ocorrenciasPorMes([{ detectadaEm: '2025-05-05' }]);
console.assert(pm.meses[0].valorCentavos === 0, 'valor ausente conta como zero');
const soma = ocorrenciasPorMes(aud.ocorrencias).meses.reduce((s, m) => s + m.qtd, 0);
console.assert(soma === aud.ocorrencias.length, 'a soma dos meses bate com o total de ocorrências da auditoria');
