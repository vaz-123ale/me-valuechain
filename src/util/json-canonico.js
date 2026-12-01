// Serialização determinística (chaves ordenadas), implementada com RECURSÃO.
// Necessária para que o mesmo conteúdo gere sempre o mesmo hash SHA-256.
// Caso-base: valores primitivos e null. Passo recursivo: arrays e objetos.
function jsonCanonico(valor) {
  if (valor === null || typeof valor !== 'object') {
    return JSON.stringify(valor === undefined ? null : valor);
  }
  if (Array.isArray(valor)) {
    return '[' + valor.map(jsonCanonico).join(',') + ']';
  }
  const chaves = Object.keys(valor).filter((k) => valor[k] !== undefined).sort();
  return '{' + chaves.map((k) => JSON.stringify(k) + ':' + jsonCanonico(valor[k])).join(',') + '}';
}
module.exports = { jsonCanonico };
