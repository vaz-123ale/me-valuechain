// CAMADA 6 — Servidor HTTP (Node.js puro, módulo http) que expõe a API e a interface.
// Roda de dois jeitos: `node server.js` (local, Render, Codespaces) ou como
// função da Vercel (api/index.js importa `tratarRequisicao`).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { criarSistema, lerJson, RAIZ, NA_VERCEL } = require('./src/sistema');
const { criarAuth } = require('./src/auth/auth');
const { buscarVersaoVigente } = require('./src/indice/contratos');
const { MOTIVOS } = require('./src/ocorrencias/ocorrencias');
const { criarZip } = require('./src/util/zip');
const { paginar, normalizarPeriodo, filtrarPorPeriodo } = require('./src/ocorrencias/consulta');
const { criarDesfazer } = require('./src/ocorrencias/desfazer');

const PORTA = Number(process.env.PORT || 3000);
const PUBLICO = path.join(RAIZ, 'public');
const DOCS = path.join(RAIZ, 'docs');
const COOKIE = 'vc_sessao';
const TAMANHOS_VALIDOS = [100, 1000, 5000, 10000];

const sistema = criarSistema();
const auth = criarAuth();
console.log('Carregando base sintética (10.000 pedidos)...');
sistema.carregarSintetico(10000);
console.log('Carregando amostra real BPI 2019...');
console.log(sistema.carregarBpi() ? '  amostra BPI carregada.' : '  amostra BPI ausente (rode: npm run importar-bpi).');

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json', '.ico': 'image/x-icon' };

// ---------- utilidades HTTP ----------
function lerCookies(req) {
  const saida = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i <= 0) return;
    // Cookie mal codificado (ex.: "%E0%A4%A") é ignorado: decodeURIComponent lançaria e derrubaria o processo.
    try { saida[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (e) { /* ignora */ }
  });
  return saida;
}

function json(res, status, dados, extras) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extras || {}));
  res.end(JSON.stringify(dados));
}

function lerCorpo(req) {
  // Na Vercel o corpo JSON já chega lido em req.body.
  if (NA_VERCEL && req.body !== undefined) {
    const b = req.body;
    if (b === null || b === '') return Promise.resolve({});
    if (typeof b === 'object' && !Buffer.isBuffer(b)) return Promise.resolve(b);
    try { return Promise.resolve(JSON.parse(String(b))); } catch (e) { return Promise.reject(e); }
  }
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (c) => { tamanho += c.length; if (tamanho > 1e5) { reject(new Error('corpo grande')); req.destroy(); } else partes.push(c); });
    req.on('end', () => { try { resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {}); } catch (e) { reject(e); } });
  });
}

function servirArquivo(res, arquivo, base) {
  const raizArquivos = base || PUBLICO;
  const caminho = path.normalize(path.join(raizArquivos, arquivo));
  if (!caminho.startsWith(raizArquivos + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(caminho, (err, conteudo) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(conteudo);
  });
}


// ---------- montagem de respostas ----------
function linhaPedido(f, p) {
  const r = f.auditoria.resultados.get(p.id);
  if (f.fonte === 'bpi') {
    return { id: p.id, fornecedor: p.fornecedorNome, categoria: p.subAreaGasto || p.areaGasto, produto: p.categoriaItem, data: p.dataPedido, quantidade: null, eventos: p.eventos.length, esperadoCentavos: p.valorCentavos, faturadoCentavos: p.valorCentavos, divergenciaCentavos: r.divergenciaCentavos, status: r.status, categorias: r.categorias };
  }
  const forn = f.indices.fornecedores.get(p.fornecedorId);
  const cat = f.indices.categorias.get(p.categoriaId);
  const prod = f.indices.produtos.get(p.produtoId);
  return { id: p.id, fornecedor: forn.nome, categoria: cat.nome, produto: prod.nome, data: p.dataPedido, quantidade: p.quantidade, eventos: null, esperadoCentavos: r.esperadoCentavos, faturadoCentavos: r.faturadoCentavos, divergenciaCentavos: r.divergenciaCentavos, status: r.status, categorias: r.categorias };
}

// Agrega pedidos e ocorrências por fornecedor (O(n + r)), com Map como acumulador.
function agregarFornecedores(f) {
  const porId = new Map();
  const nomeDe = (p) => (f.fonte === 'bpi' ? p.fornecedorNome : f.indices.fornecedores.get(p.fornecedorId).nome);
  listaPedidos(f).forEach((p) => {
    let a = porId.get(p.fornecedorId);
    if (!a) {
      a = { id: p.fornecedorId, nome: nomeDe(p), uf: f.fonte === 'bpi' ? null : f.indices.fornecedores.get(p.fornecedorId).uf, pedidos: 0, pedidosComSuspeita: 0, volumeCentavos: 0, ocorrencias: 0, valorCentavos: 0, confirmadas: 0, recuperadoCentavos: 0, porCategoria: {} };
      porId.set(p.fornecedorId, a);
    }
    const r = f.auditoria.resultados.get(p.id);
    a.pedidos++;
    a.volumeCentavos += r.esperadoCentavos;
    if (r.status === 'suspeita') a.pedidosComSuspeita++;
  });
  f.gestor.todas().forEach((o) => {
    const a = porId.get(o.fornecedorId);
    if (!a || o.estado === 'descartada') return;
    a.ocorrencias++;
    a.valorCentavos += o.valorCentavos;
    if (o.estado === 'confirmada' || o.estado === 'resolvida') a.confirmadas++;
    a.recuperadoCentavos += o.valorRecuperadoCentavos || 0;
    a.porCategoria[o.rotulo] = (a.porCategoria[o.rotulo] || 0) + 1;
  });
  return Array.from(porId.values()).map((a) => {
    const principal = Object.keys(a.porCategoria).sort((x, y) => a.porCategoria[y] - a.porCategoria[x])[0] || null;
    return Object.assign(a, { taxa: a.pedidos ? a.pedidosComSuspeita / a.pedidos : 0, tipoPrincipal: principal });
  });
}

function listaPedidos(f) { return f.fonte === 'bpi' ? f.casos : f.dados.pedidos; }
function pedidoPorId(f, id) { return f.fonte === 'bpi' ? f.porId.get(id) : f.indices.pedidos.get(id); }

function detalhePedido(f, id) {
  const p = pedidoPorId(f, id); // Map: O(1) médio
  if (!p) return null;
  const ocorrencias = f.gestor.todas().filter((o) => o.pedidoId === id);
  const integridade = f.historico.verificarPedido(id);
  const base = { linha: linhaPedido(f, p), ocorrencias, integridade };
  if (f.fonte === 'bpi') return Object.assign(base, { caso: p });
  const contrato = f.indices.contratos.get(p.contratoId);
  const vigente = buscarVersaoVigente(contrato.versoes, p.dataPedido);
  return Object.assign(base, {
    pedido: p, contrato, vigente,
    fornecedor: f.indices.fornecedores.get(p.fornecedorId), produto: f.indices.produtos.get(p.produtoId),
    comprador: f.indices.compradores.get(p.compradorId), categoria: f.indices.categorias.get(p.categoriaId),
  });
}

function filtrarOcorrencias(f, q) {
  let itens = f.gestor.todas();
  const min = q.valorMin !== undefined && q.valorMin !== '' ? Math.round(Number(q.valorMin) * 100) : undefined;
  const max = q.valorMax !== undefined && q.valorMax !== '' ? Math.round(Number(q.valorMax) * 100) : undefined;
  const usaFaixa = Number.isFinite(min) || Number.isFinite(max);
  if (usaFaixa) {
    // Faixa de valor pela árvore binária; volta em ordem crescente de valor.
    const naFaixa = f.gestor.porFaixa(Number.isFinite(min) ? min : undefined, Number.isFinite(max) ? max : undefined);
    itens = q.ordem === 'impacto' ? naFaixa.slice().reverse() : naFaixa.slice().sort((a, b) => a.ordem - b.ordem);
  }
  if (q.categoria) itens = itens.filter((o) => o.categoria === q.categoria);
  if (q.estado) itens = itens.filter((o) => o.estado === q.estado);
  const periodo = normalizarPeriodo(q.periodoInicio, q.periodoFim); // período inválido é barrado antes, na rota
  if (!periodo.erro) itens = filtrarPorPeriodo(itens, periodo.inicio, periodo.fim);
  if (q.minhas === '1' && q.usuario) itens = itens.filter((o) => o.responsavel === q.usuario);
  if (q.busca) {
    const b = String(q.busca).toLowerCase();
    itens = itens.filter((o) => o.pedidoId.toLowerCase().includes(b) || (o.fornecedorId || '').toLowerCase().includes(b) || o.rotulo.toLowerCase().includes(b));
  }
  if (q.ordem === 'impacto' && !usaFaixa) itens = f.gestor.porImpacto(itens);
  const fila = f.gestor.fila();
  const posicao = new Map(fila.map((id, i) => [id, i + 1]));
  return itens.map((o) => Object.assign({}, o, { posicaoFila: posicao.get(o.id) || null, historicoEstados: undefined, ultimoEstado: o.historicoEstados[o.historicoEstados.length - 1] || null }));
}

function escaparCsv(valor) {
  return '"' + String(valor === undefined || valor === null ? '' : valor)
    .replace(/"/g, '""') + '"';
}
function csvOcorrencias(f) {
  const cab = ['id', 'pedido', 'fonte', 'categoria', 'estado', 'nivel', 'valor', 'valor_recuperado', 'evidencia'];
  const linhas = f.gestor.todas().map((o) =>
    [o.id, o.pedidoId, o.fonte, o.rotulo, o.estado, o.nivel, (o.valorCentavos / 100).toFixed(2), (o.valorRecuperadoCentavos / 100).toFixed(2), o.evidencia]
      .map(escaparCsv)
      .join(';')
  );
  return '﻿' + cab.join(';') + '\n' + linhas.join('\n');
}

function csvFornecedor(f, fornecedor, secao) {
  const id = fornecedor.id;
  const dinheiro = (centavos) => (Number(centavos || 0) / 100).toFixed(2);
  let cabecalho, linhas;

  if (secao === 'ocorrencias') {
    cabecalho = ['ocorrencia_id', 'pedido_id', 'fornecedor_id', 'fornecedor_nome', 'tipo', 'situacao', 'nivel', 'valor', 'valor_recuperado', 'detectada_em', 'responsavel', 'evidencia'];
    const ocorrencias = f.gestor.porImpacto(f.gestor.todas().filter((o) => o.fornecedorId === id));
    linhas = ocorrencias.map((o) => [o.id, o.pedidoId, fornecedor.id, fornecedor.nome, o.rotulo, o.estado, o.nivel, dinheiro(o.valorCentavos), dinheiro(o.valorRecuperadoCentavos), o.detectadaEm, o.responsavel, o.evidencia]);
  } else if (secao === 'pedidos') {
    cabecalho = ['pedido_id', 'fornecedor_id', 'fornecedor_nome', 'data', 'categoria', 'produto', 'valor_negociado', 'valor_faturado', 'divergencia', 'status'];
    const pedidos = listaPedidos(f)
      .filter((p) => p.fornecedorId === id)
      .map((p) => linhaPedido(f, p))
      .sort((a, b) => b.divergenciaCentavos - a.divergenciaCentavos);
    linhas = pedidos.map((p) => [p.id, fornecedor.id, fornecedor.nome, p.data, p.categoria, p.produto, dinheiro(p.esperadoCentavos), dinheiro(p.faturadoCentavos), dinheiro(p.divergenciaCentavos), p.status]);
  } else {
    cabecalho = ['fornecedor_id', 'fornecedor_nome', 'uf', 'total_pedidos', 'percentual_com_problema', 'total_ocorrencias', 'volume_negociado', 'valor_em_jogo', 'erros_confirmados', 'valor_recuperado'];
    linhas = [[fornecedor.id, fornecedor.nome, fornecedor.uf, fornecedor.pedidos, (fornecedor.taxa * 100).toFixed(2), fornecedor.ocorrencias, dinheiro(fornecedor.volumeCentavos), dinheiro(fornecedor.valorCentavos), fornecedor.confirmadas, dinheiro(fornecedor.recuperadoCentavos)]];
  }

  const conteudo = linhas.map((linha) => linha.map(escaparCsv).join(';'));
  return '\uFEFF' + cabecalho.join(';') + '\n' + conteudo.join('\n');
}


let benchmarkRodando = false;

// Uma pilha de "desfazer" por gestor de ocorrências (base sintética, BPI ou base recarregada).
// WeakMap: quando a base é recarregada, o gestor antigo e as pilhas dele são descartados juntos.
const desfazerPorGestor = new WeakMap();
function desfazerDe(f) {
  if (!desfazerPorGestor.has(f.gestor)) desfazerPorGestor.set(f.gestor, criarDesfazer(f.gestor));
  return desfazerPorGestor.get(f.gestor);
}

// ---------- rotas da API ----------
async function api(req, res, url, usuario) {
  const metodo = req.method;
  const rota = url.pathname;
  const q = Object.fromEntries(url.searchParams);
  const f = sistema.obter(q.fonte);
  if ((q.fonte === 'bpi') && !f && rota !== '/api/relatorios') return json(res, 404, { erro: 'Amostra BPI 2019 não importada. Rode npm run importar-bpi.' });

  if (rota === '/api/me' && metodo === 'GET') return json(res, 200, { usuario });
  if (rota === '/api/resumo' && metodo === 'GET') return json(res, 200, sistema.resumo(q.fonte));

  if (rota === '/api/notificacoes' && metodo === 'GET') {
    const s = sistema.obter('sintetico');
    const prox = s.gestor.maioresPendentes(5);
    return json(res, 200, { pendentes: s.gestor.tamanhoFila(), emAnalise: s.gestor.todas().filter((o) => o.estado === 'em_analise').length, maioresImpactos: prox, historicoAlterado: s.historico.alterado() || (sistema.obter('bpi') && sistema.obter('bpi').historico.alterado()) });
  }

  // Números de apoio para as páginas explicativas de cada etapa do fluxo.
  if (rota === '/api/etapas' && metodo === 'GET') {
    const resumo = sistema.resumo(q.fonte);
    if (f.fonte === 'bpi') {
      const contar = (atv) => f.casos.reduce((n, c) => n + c.eventos.filter((e) => e.atividade === atv).length, 0);
      const exemplo = f.gestor.todas().find((o) => o.categoria === 'alteracao_preco_posterior') || f.gestor.todas()[0];
      return json(res, 200, {
        resumo,
        pedido: { pedidos: f.n, fornecedores: new Set(f.casos.map((c) => c.fornecedorId)).size, compradores: new Set(f.casos.map((c) => c.compradorId)).size, eventos: f.casos.reduce((n, c) => n + c.eventos.length, 0), contratos: null },
        faturamento: { faturas: contar('Record Invoice Receipt'), recebimentos: contar('Record Goods Receipt'), pagamentos: contar('Clear Invoice'), reprocessados: 0 },
        exemplo: exemplo ? detalhePedido(f, exemplo.pedidoId) : null,
      });
    }
    const pedidos = f.dados.pedidos;
    const exemplo = f.gestor.todas().find((o) => o.categoria === 'preco_divergente') || f.gestor.todas()[0];
    return json(res, 200, {
      resumo,
      pedido: {
        pedidos: pedidos.length, contratos: f.dados.contratos.length, fornecedores: f.dados.fornecedores.length,
        compradores: f.dados.compradores.length, categorias: f.dados.categorias.length,
        contratosComReajuste: f.dados.contratos.filter((c) => c.versoes.length > 1).length,
        unidades: pedidos.reduce((s, p) => s + p.quantidade, 0),
      },
      faturamento: {
        faturas: pedidos.reduce((s, p) => s + p.faturas.length, 0), recebimentos: pedidos.reduce((s, p) => s + p.recebimentos.length, 0),
        pagamentos: pedidos.reduce((s, p) => s + p.pagamentos.length, 0), reprocessados: f.auditoria.reprocessados,
        entregasParciais: pedidos.filter((p) => p.recebimentos.length > 1).length,
        excecoesAutorizadas: pedidos.filter((p) => p.excecoes.length).length,
      },
      exemplo: exemplo ? detalhePedido(f, exemplo.pedidoId) : null,
    });
  }

  // Busca global (Ctrl+K): pedidos, fornecedores, ocorrências e blocos.
  if (rota === '/api/busca' && metodo === 'GET') {
    const termo = String(q.q || '').trim();
    if (termo.length < 2) return json(res, 200, { pedidos: [], fornecedores: [], ocorrencias: [], blocos: [] });
    const t = termo.toLowerCase();
    const exato = pedidoPorId(f, termo) || pedidoPorId(f, termo.toUpperCase()); // Map: O(1)
    const pedidos = exato ? [exato] : listaPedidos(f).filter((p) => p.id.toLowerCase().indexOf(t) === 0).slice(0, 5);
    const vistos = new Set();
    const fornecedores = [];
    for (const p of listaPedidos(f)) {
      if (fornecedores.length >= 5) break;
      const nome = f.fonte === 'bpi' ? p.fornecedorNome : f.indices.fornecedores.get(p.fornecedorId).nome;
      if (!vistos.has(p.fornecedorId) && (p.fornecedorId.toLowerCase().indexOf(t) !== -1 || String(nome).toLowerCase().indexOf(t) !== -1)) { vistos.add(p.fornecedorId); fornecedores.push({ id: p.fornecedorId, nome }); }
    }
    const ocorrencias = f.gestor.todas().filter((o) => o.pedidoId.toLowerCase().indexOf(t) === 0 || o.rotulo.toLowerCase().indexOf(t) !== -1).slice(0, 5).map((o) => ({ id: o.id, pedidoId: o.pedidoId, rotulo: o.rotulo, valorCentavos: o.valorCentavos, estado: o.estado }));
    return json(res, 200, {
      pedidos: pedidos.map((p) => { const l = linhaPedido(f, p); return { id: l.id, fornecedor: l.fornecedor, status: l.status, divergenciaCentavos: l.divergenciaCentavos }; }),
      fornecedores, ocorrencias, blocos: f.rede.buscar(termo, 5),
    });
  }

  if (rota === '/api/fornecedores' && metodo === 'GET') {
    let lista = agregarFornecedores(f);
    const totalValor = lista.reduce((s, a) => s + a.valorCentavos, 0);
    const ordenados = lista.slice().sort((a, b) => b.valorCentavos - a.valorCentavos);
    const top10 = ordenados.slice(0, 10).reduce((s, a) => s + a.valorCentavos, 0);
    const resumo = { fornecedores: lista.length, comDivergencia: lista.filter((a) => a.ocorrencias > 0).length, concentracaoTop10: totalValor ? top10 / totalValor : 0, valorCentavos: totalValor };
    if (q.busca) { const b = String(q.busca).toLowerCase(); lista = lista.filter((a) => a.id.toLowerCase().includes(b) || String(a.nome).toLowerCase().includes(b)); }
    if (q.somenteComDivergencia === '1') lista = lista.filter((a) => a.ocorrencias > 0);
    const criterios = { valor: (a, b) => b.valorCentavos - a.valorCentavos, taxa: (a, b) => b.taxa - a.taxa || b.ocorrencias - a.ocorrencias, ocorrencias: (a, b) => b.ocorrencias - a.ocorrencias, volume: (a, b) => b.volumeCentavos - a.volumeCentavos };
    lista.sort(criterios[q.ordem] || criterios.valor);
    return json(res, 200, Object.assign(paginar(lista.map((a) => Object.assign({}, a, { porCategoria: undefined })), q.pagina, q.porPagina), { resumo }));
  }
  const exportacaoFornecedor = rota.match(/^\/api\/fornecedores\/([^/]+)\/exportar\.(csv|zip)$/);
  if (exportacaoFornecedor && metodo === 'GET') {
    const id = decodeURIComponent(exportacaoFornecedor[1]);
    const formato = exportacaoFornecedor[2];
    const secoesValidas = ['resumo', 'ocorrencias', 'pedidos'];
    const secoes = formato === 'zip'
      ? Array.from(new Set(String(q.secoes || '').split(',').filter(Boolean)))
      : [q.secao || 'resumo'];
    if (!secoes.length || secoes.some((secao) => secoesValidas.indexOf(secao) === -1)) return json(res, 400, { erro: 'Seleção de exportação inválida.' });
    if (formato === 'zip' && secoes.length < 2) return json(res, 400, { erro: 'Selecione ao menos duas seções para gerar o ZIP.' });

    const fornecedor = agregarFornecedores(f).find((item) => item.id === id);
    if (!fornecedor) return json(res, 404, { erro: 'Fornecedor não encontrado.' });
    const nomeArquivo = fornecedor.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Fornecedor';
    const nomesSecao = { resumo: 'Dados-gerais', ocorrencias: 'Ocorrencias', pedidos: 'Pedidos' };

    if (formato === 'zip') {
      // ZIP montado com zlib (nativo do Node), sem dependência externa.
      const conteudo = criarZip(secoes.map((secao) => ({ nome: `${nomeArquivo}_${nomesSecao[secao]}.csv`, conteudo: csvFornecedor(f, fornecedor, secao) })));
      const secoesArquivo = secoes.map((secao) => nomesSecao[secao]).join('_');
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${nomeArquivo}_${secoesArquivo}.zip"`,
        'Content-Length': conteudo.length,
        'Cache-Control': 'no-store',
      });
      return res.end(conteudo);
    }

    const secao = secoes[0];
    const conteudo = csvFornecedor(f, fornecedor, secao);
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nomeArquivo}_${nomesSecao[secao]}.csv"`,
      'Cache-Control': 'no-store',
    });
    return res.end(conteudo);
  }
  if (rota.startsWith('/api/fornecedores/') && metodo === 'GET') {
    const id = decodeURIComponent(rota.slice('/api/fornecedores/'.length));
    const a = agregarFornecedores(f).find((x) => x.id === id);
    if (!a) return json(res, 404, { erro: 'Fornecedor não encontrado.' });
    const pedidos = listaPedidos(f).filter((p) => p.fornecedorId === id).map((p) => linhaPedido(f, p)).sort((x, y) => y.divergenciaCentavos - x.divergenciaCentavos);
    const ocorrencias = f.gestor.porImpacto(f.gestor.todas().filter((o) => o.fornecedorId === id)).map((o) => Object.assign({}, o, { historicoEstados: undefined }));
    return json(res, 200, { fornecedor: a, pedidos: pedidos.slice(0, 100), totalPedidos: pedidos.length, ocorrencias });
  }

  if (rota === '/api/pedidos' && metodo === 'GET') {
    let itens = listaPedidos(f);
    if (q.busca) {
      const b = String(q.busca).trim();
      const exato = pedidoPorId(f, b) || pedidoPorId(f, b.toUpperCase());
      if (exato) itens = [exato];
      else { const bl = b.toLowerCase(); itens = itens.filter((p) => p.id.toLowerCase().includes(bl) || linhaPedido(f, p).fornecedor.toLowerCase().includes(bl)); }
    }
    let linhas = itens.map((p) => linhaPedido(f, p));
    if (q.status) linhas = linhas.filter((l) => l.status === q.status);
    if (q.categoria) linhas = linhas.filter((l) => l.categorias.indexOf(q.categoria) !== -1);
    if (q.ordem === 'divergencia') linhas.sort((a, b) => b.divergenciaCentavos - a.divergenciaCentavos);
    return json(res, 200, paginar(linhas, q.pagina, q.porPagina));
  }
  if (rota.startsWith('/api/pedidos/') && metodo === 'GET') {
    const d = detalhePedido(f, decodeURIComponent(rota.slice('/api/pedidos/'.length)));
    return d ? json(res, 200, d) : json(res, 404, { erro: 'Pedido não encontrado.' });
  }

  if (rota === '/api/ocorrencias' && metodo === 'GET') {
    const periodo = normalizarPeriodo(q.periodoInicio, q.periodoFim);
    if (periodo.erro) return json(res, 400, { erro: periodo.erro });
  }
  if (rota === '/api/ocorrencias' && metodo === 'GET') return json(res, 200, Object.assign(paginar(filtrarOcorrencias(f, Object.assign({}, q, { usuario: usuario.email })), q.pagina, q.porPagina), { fila: f.gestor.tamanhoFila(), proxima: f.gestor.proximaDaFila() || null, alturaArvore: f.gestor.alturaArvore() }));
  if (rota === '/api/motivos' && metodo === 'GET') return json(res, 200, MOTIVOS);
  if (rota === '/api/ocorrencias/lote' && metodo === 'POST') {
    const corpo = await lerCorpo(req);
    const ids = Array.isArray(corpo.ids) ? corpo.ids.slice(0, 500).map(String) : [];
    if (!ids.length) return json(res, 400, { erro: 'Nenhuma ocorrência selecionada.' });
    const r = f.gestor.mudarEmLote(ids, String(corpo.estado), { usuario: usuario.email, nota: String(corpo.nota || '').slice(0, 500), motivo: corpo.motivo });
    return json(res, r.ok ? 200 : 400, Object.assign(r, { erro: r.ok ? undefined : (r.falhas[0] && r.falhas[0].erro) }));
  }
  if (rota === '/api/ocorrencias/proxima' && metodo === 'POST') {
    const r = f.gestor.proximaParaAnalise(usuario.email);
    return r.ok ? json(res, 200, r) : json(res, 409, r);
  }
  // Desfaz a última decisão (confirmar/descartar) do usuário logado, usando a pilha dele.
  if (rota === '/api/ocorrencias/desfazer' && metodo === 'POST') {
    const r = desfazerDe(f).desfazer(usuario.email);
    return r.ok ? json(res, 200, r) : json(res, 409, r);
  }
  const mEstado = rota.match(/^\/api\/ocorrencias\/(.+)\/estado$/);
  if (mEstado && metodo === 'POST') {
    const corpo = await lerCorpo(req);
    const r = desfazerDe(f).decidir(decodeURIComponent(mEstado[1]), String(corpo.estado), { usuario: usuario.email, nota: String(corpo.nota || '').slice(0, 500), valorRecuperadoCentavos: corpo.valorRecuperadoCentavos, motivo: corpo.motivo });
    return r.ok ? json(res, 200, r) : json(res, 400, r);
  }
  const mOc = rota.match(/^\/api\/ocorrencias\/(.+)$/);
  if (mOc && metodo === 'GET') {
    const o = f.gestor.obter(decodeURIComponent(mOc[1]));
    return o ? json(res, 200, o) : json(res, 404, { erro: 'Ocorrência não encontrada.' });
  }

  // Dados para o documento de contestação ao fornecedor.
  const mCont = rota.match(/^\/api\/contestacao\/(.+)$/);
  if (mCont && metodo === 'GET') {
    const o = f.gestor.obter(decodeURIComponent(mCont[1]));
    if (!o) return json(res, 404, { erro: 'Ocorrência não encontrada.' });
    const detalhe = detalhePedido(f, o.pedidoId);
    const provas = f.rede.prova(o.pedidoId) || [];
    const registroPedido = provas.find((p) => p.transacao.tipo === 'registro_pedido') || provas[0] || null;
    return json(res, 200, {
      geradoEm: new Date().toISOString(), usuario, fonte: f.fonte,
      ocorrencia: Object.assign({}, o, { historicoEstados: o.historicoEstados }),
      definitiva: o.estado === 'confirmada' || o.estado === 'resolvida',
      detalhe, integridadeHistorico: detalhe.integridade.valido,
      prova: registroPedido ? { bloco: registroPedido.bloco, passos: registroPedido.caminho.length, valida: registroPedido.valida, assinaturaValida: registroPedido.assinaturaValida, transacao: { id: registroPedido.transacao.id, hash: registroPedido.transacao.hash, autor: registroPedido.transacao.autor } } : null,
      redeIntegra: f.rede.verificarRede(false).valida,
    });
  }

  if (rota === '/api/recuperacao' && metodo === 'GET') {
    const todas = f.gestor.todas();
    const confirmadas = f.gestor.porImpacto(todas.filter((o) => o.estado === 'confirmada' || o.estado === 'resolvida'));
    return json(res, 200, { resumo: sistema.resumo(q.fonte), itens: confirmadas.map((o) => Object.assign({}, o, { historicoEstados: undefined })) });
  }

  if (rota === '/api/historico' && metodo === 'GET') {
    const total = f.historico.tamanho();
    const limite = Math.min(100, Math.max(5, Number(q.limite) || 25));
    const offset = q.offset !== undefined ? Math.max(0, Math.min(total - 1, Number(q.offset) || 0)) : Math.max(0, total - limite);
    return json(res, 200, { total, offset, limite, ancora: f.historico.ancora(), alterado: f.historico.alterado(), registros: f.historico.pagina(offset, limite) });
  }
  if (rota === '/api/historico/verificar' && metodo === 'POST') return json(res, 200, f.historico.verificarTudo());
  if (rota === '/api/historico/pedido' && metodo === 'GET') return json(res, 200, f.historico.verificarPedido(String(q.id || '')));
  if (rota === '/api/historico/adulterar' && metodo === 'POST') {
    const corpo = await lerCorpo(req);
    const modos = ['simples', 'recalcular_registro', 'reescrever_cadeia'];
    const modo = modos.indexOf(corpo.modo) !== -1 ? corpo.modo : 'simples';
    const r = f.historico.simularAlteracao(Math.max(0, Number(corpo.indice) || 0), modo);
    return r ? json(res, 200, r) : json(res, 400, { erro: 'Registro inexistente.' });
  }
  if (rota === '/api/historico/restaurar' && metodo === 'POST') return json(res, 200, { restaurado: f.historico.restaurar() });

  // ---------- blockchain permissionada ----------
  if (rota.startsWith('/api/blockchain')) {
    const rede = f.rede;
    try {
      if (rota === '/api/blockchain' && metodo === 'GET') return json(res, 200, Object.assign(rede.estado(), { verificacao: rede.verificarRede(false) }));
      if (rota === '/api/blockchain/verificar' && metodo === 'POST') {
        const c = await lerCorpo(req);
        if (c.completa) return json(res, 200, { auditoria: rede.verificarNo(rede.validadores.indexOf(c.no) >= 0 ? c.no : rede.validadores[0], true) });
        return json(res, 200, { verificacao: rede.verificarRede(false) });
      }
      if (rota === '/api/blockchain/adulterar' && metodo === 'POST') {
        const c = await lerCorpo(req);
        const r = rede.adulterar(String(c.no), Math.max(1, Number(c.altura) || 1), c.modo === 'refazer' ? 'refazer' : 'conteudo');
        return json(res, 200, Object.assign(r, { verificacao: rede.verificarRede(false) }));
      }
      if (rota === '/api/blockchain/ressincronizar' && metodo === 'POST') {
        const c = await lerCorpo(req);
        const r = rede.ressincronizar(String(c.no));
        return json(res, 200, Object.assign(r, { verificacao: rede.verificarRede(false) }));
      }
      if (rota === '/api/blockchain/malicioso' && metodo === 'POST') {
        const c = await lerCorpo(req);
        const tipos = ['fora_da_vez', 'assinatura_falsa', 'transacao_adulterada'];
        return json(res, 200, rede.tentarBlocoMalicioso(tipos.indexOf(c.tipo) >= 0 ? c.tipo : 'assinatura_falsa'));
      }
      if (rota === '/api/blockchain/prova' && metodo === 'GET') {
        const p = rede.prova(String(q.id || '').trim()) || rede.prova(String(q.id || '').trim().toUpperCase());
        return p ? json(res, 200, { pedidoId: q.id, provas: p }) : json(res, 404, { erro: 'Pedido não encontrado na blockchain.' });
      }
      if (rota === '/api/blockchain/blocos' && metodo === 'GET') {
        const quantidade = Math.min(20, Math.max(1, Number(q.quantidade) || 6));
        return json(res, 200, { blocos: rede.blocos(q.altura === undefined ? undefined : Number(q.altura), quantidade, q.sentido === 'frente' ? 'frente' : 'tras') });
      }
    } catch (e) {
      return json(res, 400, { erro: e.message });
    }
  }

  if (rota === '/api/relatorios' && metodo === 'GET') {
    const s = sistema.obter('sintetico');
    const b = sistema.obter('bpi');
    return json(res, 200, {
      benchmark: lerJson(path.join(RAIZ, 'data', 'resultados', 'benchmark.json'), null),
      sintetico: { resumo: sistema.resumo('sintetico'), metricas: s.metricas, gabarito: s.gabaritoResumo },
      bpi: b ? { resumo: sistema.resumo('bpi'), diagnostico: b.diagnostico, meta: b.meta } : null,
      benchmarkRodando,
    });
  }
  if (rota === '/api/relatorios/benchmark' && metodo === 'POST') {
    if (NA_VERCEL) return json(res, 501, { erro: 'Na versão online o benchmark não roda (leva minutos). Os resultados exibidos são da última execução; para medir de novo, rode localmente: npm run benchmark.' });
    if (benchmarkRodando) return json(res, 409, { erro: 'Benchmark já em execução.' });
    benchmarkRodando = true;
    execFile(process.execPath, ['--expose-gc', path.join(RAIZ, 'scripts', 'benchmark.js')], { cwd: RAIZ, timeout: 300000 }, (err) => {
      benchmarkRodando = false;
      if (err) return json(res, 500, { erro: 'Falha ao executar o benchmark.' });
      json(res, 200, lerJson(path.join(RAIZ, 'data', 'resultados', 'benchmark.json'), null));
    });
    return undefined;
  }
  if (rota === '/api/exportar/ocorrencias.csv' && metodo === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ocorrencias_${f.fonte}.csv"` });
    return res.end(csvOcorrencias(f));
  }
  if (rota === '/api/base' && metodo === 'POST') {
    const corpo = await lerCorpo(req);
    const n = Number(corpo.n);
    if (TAMANHOS_VALIDOS.indexOf(n) === -1) return json(res, 400, { erro: 'Tamanho inválido. Use 100, 1000, 5000 ou 10000.' });
    sistema.carregarSintetico(n);
    return json(res, 200, sistema.resumo('sintetico'));
  }
  return json(res, 404, { erro: 'Rota não encontrada.' });
}

// ---------- servidor ----------
async function tratarRequisicao(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const token = lerCookies(req)[COOKIE];
  const usuario = auth.validar(token);
  // Atrás do proxy da Vercel o IP real do visitante vem em X-Forwarded-For.
  const ip = (NA_VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || (req.socket && req.socket.remoteAddress) || '';
  try {
    // Proteção simples contra CSRF: POST só com JSON e mesma origem.
    if (req.method === 'POST') {
      const origem = req.headers.origin;
      // Atrás de proxy (Render, Codespaces) o endereço público chega em X-Forwarded-Host.
      const hostsAceitos = [req.headers.host, req.headers['x-forwarded-host']].filter(Boolean).flatMap((h) => String(h).split(',').map((x) => x.trim()));
      if (origem && hostsAceitos.indexOf(new URL(origem).host) === -1) return json(res, 403, { erro: 'Origem não permitida.' });
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { erro: 'Use application/json.' });
    }
    // Verificação de saúde para a hospedagem (sem login).
    if (url.pathname === '/saude') return json(res, 200, { ok: true, bases: { sintetico: !!sistema.obter('sintetico'), bpi: !!sistema.obter('bpi') } });
    // Em HTTPS (hospedagem), o cookie de sessão só trafega por conexão segura.
    const seguro = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' ? '; Secure' : '';
    if (url.pathname === '/api/login' && req.method === 'POST') {
      const c = await lerCorpo(req);
      const r = auth.entrar(c.email, c.senha, ip);
      if (!r.ok) return json(res, r.status || 401, { erro: r.erro });
      return json(res, 200, { usuario: r.usuario }, { 'Set-Cookie': `${COOKIE}=${r.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${r.maxAge}${seguro}` });
    }
    if (url.pathname === '/api/cadastro' && req.method === 'POST') {
      const c = await lerCorpo(req);
      const r = auth.cadastrar(c.nome, c.email, c.senha);
      return r.ok ? json(res, 201, r) : json(res, 400, r);
    }
    if (url.pathname === '/api/logout' && req.method === 'POST') {
      auth.sair(token);
      return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${seguro}` });
    }
    if (url.pathname.startsWith('/api/')) {
      if (!usuario) return json(res, 401, { erro: 'Sessão expirada. Faça login novamente.' });
      return await api(req, res, url, usuario);
    }
    if (url.pathname === '/login' || url.pathname === '/login.html') {
      if (usuario) { res.writeHead(302, { Location: '/' }); return res.end(); }
      return servirArquivo(res, 'login.html');
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!usuario) { res.writeHead(302, { Location: '/login' }); return res.end(); }
      return servirArquivo(res, 'index.html');
    }
    // Documentação visual (pública, igual à do GitHub Pages): /docs/
    if (url.pathname === '/docs') { res.writeHead(301, { Location: '/docs/' }); return res.end(); }
    if (url.pathname.startsWith('/docs/')) {
      const rel = decodeURIComponent(url.pathname.slice('/docs'.length));
      return servirArquivo(res, rel === '/' ? 'index.html' : rel, DOCS);
    }
    return servirArquivo(res, decodeURIComponent(url.pathname));
  } catch (e) {
    console.error(e);
    return json(res, 400, { erro: 'Requisição inválida.' });
  }
}

module.exports = { tratarRequisicao };

if (require.main === module) {
  http.createServer(tratarRequisicao).listen(PORTA, () => {
    console.log(`\nME ValueChain rodando em http://localhost:${PORTA}`);
    console.log(`Login de demonstração: ${auth.USUARIO_DEMO.email} / ${auth.USUARIO_DEMO.senha}\n`);
  });
}
