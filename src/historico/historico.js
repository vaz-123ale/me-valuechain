// CAMADA 5 — Integridade e rastreabilidade inspirada em blockchain.
// Registro ENCADEADO POR HASHES sobre uma lista ligada feita do zero.
// NÃO é uma blockchain descentralizada: quem controla todo o armazenamento
// pode reescrever e recalcular a cadeia inteira. Por isso guardamos uma
// "âncora" (hash final) separada, que denuncia até a reescrita completa.

const crypto = require('crypto');
const { criarListaLigada } = require('../estruturas/lista-ligada');
const { jsonCanonico } = require('../util/json-canonico');

const HASH_INICIAL = '0'.repeat(64);

function calcularHash(registro) {
  const base = {
    indice: registro.indice, tipo: registro.tipo, pedidoId: registro.pedidoId,
    data: registro.data, conteudo: registro.conteudo, hashAnterior: registro.hashAnterior,
  };
  return crypto.createHash('sha256').update(jsonCanonico(base)).digest('hex');
}

function criarHistorico() {
  const lista = criarListaLigada();
  const nosPorPedido = new Map(); // pedidoId -> [nós], para verificar por pedido
  let ancora = null;

  function registrar(tipo, pedidoId, data, conteudo) {
    const ultimo = lista.ultimo();
    const registro = {
      indice: lista.tamanho(), tipo, pedidoId, data, conteudo,
      hashAnterior: ultimo ? ultimo.valor.hash : HASH_INICIAL,
    };
    registro.hash = calcularHash(registro);
    const no = lista.adicionar(registro);
    if (!nosPorPedido.has(pedidoId)) nosPorPedido.set(pedidoId, []);
    nosPorPedido.get(pedidoId).push(no);
    return registro;
  }

  // Verifica um nó: conteúdo bate com o hash e o próximo aponta para ele.
  function verificarNo(no) {
    const r = no.valor;
    if (calcularHash(r) !== r.hash) {
      return { valido: false, indice: r.indice, motivo: 'conteudo_alterado', mensagem: `Registro #${r.indice} (${r.tipo}, ${r.pedidoId}) foi alterado: o hash recalculado não confere.` };
    }
    if (no.proximo && no.proximo.valor.hashAnterior !== r.hash) {
      return { valido: false, indice: r.indice, motivo: 'vinculo_quebrado', mensagem: `Vínculo quebrado entre #${r.indice} e #${r.indice + 1}: o hash anterior registrado no sucessor não confere.` };
    }
    return { valido: true };
  }

  // Verificação ITERATIVA da cadeia inteira — O(k), sem risco de estouro de pilha.
  function verificarTudo() {
    const inicio = process.hrtime.bigint();
    let atual = lista.primeiro();
    let esperadoAnterior = HASH_INICIAL;
    const falhas = [];
    let verificados = 0;
    while (atual !== null) {
      if (atual.valor.hashAnterior !== esperadoAnterior && falhas.length < 50) {
        falhas.push({ indice: atual.valor.indice, motivo: 'vinculo_quebrado', mensagem: `Registro #${atual.valor.indice} não aponta para o hash do registro anterior.` });
      }
      const r = verificarNo(atual);
      if (!r.valido && r.motivo === 'conteudo_alterado' && falhas.length < 50) falhas.push(r);
      esperadoAnterior = atual.valor.hash;
      verificados++;
      atual = atual.proximo;
    }
    const ultimo = lista.ultimo();
    const ancoraConfere = ancora === null || (ultimo && ultimo.valor.hash === ancora.hash && ultimo.valor.indice === ancora.indice);
    if (!ancoraConfere) falhas.push({ indice: ultimo ? ultimo.valor.indice : -1, motivo: 'ancora_divergente', mensagem: 'O hash final não confere com a âncora guardada: a cadeia foi reescrita.' });
    return {
      valido: falhas.length === 0, verificados, falhas, ancoraConfere,
      duracaoMs: Number(process.hrtime.bigint() - inicio) / 1e6,
    };
  }

  // Verificação RECURSIVA da cadeia curta de um pedido.
  // Caso-base: acabaram os nós (válido). Passo: verifica o nó i e chama i+1.
  // Profundidade = nº de eventos do pedido (poucos), então a pilha é segura.
  function verificarNosRecursivo(nos, i) {
    if (i >= nos.length) return { valido: true, verificados: nos.length };
    const r = verificarNo(nos[i]);
    if (!r.valido) return Object.assign(r, { verificados: i + 1 });
    return verificarNosRecursivo(nos, i + 1);
  }

  function verificarPedido(pedidoId) {
    const nos = nosPorPedido.get(pedidoId) || [];
    return Object.assign({ pedidoId, eventos: nos.map((n) => n.valor) }, verificarNosRecursivo(nos, 0));
  }

  function fixarAncora() {
    const u = lista.ultimo();
    ancora = u ? { indice: u.valor.indice, hash: u.valor.hash } : null;
    return ancora;
  }

  // Busca um nó pelo índice (O(k)).
  function noPorIndice(indice) {
    return lista.buscarNo((r) => r.indice === indice);
  }

  // ---- Demonstração de adulteração (somente em memória) ----
  let backup = null;
  function simularAlteracao(indice, modo) {
    restaurar();
    const no = noPorIndice(indice);
    if (!no) return null;
    backup = { no, valor: JSON.parse(JSON.stringify(no.valor)), extras: [] };
    const r = no.valor;
    // Prefere um campo monetário/quantidade relevante; garante que o valor mude de fato.
    const numericos = Object.keys(r.conteudo).filter((k) => typeof r.conteudo[k] === 'number');
    const campo = numericos.find((k) => /Centavos$|quantidade/.test(k) && r.conteudo[k] >= 10) || numericos[0] || null;
    if (campo) {
      const novo = Math.round(r.conteudo[campo] * 0.9);
      r.conteudo[campo] = novo === r.conteudo[campo] ? novo + 1 : novo;
    } else {
      r.conteudo.adulterado = true;
    }
    if (modo === 'recalcular_registro' || modo === 'reescrever_cadeia') r.hash = calcularHash(r);
    if (modo === 'reescrever_cadeia') {
      // Atacante recalcula todos os hashes seguintes; só a âncora denuncia.
      let atual = no.proximo;
      let anterior = r.hash;
      while (atual !== null) {
        backup.extras.push({ no: atual, hashAnterior: atual.valor.hashAnterior, hash: atual.valor.hash });
        atual.valor.hashAnterior = anterior;
        atual.valor.hash = calcularHash(atual.valor);
        anterior = atual.valor.hash;
        atual = atual.proximo;
      }
    }
    return { indice, campo, modo, pedidoId: r.pedidoId, tipo: r.tipo };
  }

  function restaurar() {
    if (!backup) return false;
    backup.no.valor.conteudo = backup.valor.conteudo;
    backup.no.valor.hash = backup.valor.hash;
    backup.extras.forEach((e) => { e.no.valor.hashAnterior = e.hashAnterior; e.no.valor.hash = e.hash; });
    backup = null;
    return true;
  }

  function pagina(offset, limite) {
    const itens = [];
    let atual = noPorIndice(offset);
    while (atual !== null && itens.length < limite) { itens.push(atual.valor); atual = atual.proximo; }
    return itens;
  }

  // Hashes dos registros de um pedido (ancorados na blockchain).
  function hashesDoPedido(pedidoId) {
    return (nosPorPedido.get(pedidoId) || []).map((no) => no.valor.hash);
  }

  return {
    registrar, verificarTudo, hashesDoPedido, verificarPedido, fixarAncora, simularAlteracao, restaurar, pagina,
    tamanho: lista.tamanho,
    ultimo: function () { const u = lista.ultimo(); return u ? u.valor : null; },
    ancora: function () { return ancora; },
    alterado: function () { return backup !== null; },
  };
}

// Registra os eventos comerciais de um pedido sintético na cadeia.
function registrarPedidoSintetico(historico, pedido, contrato, vigente) {
  historico.registrar('negociacao_aprovada', pedido.id, vigente.inicio, {
    contratoId: contrato.id, versao: vigente.versao, precoUnitCentavos: vigente.precoUnit,
    descontoPct: vigente.descontoPct, freteCentavos: vigente.freteCentavos,
  });
  historico.registrar('pedido_registrado', pedido.id, pedido.dataPedido, {
    quantidade: pedido.quantidade, compradorId: pedido.compradorId, fornecedorId: pedido.fornecedorId,
  });
  pedido.recebimentos.forEach((r) => historico.registrar('recebimento', pedido.id, r.data, { recebimentoId: r.id, quantidade: r.quantidade }));
  pedido.faturas.forEach((f) => historico.registrar('faturamento', pedido.id, f.data, {
    faturaId: f.id, quantidade: f.quantidade, precoUnitCentavos: f.precoUnit, descontoPct: f.descontoPct,
    freteCentavos: f.freteCentavos, totalCentavos: f.total, reprocessado: f.reprocessado === true,
  }));
  pedido.pagamentos.forEach((p) => historico.registrar('pagamento', pedido.id, p.data, { pagamentoId: p.id, faturaId: p.faturaId, valorCentavos: p.valor }));
}

module.exports = { criarHistorico, calcularHash, registrarPedidoSintetico, HASH_INICIAL };
