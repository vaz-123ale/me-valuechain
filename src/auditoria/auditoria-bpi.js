// CAMADA 3 (base real) — Regras de inconsistência OBSERVÁVEIS no log BPI 2019.
// O log não traz contrato nem preço unitário negociado: só eventos e o
// "Cumulative net worth (EUR)", ANONIMIZADO. Por isso as ocorrências daqui são
// sempre "inconsistências suspeitas" e o valor é a EXPOSIÇÃO (valor do item
// envolvido ou variação registrada), nunca prejuízo comprovado.

const { criarOcorrencia } = require('./auditoria');

function contar(eventos, atividade) {
  return eventos.reduce((n, e) => (e.atividade === atividade ? n + 1 : n), 0);
}

function primeiro(eventos, atividade) {
  for (const e of eventos) if (e.atividade === atividade) return e;
  return null;
}

function auditarCasoBpi(caso) {
  const ev = caso.eventos;
  const ocorrencias = [];
  const valorItem = caso.valorCentavos;

  // 1) Alteração posterior de preço: "Change Price" depois da criação do item.
  const criacao = primeiro(ev, 'Create Purchase Order Item');
  let aumentoPreco = 0;
  let mudancasPreco = 0;
  ev.forEach((e, i) => {
    if (e.atividade === 'Change Price' && criacao && e.data >= criacao.data) {
      mudancasPreco++;
      const antes = i > 0 ? ev[i - 1].valorCentavos : e.valorCentavos;
      if (e.valorCentavos > antes) aumentoPreco += e.valorCentavos - antes;
    }
  });
  if (mudancasPreco > 0) {
    ocorrencias.push(criarOcorrencia(caso, 'alteracao_preco_posterior', aumentoPreco,
      `${mudancasPreco} evento(s) "Change Price" após a criação do item; aumento registrado no valor acumulado: ${(aumentoPreco / 100).toFixed(2)} EUR (anonimizado).`));
  }

  // 2) Alteração posterior de quantidade.
  const mudancasQtd = contar(ev, 'Change Quantity');
  if (mudancasQtd > 0) {
    ocorrencias.push(criarOcorrencia(caso, 'alteracao_quantidade_posterior', 0,
      `${mudancasQtd} evento(s) "Change Quantity" registrados após o pedido.`));
  }

  const faturas = contar(ev, 'Record Invoice Receipt') - contar(ev, 'Cancel Invoice Receipt');
  const recebimentos = contar(ev, 'Record Goods Receipt') - contar(ev, 'Cancel Goods Receipt');
  const compensacoes = contar(ev, 'Clear Invoice');
  const tresVias = caso.categoriaItem && caso.categoriaItem.indexOf('3-way') === 0;

  // 3) Em 3-way match: mais faturas líquidas do que recebimentos líquidos.
  if (tresVias && recebimentos > 0 && faturas > recebimentos) {
    ocorrencias.push(criarOcorrencia(caso, 'faturamento_acima_recebido', valorItem,
      `${faturas} fatura(s) líquidas para ${recebimentos} recebimento(s) líquidos em item "${caso.categoriaItem}".`));
  }

  // 4) Item marcado "invoice after GR", mas a fatura foi registrada antes do recebimento.
  if (caso.categoriaItem === '3-way match, invoice after GR') {
    const f = primeiro(ev, 'Record Invoice Receipt');
    const r = primeiro(ev, 'Record Goods Receipt');
    if (f && (!r || f.data < r.data)) {
      ocorrencias.push(criarOcorrencia(caso, 'fatura_antes_recebimento', valorItem,
        `Fatura registrada em ${f.data.slice(0, 10)}${r ? ', antes do recebimento em ' + r.data.slice(0, 10) : ', sem recebimento registrado'}, em item que exige recebimento prévio.`));
    }
  }

  // 5) Mais compensações (pagamentos) do que faturas líquidas.
  if (compensacoes > 0 && compensacoes > Math.max(faturas, 0)) {
    ocorrencias.push(criarOcorrencia(caso, 'pagamento_multiplo', valorItem,
      `${compensacoes} compensação(ões) "Clear Invoice" para ${Math.max(faturas, 0)} fatura(s) líquidas.`));
  }

  // 6) Qualidade de dados: eventos com data fora do período coberto pelo log (2018–2019).
  const foraPeriodo = ev.filter((e) => e.data < '2017-01-01' || e.data > '2020-01-31');
  if (foraPeriodo.length) {
    ocorrencias.push(criarOcorrencia(caso, 'data_inconsistente', 0,
      `${foraPeriodo.length} evento(s) com data fora do período do log (ex.: "${foraPeriodo[0].atividade}" em ${foraPeriodo[0].data.slice(0, 10)}).`));
  }

  // 7) Fatura cancelada/estornada (informativo).
  const cancel = contar(ev, 'Cancel Invoice Receipt');
  if (cancel > 0) {
    ocorrencias.push(criarOcorrencia(caso, 'fatura_cancelada', 0, `${cancel} cancelamento(s) de fatura registrados.`));
  }
  return ocorrencias;
}

function auditarBaseBpi(casos) {
  const resultados = new Map();
  const ocorrencias = [];
  for (const caso of casos) {
    const oc = auditarCasoBpi(caso);
    resultados.set(caso.id, {
      status: oc.length ? 'suspeita' : 'conforme',
      esperadoCentavos: caso.valorCentavos,
      faturadoCentavos: caso.valorCentavos,
      // Vários alertas no mesmo item apontam o mesmo dinheiro: a exposição do pedido é o maior deles, não a soma.
      divergenciaCentavos: oc.reduce((m, o) => Math.max(m, o.valorCentavos), 0),
      categorias: oc.map((o) => o.categoria),
    });
    oc.forEach((o) => ocorrencias.push(o));
  }
  return { resultados, ocorrencias, reprocessados: 0 };
}

module.exports = { auditarCasoBpi, auditarBaseBpi };
