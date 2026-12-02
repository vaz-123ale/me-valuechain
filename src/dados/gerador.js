// CAMADA 1 — Geração reproduzível de dados SINTÉTICOS de compras B2B.
// Todos os registros gerados aqui são fictícios (fonte: "sintetico").
// O gabarito (erros inseridos) é devolvido SEPARADO dos dados, para que o
// auditor nunca dependa de uma etiqueta que revele quais pedidos têm erro.

const { criarAleatorio } = require('../util/prng');
const { aplicarPercentual } = require('../util/dinheiro');

const SEMENTE_PADRAO = 20261201;

// Proporções por 10 mil pedidos. Cinco primeiras vêm da proposta do grupo
// (seção 6); quantidade e pagamento duplicado foram acrescentados para cobrir
// o enunciado ampliado. São PARÂMETROS DE PROJETO, não estatísticas de mercado.
const ERROS_POR_10K = {
  preco_divergente: 250,
  desconto_nao_aplicado: 200,
  frete_indevido: 150,
  cobranca_duplicada: 100,
  reajuste_irregular: 100,
  quantidade_divergente: 100,
  pagamento_duplicado: 50,
  nota_antes_pedido: 50,
};

// Exceções legítimas que o auditor NÃO deve sinalizar (armadilhas de validação).
const EXCECOES_POR_10K = {
  entrega_parcial: 400,      // 2 recebimentos e 2 faturas legítimas
  evento_reprocessado: 200,  // mesma fatura reenviada com o MESMO id
  frete_autorizado: 100,     // frete extra com autorização registrada
  arredondamento: 100,       // diferença de 1 centavo no total
};

const CATEGORIAS = [
  'Materiais de escritório', 'Informática', 'Embalagens', 'Matéria-prima química',
  'Equipamentos de proteção', 'Peças de manutenção', 'Limpeza e higiene', 'Logística',
  'Material elétrico', 'Ferramentas', 'Mobiliário', 'Alimentos e copa', 'Uniformes',
  'Lubrificantes', 'Componentes eletrônicos', 'Material hidráulico', 'Papelaria técnica',
  'Insumos de laboratório', 'Telecom', 'Serviços gráficos',
];

const DIA_MS = 86400000;
const INICIO_ANO = Date.UTC(2025, 0, 1);

function dataISO(dia) {
  return new Date(INICIO_ANO + dia * DIA_MS).toISOString().slice(0, 10);
}

function pad(n, t) { return String(n).padStart(t, '0'); }

function calcularTotalFatura(qtd, precoUnit, descontoPct, frete) {
  const bruto = qtd * precoUnit;
  return bruto - aplicarPercentual(bruto, descontoPct) + frete;
}

function gerarCadastros(rnd, escala) {
  const categorias = CATEGORIAS.map((nome, i) => ({ id: 'CAT' + pad(i + 1, 2), nome }));
  const produtos = [];
  categorias.forEach((cat, i) => {
    for (let j = 1; j <= 5; j++) {
      produtos.push({
        id: 'PRD' + pad(produtos.length + 1, 3),
        nome: cat.nome + ' — item ' + j,
        categoriaId: cat.id,
        precoReferencia: rnd.inteiro(5, 90) * 100 + rnd.inteiro(0, 99),
      });
    }
  });
  const fornecedores = [];
  for (let i = 1; i <= escala.fornecedores; i++) {
    fornecedores.push({ id: 'FOR' + pad(i, 3), nome: 'Fornecedor Sintético ' + pad(i, 3), uf: rnd.escolher(['SP', 'RJ', 'MG', 'PR', 'RS', 'SC', 'BA', 'PE', 'GO', 'ES']) });
  }
  const compradores = [];
  for (let i = 1; i <= escala.compradores; i++) {
    compradores.push({ id: 'COM' + pad(i, 2), nome: 'Unidade compradora ' + pad(i, 2) });
  }
  return { categorias, produtos, fornecedores, compradores };
}

function gerarContratos(rnd, cad, qtd) {
  const contratos = [];
  for (let i = 1; i <= qtd; i++) {
    const produto = rnd.escolher(cad.produtos);
    const preco = Math.round(produto.precoReferencia * (0.85 + rnd.proximo() * 0.3));
    const freteGratis = rnd.proximo() < 0.6;
    const versoes = [{
      versao: 1, inicio: dataISO(0), precoUnit: preco,
      descontoPct: rnd.escolher([0, 2, 3, 5, 5, 8, 10]),
      freteCentavos: freteGratis ? 0 : rnd.inteiro(20, 150) * 100,
      autorizada: true, origem: 'negociacao',
    }];
    // ~45% dos contratos recebem reajuste AUTORIZADO no meio do ano.
    if (rnd.proximo() < 0.45) {
      const v1 = versoes[0];
      versoes.push({
        versao: 2, inicio: dataISO(rnd.inteiro(120, 240)),
        precoUnit: Math.round(v1.precoUnit * (1 + rnd.inteiro(3, 8) / 100)),
        descontoPct: v1.descontoPct, freteCentavos: v1.freteCentavos,
        autorizada: true, origem: 'reajuste_indice', indice: 'IPCA (simulado)',
      });
    }
    contratos.push({
      id: 'CTR' + pad(i, 4), fornecedorId: rnd.escolher(cad.fornecedores).id,
      produtoId: produto.id, categoriaId: produto.categoriaId, versoes,
    });
  }
  return contratos;
}

function versaoNaData(contrato, data) {
  let escolhida = contrato.versoes[0];
  contrato.versoes.forEach((v) => { if (v.inicio <= data) escolhida = v; });
  return escolhida;
}

// Cria um pedido conforme (sem erro) e devolve o objeto.
function gerarPedidoConforme(rnd, id, contrato, compradores, parcial) {
  const dia = rnd.inteiro(0, 330);
  const dataPedido = dataISO(dia);
  const v = versaoNaData(contrato, dataPedido);
  const quantidade = rnd.inteiro(10, 200);
  const partes = parcial ? [Math.floor(quantidade / 2), quantidade - Math.floor(quantidade / 2)] : [quantidade];
  const recebimentos = [];
  const faturas = [];
  const pagamentos = [];
  partes.forEach((qtd, k) => {
    const diaRec = dia + rnd.inteiro(3, 15) + k * 10;
    const rec = { id: id + '-R' + (k + 1), quantidade: qtd, data: dataISO(diaRec) };
    recebimentos.push(rec);
    const frete = k === 0 ? v.freteCentavos : 0;
    const fat = {
      id: 'NF' + id.slice(1) + '-' + (k + 1), recebimentoRef: rec.id, quantidade: qtd,
      precoUnit: v.precoUnit, descontoPct: v.descontoPct, freteCentavos: frete,
      data: dataISO(diaRec + rnd.inteiro(0, 5)),
    };
    fat.total = calcularTotalFatura(qtd, fat.precoUnit, fat.descontoPct, frete);
    faturas.push(fat);
    pagamentos.push({ id: 'PG' + id.slice(1) + '-' + (k + 1), faturaId: fat.id, valor: fat.total, data: dataISO(diaRec + rnd.inteiro(20, 40)) });
  });
  return {
    id, fonte: 'sintetico', contratoId: contrato.id, fornecedorId: contrato.fornecedorId,
    produtoId: contrato.produtoId, categoriaId: contrato.categoriaId,
    compradorId: rnd.escolher(compradores).id, dataPedido, quantidade,
    recebimentos, faturas, pagamentos, excecoes: [],
  };
}

function recalcularPagamento(pedido, fat) {
  pedido.pagamentos.forEach((p) => { if (p.faturaId === fat.id) p.valor = fat.total; });
}

// Aplica UM erro ao pedido e devolve a linha de gabarito (valor esperado de divergência).
function inserirErro(rnd, tipo, pedido, contrato) {
  const fat = pedido.faturas[0];
  const v = versaoNaData(contrato, pedido.dataPedido);
  const antes = fat.total;
  switch (tipo) {
    case 'preco_divergente':
      fat.precoUnit = Math.round(v.precoUnit * (1 + rnd.inteiro(2, 12) / 100)) + 1;
      break;
    case 'desconto_nao_aplicado':
      fat.descontoPct = 0;
      break;
    case 'frete_indevido':
      fat.freteCentavos = v.freteCentavos + rnd.inteiro(30, 250) * 100;
      break;
    case 'reajuste_irregular': {
      // Fatura usa o preço da versão 2 ANTES da vigência dela.
      fat.precoUnit = contrato.versoes[1].precoUnit;
      break;
    }
    case 'quantidade_divergente':
      fat.quantidade = fat.quantidade + Math.max(1, Math.round(fat.quantidade * rnd.inteiro(5, 20) / 100));
      break;
    case 'cobranca_duplicada': {
      const dup = Object.assign({}, fat, { id: fat.id + 'B', data: fat.data });
      pedido.faturas.push(dup);
      pedido.pagamentos.push({ id: 'PG' + pedido.id.slice(1) + '-D', faturaId: dup.id, valor: dup.total, data: fat.data });
      return { pedidoId: pedido.id, categoria: tipo, valorCentavos: dup.total };
    }
    case 'nota_antes_pedido': {
      // Fatura datada de 1 a 10 dias ANTES do pedido (dias derivados do id: não consome o gerador aleatório).
      const dias = (Number(pedido.id.slice(1)) % 10) + 1;
      const dataPedidoMs = Date.parse(pedido.dataPedido + 'T00:00:00Z');
      fat.data = new Date(dataPedidoMs - dias * DIA_MS).toISOString().slice(0, 10);
      return { pedidoId: pedido.id, categoria: tipo, valorCentavos: fat.total };
    }
    case 'pagamento_duplicado': {
      const pg = pedido.pagamentos[0];
      pedido.pagamentos.push({ id: pg.id + 'X', faturaId: pg.faturaId, valor: pg.valor, data: pg.data });
      return { pedidoId: pedido.id, categoria: tipo, valorCentavos: pg.valor };
    }
  }
  fat.total = calcularTotalFatura(fat.quantidade, fat.precoUnit, fat.descontoPct, fat.freteCentavos);
  recalcularPagamento(pedido, fat);
  return { pedidoId: pedido.id, categoria: tipo, valorCentavos: fat.total - antes };
}

function aplicarExcecao(rnd, tipo, pedido) {
  const fat = pedido.faturas[0];
  if (tipo === 'evento_reprocessado') {
    pedido.faturas.push(Object.assign({}, fat, { reprocessado: true }));
  } else if (tipo === 'frete_autorizado') {
    const extra = rnd.inteiro(20, 120) * 100;
    fat.freteCentavos += extra;
    fat.total += extra;
    recalcularPagamento(pedido, fat);
    pedido.excecoes.push({ tipo: 'frete_autorizado', valorCentavos: extra, autorizacao: 'AUT-' + pedido.id });
  } else if (tipo === 'arredondamento') {
    fat.total += rnd.escolher([-1, 1]);
    recalcularPagamento(pedido, fat);
  }
}

function escalarContagem(porDezMil, n) {
  return Math.round((porDezMil * n) / 10000);
}

// Gera uma base completa com n pedidos.
function gerarBase(n, semente) {
  const rnd = criarAleatorio(semente === undefined ? SEMENTE_PADRAO : semente);
  const escala = { fornecedores: 200, compradores: 50, contratos: 500 };
  const cad = gerarCadastros(rnd, escala);
  const contratos = gerarContratos(rnd, cad, escala.contratos);
  const contratosComV2 = contratos.filter((c) => c.versoes.length > 1);

  // Sorteia, sem repetição, quais índices recebem erro ou exceção (exclusivos).
  const indices = rnd.embaralhar(Array.from({ length: n }, (_, i) => i));
  const plano = new Map(); // indice -> { tipo, erro: bool }
  let cursor = 0;
  Object.keys(ERROS_POR_10K).forEach((tipo) => {
    const qtd = escalarContagem(ERROS_POR_10K[tipo], n);
    for (let k = 0; k < qtd && cursor < n; k++) plano.set(indices[cursor++], { tipo, erro: true });
  });
  Object.keys(EXCECOES_POR_10K).forEach((tipo) => {
    const qtd = escalarContagem(EXCECOES_POR_10K[tipo], n);
    for (let k = 0; k < qtd && cursor < n; k++) plano.set(indices[cursor++], { tipo, erro: false });
  });

  const pedidos = [];
  const gabarito = [];
  for (let i = 0; i < n; i++) {
    const id = 'P' + pad(i + 1, 6);
    const acao = plano.get(i);
    let contrato = rnd.escolher(contratos);
    if (acao && acao.tipo === 'desconto_nao_aplicado') {
      while (contrato.versoes[0].descontoPct === 0) contrato = rnd.escolher(contratos);
    }
    if (acao && acao.tipo === 'reajuste_irregular') contrato = rnd.escolher(contratosComV2);
    let pedido = gerarPedidoConforme(rnd, id, contrato, cad.compradores, acao && acao.tipo === 'entrega_parcial');
    if (acao && acao.tipo === 'reajuste_irregular') {
      // Garante pedido anterior à vigência da versão 2.
      let tentativas = 0;
      while (pedido.dataPedido >= contrato.versoes[1].inicio && tentativas++ < 50) {
        pedido = gerarPedidoConforme(rnd, id, contrato, cad.compradores, false);
      }
    }
    if (acao && acao.erro) gabarito.push(inserirErro(rnd, acao.tipo, pedido, contrato));
    else if (acao) aplicarExcecao(rnd, acao.tipo, pedido);
    pedidos.push(pedido);
  }

  return {
    dados: {
      meta: { fonte: 'sintetico', semente: semente === undefined ? SEMENTE_PADRAO : semente, pedidos: n, descricao: 'Base sintética reproduzível. Todos os registros são fictícios.' },
      categorias: cad.categorias, produtos: cad.produtos, fornecedores: cad.fornecedores,
      compradores: cad.compradores, contratos, pedidos,
    },
    gabarito: { semente: semente === undefined ? SEMENTE_PADRAO : semente, pedidos: n, erros: gabarito },
  };
}

module.exports = { gerarBase, calcularTotalFatura, versaoNaData, SEMENTE_PADRAO, ERROS_POR_10K, EXCECOES_POR_10K };
