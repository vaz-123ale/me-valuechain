// Benchmark reproduzível: 100, 1.000, 5.000 e 10.000 pedidos.
// Mede tempo (mediana de R repetições), memória, precisão/recall/F1,
// Array × Map, fila própria × Array.shift e detecção de alteração no histórico.
// Uso: node --expose-gc scripts/benchmark.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { gerarBase } = require('../src/dados/gerador');
const { criarIndices, buscarSequencial, buscarVersaoVigente } = require('../src/indice/contratos');
const { auditarBase } = require('../src/auditoria/auditoria');
const { criarHistorico, registrarPedidoSintetico } = require('../src/historico/historico');
const { avaliarDeteccao } = require('../src/relatorio/metricas');
const { criarFila } = require('../src/estruturas/fila');
const { criarArvoreBinaria } = require('../src/estruturas/arvore-binaria');
const { criarFilaClasse } = require('../src/estruturas/fila-classe');
const { construirBlockchain } = require('../src/blockchain/blockchain');
const { identidadesEfemeras } = require('../src/blockchain/identidades');
const IDENTIDADES = identidadesEfemeras();

const TAMANHOS = [100, 1000, 5000, 10000];
const REPETICOES = 5;

function ms(inicio) { return Number(process.hrtime.bigint() - inicio) / 1e6; }
function mediana(v) { const s = v.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }
function gc() { if (global.gc) global.gc(); }

function medir(n) {
  const t = { geracao: [], indice: [], auditoria: [], historico: [], verificacao: [], blockchain: [], verifRede: [], arvore: [], arrayFaixa: [], filaClasse: [], array: [], map: [], fila: [], shift: [] };
  let saida = null;
  for (let rep = 0; rep < REPETICOES; rep++) {
    gc();
    const memAntes = process.memoryUsage().heapUsed;
    let i0 = process.hrtime.bigint();
    const { dados, gabarito } = gerarBase(n);
    t.geracao.push(ms(i0));

    i0 = process.hrtime.bigint();
    const indices = criarIndices(dados);
    t.indice.push(ms(i0));

    i0 = process.hrtime.bigint();
    const aud = auditarBase(dados, indices);
    t.auditoria.push(ms(i0));

    i0 = process.hrtime.bigint();
    const hist = criarHistorico();
    dados.pedidos.forEach((p) => { const c = indices.contratos.get(p.contratoId); registrarPedidoSintetico(hist, p, c, buscarVersaoVigente(c.versoes, p.dataPedido)); });
    hist.fixarAncora();
    t.historico.push(ms(i0));

    i0 = process.hrtime.bigint();
    const verif = hist.verificarTudo();
    t.verificacao.push(ms(i0));

    i0 = process.hrtime.bigint();
    const rede = construirBlockchain(IDENTIDADES, dados.pedidos.map((p) => p.id), hist, (id) => indices.pedidos.get(id).dataPedido);
    t.blockchain.push(ms(i0));
    i0 = process.hrtime.bigint();
    const verifRede = rede.verificarRede(false);
    t.verifRede.push(ms(i0));
    gc();
    const memoriaMB = (process.memoryUsage().heapUsed - memAntes) / 1048576;

    // Array × Map: uma consulta de contrato por pedido (o que a auditoria faz).
    const ids = dados.pedidos.map((p) => p.contratoId);
    let achados = 0;
    i0 = process.hrtime.bigint();
    for (const id of ids) if (buscarSequencial(dados.contratos, id)) achados++;
    t.array.push(ms(i0));
    i0 = process.hrtime.bigint();
    for (const id of ids) if (indices.contratos.get(id)) achados++;
    t.map.push(ms(i0));

    // Árvore binária × filter em array: 200 consultas de faixa sobre o valor esperado de cada pedido.
    const valoresPedidos = dados.pedidos.map((p) => ({ id: p.id, v: aud.resultados.get(p.id).esperadoCentavos }));
    const arvore = criarArvoreBinaria();
    valoresPedidos.forEach((x) => arvore.inserir(x.v, x));
    const consultasFaixa = Array.from({ length: 200 }, (_, k) => { const ini = (k * 7919) % 900000; return [ini, ini + 20000]; });
    let somaA = 0, somaB = 0;
    i0 = process.hrtime.bigint();
    consultasFaixa.forEach(([a, b]) => { somaA += arvore.buscarFaixa(a, b).length; });
    t.arvore.push(ms(i0) / consultasFaixa.length);
    i0 = process.hrtime.bigint();
    consultasFaixa.forEach(([a, b]) => { somaB += valoresPedidos.filter((x) => x.v >= a && x.v <= b).length; });
    t.arrayFaixa.push(ms(i0) / consultasFaixa.length);
    if (somaA !== somaB) throw new Error('árvore e array divergiram na busca por faixa');
    const alturaArvore = arvore.altura();

    // Fila própria × Array.shift.
    const itens = n * 10;
    i0 = process.hrtime.bigint();
    const f = criarFila();
    for (let k = 0; k < itens; k++) f.enfileirar(k);
    while (!f.estaVazia()) f.desenfileirar();
    t.fila.push(ms(i0));
    i0 = process.hrtime.bigint();
    const fc = criarFilaClasse();
    for (let k = 0; k < itens; k++) fc.enfileirar(k);
    while (!fc.estaVazia()) fc.desenfileirar();
    t.filaClasse.push(ms(i0));
    i0 = process.hrtime.bigint();
    const a = [];
    for (let k = 0; k < itens; k++) a.push(k);
    while (a.length) a.shift();
    t.shift.push(ms(i0));

    if (rep === 0) {
      const m = avaliarDeteccao(aud.ocorrencias, gabarito);
      // Detecção de alteração retroativa em três modos.
      const meio = Math.floor(hist.tamanho() / 2);
      const modos = {};
      ['simples', 'recalcular_registro', 'reescrever_cadeia'].forEach((modo) => {
        hist.simularAlteracao(meio, modo);
        modos[modo] = !hist.verificarTudo().valido;
        hist.restaurar();
      });
      // Blockchain: adulterar a cópia de um nó (refazendo hashes) e conferir se a maioria detecta.
      const alturaMeio = Math.max(1, Math.floor(rede.estado().participantes[0].altura / 2));
      rede.adulterar('no-fornecedores', alturaMeio, 'refazer');
      const posAtaque = rede.verificarRede(false);
      const blockchainDetectou = !posAtaque.valida && posAtaque.temQuorum && posAtaque.divergentes.join() === 'no-fornecedores';
      rede.ressincronizar('no-fornecedores');
      const fraude = rede.tentarBlocoMalicioso('assinatura_falsa');
      saida = {
        n, contratos: dados.contratos.length, consultas: ids.length, filaItens: itens,
        ocorrencias: aud.ocorrencias.length, reprocessadosIgnorados: aud.reprocessados,
        vp: m.vp, fp: m.fp, fn: m.fn, precisao: m.precisao, recall: m.recall, f1: m.f1,
        valorDetectadoCentavos: aud.ocorrencias.reduce((s, o) => s + o.valorCentavos, 0),
        valorGabaritoCentavos: m.valorGabaritoCentavos, erroMonetarioCentavos: m.erroMonetarioAbsolutoCentavos,
        registrosHistorico: hist.tamanho(), cadeiaValida: verif.valido,
        adulteracaoDetectada: modos.simples && modos.recalcular_registro && modos.reescrever_cadeia, deteccaoPorModo: modos,
        memoriaMB, achados, arvoreAltura: alturaArvore, arvoreItens: valoresPedidos.length,
        blocos: rede.estado().participantes[0].blocos, redeValida: verifRede.valida,
        blockchainDetectou: blockchainDetectou && rede.verificarRede(false).valida, blocoFraudulentoRecusado: !fraude.aceito,
      };
    }
  }
  return Object.assign(saida, {
    geracaoMs: mediana(t.geracao), indiceMs: mediana(t.indice), auditoriaMs: mediana(t.auditoria),
    historicoMs: mediana(t.historico), verificacaoMs: mediana(t.verificacao),
    blockchainMs: mediana(t.blockchain), verificacaoRedeMs: mediana(t.verifRede),
    arvoreFaixaMs: mediana(t.arvore), arrayFaixaMs: mediana(t.arrayFaixa),
    buscaArrayMs: mediana(t.array), buscaMapMs: mediana(t.map), filaMs: mediana(t.fila), filaClasseMs: mediana(t.filaClasse), arrayShiftMs: mediana(t.shift),
  });
}

const resultados = TAMANHOS.map((n) => { process.stdout.write(`Medindo ${n} pedidos... `); const r = medir(n); console.log('ok'); return r; });
const saida = {
  executadoEm: new Date().toISOString(), repeticoes: REPETICOES, gcExposto: !!global.gc,
  ambiente: { node: process.version, plataforma: `${os.platform()} ${os.release()}`, cpu: (os.cpus()[0] || {}).model || 'desconhecida', nucleos: os.cpus().length, memoriaGB: +(os.totalmem() / 1073741824).toFixed(1) },
  resultados,
};
const destino = path.join(__dirname, '..', 'data', 'resultados', 'benchmark.json');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, JSON.stringify(saida, null, 2));
console.table(resultados.map((r) => ({
  pedidos: r.n, 'geração ms': +r.geracaoMs.toFixed(1), 'auditoria ms': +r.auditoriaMs.toFixed(1), 'histórico ms': +r.historicoMs.toFixed(1),
  'verif. ms': +r.verificacaoMs.toFixed(1), 'blockchain ms': +r.blockchainMs.toFixed(0), 'blocos': r.blocos, 'rede detectou': r.blockchainDetectou, 'heap MB': +r.memoriaMB.toFixed(1), 'Array ms': +r.buscaArrayMs.toFixed(2), 'Map ms': +r.buscaMapMs.toFixed(2),
  'fila ms': +r.filaMs.toFixed(2), 'shift ms': +r.arrayShiftMs.toFixed(2), VP: r.vp, FP: r.fp, FN: r.fn, F1: +r.f1.toFixed(4), 'alteração detectada': r.adulteracaoDetectada,
})));
console.log('Resultados salvos em', destino);
