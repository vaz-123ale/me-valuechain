// CAMADA 2 — Organização, indexação e busca.
// Map para buscar contratos/fornecedores por id em O(1) médio,
// em comparação com a busca sequencial em Array, O(m).

function indexarPorId(lista) {
  const mapa = new Map();
  for (const item of lista) mapa.set(item.id, item);
  return mapa;
}

// Busca sequencial (alternativa considerada) — O(m).
function buscarSequencial(lista, id) {
  for (let i = 0; i < lista.length; i++) {
    if (lista[i].id === id) return lista[i];
  }
  return undefined;
}

// RECURSÃO: busca binária da versão contratual vigente em uma data.
// versoes está ordenada por data de início. Devolve a última versão
// com inicio <= data. Caso-base: intervalo vazio. O(log v).
function buscarVersaoVigente(versoes, data, inicio, fim, melhor) {
  if (inicio === undefined) { inicio = 0; fim = versoes.length - 1; melhor = null; }
  if (inicio > fim) return melhor;
  const meio = Math.floor((inicio + fim) / 2);
  if (versoes[meio].inicio <= data) {
    return buscarVersaoVigente(versoes, data, meio + 1, fim, versoes[meio]);
  }
  return buscarVersaoVigente(versoes, data, inicio, meio - 1, melhor);
}

function criarIndices(dados) {
  return {
    contratos: indexarPorId(dados.contratos),
    fornecedores: indexarPorId(dados.fornecedores),
    produtos: indexarPorId(dados.produtos),
    categorias: indexarPorId(dados.categorias),
    compradores: indexarPorId(dados.compradores),
    pedidos: indexarPorId(dados.pedidos),
  };
}

module.exports = { indexarPorId, buscarSequencial, buscarVersaoVigente, criarIndices };
