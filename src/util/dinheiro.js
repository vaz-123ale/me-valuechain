// Valores monetários sempre em CENTAVOS inteiros, evitando erros de ponto flutuante.
function paraCentavos(valor) {
  return Math.round(Number(valor) * 100);
}
// Arredondamento explícito: meio para cima (half-up) em centavos.
function aplicarPercentual(centavos, percentual) {
  return Math.round((centavos * percentual) / 100);
}
function formatarBRL(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
module.exports = { paraCentavos, aplicarPercentual, formatarBRL };
