// BLOCKCHAIN PERMISSIONADA (simulada em um único processo).
//
// O que ela tem de blockchain de verdade:
//  • transações ASSINADAS digitalmente (Ed25519) por quem as criou;
//  • blocos com ÁRVORE DE MERKLE das transações, encadeados por hash e assinados pelo validador;
//  • VÁRIOS NÓS, cada um com a SUA cópia do livro-razão (lista duplamente ligada);
//  • CONSENSO por autoridade (PoA): validador da vez propõe, os nós votam, entra com quórum de 3 de 4;
//  • detecção de nó adulterado pela maioria e ressincronização;
//  • prova de inclusão de Merkle para qualquer pedido.
//
// O que ela NÃO é: uma rede real entre computadores diferentes. Os quatro nós vivem no
// mesmo servidor para fins didáticos; trocar a chamada de função por HTTP entre máquinas
// é a evolução natural (ver README).

const { criarFila } = require('../estruturas/fila');
const { criarListaDuplamenteLigada } = require('../estruturas/lista-duplamente-ligada');
const { jsonCanonico } = require('../util/json-canonico');
const { calcularRaiz, gerarProva, verificarProva, sha256 } = require('./merkle');
const { assinar, conferirAssinatura } = require('./identidades');

const HASH_GENESE = '0'.repeat(64);
const TAMANHO_BLOCO = 100;

function hashTransacao(tx) {
  return sha256(jsonCanonico({ id: tx.id, tipo: tx.tipo, pedidoId: tx.pedidoId, data: tx.data, conteudo: tx.conteudo, autor: tx.autor }));
}

function hashCabecalho(b) {
  return sha256(jsonCanonico({ altura: b.altura, data: b.data, hashAnterior: b.hashAnterior, raizMerkle: b.raizMerkle, validador: b.validador, transacoes: b.transacoes.length }));
}

function clonar(bloco) { return JSON.parse(JSON.stringify(bloco)); }

function criarRede(identidades, opcoes) {
  const tamanhoBloco = (opcoes && opcoes.tamanhoBloco) || TAMANHO_BLOCO;
  const validadores = Array.from(identidades.keys());
  const quorum = Math.floor((2 * validadores.length) / 3) + 1; // 3 de 4: tolera 1 nó defeituoso
  const mempool = criarFila(); // fila própria: transações aguardando bloco (FIFO)
  const localizacao = new Map(); // pedidoId -> [{ altura, posicao }]
  const nos = new Map(validadores.map((id) => [id, { id, livro: criarListaDuplamenteLigada(), adulterado: false }]));
  const ultimasVotacoes = [];
  let contadorTx = 0;

  // ---------- transações ----------
  function criarTransacao(autorId, tipo, pedidoId, data, conteudo) {
    const autor = identidades.get(autorId);
    if (!autor) throw new Error('Participante desconhecido: ' + autorId);
    const tx = { id: 'TX' + String(++contadorTx).padStart(7, '0'), tipo, pedidoId, data, conteudo, autor: autorId };
    tx.hash = hashTransacao(tx);
    tx.assinatura = assinar(autor, tx.hash);
    return tx;
  }

  function conferirTransacao(tx) {
    if (hashTransacao(tx) !== tx.hash) return 'hash da transação não confere com o conteúdo';
    const autor = identidades.get(tx.autor);
    if (!autor) return 'autor não autorizado';
    if (!conferirAssinatura(autor, tx.hash, tx.assinatura)) return 'assinatura digital inválida';
    return null;
  }

  // Admissão na mempool. carga=true: importação inicial confiável (assinatura conferida depois, na auditoria completa).
  function submeter(autorId, tipo, pedidoId, data, conteudo, carga) {
    const tx = criarTransacao(autorId, tipo, pedidoId, data, conteudo);
    if (!carga) {
      const erro = conferirTransacao(tx);
      if (erro) throw new Error('Transação recusada: ' + erro);
    }
    mempool.enfileirar(tx);
    return tx;
  }

  // ---------- blocos ----------
  function topo(no) { const u = no.livro.ultimo(); return u ? u.valor : null; }

  function montarBloco(validadorId, transacoes, anterior) {
    const b = {
      altura: anterior ? anterior.altura + 1 : 0,
      data: transacoes.length ? transacoes[transacoes.length - 1].data : '2025-01-01',
      hashAnterior: anterior ? anterior.hash : HASH_GENESE,
      raizMerkle: calcularRaiz(transacoes.map((t) => t.hash)),
      validador: validadorId,
      transacoes,
    };
    b.hash = hashCabecalho(b);
    b.assinatura = assinar(identidades.get(validadorId), b.hash);
    return b;
  }

  function validadorDaVez(altura) { return validadores[altura % validadores.length]; }

  // Regras que cada nó confere antes de aceitar um bloco.
  function validarBloco(no, b, conferirTransacoes) {
    const t = topo(no);
    if (t && b.altura !== t.altura + 1) return 'altura inesperada';
    if (t && b.hashAnterior !== t.hash) return 'não aponta para o último bloco deste nó';
    if (b.altura > 0 && b.validador !== validadorDaVez(b.altura)) return 'validador fora da sua vez';
    if (!identidades.has(b.validador)) return 'validador não autorizado';
    if (hashCabecalho(b) !== b.hash) return 'hash do bloco não confere';
    if (!conferirAssinatura(identidades.get(b.validador), b.hash, b.assinatura)) return 'assinatura do validador inválida';
    if (calcularRaiz(b.transacoes.map((x) => x.hash)) !== b.raizMerkle) return 'raiz de Merkle não confere';
    if (conferirTransacoes) {
      for (const tx of b.transacoes) { const e = conferirTransacao(tx); if (e) return `transação ${tx.id}: ${e}`; }
    }
    return null;
  }

  // Votação: cada nó valida; com quórum, todos os que aprovaram gravam sua cópia.
  function propor(b, conferirTransacoes) {
    const votos = validadores.map((id) => {
      const no = nos.get(id);
      const motivo = validarBloco(no, b, conferirTransacoes);
      return { no: id, aprovado: !motivo, motivo: motivo || 'ok', assinatura: motivo ? null : assinar(identidades.get(id), b.hash) };
    });
    const aprovados = votos.filter((v) => v.aprovado).length;
    const aceito = aprovados >= quorum;
    if (aceito) {
      b.votos = votos.filter((v) => v.aprovado).map((v) => ({ no: v.no, assinatura: v.assinatura }));
      votos.forEach((v) => { if (v.aprovado) nos.get(v.no).livro.adicionar(clonar(b)); });
      b.transacoes.forEach((tx, posicao) => {
        if (!localizacao.has(tx.pedidoId)) localizacao.set(tx.pedidoId, []);
        localizacao.get(tx.pedidoId).push({ altura: b.altura, posicao });
      });
    }
    const resultado = { altura: b.altura, hash: b.hash, validador: b.validador, transacoes: b.transacoes.length, aceito, aprovados, quorum, votos };
    ultimasVotacoes.unshift(resultado);
    if (ultimasVotacoes.length > 10) ultimasVotacoes.pop();
    return resultado;
  }

  function criarGenese() {
    return propor(montarBloco(validadores[0], [], null), true);
  }

  // Fecha um bloco com até tamanhoBloco transações da mempool (FIFO).
  function fecharBloco(carga) {
    if (mempool.estaVazia()) return null;
    const referencia = nos.get(noCanonicoId());
    const anterior = topo(referencia);
    const altura = anterior ? anterior.altura + 1 : 0;
    const transacoes = [];
    while (!mempool.estaVazia() && transacoes.length < tamanhoBloco) transacoes.push(mempool.desenfileirar());
    return propor(montarBloco(validadorDaVez(altura), transacoes, anterior), !carga);
  }

  function fecharTudo(carga) { const r = []; while (!mempool.estaVazia()) r.push(fecharBloco(carga)); return r; }

  // ---------- verificação ----------
  // completa=true também confere a assinatura de cada transação (mais lento).
  function verificarNo(id, completa) {
    const no = nos.get(id);
    const inicio = process.hrtime.bigint();
    const falhas = [];
    let anterior = null;
    let assinaturas = 0;
    no.livro.percorrer((b) => {
      if (falhas.length >= 5) return;
      if (b.hashAnterior !== (anterior ? anterior.hash : HASH_GENESE)) falhas.push({ altura: b.altura, motivo: 'encadeamento quebrado' });
      const txRuim = b.transacoes.find((tx) => hashTransacao(tx) !== tx.hash);
      if (txRuim) falhas.push({ altura: b.altura, motivo: `conteúdo da transação ${txRuim.id} (pedido ${txRuim.pedidoId}) foi alterado` });
      else if (calcularRaiz(b.transacoes.map((x) => x.hash)) !== b.raizMerkle) falhas.push({ altura: b.altura, motivo: 'raiz de Merkle não confere' });
      else if (hashCabecalho(b) !== b.hash) falhas.push({ altura: b.altura, motivo: 'hash do bloco não confere' });
      else if (!conferirAssinatura(identidades.get(b.validador), b.hash, b.assinatura)) falhas.push({ altura: b.altura, motivo: 'assinatura do validador inválida (o bloco foi refeito sem a chave privada)' });
      else if (completa) {
        for (const tx of b.transacoes) {
          assinaturas++;
          const e = conferirTransacao(tx);
          if (e) { falhas.push({ altura: b.altura, motivo: `transação ${tx.id}: ${e}` }); break; }
        }
      }
      anterior = b;
    });
    const t = topo(no);
    return { no: id, valido: falhas.length === 0, altura: t ? t.altura : -1, topo: t ? t.hash : null, falhas, assinaturasConferidas: assinaturas, duracaoMs: Number(process.hrtime.bigint() - inicio) / 1e6 };
  }

  // Consenso sobre o estado: a versão adotada é a do topo compartilhado pela maioria dos nós válidos.
  function noCanonicoId() {
    const contagem = new Map();
    nos.forEach((no) => {
      if (no.adulterado) return;
      const t = topo(no);
      const chave = t ? t.hash : 'vazio';
      contagem.set(chave, (contagem.get(chave) || []).concat(no.id));
    });
    let melhor = null;
    contagem.forEach((ids) => { if (!melhor || ids.length > melhor.length) melhor = ids; });
    return melhor ? melhor[0] : validadores[0];
  }

  function verificarRede(completa) {
    const inicio = process.hrtime.bigint();
    const relatorios = validadores.map((id) => verificarNo(id, completa));
    const grupos = new Map();
    relatorios.filter((r) => r.valido).forEach((r) => grupos.set(r.topo, (grupos.get(r.topo) || []).concat(r.no)));
    let consenso = null;
    grupos.forEach((ids, topoHash) => { if (!consenso || ids.length > consenso.nos.length) consenso = { topo: topoHash, nos: ids }; });
    const temQuorum = !!consenso && consenso.nos.length >= quorum;
    relatorios.forEach((r) => { r.emConsenso = temQuorum && r.valido && r.topo === consenso.topo; });
    return {
      valida: temQuorum && relatorios.every((r) => r.emConsenso),
      temQuorum, quorum, consenso, nos: relatorios,
      divergentes: relatorios.filter((r) => !r.emConsenso).map((r) => r.no),
      duracaoMs: Number(process.hrtime.bigint() - inicio) / 1e6,
    };
  }

  // ---------- demonstrações ----------
  // Adultera a cópia de UM nó. modo: 'conteudo' (só muda o dado) ou 'refazer' (o atacante
  // recalcula hashes e raiz de Merkle, mas não tem a chave privada do validador).
  function adulterar(noId, altura, modo) {
    const no = nos.get(noId);
    if (!no) throw new Error('Nó inexistente.');
    const alvo = no.livro.noNaPosicao(Math.max(1, Math.min(altura, no.livro.tamanho() - 1)));
    if (!alvo || !alvo.valor.transacoes.length) throw new Error('Bloco sem transações para adulterar.');
    const b = alvo.valor;
    const tx = b.transacoes[0];
    tx.conteudo = Object.assign({}, tx.conteudo, { adulterado: true });
    if (modo === 'refazer') {
      tx.hash = hashTransacao(tx);
      b.raizMerkle = calcularRaiz(b.transacoes.map((x) => x.hash));
      b.hash = hashCabecalho(b);
      let atual = alvo.proximo; // refaz o encadeamento dos blocos seguintes
      let anteriorHash = b.hash;
      while (atual) { atual.valor.hashAnterior = anteriorHash; atual.valor.hash = hashCabecalho(atual.valor); anteriorHash = atual.valor.hash; atual = atual.proximo; }
    }
    return { no: noId, altura: b.altura, transacao: tx.id, pedidoId: tx.pedidoId, modo: modo === 'refazer' ? 'refazer' : 'conteudo' };
  }

  // Copia o livro-razão de um nó em consenso para o nó divergente.
  function ressincronizar(noId) {
    const rede = verificarRede(false);
    if (!rede.temQuorum) throw new Error('Sem quórum: não há versão majoritária para copiar.');
    const fonteId = rede.consenso.nos[0];
    if (fonteId === noId) return { no: noId, copiados: 0, fonte: fonteId };
    const destino = nos.get(noId);
    destino.livro = criarListaDuplamenteLigada();
    destino.adulterado = false;
    let copiados = 0;
    nos.get(fonteId).livro.percorrer((b) => { destino.livro.adicionar(clonar(b)); copiados++; });
    return { no: noId, copiados, fonte: fonteId };
  }

  // Um participante tenta incluir um bloco inválido; os outros recusam.
  function tentarBlocoMalicioso(tipo) {
    const referencia = nos.get(noCanonicoId());
    const anterior = topo(referencia);
    const altura = anterior.altura + 1;
    const vez = validadorDaVez(altura);
    const intruso = validadores.find((v) => v !== vez);
    const tx = criarTransacao(intruso, 'registro_pedido', 'P-FRAUDE', anterior.data, { observacao: 'pagamento extra de R$ 50.000,00 sem pedido' });
    let b;
    if (tipo === 'fora_da_vez') {
      b = montarBloco(intruso, [tx], anterior);
    } else if (tipo === 'assinatura_falsa') {
      b = montarBloco(vez, [tx], anterior);
      b.assinatura = assinar(identidades.get(intruso), b.hash); // assina com a chave errada
    } else {
      b = montarBloco(vez, [tx], anterior);
      b.transacoes[0].conteudo = { observacao: 'valor trocado depois de assinado' }; // transação adulterada
    }
    const r = propor(b, true);
    return Object.assign(r, { tipo, intruso, vez });
  }

  // ---------- consultas ----------
  function prova(pedidoId) {
    const locais = localizacao.get(pedidoId);
    if (!locais) return null;
    const no = nos.get(noCanonicoId());
    return locais.map(({ altura, posicao }) => {
      const b = no.livro.noNaPosicao(altura).valor;
      const tx = b.transacoes[posicao];
      const caminho = gerarProva(b.transacoes.map((x) => x.hash), posicao);
      return {
        bloco: { altura: b.altura, hash: b.hash, raizMerkle: b.raizMerkle, validador: b.validador, transacoes: b.transacoes.length, votos: (b.votos || []).map((v) => v.no) },
        transacao: tx, caminho, valida: verificarProva(tx.hash, caminho, b.raizMerkle) && hashTransacao(tx) === tx.hash,
        assinaturaValida: !conferirTransacao(tx),
      };
    });
  }

  function resumoBloco(b) {
    return { altura: b.altura, data: b.data, hash: b.hash, hashAnterior: b.hashAnterior, raizMerkle: b.raizMerkle, validador: b.validador, assinatura: b.assinatura, transacoes: b.transacoes.length, votos: (b.votos || []).map((v) => v.no), exemplo: b.transacoes.slice(0, 3).map((t) => ({ id: t.id, tipo: t.tipo, pedidoId: t.pedidoId, autor: t.autor })) };
  }

  // Navegação pela lista duplamente ligada: blocos a partir de uma altura, em qualquer sentido.
  function blocos(altura, quantidade, sentido) {
    const no = nos.get(noCanonicoId());
    let atual = no.livro.noNaPosicao(altura === undefined ? no.livro.tamanho() - 1 : altura);
    const saida = [];
    while (atual && saida.length < quantidade) { saida.push(resumoBloco(atual.valor)); atual = sentido === 'frente' ? atual.proximo : atual.anterior; }
    return saida;
  }

  // Busca por altura do bloco ou prefixo de hash (de bloco ou de transação).
  function buscar(termo, limite) {
    const t = String(termo || '').trim().toLowerCase();
    const saida = [];
    if (!t) return saida;
    const no = nos.get(noCanonicoId());
    if (/^\d+$/.test(t)) {
      const n = no.livro.noNaPosicao(Number(t));
      if (n) saida.push({ tipo: 'bloco', altura: n.valor.altura, hash: n.valor.hash, validador: n.valor.validador });
    }
    if (t.length >= 6 && /^[0-9a-f]+$/.test(t)) {
      no.livro.percorrer((b) => {
        if (saida.length >= limite) return;
        if (b.hash.indexOf(t) === 0) saida.push({ tipo: 'bloco', altura: b.altura, hash: b.hash, validador: b.validador });
        b.transacoes.forEach((tx) => { if (saida.length < limite && tx.hash.indexOf(t) === 0) saida.push({ tipo: 'transacao', altura: b.altura, hash: tx.hash, pedidoId: tx.pedidoId }); });
      });
    }
    return saida.slice(0, limite);
  }

  function estado() {
    return {
      quorum, tamanhoBloco, mempool: mempool.tamanho(),
      participantes: validadores.map((id) => {
        const i = identidades.get(id), no = nos.get(id), t = topo(no);
        return { id, nome: i.nome, papel: i.papel, altura: t ? t.altura : -1, topo: t ? t.hash : null, blocos: no.livro.tamanho(), chavePublica: i.chavePublicaPem.split('\n')[1] };
      }),
      ultimasVotacoes, transacoes: contadorTx,
    };
  }

  function marcarAdulterado(noId) { nos.get(noId).adulterado = true; }

  return { buscar, submeter, fecharBloco, fecharTudo, criarGenese, verificarNo, verificarRede, adulterar, ressincronizar, tentarBlocoMalicioso, prova, blocos, estado, marcarAdulterado, validadores, quorum };
}

// Ancora cada pedido na blockchain: a transação guarda a raiz de Merkle dos
// hashes dos seus eventos no histórico verificável.
function construirBlockchain(identidades, ids, historico, dataDe) {
  const rede = criarRede(identidades);
  rede.criarGenese();
  // Ordem cronológica: os blocos ficam em ordem de data, como numa rede real.
  ids.slice().sort((a, b) => (dataDe(a) < dataDe(b) ? -1 : dataDe(a) > dataDe(b) ? 1 : 0)).forEach((id) => {
    const hashes = historico.hashesDoPedido(id);
    rede.submeter('no-me', 'registro_pedido', id, dataDe(id), { raizEventos: calcularRaiz(hashes), eventos: hashes.length }, true);
  });
  rede.fecharTudo(true);
  return rede;
}

module.exports = { criarRede, construirBlockchain, hashTransacao, hashCabecalho, TAMANHO_BLOCO };
