// Validação contra o GABARITO independente (somente dados sintéticos).
// Compara pares (pedido, categoria) detectados com os inseridos.
function avaliarDeteccao(ocorrencias, gabarito) {
  const esperado = new Map(gabarito.erros.map((e) => [e.pedidoId + ':' + e.categoria, e]));
  const detectado = new Map(ocorrencias.map((o) => [o.pedidoId + ':' + o.categoria, o]));
  let vp = 0;
  let erroMonetario = 0;
  let valorGabarito = 0;
  let valorDetectadoVP = 0;
  const falsosPositivos = [];
  const falsosNegativos = [];
  const porCategoria = {};
  function cat(c) { return porCategoria[c] || (porCategoria[c] = { vp: 0, fp: 0, fn: 0 }); }

  detectado.forEach((o, chave) => {
    const g = esperado.get(chave);
    if (g) {
      vp++; cat(o.categoria).vp++;
      erroMonetario += Math.abs(g.valorCentavos - o.valorCentavos);
      valorDetectadoVP += o.valorCentavos;
    } else {
      cat(o.categoria).fp++;
      falsosPositivos.push({ pedidoId: o.pedidoId, categoria: o.categoria, valorCentavos: o.valorCentavos });
    }
  });
  esperado.forEach((g, chave) => {
    valorGabarito += g.valorCentavos;
    if (!detectado.has(chave)) { cat(g.categoria).fn++; falsosNegativos.push(g); }
  });
  const fp = falsosPositivos.length;
  const fn = falsosNegativos.length;
  const precisao = vp + fp ? vp / (vp + fp) : 1;
  const recall = vp + fn ? vp / (vp + fn) : 1;
  const f1 = precisao + recall ? (2 * precisao * recall) / (precisao + recall) : 0;
  return {
    vp, fp, fn, precisao, recall, f1, porCategoria,
    valorGabaritoCentavos: valorGabarito, valorDetectadoVPCentavos: valorDetectadoVP,
    erroMonetarioAbsolutoCentavos: erroMonetario,
    falsosPositivos: falsosPositivos.slice(0, 20), falsosNegativos: falsosNegativos.slice(0, 20),
  };
}
module.exports = { avaliarDeteccao };
