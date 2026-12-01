// Relatório no terminal (sem interface): node scripts/relatorio-terminal.js [n]
const { criarSistema } = require('../src/sistema');
const { formatarBRL } = require('../src/util/dinheiro');
const n = Number(process.argv[2] || 10000);
const s = criarSistema();
s.carregarSintetico(n);
const r = s.resumo('sintetico');
console.log(`\n=== ME ValueChain — relatório (base sintética, ${n} pedidos) ===`);
console.log(`Volume negociado: ${formatarBRL(r.volumeNegociadoCentavos)} | faturado: ${formatarBRL(r.volumeFaturadoCentavos)}`);
console.log(`Conformes: ${r.conformes} | com suspeita: ${r.suspeitos} | ocorrências: ${r.ocorrencias}`);
console.log(`Divergência sinalizada: ${formatarBRL(r.sinalizadoCentavos)} (${(r.sinalizadoCentavos / r.volumeNegociadoCentavos * 100).toFixed(2)}% do negociado)`);
console.table(Object.values(r.porCategoria).map((c) => ({ tipo: c.rotulo, qtd: c.qtd, valor: formatarBRL(c.valorCentavos) })));
const m = r.metricas;
console.log(`Gabarito: VP ${m.vp} | FP ${m.fp} | FN ${m.fn} | precisão ${(m.precisao * 100).toFixed(2)}% | recall ${(m.recall * 100).toFixed(2)}% | F1 ${m.f1.toFixed(4)}`);
const v = s.obter('sintetico').historico.verificarTudo();
console.log(`Histórico: ${v.verificados} registros, íntegro: ${v.valido} (${v.duracaoMs.toFixed(1)} ms)`);
if (s.carregarBpi()) {
  const b = s.resumo('bpi');
  console.log(`\nBPI 2019 (amostra real): ${b.pedidos} casos, ${b.suspeitos} com inconsistência observável, ${b.ocorrencias} ocorrências.`);
  console.table(Object.values(b.porCategoria).map((c) => ({ tipo: c.rotulo, qtd: c.qtd })));
}
