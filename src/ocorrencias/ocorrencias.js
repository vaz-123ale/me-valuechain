// CAMADA 4 — Gestão de ocorrências.
// A fila própria (FIFO) organiza a análise na ordem de detecção.
// Uma visão separada, ordenada por impacto, permite priorizar sem
// alterar a semântica da fila.

const { criarFila } = require('../estruturas/fila');
const { criarArvoreBinaria } = require('../estruturas/arvore-binaria');

const TRANSICOES = {
  pendente: ['em_analise', 'descartada'],
  em_analise: ['confirmada', 'descartada', 'pendente'],
  confirmada: ['resolvida', 'em_analise'],
  descartada: ['em_analise'],
  resolvida: [],
};

// Motivos padronizados: toda decisão de confirmar ou descartar exige um.
const MOTIVOS = {
  confirmada: {
    cobranca_indevida: 'Cobrança em desacordo com o contrato',
    cadastro_fornecedor: 'Erro de cadastro ou tabela do fornecedor',
    erro_integracao: 'Erro de integração ou de sistema',
    duplicidade: 'Cobrança ou pagamento em duplicidade',
  },
  descartada: {
    reajuste_autorizado: 'Reajuste autorizado fora do sistema',
    entrega_parcial: 'Entrega parcial legítima',
    excecao_aprovada: 'Exceção comercial aprovada',
    erro_dados: 'Erro nos dados analisados',
    valor_irrelevante: 'Valor irrelevante para cobrança',
  },
  resolvida: {
    estorno: 'Estorno do fornecedor',
    abatimento: 'Abatimento em fatura futura',
    devolucao: 'Devolução de pagamento',
  },
};

function nivelDoEstado(estado) {
  if (estado === 'confirmada' || estado === 'resolvida') return 'erro_confirmado';
  if (estado === 'descartada') return 'descartada';
  return 'suspeita';
}

function criarGestorOcorrencias(lista, aoMudarEstado) {
  const porId = new Map();
  const fila = criarFila();
  const porValor = criarArvoreBinaria(); // índice por valor: faixas e maiores impactos
  lista.forEach((o, i) => {
    o.ordem = i;
    o.responsavel = null;
    o.motivo = null;
    porValor.inserir(o.valorCentavos, o);
    o.valorRecuperadoCentavos = 0;
    o.historicoEstados = [];
    porId.set(o.id, o);
    fila.enfileirar(o.id);
  });

  // Aplica uma transição validada. Devolve { ok, erro?, ocorrencia }.
  function mudarEstado(id, novoEstado, dados, reproduzindo) {
    const o = porId.get(id);
    if (!o) return { ok: false, erro: 'Ocorrência não encontrada.' };
    if (TRANSICOES[o.estado].indexOf(novoEstado) === -1) {
      return { ok: false, erro: `Transição inválida: ${o.estado} → ${novoEstado}.` };
    }
    const motivosDoEstado = MOTIVOS[novoEstado];
    const motivo = dados && dados.motivo;
    if (motivosDoEstado && !reproduzindo && (novoEstado === 'confirmada' || novoEstado === 'descartada') && !motivosDoEstado[motivo]) {
      return { ok: false, erro: 'Escolha um motivo para essa decisão.' };
    }
    if (motivo && motivosDoEstado && !motivosDoEstado[motivo]) return { ok: false, erro: 'Motivo inválido.' };
    const anterior = o.estado;
    if (anterior === 'pendente') fila.removerOnde((x) => x === id);
    if (novoEstado === 'pendente') fila.enfileirar(id);
    o.estado = novoEstado;
    o.nivel = nivelDoEstado(novoEstado);
    if (novoEstado === 'resolvida') {
      const v = Math.round(Number(dados && dados.valorRecuperadoCentavos));
      o.valorRecuperadoCentavos = Number.isFinite(v) && v >= 0 ? Math.min(v, o.valorCentavos) : o.valorCentavos;
    }
    const registro = {
      ocorrenciaId: id, de: anterior, para: novoEstado,
      usuario: (dados && dados.usuario) || 'sistema', nota: (dados && dados.nota) || '',
      data: (dados && dados.data) || new Date().toISOString(),
      valorRecuperadoCentavos: o.valorRecuperadoCentavos,
      motivo: motivo || null,
    };
    if (novoEstado === 'em_analise') o.responsavel = registro.usuario;
    if (novoEstado === 'pendente') o.responsavel = null;
    if (motivo) { o.motivo = motivo; o.rotuloMotivo = motivosDoEstado[motivo]; }
    if (novoEstado === 'em_analise' || novoEstado === 'pendente') { o.motivo = null; o.rotuloMotivo = null; }
    o.historicoEstados.push(registro);
    if (aoMudarEstado) aoMudarEstado(o, registro, reproduzindo === true);
    return { ok: true, ocorrencia: o, registro };
  }

  // Decisão em lote (ex.: descartar 50 casos com o mesmo motivo). Devolve quantas deram certo.
  function mudarEmLote(ids, novoEstado, dados) {
    const resultado = { ok: 0, falhas: [] };
    ids.forEach((id) => {
      const r = mudarEstado(id, novoEstado, dados);
      if (r.ok) resultado.ok++; else resultado.falhas.push({ id, erro: r.erro });
    });
    return resultado;
  }

  // Retira da fila a próxima ocorrência (FIFO) e a coloca em análise.
  function proximaParaAnalise(usuario) {
    while (!fila.estaVazia()) {
      const id = fila.espiar();
      const o = porId.get(id);
      if (o && o.estado === 'pendente') return mudarEstado(id, 'em_analise', { usuario, nota: 'Retirada da fila (FIFO).' });
      fila.desenfileirar();
    }
    return { ok: false, erro: 'Fila vazia: não há ocorrências pendentes.' };
  }

  // Ocorrências com valor em [min, max] (centavos), via árvore binária — O(log n + k) em média.
  function porFaixa(min, max) { return porValor.buscarFaixa(min, max); }

  // As k pendentes de maior valor, percorrendo a árvore do maior para o menor e parando cedo.
  function maioresPendentes(k) {
    const saida = [];
    porValor.emOrdemDecrescente((o) => { if (o.estado === 'pendente') saida.push(o); return saida.length < k; });
    return saida;
  }

  function porImpacto(itens) {
    return itens.slice().sort((a, b) => b.valorCentavos - a.valorCentavos); // O(r log r)
  }

  return {
    mudarEstado, mudarEmLote, proximaParaAnalise, porImpacto, porFaixa, maioresPendentes,
    alturaArvore: () => porValor.altura(),
    obter: (id) => porId.get(id),
    todas: () => lista,
    fila: () => fila.paraArray(),
    tamanhoFila: () => fila.tamanho(),
    proximaDaFila: () => porId.get(fila.espiar()),
  };
}

module.exports = { criarGestorOcorrencias, TRANSICOES, nivelDoEstado, MOTIVOS };
