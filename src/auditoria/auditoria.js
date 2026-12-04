// CAMADA 3 — Inteligência financeira e auditoria (dados sintéticos/estruturados).
// Compara condições negociadas (contrato vigente) com recebimentos,
// faturamentos e pagamentos. Valores em centavos inteiros.
// Uma divergência gera "inconsistência suspeita"; só vira "erro confirmado"
// depois da análise humana na fila de ocorrências.

const { buscarVersaoVigente } = require('../indice/contratos');
const { aplicarPercentual, formatarBRL } = require('../util/dinheiro');

const TOLERANCIA_CENTAVOS = 5; // diferenças de arredondamento abaixo disso são ignoradas

const CATEGORIAS_OCORRENCIA = {
  preco_divergente: 'Preço divergente',
  desconto_nao_aplicado: 'Desconto não aplicado',
  frete_indevido: 'Frete indevido',
  cobranca_duplicada: 'Fatura duplicada',
  pagamento_duplicado: 'Pagamento duplicado',
  reajuste_irregular: 'Reajuste irregular',
  quantidade_divergente: 'Quantidade divergente',
  nota_antes_pedido: 'Nota emitida antes do pedido',
  // Categorias observáveis na base real BPI 2019:
  alteracao_preco_posterior: 'Alteração posterior de preço',
  alteracao_quantidade_posterior: 'Alteração posterior de quantidade',
  faturamento_acima_recebido: 'Faturado acima do recebido',
  fatura_antes_recebimento: 'Fatura antes do recebimento',
  pagamento_multiplo: 'Compensação múltipla de fatura',
  fatura_cancelada: 'Fatura cancelada/estornada',
  data_inconsistente: 'Data de evento inconsistente',
};

// Data do último documento do pedido (nota, pagamento ou evento): é quando a divergência pôde ser detectada.
function dataDeteccao(pedido) {
  const datas = [];
  (pedido.faturas || []).forEach((f) => datas.push(f.data));
  (pedido.pagamentos || []).forEach((p) => datas.push(p.data));
  (pedido.eventos || []).forEach((e) => datas.push(String(e.data).slice(0, 10)));
  return datas.length ? datas.reduce((a, b) => (b > a ? b : a)) : pedido.dataPedido;
}

function criarOcorrencia(pedido, categoria, valorCentavos, evidencia) {
  return {
    detectadaEm: dataDeteccao(pedido),
    id: pedido.id + ':' + categoria,
    pedidoId: pedido.id,
    fonte: pedido.fonte,
    fornecedorId: pedido.fornecedorId,
    categoria,
    rotulo: CATEGORIAS_OCORRENCIA[categoria],
    valorCentavos,
    evidencia,
    nivel: 'suspeita',
    estado: 'pendente',
  };
}

// Audita um pedido. indices.contratos é um Map (busca O(1) média).
function auditarPedido(pedido, indices) {
  const ocorrencias = [];
  const contrato = indices.contratos.get(pedido.contratoId);
  if (!contrato) {
    return { ocorrencias, reprocessados: 0, esperadoCentavos: 0, faturadoCentavos: 0, erro: 'contrato_inexistente' };
  }
  const vigente = buscarVersaoVigente(contrato.versoes, pedido.dataPedido);
  if (!vigente) {
    return { ocorrencias, reprocessados: 0, esperadoCentavos: 0, faturadoCentavos: 0, erro: 'sem_versao_vigente' };
  }
  const acumulado = {};
  function somar(categoria, valor, evidencia) {
    if (valor <= TOLERANCIA_CENTAVOS) return;
    if (!acumulado[categoria]) acumulado[categoria] = { valor: 0, evidencias: [] };
    acumulado[categoria].valor += valor;
    acumulado[categoria].evidencias.push(evidencia);
  }

  // Set: elimina eventos reprocessados (mesmo id de fatura) — não é erro.
  const idsVistos = new Set();
  const faturasUnicas = [];
  let reprocessados = 0;
  for (const f of pedido.faturas) {
    if (idsVistos.has(f.id)) { reprocessados++; continue; }
    idsVistos.add(f.id);
    faturasUnicas.push(f);
  }

  const recebimentos = new Map(pedido.recebimentos.map((r) => [r.id, r]));
  const faturadoPorRecebimento = new Map();
  const freteAutorizado = pedido.excecoes
    .filter((e) => e.tipo === 'frete_autorizado')
    .reduce((s, e) => s + e.valorCentavos, 0);
  let freteCobrado = 0;
  let faturado = 0;
  const faturasValidas = new Set();

  for (const f of faturasUnicas) {
    faturado += f.total;
    // Duplicidade comercial: outra fatura para a MESMA entrega.
    if (faturadoPorRecebimento.has(f.recebimentoRef)) {
      const original = faturadoPorRecebimento.get(f.recebimentoRef);
      somar('cobranca_duplicada', f.total, `Fatura ${f.id} repete a cobrança da entrega ${f.recebimentoRef} já faturada em ${original.id} (${f.quantidade} un.).`);
      continue;
    }
    faturadoPorRecebimento.set(f.recebimentoRef, f);
    faturasValidas.add(f.id);

    // Nota emitida ANTES do pedido: não há compra que a justifique. Mesma data é permitida (pedido e nota no mesmo dia).
    // Fatura sem data não é sinalizada aqui (é problema de qualidade de dados, não de cronologia).
    const dataNota = f.data ? String(f.data).slice(0, 10) : '';
    if (dataNota && pedido.dataPedido && dataNota < pedido.dataPedido && Number.isFinite(f.total)) {
      somar('nota_antes_pedido', f.total, `Fatura ${f.id} emitida em ${dataNota}, antes do pedido (${pedido.dataPedido}).`);
    }
    freteCobrado += f.freteCentavos;

    const rec = recebimentos.get(f.recebimentoRef);
    const qtdRecebida = rec ? rec.quantidade : 0;
    if (f.quantidade > qtdRecebida) {
      const excesso = f.quantidade - qtdRecebida;
      const unitLiquido = f.precoUnit - aplicarPercentual(f.precoUnit, f.descontoPct);
      somar('quantidade_divergente', excesso * unitLiquido, `Fatura ${f.id} cobra ${f.quantidade} un., mas o recebimento ${f.recebimentoRef} registrou ${qtdRecebida} un.`);
    }
    const qtd = Math.min(f.quantidade, qtdRecebida || f.quantidade);
    if (f.precoUnit > vigente.precoUnit) {
      const valor = Math.round(qtd * (f.precoUnit - vigente.precoUnit) * (100 - f.descontoPct) / 100);
      const versaoPosterior = contrato.versoes.find((v) => v.precoUnit === f.precoUnit && v.inicio > pedido.dataPedido);
      if (versaoPosterior) {
        somar('reajuste_irregular', valor, `Preço faturado (${formatarBRL(f.precoUnit)}) corresponde à versão ${versaoPosterior.versao}, vigente só a partir de ${versaoPosterior.inicio}; o pedido é de ${pedido.dataPedido} (versão ${vigente.versao}: ${formatarBRL(vigente.precoUnit)})`);
      } else {
        somar('preco_divergente', valor, `Preço faturado ${formatarBRL(f.precoUnit)} acima do vigente ${formatarBRL(vigente.precoUnit)} (contrato ${contrato.id} v${vigente.versao}).`);
      }
    }
    if (f.descontoPct < vigente.descontoPct) {
      const valor = Math.round(qtd * vigente.precoUnit * (vigente.descontoPct - f.descontoPct) / 100);
      somar('desconto_nao_aplicado', valor, `Fatura ${f.id} aplicou ${f.descontoPct}% de desconto; o contrato prevê ${vigente.descontoPct}%.`);
    }
  }

  const fretePermitido = vigente.freteCentavos + freteAutorizado;
  if (freteCobrado > fretePermitido) {
    somar('frete_indevido', freteCobrado - fretePermitido, `Frete cobrado ${formatarBRL(freteCobrado)} acima do permitido ${formatarBRL(fretePermitido)}${freteAutorizado ? ' (inclui exceção autorizada)' : ''}.`);
  }

  // Pagamentos: Set de faturas já pagas para detectar pagamento em dobro.
  const faturasPagas = new Set();
  for (const p of pedido.pagamentos) {
    if (!faturasValidas.has(p.faturaId)) continue; // pagamento de fatura duplicada já contado
    if (faturasPagas.has(p.faturaId)) {
      somar('pagamento_duplicado', p.valor, `Pagamento ${p.id} quita novamente a fatura ${p.faturaId}, já paga anteriormente.`);
    } else {
      faturasPagas.add(p.faturaId);
    }
  }

  for (const categoria of Object.keys(acumulado)) {
    ocorrencias.push(criarOcorrencia(pedido, categoria, acumulado[categoria].valor, acumulado[categoria].evidencias.join(' ')));
  }

  const bruto = pedido.quantidade * vigente.precoUnit;
  const esperado = bruto - aplicarPercentual(bruto, vigente.descontoPct) + fretePermitido;
  return { ocorrencias, reprocessados, esperadoCentavos: esperado, faturadoCentavos: faturado, contrato, vigente };
}

// Audita a base inteira. O(n + m) com índices em Map.
function auditarBase(dados, indices) {
  const resultados = new Map();
  const ocorrencias = [];
  let reprocessados = 0;
  for (const pedido of dados.pedidos) {
    const r = auditarPedido(pedido, indices);
    resultados.set(pedido.id, {
      // Sem contrato (ou sem versão vigente) o pedido não foi conferido: não pode aparecer como conforme.
      status: r.erro ? 'nao_auditado' : r.ocorrencias.length ? 'suspeita' : 'conforme',
      erro: r.erro || null,
      esperadoCentavos: r.esperadoCentavos,
      faturadoCentavos: r.faturadoCentavos,
      divergenciaCentavos: r.ocorrencias.reduce((s, o) => s + o.valorCentavos, 0),
      categorias: r.ocorrencias.map((o) => o.categoria),
    });
    reprocessados += r.reprocessados;
    for (const o of r.ocorrencias) ocorrencias.push(o);
  }
  return { resultados, ocorrencias, reprocessados };
}

module.exports = { auditarPedido, auditarBase, criarOcorrencia, CATEGORIAS_OCORRENCIA, TOLERANCIA_CENTAVOS };
