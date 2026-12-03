// Testes complementares do gestor de ocorrências (src/ocorrencias/ocorrencias.js).
// Os testes de auditoria.test.js já cobrem fila FIFO, motivos obrigatórios e decisão em lote;
// aqui entram a busca por faixa de valor (árvore binária), os maiores pendentes
// e as transições de estado que o futuro botão "Desfazer" vai usar. Silenciosos quando passam.
const { criarGestorOcorrencias, TRANSICOES } = require('../src/ocorrencias/ocorrencias');

// Cria um gestor novo com ocorrências de valores conhecidos (em centavos).
function novoGestor() {
  const valores = [5000, 1000, 9000, 3000, 7000, 3000];
  return criarGestorOcorrencias(valores.map((v, i) => ({ id: 'O' + (i + 1), valorCentavos: v, estado: 'pendente' })));
}
const ids = (lista) => lista.map((o) => o.id).join(',');

// ---------- Filtro por faixa de valor (árvore binária) ----------
let g = novoGestor();
console.assert(ids(g.porFaixa(3000, 7000)) === 'O4,O6,O1,O5', 'faixa inclui os limites e volta em ordem crescente de valor');
console.assert(g.porFaixa(3000, 3000).length === 2, 'valores repetidos aparecem todos na faixa');
console.assert(g.porFaixa(9001, 99999).length === 0, 'faixa acima do maior valor volta vazia');
console.assert(g.porFaixa(0, 999).length === 0, 'faixa abaixo do menor valor volta vazia');
console.assert(g.porFaixa(undefined, 2000).length === 1, 'sem mínimo: tudo até o máximo');
console.assert(g.porFaixa(8000, undefined).length === 1, 'sem máximo: tudo a partir do mínimo');
console.assert(g.porFaixa(undefined, undefined).length === 6, 'sem limites: todas as ocorrências');

// ---------- Maiores pendentes ----------
console.assert(ids(g.maioresPendentes(3)) === 'O3,O5,O1', 'as 3 pendentes de maior valor, da maior para a menor');
console.assert(g.maioresPendentes(100).length === 6, 'pedir mais do que existe devolve todas');
g.mudarEstado('O3', 'descartada', { motivo: 'valor_irrelevante' });
console.assert(ids(g.maioresPendentes(2)) === 'O5,O1', 'ocorrência descartada sai da lista de maiores pendentes');

// ---------- Ordem por impacto ----------
const porImpacto = g.porImpacto(g.todas());
console.assert(porImpacto[0].valorCentavos === 9000 && porImpacto[5].valorCentavos === 1000, 'impacto ordena do maior para o menor valor');
console.assert(g.todas()[0].id === 'O1', 'ordenar por impacto não muda a lista original');

// ---------- Transições de estado ----------
g = novoGestor();
console.assert(g.mudarEstado('NAO-EXISTE', 'em_analise').ok === false, 'ocorrência inexistente é recusada');
console.assert(g.mudarEstado('O1', 'confirmada', { motivo: 'cobranca_indevida' }).ok === false, 'não confirma direto da fila: precisa passar por análise');
console.assert(g.mudarEstado('O1', 'resolvida').ok === false, 'não resolve uma ocorrência pendente');
console.assert(TRANSICOES.resolvida.length === 0, 'resolvida é estado final: não sai mais dele');

// Desfazer depende de poder voltar ao estado anterior:
g.mudarEstado('O1', 'em_analise', { usuario: 'ana' });
console.assert(g.obter('O1').responsavel === 'ana', 'quem coloca em análise vira o responsável');
console.assert(g.tamanhoFila() === 5, 'ocorrência em análise sai da fila');
g.mudarEstado('O1', 'confirmada', { motivo: 'cobranca_indevida' });
console.assert(g.mudarEstado('O1', 'em_analise').ok === true, 'confirmada pode voltar para em análise');
console.assert(g.obter('O1').motivo === null, 'ao voltar para análise o motivo da decisão é limpo');
console.assert(g.mudarEstado('O1', 'pendente').ok === true, 'em análise pode voltar para pendente');
console.assert(g.obter('O1').responsavel === null, 'ao voltar para pendente fica sem responsável');
console.assert(g.tamanhoFila() === 6 && g.fila()[5] === 'O1', 'ao voltar para pendente entra no FIM da fila');
console.assert(g.obter('O1').historicoEstados.length === 4, 'cada mudança fica registrada: nada é apagado do histórico');

// ---------- Próxima da fila ----------
const vazio = criarGestorOcorrencias([]);
console.assert(vazio.proximaParaAnalise('ana').ok === false, 'fila vazia não quebra e avisa');
