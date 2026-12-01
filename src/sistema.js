// Integração das camadas. Mantém em memória cada fonte de dados carregada:
// "sintetico" (com gabarito) e "bpi" (amostra real do BPI Challenge 2019).
const fs = require('fs');
const path = require('path');
const { gerarBase } = require('./dados/gerador');
const { criarIndices, indexarPorId, buscarVersaoVigente } = require('./indice/contratos');
const { auditarBase, CATEGORIAS_OCORRENCIA } = require('./auditoria/auditoria');
const { auditarBaseBpi } = require('./auditoria/auditoria-bpi');
const { criarHistorico, registrarPedidoSintetico } = require('./historico/historico');
const { criarGestorOcorrencias } = require('./ocorrencias/ocorrencias');
const { avaliarDeteccao } = require('./relatorio/metricas');

const RAIZ = path.join(__dirname, '..');
const DIR_ESTADO = path.join(RAIZ, 'data', 'estado');
const ARQ_TRANSICOES = path.join(DIR_ESTADO, 'transicoes.json');

function lerJson(arquivo, padrao) {
  try { return JSON.parse(fs.readFileSync(arquivo, 'utf8')); } catch (e) { return padrao; }
}

function salvarJson(arquivo, dados) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo + '.tmp', JSON.stringify(dados));
  fs.renameSync(arquivo + '.tmp', arquivo);
}

function criarSistema() {
  const fontes = {};
  let transicoes = lerJson(ARQ_TRANSICOES, {});

  function anexarGestor(fonte, chaveEstado, ocorrencias, historico) {
    const gestor = criarGestorOcorrencias(ocorrencias, (o, reg, reproduzindo) => {
      historico.registrar('ocorrencia_' + reg.para, o.pedidoId, reg.data, {
        ocorrenciaId: o.id, de: reg.de, para: reg.para, usuario: reg.usuario,
        valorCentavos: o.valorCentavos, valorRecuperadoCentavos: reg.valorRecuperadoCentavos, nota: reg.nota,
      });
      historico.fixarAncora();
      if (!reproduzindo) {
        (transicoes[chaveEstado] = transicoes[chaveEstado] || []).push(reg);
        salvarJson(ARQ_TRANSICOES, transicoes);
      }
    });
    (transicoes[chaveEstado] || []).forEach((reg) => {
      if (gestor.obter(reg.ocorrenciaId)) gestor.mudarEstado(reg.ocorrenciaId, reg.para, reg, true);
    });
    return gestor;
  }

  function carregarSintetico(n) {
    const t0 = process.hrtime.bigint();
    const { dados, gabarito } = gerarBase(n);
    const t1 = process.hrtime.bigint();
    const indices = criarIndices(dados);
    const auditoria = auditarBase(dados, indices);
    const t2 = process.hrtime.bigint();
    const historico = criarHistorico();
    dados.pedidos.forEach((p) => {
      const c = indices.contratos.get(p.contratoId);
      registrarPedidoSintetico(historico, p, c, buscarVersaoVigente(c.versoes, p.dataPedido));
    });
    historico.fixarAncora();
    const t3 = process.hrtime.bigint();
    const chave = 'sintetico-' + n;
    const gestor = anexarGestor('sintetico', chave, auditoria.ocorrencias, historico);
    fontes.sintetico = {
      fonte: 'sintetico', n, dados, indices, auditoria, historico, gestor, chave,
      metricas: avaliarDeteccao(auditoria.ocorrencias, gabarito),
      gabaritoResumo: { erros: gabarito.erros.length, semente: gabarito.semente },
      tempos: { geracaoMs: Number(t1 - t0) / 1e6, auditoriaMs: Number(t2 - t1) / 1e6, historicoMs: Number(t3 - t2) / 1e6 },
    };
    return fontes.sintetico;
  }

  function carregarBpi() {
    const arquivo = path.join(RAIZ, 'data', 'real', 'bpi2019_amostra_10000.json');
    if (!fs.existsSync(arquivo)) { fontes.bpi = null; return null; }
    const t0 = process.hrtime.bigint();
    const base = lerJson(arquivo, null);
    const casos = base.casos;
    const auditoria = auditarBaseBpi(casos);
    const t1 = process.hrtime.bigint();
    const historico = criarHistorico();
    casos.forEach((c) => c.eventos.forEach((e) => historico.registrar(e.atividade, c.id, e.data, { usuario: e.usuario, valorCentavos: e.valorCentavos })));
    historico.fixarAncora();
    const t2 = process.hrtime.bigint();
    const gestor = anexarGestor('bpi', 'bpi-10000', auditoria.ocorrencias, historico);
    fontes.bpi = {
      fonte: 'bpi', n: casos.length, meta: base.meta, casos, porId: indexarPorId(casos), auditoria, historico, gestor, chave: 'bpi-10000',
      diagnostico: lerJson(path.join(RAIZ, 'data', 'real', 'bpi2019_diagnostico.json'), null),
      tempos: { auditoriaMs: Number(t1 - t0) / 1e6, historicoMs: Number(t2 - t1) / 1e6 },
    };
    return fontes.bpi;
  }

  function obter(fonte) {
    if (fonte === 'bpi') return fontes.bpi || null;
    return fontes.sintetico;
  }

  function resumo(fonte) {
    const f = obter(fonte);
    if (!f) return null;
    const oc = f.gestor.todas();
    const porCategoria = {};
    const porEstado = { pendente: 0, em_analise: 0, confirmada: 0, descartada: 0, resolvida: 0 };
    let sinalizado = 0, confirmado = 0, recuperado = 0;
    oc.forEach((o) => {
      const c = porCategoria[o.categoria] || (porCategoria[o.categoria] = { rotulo: CATEGORIAS_OCORRENCIA[o.categoria], qtd: 0, valorCentavos: 0 });
      c.qtd++; c.valorCentavos += o.valorCentavos;
      porEstado[o.estado]++;
      if (o.estado !== 'descartada') sinalizado += o.valorCentavos;
      if (o.estado === 'confirmada' || o.estado === 'resolvida') confirmado += o.valorCentavos;
      recuperado += o.valorRecuperadoCentavos || 0;
    });
    let esperado = 0, faturado = 0, suspeitos = 0;
    f.auditoria.resultados.forEach((r) => { esperado += r.esperadoCentavos; faturado += r.faturadoCentavos; if (r.status === 'suspeita') suspeitos++; });
    return {
      fonte: f.fonte, pedidos: f.n, conformes: f.n - suspeitos, suspeitos,
      volumeNegociadoCentavos: esperado, volumeFaturadoCentavos: faturado,
      ocorrencias: oc.length, porCategoria, porEstado,
      sinalizadoCentavos: sinalizado, confirmadoCentavos: confirmado, recuperadoCentavos: recuperado,
      reprocessadosIgnorados: f.auditoria.reprocessados, filaPendentes: f.gestor.tamanhoFila(),
      historico: { registros: f.historico.tamanho(), ancora: f.historico.ancora(), alterado: f.historico.alterado() },
      tempos: f.tempos, moeda: f.fonte === 'bpi' ? 'EUR (anonimizado)' : 'BRL (sintético)',
      metricas: f.metricas ? Object.assign({}, f.metricas, { falsosPositivos: undefined, falsosNegativos: undefined }) : null,
      disponivelBpi: !!fontes.bpi,
    };
  }

  return { carregarSintetico, carregarBpi, obter, resumo, fontes, CATEGORIAS_OCORRENCIA };
}

module.exports = { criarSistema, lerJson, salvarJson, RAIZ };
