// Testes do motor de auditoria (centavos, regras e exceções legítimas).
const { auditarPedido } = require('../src/auditoria/auditoria');
const { buscarVersaoVigente, indexarPorId, buscarSequencial } = require('../src/indice/contratos');
const { gerarBase, calcularTotalFatura } = require('../src/dados/gerador');
const { criarGestorOcorrencias } = require('../src/ocorrencias/ocorrencias');
const { auditarCasoBpi } = require('../src/auditoria/auditoria-bpi');

// Exemplo da proposta: 1.000 un. a R$100 com 5% de desconto e frete grátis,
// faturadas a R$105, sem desconto e com R$2.500 de frete => R$12.500.
const contrato = { id: 'C1', versoes: [{ versao: 1, inicio: '2025-01-01', precoUnit: 10000, descontoPct: 5, freteCentavos: 0 }] };
const indices = { contratos: indexarPorId([contrato]) };
function pedidoBase(fatura) {
  return {
    id: 'PX', fonte: 'sintetico', contratoId: 'C1', fornecedorId: 'F1', dataPedido: '2025-03-01', quantidade: 1000,
    recebimentos: [{ id: 'R1', quantidade: 1000, data: '2025-03-05' }],
    faturas: [Object.assign({ id: 'NF1', recebimentoRef: 'R1', quantidade: 1000, precoUnit: 10000, descontoPct: 5, freteCentavos: 0, data: '2025-03-06' }, fatura)],
    pagamentos: [], excecoes: [],
  };
}
const exemplo = pedidoBase({ precoUnit: 10500, descontoPct: 0, freteCentavos: 250000 });
exemplo.faturas[0].total = calcularTotalFatura(1000, 10500, 0, 250000);
let r = auditarPedido(exemplo, indices);
const porCat = Object.fromEntries(r.ocorrencias.map((o) => [o.categoria, o.valorCentavos]));
console.assert(porCat.preco_divergente === 500000, 'diferença de preço R$ 5.000,00');
console.assert(porCat.desconto_nao_aplicado === 500000, 'desconto não aplicado R$ 5.000,00');
console.assert(porCat.frete_indevido === 250000, 'frete indevido R$ 2.500,00');
console.assert(r.ocorrencias.reduce((s, o) => s + o.valorCentavos, 0) === 1250000, 'divergência total R$ 12.500,00');
console.assert(exemplo.faturas[0].total - r.esperadoCentavos === 1250000, 'total faturado − esperado = R$ 12.500,00, sem dupla contagem');
console.assert(r.ocorrencias.every((o) => o.nivel === 'suspeita'), 'divergência nasce como suspeita, não como erro confirmado');
console.assert(r.ocorrencias.every((o) => o.detectadaEm === '2025-03-06'), 'data de detecção é a do último documento (a nota)');

// Pedido conforme e evento reprocessado (mesmo id) não geram ocorrência.
const conforme = pedidoBase({});
conforme.faturas[0].total = calcularTotalFatura(1000, 10000, 5, 0);
conforme.faturas.push(Object.assign({}, conforme.faturas[0]));
conforme.pagamentos.push({ id: 'PG1', faturaId: 'NF1', valor: conforme.faturas[0].total });
r = auditarPedido(conforme, indices);
console.assert(r.ocorrencias.length === 0 && r.reprocessados === 1, 'reprocessamento ignorado via Set');

// Fatura duplicada (outro id, mesma entrega) e pagamento em dobro.
const dup = pedidoBase({});
dup.faturas[0].total = calcularTotalFatura(1000, 10000, 5, 0);
dup.faturas.push(Object.assign({}, dup.faturas[0], { id: 'NF1B' }));
dup.pagamentos.push({ id: 'PG1', faturaId: 'NF1', valor: 9500000 }, { id: 'PG2', faturaId: 'NF1', valor: 9500000 });
r = auditarPedido(dup, indices);
console.assert(r.ocorrencias.some((o) => o.categoria === 'cobranca_duplicada'), 'fatura duplicada detectada');
console.assert(r.ocorrencias.some((o) => o.categoria === 'pagamento_duplicado'), 'pagamento duplicado detectado');

// Busca binária recursiva da versão vigente.
const versoes = [{ versao: 1, inicio: '2025-01-01' }, { versao: 2, inicio: '2025-06-01' }, { versao: 3, inicio: '2025-09-01' }];
console.assert(buscarVersaoVigente(versoes, '2025-03-10').versao === 1, 'versão 1 em março');
console.assert(buscarVersaoVigente(versoes, '2025-06-01').versao === 2, 'versão 2 no primeiro dia');
console.assert(buscarVersaoVigente(versoes, '2025-12-31').versao === 3, 'versão 3 no fim do ano');
console.assert(buscarVersaoVigente(versoes, '2024-12-31') === null, 'sem versão antes do início');
console.assert(buscarSequencial(versoes.map((v) => ({ id: 'v' + v.versao })), 'v2').id === 'v2', 'busca sequencial');

// Gerador reproduzível e gabarito separado.
const a = gerarBase(500), b = gerarBase(500);
console.assert(JSON.stringify(a.dados) === JSON.stringify(b.dados), 'mesma semente, mesma base');
console.assert(JSON.stringify(gerarBase(500, 7).dados) !== JSON.stringify(a.dados), 'outra semente, outra base');
console.assert(a.dados.pedidos.every((p) => !('erro' in p) && !('gabarito' in p)), 'dados não carregam o gabarito');

// Gestão de ocorrências: transições válidas e inválidas.
const g = criarGestorOcorrencias([{ id: 'o1', valorCentavos: 1000, estado: 'pendente' }, { id: 'o2', valorCentavos: 5000, estado: 'pendente' }]);
console.assert(g.tamanhoFila() === 2, 'duas na fila');
console.assert(g.proximaParaAnalise('t').ocorrencia.id === 'o1', 'FIFO: primeira detectada sai primeiro');
console.assert(g.mudarEstado('o1', 'resolvida').ok === false, 'não resolve sem confirmar');
console.assert(g.obter('o1').responsavel === 't', 'quem retira da fila vira responsável');
console.assert(g.mudarEstado('o1', 'confirmada').ok === false, 'confirmar sem motivo é recusado');
console.assert(g.mudarEstado('o1', 'confirmada', { motivo: 'reajuste_autorizado' }).ok === false, 'motivo de descarte não serve para confirmar');
console.assert(g.mudarEstado('o1', 'confirmada', { motivo: 'cobranca_indevida' }).ocorrencia.nivel === 'erro_confirmado', 'confirmação com motivo vira erro confirmado');
console.assert(g.obter('o1').rotuloMotivo === 'Cobrança em desacordo com o contrato', 'motivo registrado na ocorrência');
console.assert(g.mudarEstado('o1', 'resolvida', { valorRecuperadoCentavos: 99999 }).ocorrencia.valorRecuperadoCentavos === 1000, 'recuperado limitado ao valor');
console.assert(g.porImpacto(g.todas())[0].id === 'o2', 'visão por impacto');
console.assert(g.mudarEstado('o2', 'descartada', { motivo: 'entrega_parcial' }).ok && g.tamanhoFila() === 0, 'descartar (com motivo) remove da fila');

// Decisão em lote.
const gl = criarGestorOcorrencias([1, 2, 3].map((i) => ({ id: 'L' + i, valorCentavos: i * 100, estado: 'pendente' })));
const lote = gl.mudarEmLote(['L1', 'L2', 'L9'], 'descartada', { motivo: 'valor_irrelevante', usuario: 'ana' });
console.assert(lote.ok === 2 && lote.falhas.length === 1 && gl.tamanhoFila() === 1, 'lote aplica nas válidas e informa as falhas');
console.assert(gl.mudarEmLote(['L3'], 'descartada', {}).ok === 0, 'lote sem motivo é recusado');

// Regras observáveis do BPI.
const caso = { id: 'X_1', fonte: 'bpi', categoriaItem: '3-way match, invoice after GR', valorCentavos: 10000, eventos: [
  { atividade: 'Create Purchase Order Item', data: '2018-01-01T10:00:00.000Z', valorCentavos: 10000 },
  { atividade: 'Change Price', data: '2018-01-02T10:00:00.000Z', valorCentavos: 12000 },
  { atividade: 'Record Invoice Receipt', data: '2018-01-03T10:00:00.000Z', valorCentavos: 12000 },
  { atividade: 'Record Goods Receipt', data: '2018-01-04T10:00:00.000Z', valorCentavos: 12000 },
  { atividade: 'Clear Invoice', data: '2018-01-05T10:00:00.000Z', valorCentavos: 12000 },
  { atividade: 'Clear Invoice', data: '2018-01-06T10:00:00.000Z', valorCentavos: 12000 },
] };
const cats = auditarCasoBpi(caso).map((o) => o.categoria);
console.assert(cats.indexOf('alteracao_preco_posterior') !== -1, 'BPI: alteração de preço');
console.assert(cats.indexOf('fatura_antes_recebimento') !== -1, 'BPI: fatura antes do recebimento');
console.assert(cats.indexOf('pagamento_multiplo') !== -1, 'BPI: compensação múltipla');
console.assert(auditarCasoBpi(caso).find((o) => o.categoria === 'alteracao_preco_posterior').valorCentavos === 2000, 'BPI: aumento registrado');

// Revisão com IA (Codex): pedido sem contrato ou sem versão vigente não pode sair como "conforme".
{
  const { auditarBase } = require('../src/auditoria/auditoria');
  const semContrato = Object.assign(pedidoBase({}), { id: 'PSC', contratoId: 'NAO_EXISTE' });
  const antesDoContrato = Object.assign(pedidoBase({}), { id: 'PAC', dataPedido: '2024-12-31' });
  const base = auditarBase({ pedidos: [semContrato, antesDoContrato] }, indices);
  console.assert(base.resultados.get('PSC').status === 'nao_auditado' && base.resultados.get('PSC').erro === 'contrato_inexistente', 'pedido sem contrato fica como não auditado');
  console.assert(base.resultados.get('PAC').status === 'nao_auditado' && base.resultados.get('PAC').erro === 'sem_versao_vigente', 'pedido anterior ao contrato fica como não auditado, sem quebrar');
}

// Revisão com IA (Codex): na base BPI, vários alertas do mesmo item não somam o valor duas vezes.
{
  const { auditarBaseBpi } = require('../src/auditoria/auditoria-bpi');
  const casoMulti = {
    id: 'B1', valorCentavos: 50000, categoriaItem: '3-way match, invoice after GR',
    eventos: [
      { atividade: 'Record Invoice Receipt', data: '2018-03-01T00:00:00' },
      { atividade: 'Clear Invoice', data: '2018-03-10T00:00:00' },
      { atividade: 'Clear Invoice', data: '2018-03-11T00:00:00' },
    ],
  };
  const oc = auditarCasoBpi(casoMulti);
  const r = auditarBaseBpi([casoMulti]).resultados.get('B1');
  console.assert(oc.filter((o) => o.valorCentavos > 0).length >= 2, 'o caso de teste gera mais de um alerta com valor');
  console.assert(r.divergenciaCentavos === 50000, 'exposição do pedido = maior alerta, não a soma');
}
